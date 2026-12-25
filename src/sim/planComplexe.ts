/**
 * Module de calcul pur et déterministe pour le plan complexe et les transformations
 * géométriques (Maths — Chapitre 09 : Nombres complexes et géométrie).
 *
 * Conventions et unités :
 * - Repère orthonormé direct (O ; u, v) sans unité physique imposée (coordonnées cartésiennes).
 * - Angles orientés et arguments principaux : rad dans ]-π, π] (conversion degrés fournie).
 * - Zéro dépendance DOM/UI.
 */

const EPSILON = 1e-10;
const RAD_TO_DEG = 180 / Math.PI;

export interface Complex {
  /** Partie réelle Re(z) */
  readonly re: number;
  /** Partie imaginaire Im(z) */
  readonly im: number;
}

export interface PolarComplex {
  /** Module r = |z| >= 0 */
  readonly modulus: number;
  /** Argument principal θ ∈ ]-π, π] en rad (null si z = 0) */
  readonly argumentRad: number | null;
  /** Argument principal en degrés (null si z = 0) */
  readonly argumentDeg: number | null;
}

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} doit être un nombre fini.`);
  }
}

function assertComplexFinite(name: string, z: Complex): void {
  assertFinite(`${name}.re`, z.re);
  assertFinite(`${name}.im`, z.im);
}

/**
 * Normalise un angle en radians dans ]-π, π].
 */
export function normalizeAngleRad(angleRad: number): number {
  assertFinite('angleRad', angleRad);
  let a = ((angleRad + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  if (a <= -Math.PI + 1e-15) {
    a = Math.PI;
  }
  return a;
}

export function complexAdd(a: Complex, b: Complex): Complex {
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);
  return { re: a.re + b.re, im: a.im + b.im };
}

export function complexSub(a: Complex, b: Complex): Complex {
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);
  return { re: a.re - b.re, im: a.im - b.im };
}

export function complexMul(a: Complex, b: Complex): Complex {
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function complexDiv(a: Complex, b: Complex): Complex {
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) {
    throw new RangeError('Division par le complexe nul interdite.');
  }
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function complexConj(z: Complex): Complex {
  assertComplexFinite('z', z);
  return { re: z.re, im: -z.im };
}

export function complexAbs(z: Complex): number {
  assertComplexFinite('z', z);
  return Math.hypot(z.re, z.im);
}

/**
 * Retourne l'argument principal de z dans ]-π, π] (rad), ou null si z = 0.
 */
export function complexArg(z: Complex): number | null {
  assertComplexFinite('z', z);
  if (z.re === 0 && z.im === 0) {
    return null;
  }
  let arg = Math.atan2(z.im, z.re);
  if (arg <= -Math.PI) {
    arg = Math.PI;
  }
  return arg;
}

export function complexFromPolar(modulus: number, angleRad: number): Complex {
  assertFinite('modulus', modulus);
  assertFinite('angleRad', angleRad);
  if (modulus < 0) {
    throw new RangeError(`modulus doit être >= 0 (reçu ${modulus}).`);
  }
  return {
    re: modulus * Math.cos(angleRad),
    im: modulus * Math.sin(angleRad),
  };
}

export function toPolar(z: Complex): PolarComplex {
  const modulus = complexAbs(z);
  const argumentRad = complexArg(z);
  return {
    modulus,
    argumentRad,
    argumentDeg: argumentRad === null ? null : argumentRad * RAD_TO_DEG,
  };
}

// ============================================================================
// TRANSFORMATIONS AFFINES DU PLAN : z' = a·z + b (a ∈ C*, b ∈ C)
// ============================================================================

export type AffineTransformKind =
  | 'identite'
  | 'translation'
  | 'homothetie'
  | 'rotation'
  | 'similitude-directe';

export interface AffineTransformClassification {
  readonly kind: AffineTransformKind;
  /** Coefficient multiplicatif a ∈ C* */
  readonly a: Complex;
  /** Terme constant b ∈ C */
  readonly b: Complex;
  /** Centre (point invariant unique) ω = b / (1 - a), null si a = 1 */
  readonly center: Complex | null;
  /** Vecteur de translation b (si translation ou identité), null sinon */
  readonly translationVector: Complex | null;
  /** Rapport k = |a| (signé pour une homothétie : k = Re(a)) */
  readonly ratio: number;
  /** Angle de rotation θ = arg(a) ∈ ]-π, π] en rad (0 pour translation/identité) */
  readonly angleRad: number;
  /** Angle de rotation en degrés */
  readonly angleDeg: number;
}

/**
 * Classifie la bijection affine z' = a·z + b (lève RangeError si a = 0).
 */
export function classifyAffineTransform(a: Complex, b: Complex): AffineTransformClassification {
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);

  const modA = complexAbs(a);
  if (modA < EPSILON) {
    throw new RangeError('a doit être non nul pour définir une transformation bijective.');
  }

  // Cas a = 1 : identité ou translation
  if (Math.hypot(a.re - 1, a.im) < EPSILON) {
    const isIdentity = complexAbs(b) < EPSILON;
    return {
      kind: isIdentity ? 'identite' : 'translation',
      a,
      b,
      center: null,
      translationVector: b,
      ratio: 1,
      angleRad: 0,
      angleDeg: 0,
    };
  }

  const oneMinusA: Complex = { re: 1 - a.re, im: -a.im };
  const center = complexDiv(b, oneMinusA);
  const angleRad = complexArg(a) ?? 0;

  // Cas a ∈ R* \ {1} : homothétie de rapport signé k = Re(a)
  if (Math.abs(a.im) < EPSILON) {
    return {
      kind: 'homothetie',
      a,
      b,
      center,
      translationVector: null,
      ratio: a.re,
      angleRad: a.re < 0 ? Math.PI : 0,
      angleDeg: a.re < 0 ? 180 : 0,
    };
  }

  // Cas |a| = 1, a ≠ 1 : rotation d'angle arg(a)
  if (Math.abs(modA - 1) < EPSILON) {
    return {
      kind: 'rotation',
      a,
      b,
      center,
      translationVector: null,
      ratio: 1,
      angleRad,
      angleDeg: angleRad * RAD_TO_DEG,
    };
  }

  return {
    kind: 'similitude-directe',
    a,
    b,
    center,
    translationVector: null,
    ratio: modA,
    angleRad,
    angleDeg: angleRad * RAD_TO_DEG,
  };
}

export function applyAffineTransform(z: Complex, a: Complex, b: Complex): Complex {
  assertComplexFinite('z', z);
  assertComplexFinite('a', a);
  assertComplexFinite('b', b);
  return complexAdd(complexMul(a, z), b);
}

export function applyTranslation(z: Complex, vector: Complex): Complex {
  return complexAdd(z, vector);
}

export function applyHomothety(z: Complex, center: Complex, ratio: number): Complex {
  assertComplexFinite('z', z);
  assertComplexFinite('center', center);
  assertFinite('ratio', ratio);
  if (Math.abs(ratio) < EPSILON) {
    throw new RangeError('Le rapport d\'homothétie k doit être non nul.');
  }
  return {
    re: center.re + ratio * (z.re - center.re),
    im: center.im + ratio * (z.im - center.im),
  };
}

export function applyRotation(z: Complex, center: Complex, angleRad: number): Complex {
  assertComplexFinite('z', z);
  assertComplexFinite('center', center);
  assertFinite('angleRad', angleRad);
  const rot = complexFromPolar(1, angleRad);
  return complexAdd(center, complexMul(rot, complexSub(z, center)));
}

export function applyTransformToPoints(
  points: readonly Complex[],
  a: Complex,
  b: Complex,
): Complex[] {
  return points.map((p) => applyAffineTransform(p, a, b));
}

// ============================================================================
// RACINES n-IÈMES DE L'UNITÉ & RELATIONS GÉOMÉTRIQUES
// ============================================================================

export interface RootsOfUnityResult {
  /** Ordre n >= 1 */
  readonly n: number;
  /** Racines z_k = e^{i·2kπ/n} pour k = 0..n-1 */
  readonly roots: readonly Complex[];
  /** Longueur d'un côté 2·sin(π/n) (0 si n = 1) */
  readonly sideLength: number;
  /** Périmètre du polygone régulier (0 si n < 3) */
  readonly perimeter: number;
  /** Aire du polygone régulier (n/2)·sin(2π/n) (0 si n < 3) */
  readonly area: number;
}

/**
 * Calcule les racines n-ièmes de l'unité U_n (entier n dans [1, 64]).
 */
export function computeRootsOfUnity(n: number): RootsOfUnityResult {
  if (!Number.isInteger(n) || n < 1 || n > 64) {
    throw new RangeError(`n doit être un entier compris dans [1, 64] (reçu ${n}).`);
  }

  const roots: Complex[] = new Array(n);
  for (let k = 0; k < n; k += 1) {
    const theta = (2 * Math.PI * k) / n;
    roots[k] = { re: Math.cos(theta), im: Math.sin(theta) };
  }

  const sideLength = n === 1 ? 0 : 2 * Math.sin(Math.PI / n);
  const perimeter = n < 3 ? 0 : n * sideLength;
  const area = n < 3 ? 0 : 0.5 * n * Math.sin((2 * Math.PI) / n);

  return { n, roots, sideLength, perimeter, area };
}

export interface PointRelationAnalysis {
  /** Distance AB = |z_B - z_A| */
  readonly distanceAB: number;
  /** Distance AC = |z_C - z_A| */
  readonly distanceAC: number;
  /** Distance BC = |z_C - z_B| */
  readonly distanceBC: number;
  /** Quotient q = (z_C - z_A) / (z_B - z_A) (null si A = B) */
  readonly quotient: Complex | null;
  /** Angle orienté (AB, AC) = arg(q) ∈ ]-π, π] en rad (null si A = B ou A = C) */
  readonly angleRad: number | null;
  /** Angle orienté en degrés (null si indéfini) */
  readonly angleDeg: number | null;
  /** Vrai ssi A, B, C sont alignés (Im(q) = 0) */
  readonly isCollinear: boolean;
  /** Vrai ssi (AB) ⊥ (AC) (q ∈ i·R*) */
  readonly isPerpendicular: boolean;
}

/**
 * Analyse la configuration géométrique de trois points A(z_A), B(z_B), C(z_C).
 */
export function analyzePointRelation(
  zA: Complex,
  zB: Complex,
  zC: Complex,
): PointRelationAnalysis {
  assertComplexFinite('zA', zA);
  assertComplexFinite('zB', zB);
  assertComplexFinite('zC', zC);

  const ab = complexSub(zB, zA);
  const ac = complexSub(zC, zA);
  const bc = complexSub(zC, zB);

  const distanceAB = complexAbs(ab);
  const distanceAC = complexAbs(ac);
  const distanceBC = complexAbs(bc);

  if (distanceAB < EPSILON) {
    return {
      distanceAB,
      distanceAC,
      distanceBC,
      quotient: null,
      angleRad: null,
      angleDeg: null,
      isCollinear: true,
      isPerpendicular: false,
    };
  }

  const quotient = complexDiv(ac, ab);
  const angleRad = distanceAC < EPSILON ? null : complexArg(quotient);
  const isCollinear = Math.abs(quotient.im) < EPSILON;
  const isPerpendicular = distanceAC >= EPSILON && Math.abs(quotient.re) < EPSILON;

  return {
    distanceAB,
    distanceAC,
    distanceBC,
    quotient,
    angleRad,
    angleDeg: angleRad === null ? null : angleRad * RAD_TO_DEG,
    isCollinear,
    isPerpendicular,
  };
}

/**
 * Échantillonne un cercle |z - ω| = r sur [0, 2π] (premier et dernier points égaux pour fermer le tracé).
 */
export function sampleComplexCircle(
  center: Complex,
  radius: number,
  sampleCount = 120,
): Complex[] {
  assertComplexFinite('center', center);
  assertFinite('radius', radius);
  if (radius <= 0) {
    throw new RangeError(`radius doit être > 0 (reçu ${radius}).`);
  }
  if (!Number.isInteger(sampleCount) || sampleCount < 3) {
    throw new RangeError(`sampleCount doit être un entier >= 3 (reçu ${sampleCount}).`);
  }

  const pts: Complex[] = new Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    const theta = (2 * Math.PI * i) / (sampleCount - 1);
    pts[i] = {
      re: center.re + radius * Math.cos(theta),
      im: center.im + radius * Math.sin(theta),
    };
  }
  return pts;
}
