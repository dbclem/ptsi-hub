/**
 * Module de calcul pur et déterministe pour :
 * 1. La géométrie moléculaire 3D VSEPR AX_nE_m et la polarité (Physique/Chimie — Chimie 01)
 * 2. Les 11 liaisons mécaniques normalisées NF EN ISO 3952, cinématique 3D et nombre cyclomatique (SI — Cours 5B)
 *
 * Toutes les grandeurs sont exprimées en unités du Système International (SI) :
 * - Longueurs de liaison / translations / pas hélicoïdal : m
 * - Angles de rotation : rad (angles VSEPR fournis en degrés et radians)
 * - Moments dipolaires : C·m (constante de conversion Debye -> C·m exposée)
 *
 * Zéro dépendance DOM/UI.
 */

import { vec3Dot, vec3Norm, type Vec3 } from './cinematique3d';

const DEG_TO_RAD = Math.PI / 180;
const EPSILON = 1e-12;

/** Constante de conversion 1 Debye = 3,33564×10⁻³⁰ C·m */
export const DEBYE_TO_COULOMB_METER = 3.33564e-30;

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} doit être un nombre fini.`);
  }
}

function normalizeVec3(v: Vec3): Vec3 {
  const n = vec3Norm(v);
  if (n === 0) {
    throw new RangeError('Impossible de normaliser le vecteur nul.');
  }
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}

function scaleVec3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

// ============================================================================
// 1. GÉOMÉTRIE MOLÉCULAIRE 3D — VSEPR (AX_nE_m) & POLARITÉ
// ============================================================================

export type VseprType = 'AX2' | 'AX3' | 'AX2E1' | 'AX4' | 'AX3E1' | 'AX2E2' | 'AX5' | 'AX6';

export interface VseprGeometrySpec {
  readonly type: VseprType;
  /** Nombre d'atomes liés X autour de A */
  readonly bondedCount: number;
  /** Nombre de doublets non liants E sur A */
  readonly lonePairCount: number;
  /** Nombre stérique n + m */
  readonly stericNumber: number;
  /** Figure de répulsion des paires électroniques */
  readonly repulsionFigure: string;
  /** Géométrie moléculaire réelle */
  readonly molecularGeometry: string;
  /** Angle idéal de la figure de répulsion (°) */
  readonly idealAngleDeg: number;
  /** Angle réel typique entre liaisons X-A-X (°) */
  readonly typicalAngleDeg: number;
  /** Exemples chimiques usuels */
  readonly examples: readonly string[];
  /** Directions unitaires 3D des n liaisons A -> X_i */
  readonly ligandDirections: readonly Vec3[];
  /** Directions unitaires 3D des m doublets non liants A -> E_j */
  readonly lonePairDirections: readonly Vec3[];
}

export interface Vsepr3DModel {
  readonly spec: VseprGeometrySpec;
  /** Longueur de liaison d en m */
  readonly bondLengthMeters: number;
  /** Position de l'atome central A (origine) */
  readonly centralAtom: Vec3;
  /** Positions 3D des n atomes périphériques X_i (m) */
  readonly ligandPositions: readonly Vec3[];
  /** Positions 3D indicatives des m doublets non liants E_j (à 0,75·d) (m) */
  readonly lonePairPositions: readonly Vec3[];
  /** Angles mesurés entre paires de liaisons adjacentes (°) */
  readonly measuredAnglesDeg: readonly number[];
}

export interface MolecularPolarityResult {
  /** Vecteur moment dipolaire total m_tot = Σ m_i (C·m) */
  readonly totalDipole: Vec3;
  /** Norme ||m_tot|| en C·m */
  readonly magnitudeCoulombMeter: number;
  /** Norme ||m_tot|| en Debye (D) */
  readonly magnitudeDebye: number;
  /** Vrai ssi ||m_tot|| > 0 (molécule polaire pour des liaisons polarisées identiques) */
  readonly isPolar: boolean;
}

// Directions unitaires exactes des polyèdres VSEPR
const TETRA_0: Vec3 = { x: 0, y: 0, z: 1 };
const TETRA_SIN = Math.sqrt(8 / 9);
const TETRA_COS = -1 / 3;
const TETRA_1: Vec3 = { x: TETRA_SIN, y: 0, z: TETRA_COS };
const TETRA_2: Vec3 = {
  x: -0.5 * TETRA_SIN,
  y: (Math.sqrt(3) / 2) * TETRA_SIN,
  z: TETRA_COS,
};
const TETRA_3: Vec3 = {
  x: -0.5 * TETRA_SIN,
  y: (-Math.sqrt(3) / 2) * TETRA_SIN,
  z: TETRA_COS,
};

function coneDirections(count: number, halfApexAngleDeg: number, zSign: 1 | -1): Vec3[] {
  const alpha = halfApexAngleDeg * DEG_TO_RAD;
  const sinA = Math.sin(alpha);
  const cosA = Math.cos(alpha) * zSign;
  const dirs: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const phi = (2 * Math.PI * i) / count;
    dirs.push(normalizeVec3({ x: sinA * Math.cos(phi), y: sinA * Math.sin(phi), z: cosA }));
  }
  return dirs;
}

// AX2E1 : angle typique 119° dans le plan xz (bissectrice selon -z, doublet selon +z)
const AX2E1_HALF = (119 / 2) * DEG_TO_RAD;
// AX2E2 : angle typique 104.5° dans le plan xz, 2 doublets dans le plan yz (bissectrice +z)
const AX2E2_HALF = (104.5 / 2) * DEG_TO_RAD;
const AX2E2_LP_HALF = (114 / 2) * DEG_TO_RAD;
// AX3E1 : pyramide trigonale d'angle X-A-X = 107° -> angle β avec -z tel que cos(107°) = cos²β - ½ sin²β
// => cos²β = (2·cos(107°) + 1) / 3
const AX3E1_COS_BETA = Math.sqrt((2 * Math.cos(107 * DEG_TO_RAD) + 1) / 3);
const AX3E1_BETA_DEG = Math.acos(AX3E1_COS_BETA) / DEG_TO_RAD;

export const VSEPR_CATALOG: Readonly<Record<VseprType, VseprGeometrySpec>> = {
  AX2: {
    type: 'AX2',
    bondedCount: 2,
    lonePairCount: 0,
    stericNumber: 2,
    repulsionFigure: 'Linéaire',
    molecularGeometry: 'Linéaire',
    idealAngleDeg: 180,
    typicalAngleDeg: 180,
    examples: ['CO₂', 'HCN', 'BeCl₂'],
    ligandDirections: [
      { x: -1, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 },
    ],
    lonePairDirections: [],
  },
  AX3: {
    type: 'AX3',
    bondedCount: 3,
    lonePairCount: 0,
    stericNumber: 3,
    repulsionFigure: 'Trigonale plane',
    molecularGeometry: 'Trigonale plane',
    idealAngleDeg: 120,
    typicalAngleDeg: 120,
    examples: ['BF₃', 'H₂CO', 'NO₃⁻'],
    ligandDirections: [
      { x: 1, y: 0, z: 0 },
      { x: -0.5, y: Math.sqrt(3) / 2, z: 0 },
      { x: -0.5, y: -Math.sqrt(3) / 2, z: 0 },
    ],
    lonePairDirections: [],
  },
  AX2E1: {
    type: 'AX2E1',
    bondedCount: 2,
    lonePairCount: 1,
    stericNumber: 3,
    repulsionFigure: 'Trigonale plane',
    molecularGeometry: 'Coudée (en V)',
    idealAngleDeg: 120,
    typicalAngleDeg: 119,
    examples: ['SO₂', 'O₃', 'NO₂⁻'],
    ligandDirections: [
      { x: Math.sin(AX2E1_HALF), y: 0, z: -Math.cos(AX2E1_HALF) },
      { x: -Math.sin(AX2E1_HALF), y: 0, z: -Math.cos(AX2E1_HALF) },
    ],
    lonePairDirections: [{ x: 0, y: 0, z: 1 }],
  },
  AX4: {
    type: 'AX4',
    bondedCount: 4,
    lonePairCount: 0,
    stericNumber: 4,
    repulsionFigure: 'Tétraédrique',
    molecularGeometry: 'Tétraédrique',
    idealAngleDeg: Math.acos(-1 / 3) / DEG_TO_RAD, // ≈ 109.4712°
    typicalAngleDeg: 109.5,
    examples: ['CH₄', 'NH₄⁺', 'CCl₄'],
    ligandDirections: [TETRA_0, TETRA_1, TETRA_2, TETRA_3],
    lonePairDirections: [],
  },
  AX3E1: {
    type: 'AX3E1',
    bondedCount: 3,
    lonePairCount: 1,
    stericNumber: 4,
    repulsionFigure: 'Tétraédrique',
    molecularGeometry: 'Pyramidale à base triangulaire',
    idealAngleDeg: Math.acos(-1 / 3) / DEG_TO_RAD,
    typicalAngleDeg: 107,
    examples: ['NH₃', 'H₃O⁺'],
    ligandDirections: coneDirections(3, AX3E1_BETA_DEG, -1),
    lonePairDirections: [{ x: 0, y: 0, z: 1 }],
  },
  AX2E2: {
    type: 'AX2E2',
    bondedCount: 2,
    lonePairCount: 2,
    stericNumber: 4,
    repulsionFigure: 'Tétraédrique',
    molecularGeometry: 'Coudée (en V)',
    idealAngleDeg: Math.acos(-1 / 3) / DEG_TO_RAD,
    typicalAngleDeg: 104.5,
    examples: ['H₂O', 'H₂S'],
    ligandDirections: [
      { x: Math.sin(AX2E2_HALF), y: 0, z: -Math.cos(AX2E2_HALF) },
      { x: -Math.sin(AX2E2_HALF), y: 0, z: -Math.cos(AX2E2_HALF) },
    ],
    lonePairDirections: [
      { x: 0, y: Math.sin(AX2E2_LP_HALF), z: Math.cos(AX2E2_LP_HALF) },
      { x: 0, y: -Math.sin(AX2E2_LP_HALF), z: Math.cos(AX2E2_LP_HALF) },
    ],
  },
  AX5: {
    type: 'AX5',
    bondedCount: 5,
    lonePairCount: 0,
    stericNumber: 5,
    repulsionFigure: 'Bipyramide trigonale',
    molecularGeometry: 'Bipyramidale à base triangulaire',
    idealAngleDeg: 90,
    typicalAngleDeg: 90, // 90° axial-équatorial, 120° équatorial-équatorial
    examples: ['PCl₅'],
    ligandDirections: [
      { x: 0, y: 0, z: 1 }, // axial +
      { x: 0, y: 0, z: -1 }, // axial -
      { x: 1, y: 0, z: 0 }, // équatorial 1
      { x: -0.5, y: Math.sqrt(3) / 2, z: 0 }, // équatorial 2
      { x: -0.5, y: -Math.sqrt(3) / 2, z: 0 }, // équatorial 3
    ],
    lonePairDirections: [],
  },
  AX6: {
    type: 'AX6',
    bondedCount: 6,
    lonePairCount: 0,
    stericNumber: 6,
    repulsionFigure: 'Octaédrique',
    molecularGeometry: 'Octaédrique',
    idealAngleDeg: 90,
    typicalAngleDeg: 90,
    examples: ['SF₆'],
    ligandDirections: [
      { x: 1, y: 0, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 0, z: -1 },
    ],
    lonePairDirections: [],
  },
};

export const VSEPR_TYPES: readonly VseprType[] = [
  'AX2',
  'AX3',
  'AX2E1',
  'AX4',
  'AX3E1',
  'AX2E2',
  'AX5',
  'AX6',
];

/**
 * Construit le modèle 3D d'une entité VSEPR pour une longueur de liaison donnée (défaut : 1,0×10⁻¹⁰ m = 1 Å).
 */
export function buildVsepr3DModel(type: VseprType, bondLengthMeters = 1e-10): Vsepr3DModel {
  assertFinite('bondLengthMeters', bondLengthMeters);
  if (bondLengthMeters <= 0) {
    throw new RangeError(`bondLengthMeters doit être > 0 (reçu ${bondLengthMeters}).`);
  }

  const spec = VSEPR_CATALOG[type];
  const ligandPositions = spec.ligandDirections.map((d) => scaleVec3(d, bondLengthMeters));
  const lonePairPositions = spec.lonePairDirections.map((d) =>
    scaleVec3(d, 0.75 * bondLengthMeters),
  );

  // Calcul de tous les angles uniques entre paires de liaisons X_i - A - X_j
  const angles: number[] = [];
  for (let i = 0; i < spec.ligandDirections.length; i += 1) {
    for (let j = i + 1; j < spec.ligandDirections.length; j += 1) {
      const cosA = Math.max(-1, Math.min(1, vec3Dot(spec.ligandDirections[i], spec.ligandDirections[j])));
      angles.push(Math.acos(cosA) / DEG_TO_RAD);
    }
  }

  return {
    spec,
    bondLengthMeters,
    centralAtom: { x: 0, y: 0, z: 0 },
    ligandPositions,
    lonePairPositions,
    measuredAnglesDeg: angles,
  };
}

/**
 * Calcule le moment dipolaire résultant m_tot = Σ m_i pour n liaisons identiques de norme `bondDipoleDebye` (D).
 * Convention chimique du cours : vecteur orienté de δ+ vers δ- le long de chaque liaison A -> X_i.
 */
export function computeMolecularPolarity(
  type: VseprType,
  bondDipoleDebye = 1.5,
): MolecularPolarityResult {
  assertFinite('bondDipoleDebye', bondDipoleDebye);
  if (bondDipoleDebye < 0) {
    throw new RangeError(`bondDipoleDebye doit être >= 0 (reçu ${bondDipoleDebye}).`);
  }

  const spec = VSEPR_CATALOG[type];
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const dir of spec.ligandDirections) {
    sx += dir.x;
    sy += dir.y;
    sz += dir.z;
  }

  const scaleCm = bondDipoleDebye * DEBYE_TO_COULOMB_METER;
  const totalDipole: Vec3 = { x: sx * scaleCm, y: sy * scaleCm, z: sz * scaleCm };
  const rawNorm = Math.hypot(sx, sy, sz);
  const magnitudeDebye = rawNorm < 1e-10 ? 0 : rawNorm * bondDipoleDebye;
  const magnitudeCoulombMeter = magnitudeDebye * DEBYE_TO_COULOMB_METER;

  return {
    totalDipole: magnitudeDebye === 0 ? { x: 0, y: 0, z: 0 } : totalDipole,
    magnitudeCoulombMeter,
    magnitudeDebye,
    isPolar: magnitudeDebye > EPSILON,
  };
}

// ============================================================================
// 2. LIAISONS MÉCANIQUES NORMALISÉES (NF EN ISO 3952) & CINÉMATIQUE 3D
// ============================================================================

export type MechanicalJointId =
  | 'encastrement'
  | 'pivot'
  | 'glissiere'
  | 'helicoidale'
  | 'pivot-glissant'
  | 'spherique-a-doigt'
  | 'spherique'
  | 'appui-plan'
  | 'sphere-cylindre'
  | 'cylindre-plan'
  | 'sphere-plan';

export interface DofMatrix {
  readonly tx: boolean;
  readonly ty: boolean;
  readonly tz: boolean;
  readonly rx: boolean;
  readonly ry: boolean;
  readonly rz: boolean;
}

export interface MechanicalJointSpec {
  readonly id: MechanicalJointId;
  readonly name: string;
  readonly nature: 'simple' | 'composee';
  /** Nombre de degrés de liberté indépendants (0 à 5) */
  readonly dof: number;
  /** Nombre de degrés de liaison (6 - dof) */
  readonly constraints: number;
  /** Vrai pour l'hélicoïdale (Tx et Rx couplées par le pas p) */
  readonly coupledDof: boolean;
  /** Invariant géométrique du repère local (O, x, y, z) */
  readonly referenceFrame: string;
  /** Matrice des mobilités dans (O, x, y, z) */
  readonly dofMatrix: DofMatrix;
}

export const MECHANICAL_JOINTS: Readonly<Record<MechanicalJointId, MechanicalJointSpec>> = {
  encastrement: {
    id: 'encastrement',
    name: 'Encastrement',
    nature: 'composee',
    dof: 0,
    constraints: 6,
    coupledDof: false,
    referenceFrame: 'Aucun invariant',
    dofMatrix: { tx: false, ty: false, tz: false, rx: false, ry: false, rz: false },
  },
  pivot: {
    id: 'pivot',
    name: 'Pivot',
    nature: 'composee',
    dof: 1,
    constraints: 5,
    coupledDof: false,
    referenceFrame: 'Axe (B, x)',
    dofMatrix: { tx: false, ty: false, tz: false, rx: true, ry: false, rz: false },
  },
  glissiere: {
    id: 'glissiere',
    name: 'Glissière',
    nature: 'composee',
    dof: 1,
    constraints: 5,
    coupledDof: false,
    referenceFrame: 'Direction x',
    dofMatrix: { tx: true, ty: false, tz: false, rx: false, ry: false, rz: false },
  },
  helicoidale: {
    id: 'helicoidale',
    name: 'Hélicoïdale',
    nature: 'composee',
    dof: 1,
    constraints: 5,
    coupledDof: true,
    referenceFrame: 'Axe (B, x)',
    dofMatrix: { tx: true, ty: false, tz: false, rx: true, ry: false, rz: false },
  },
  'pivot-glissant': {
    id: 'pivot-glissant',
    name: 'Pivot glissant',
    nature: 'simple',
    dof: 2,
    constraints: 4,
    coupledDof: false,
    referenceFrame: 'Axe (C, x)',
    dofMatrix: { tx: true, ty: false, tz: false, rx: true, ry: false, rz: false },
  },
  'spherique-a-doigt': {
    id: 'spherique-a-doigt',
    name: 'Sphérique à doigt',
    nature: 'composee',
    dof: 2,
    constraints: 4,
    coupledDof: false,
    referenceFrame: 'Centre O, Ry bloquée',
    dofMatrix: { tx: false, ty: false, tz: false, rx: true, ry: false, rz: true },
  },
  spherique: {
    id: 'spherique',
    name: 'Sphérique (rotule)',
    nature: 'simple',
    dof: 3,
    constraints: 3,
    coupledDof: false,
    referenceFrame: 'Centre O',
    dofMatrix: { tx: false, ty: false, tz: false, rx: true, ry: true, rz: true },
  },
  'appui-plan': {
    id: 'appui-plan',
    name: 'Appui plan',
    nature: 'simple',
    dof: 3,
    constraints: 3,
    coupledDof: false,
    referenceFrame: 'Normale x',
    dofMatrix: { tx: false, ty: true, tz: true, rx: true, ry: false, rz: false },
  },
  'sphere-cylindre': {
    id: 'sphere-cylindre',
    name: 'Sphère-cylindre (linéaire annulaire)',
    nature: 'simple',
    dof: 4,
    constraints: 2,
    coupledDof: false,
    referenceFrame: 'Centre B, direction x',
    dofMatrix: { tx: true, ty: false, tz: false, rx: true, ry: true, rz: true },
  },
  'cylindre-plan': {
    id: 'cylindre-plan',
    name: 'Cylindre-plan (linéaire rectiligne)',
    nature: 'simple',
    dof: 4,
    constraints: 2,
    coupledDof: false,
    referenceFrame: 'Axe (C, x), normale z',
    dofMatrix: { tx: true, ty: true, tz: false, rx: true, ry: false, rz: true },
  },
  'sphere-plan': {
    id: 'sphere-plan',
    name: 'Sphère-plan (ponctuelle)',
    nature: 'simple',
    dof: 5,
    constraints: 1,
    coupledDof: false,
    referenceFrame: 'Normale x',
    dofMatrix: { tx: false, ty: true, tz: true, rx: true, ry: true, rz: true },
  },
};

export const MECHANICAL_JOINT_IDS: readonly MechanicalJointId[] = [
  'encastrement',
  'pivot',
  'glissiere',
  'helicoidale',
  'pivot-glissant',
  'spherique-a-doigt',
  'spherique',
  'appui-plan',
  'sphere-cylindre',
  'cylindre-plan',
  'sphere-plan',
];

export interface JointMotionInput {
  /** Translations demandées (m) */
  readonly tx?: number;
  readonly ty?: number;
  readonly tz?: number;
  /** Rotations demandées (rad) */
  readonly rx?: number;
  readonly ry?: number;
  readonly rz?: number;
  /** Pas de l'hélice p en m (signé, défaut 0.01 m, utilisé uniquement pour 'helicoidale') */
  readonly pitchMeters?: number;
}

/** Matrice de rotation 3×3 en lignes [r00, r01, r02, r10, r11, r12, r20, r21, r22] */
export type Mat3 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface JointPose3D {
  readonly spec: MechanicalJointSpec;
  /** Translation effective après projection sur les DLL autorisés (m) */
  readonly translation: Vec3;
  /** Angles de rotation effectifs (rx, ry, rz) en rad après projection sur les DLL */
  readonly rotationAnglesRad: Vec3;
  /** Matrice de rotation 3×3 orthonormale R = Rz(rz)·Ry(ry)·Rx(rx) */
  readonly rotationMatrix: Mat3;
}

function buildRotationMatrixZYX(rx: number, ry: number, rz: number): Mat3 {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return [
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    -sy,
    cy * sx,
    cy * cx,
  ];
}

/**
 * Calcule la pose cinématique 3D admissible d'un solide S₂ par rapport à S₁ pour une liaison donnée.
 * Tout degré de liberté bloqué est strictement ramené à 0 ; pour l'hélicoïdale, tx = (p / 2π)·rx.
 */
export function evaluateJointPose(
  jointId: MechanicalJointId,
  input: JointMotionInput = {},
): JointPose3D {
  const spec = MECHANICAL_JOINTS[jointId];
  const m = spec.dofMatrix;

  const rawTx = input.tx ?? 0;
  const rawTy = input.ty ?? 0;
  const rawTz = input.tz ?? 0;
  const rawRx = input.rx ?? 0;
  const rawRy = input.ry ?? 0;
  const rawRz = input.rz ?? 0;
  const pitch = input.pitchMeters ?? 0.01;

  assertFinite('tx', rawTx);
  assertFinite('ty', rawTy);
  assertFinite('tz', rawTz);
  assertFinite('rx', rawRx);
  assertFinite('ry', rawRy);
  assertFinite('rz', rawRz);
  assertFinite('pitchMeters', pitch);

  const rx = m.rx ? rawRx : 0;
  const ry = m.ry ? rawRy : 0;
  const rz = m.rz ? rawRz : 0;

  let tx = m.tx ? rawTx : 0;
  if (jointId === 'helicoidale') {
    tx = (pitch / (2 * Math.PI)) * rx;
  }
  const ty = m.ty ? rawTy : 0;
  const tz = m.tz ? rawTz : 0;

  return {
    spec,
    translation: { x: tx, y: ty, z: tz },
    rotationAnglesRad: { x: rx, y: ry, z: rz },
    rotationMatrix: buildRotationMatrixZYX(rx, ry, rz),
  };
}

/**
 * Transforme un point local P du solide mobile S₂ vers le repère fixe S₁ : P' = R·P + T.
 */
export function transformPointByJointPose(point: Vec3, pose: JointPose3D): Vec3 {
  const r = pose.rotationMatrix;
  const t = pose.translation;
  return {
    x: r[0] * point.x + r[1] * point.y + r[2] * point.z + t.x,
    y: r[3] * point.x + r[4] * point.y + r[5] * point.z + t.y,
    z: r[6] * point.x + r[7] * point.y + r[8] * point.z + t.z,
  };
}

export interface CyclomaticAnalysis {
  /** Nombre cyclomatique μ = n_L - n_P + 1 */
  readonly cyclomaticNumber: number;
  /** Type de chaîne cinématique */
  readonly chainType: 'ouverte' | 'fermee';
}

/**
 * Calcule le nombre cyclomatique μ = n_L - n_P + 1 d'un graphe des liaisons connexe.
 * Domaine de validité : n_P >= 1, n_L >= n_P - 1 (graphe connexe).
 */
export function computeCyclomaticNumber(
  jointCount: number,
  cecCount: number,
): CyclomaticAnalysis {
  if (!Number.isInteger(cecCount) || cecCount < 1) {
    throw new RangeError(`cecCount doit être un entier >= 1 (reçu ${cecCount}).`);
  }
  if (!Number.isInteger(jointCount) || jointCount < cecCount - 1) {
    throw new RangeError(
      `jointCount (${jointCount}) doit être un entier >= cecCount - 1 (${cecCount - 1}) pour un graphe connexe.`,
    );
  }
  const cyclomaticNumber = jointCount - cecCount + 1;
  return {
    cyclomaticNumber,
    chainType: cyclomaticNumber === 0 ? 'ouverte' : 'fermee',
  };
}
