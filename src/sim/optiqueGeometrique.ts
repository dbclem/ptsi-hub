/**
 * Module de calcul pur et déterministe pour l'optique géométrique (Physique — Optique 1 & 2) :
 * 1. Lois de Snell-Descartes sur un dioptre plan (réflexion, réfraction, réflexion totale)
 * 2. Lentille mince dans les conditions de Gauss (Descartes, Newton, grandissement, 3 rayons)
 * 3. Doublet de lentilles minces et lunette astronomique afocale
 *
 * Toutes les grandeurs sont exprimées en unités du Système International (SI) :
 * - Longueurs, distances algébriques, distances focales : m
 * - Vergence : δ (m⁻¹)
 * - Angles : rad (avec helpers / champs en degrés pour l'affichage)
 * - Indices optiques n₁, n₂ et grandissement γ / grossissement G : sans unité
 *
 * Zéro dépendance DOM/UI.
 */

import type { ParamBound } from './cinematique3d';

const EPSILON = 1e-12;
const RAD_TO_DEG = 180 / Math.PI;

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

function assertFinite(name: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} doit être un nombre fini.`);
  }
}

function assertInRange(name: string, value: number, min: number, max: number): void {
  assertFinite(name, value);
  if (value < min || value > max) {
    throw new RangeError(`${name} doit être compris dans [${min}, ${max}] (reçu ${value}).`);
  }
}

// ============================================================================
// 1. DIOPTRE PLAN — LOIS DE SNELL-DESCARTES
// ============================================================================

export interface SnellDescartesParams {
  /** Indice optique du milieu incident n₁ (sans unité, domaine : [1, 4]) */
  readonly n1: number;
  /** Indice optique du milieu transmis n₂ (sans unité, domaine : [1, 4]) */
  readonly n2: number;
  /** Angle d'incidence orienté θ_i par rapport à la normale en rad (domaine : [-π/2, π/2]) */
  readonly incidentAngleRad: number;
}

export const SNELL_PARAM_BOUNDS: Readonly<Record<keyof SnellDescartesParams, ParamBound>> = {
  n1: { min: 1.0, max: 4.0, step: 0.01, unit: '' },
  n2: { min: 1.0, max: 4.0, step: 0.01, unit: '' },
  incidentAngleRad: { min: -Math.PI / 2, max: Math.PI / 2, step: 0.01, unit: 'rad' },
};

export const DEFAULT_SNELL_PARAMS: SnellDescartesParams = {
  n1: 1.0,
  n2: 1.5,
  incidentAngleRad: Math.PI / 6, // 30°
};

export interface SnellDescartesResult {
  /** Angle incident θ_i (rad) */
  readonly incidentAngleRad: number;
  /** Angle incident θ_i (°) */
  readonly incidentAngleDeg: number;
  /** Angle réfléchi orienté θ_r = -θ_i (rad) */
  readonly reflectedAngleRad: number;
  /** Angle réfléchi orienté θ_r (°) */
  readonly reflectedAngleDeg: number;
  /** Angle limite de réflexion totale θ_lim = arcsin(n₂/n₁) en rad (null si n₂ >= n₁) */
  readonly criticalAngleRad: number | null;
  /** Angle limite en degrés (null si n₂ >= n₁) */
  readonly criticalAngleDeg: number | null;
  /** Vrai ssi n₂ < n₁ et |θ_i| > θ_lim (aucun rayon réfracté) */
  readonly isTotalInternalReflection: boolean;
  /** Angle réfracté r en rad (null si réflexion totale) */
  readonly refractedAngleRad: number | null;
  /** Angle réfracté r en degrés (null si réflexion totale) */
  readonly refractedAngleDeg: number | null;
  /** Approximation paraxiale (Gauss) r ≈ (n₁/n₂)·θ_i en rad (null si réflexion totale) */
  readonly paraxialRefractedAngleRad: number | null;
  /** Vecteur unitaire de propagation du rayon incident (vers le dioptre y = 0 depuis y > 0) */
  readonly incidentDirection: Vec2;
  /** Vecteur unitaire de propagation du rayon réfléchi (depuis le dioptre vers y > 0) */
  readonly reflectedDirection: Vec2;
  /** Vecteur unitaire de propagation du rayon réfracté (depuis le dioptre vers y < 0, null si réflexion totale) */
  readonly refractedDirection: Vec2 | null;
}

export function validateSnellParams(params: SnellDescartesParams): void {
  assertInRange('n1', params.n1, SNELL_PARAM_BOUNDS.n1.min, SNELL_PARAM_BOUNDS.n1.max);
  assertInRange('n2', params.n2, SNELL_PARAM_BOUNDS.n2.min, SNELL_PARAM_BOUNDS.n2.max);
  assertInRange(
    'incidentAngleRad',
    params.incidentAngleRad,
    SNELL_PARAM_BOUNDS.incidentAngleRad.min,
    SNELL_PARAM_BOUNDS.incidentAngleRad.max,
  );
}

/**
 * Évalue les lois de Snell-Descartes sur un dioptre plan horizontal (y = 0, normale selon y).
 *
 * Cas limites :
 * - Incidence normale θ_i = 0 : θ_r = 0, r = 0 (non dévié).
 * - Milieux identiques n₁ = n₂ : r = θ_i (non dévié), pas de réflexion totale.
 * - n₂ < n₁ et |θ_i| = θ_lim : réfraction rasante |r| = π/2.
 * - n₂ < n₁ et |θ_i| > θ_lim : réflexion totale (refractedAngleRad = null).
 */
export function evaluateSnellDescartes(params: SnellDescartesParams): SnellDescartesResult {
  validateSnellParams(params);
  const { n1, n2, incidentAngleRad } = params;

  const reflectedAngleRad = -incidentAngleRad;
  const criticalAngleRad = n2 < n1 ? Math.asin(n2 / n1) : null;

  const sinIncident = Math.sin(incidentAngleRad);
  const sinRefracted = (n1 / n2) * sinIncident;

  // Rayon incident arrivant depuis y > 0 vers I(0, 0) : dx = sin(θ_i), dy = -cos(θ_i)
  const incidentDirection: Vec2 = {
    x: sinIncident,
    y: -Math.cos(incidentAngleRad),
  };
  // Rayon réfléchi repartant vers y > 0 : dx = sin(θ_i), dy = +cos(θ_i)
  const reflectedDirection: Vec2 = {
    x: sinIncident,
    y: Math.cos(incidentAngleRad),
  };

  if (Math.abs(sinRefracted) > 1 + EPSILON) {
    return {
      incidentAngleRad,
      incidentAngleDeg: incidentAngleRad * RAD_TO_DEG,
      reflectedAngleRad,
      reflectedAngleDeg: reflectedAngleRad * RAD_TO_DEG,
      criticalAngleRad,
      criticalAngleDeg: criticalAngleRad === null ? null : criticalAngleRad * RAD_TO_DEG,
      isTotalInternalReflection: true,
      refractedAngleRad: null,
      refractedAngleDeg: null,
      paraxialRefractedAngleRad: null,
      incidentDirection,
      reflectedDirection,
      refractedDirection: null,
    };
  }

  const clampedSin = Math.max(-1, Math.min(1, sinRefracted));
  const refractedAngleRad = Math.asin(clampedSin);
  const refractedDirection: Vec2 = {
    x: Math.sin(refractedAngleRad),
    y: -Math.cos(refractedAngleRad),
  };

  return {
    incidentAngleRad,
    incidentAngleDeg: incidentAngleRad * RAD_TO_DEG,
    reflectedAngleRad,
    reflectedAngleDeg: reflectedAngleRad * RAD_TO_DEG,
    criticalAngleRad,
    criticalAngleDeg: criticalAngleRad === null ? null : criticalAngleRad * RAD_TO_DEG,
    isTotalInternalReflection: false,
    refractedAngleRad,
    refractedAngleDeg: refractedAngleRad * RAD_TO_DEG,
    paraxialRefractedAngleRad: (n1 / n2) * incidentAngleRad,
    incidentDirection,
    reflectedDirection,
    refractedDirection,
  };
}

// ============================================================================
// 2. LENTILLE MINCE (CONDITIONS DE GAUSS)
// ============================================================================

export type LensType = 'convergente' | 'divergente';
export type OpticalNature = 'reel' | 'virtuel' | 'infini' | 'sur-centre';
export type ImageOrientation = 'droite' | 'renversee' | 'indefinie';

export interface ThinLensParams {
  /** Distance focale image f' = OF' en m (non nulle, domaine : [-2, 2] \ {0}) */
  readonly focalLength: number;
  /** Position algébrique de l'objet OA en m (< 0 pour objet réel, domaine : [-10, 10]) */
  readonly objectPosition: number;
  /** Hauteur algébrique de l'objet AB en m (domaine : [-1, 1]) */
  readonly objectHeight: number;
}

export const THIN_LENS_PARAM_BOUNDS: Readonly<Record<keyof ThinLensParams, ParamBound>> = {
  focalLength: { min: -2.0, max: 2.0, step: 0.05, unit: 'm' },
  objectPosition: { min: -10.0, max: 10.0, step: 0.05, unit: 'm' },
  objectHeight: { min: -1.0, max: 1.0, step: 0.01, unit: 'm' },
};

export const DEFAULT_THIN_LENS_PARAMS: ThinLensParams = {
  focalLength: 0.2,
  objectPosition: -0.35,
  objectHeight: 0.05,
};

export interface RayPolyline {
  /** Identifiant du rayon particulier */
  readonly kind: 'parallel-to-Fprime' | 'through-O' | 'through-F-to-parallel';
  /** Points du rayon lumineux réel (m) */
  readonly realPath: readonly Vec2[];
  /** Points de prolongement virtuel éventuel (pointillés) (m) */
  readonly virtualExtension: readonly Vec2[];
}

export interface ThinLensResult {
  readonly lensType: LensType;
  /** Distance focale f' (m) */
  readonly focalLength: number;
  /** Vergence V = 1/f' (δ = m⁻¹) */
  readonly vergence: number;
  /** Position algébrique foyer objet OF = -f' (m) */
  readonly focalObjectPosition: number;
  /** Position algébrique foyer image OF' = f' (m) */
  readonly focalImagePosition: number;
  readonly objectNature: OpticalNature;
  /** Vrai si A est confondu avec F (image à l'infini) */
  readonly imageAtInfinity: boolean;
  /** Position algébrique de l'image OA' en m (Infinity si image à l'infini) */
  readonly imagePosition: number;
  /** Grandissement transversal γ = A'B'/AB = OA'/OA (Infinity si image à l'infini) */
  readonly magnification: number;
  /** Hauteur algébrique de l'image A'B' en m (Infinity ou NaN si image à l'infini) */
  readonly imageHeight: number;
  readonly imageNature: OpticalNature;
  readonly imageOrientation: ImageOrientation;
  /** Position de l'objet par rapport au foyer objet FA = OA + f' (m) */
  readonly newtonFA: number;
  /** Position de l'image par rapport au foyer image F'A' = OA' - f' (m) */
  readonly newtonFpAp: number;
  /** Tracé géométrique des 3 rayons particuliers (prêt pour rendu 2D) */
  readonly rays: readonly RayPolyline[];
}

export function validateThinLensParams(params: ThinLensParams): void {
  assertInRange(
    'focalLength',
    params.focalLength,
    THIN_LENS_PARAM_BOUNDS.focalLength.min,
    THIN_LENS_PARAM_BOUNDS.focalLength.max,
  );
  if (Math.abs(params.focalLength) < 1e-6) {
    throw new RangeError('focalLength doit être non nulle (|f\'| >= 1e-6 m).');
  }
  assertInRange(
    'objectPosition',
    params.objectPosition,
    THIN_LENS_PARAM_BOUNDS.objectPosition.min,
    THIN_LENS_PARAM_BOUNDS.objectPosition.max,
  );
  assertInRange(
    'objectHeight',
    params.objectHeight,
    THIN_LENS_PARAM_BOUNDS.objectHeight.min,
    THIN_LENS_PARAM_BOUNDS.objectHeight.max,
  );
}

/**
 * Évalue la conjugaison d'une lentille mince dans les conditions de Gauss :
 * - Relation de Descartes : 1/OA' - 1/OA = 1/f'
 * - Relation de Newton : FA · F'A' = -f'²
 * - Grandissement : γ = OA' / OA = A'B' / AB
 *
 * Cas limites :
 * - OA = 0 (objet sur la lentille) : OA' = 0, γ = 1, A'B' = AB.
 * - OA = -f' (objet au plan focal objet F) : image à l'infini (OA' = +Infinity, γ = +Infinity).
 */
export function evaluateThinLens(params: ThinLensParams): ThinLensResult {
  validateThinLensParams(params);
  const { focalLength: fPrime, objectPosition: oa, objectHeight: ab } = params;

  const lensType: LensType = fPrime > 0 ? 'convergente' : 'divergente';
  const vergence = 1 / fPrime;
  const focalObjectPosition = -fPrime;
  const focalImagePosition = fPrime;

  const objectNature: OpticalNature =
    Math.abs(oa) < EPSILON ? 'sur-centre' : oa < 0 ? 'reel' : 'virtuel';
  const newtonFA = oa + fPrime;

  // Cas limite 1 : objet au centre optique O (OA = 0)
  if (Math.abs(oa) < EPSILON) {
    return {
      lensType,
      focalLength: fPrime,
      vergence,
      focalObjectPosition,
      focalImagePosition,
      objectNature: 'sur-centre',
      imageAtInfinity: false,
      imagePosition: 0,
      magnification: 1,
      imageHeight: ab,
      imageNature: 'sur-centre',
      imageOrientation: 'droite',
      newtonFA,
      newtonFpAp: -fPrime,
      rays: [],
    };
  }

  // Cas limite 2 : objet dans le plan focal objet (OA = -f')
  if (Math.abs(newtonFA) < EPSILON) {
    const xOut = Math.max(Math.abs(fPrime) * 2.5, Math.abs(oa) * 1.5);
    const slope = -ab / fPrime; // pente du faisceau émergent parallèle au rayon par O
    const rays: RayPolyline[] = [
      {
        kind: 'parallel-to-Fprime',
        realPath: [
          { x: oa, y: ab },
          { x: 0, y: ab },
          { x: xOut, y: ab + slope * xOut },
        ],
        virtualExtension: [],
      },
      {
        kind: 'through-O',
        realPath: [
          { x: oa, y: ab },
          { x: 0, y: 0 },
          { x: xOut, y: slope * xOut },
        ],
        virtualExtension: [],
      },
    ];

    return {
      lensType,
      focalLength: fPrime,
      vergence,
      focalObjectPosition,
      focalImagePosition,
      objectNature,
      imageAtInfinity: true,
      imagePosition: Infinity,
      magnification: Infinity,
      imageHeight: ab === 0 ? 0 : Math.sign(ab) * Infinity,
      imageNature: 'infini',
      imageOrientation: 'indefinie',
      newtonFA: 0,
      newtonFpAp: Infinity,
      rays,
    };
  }

  // Formule de Descartes : 1/OA' = 1/f' + 1/OA = (OA + f') / (f' · OA)
  const oaPrime = (fPrime * oa) / newtonFA;
  const magnification = oaPrime / oa;
  const imageHeight = magnification * ab;
  const imageNature: OpticalNature =
    Math.abs(oaPrime) < EPSILON ? 'sur-centre' : oaPrime > 0 ? 'reel' : 'virtuel';
  const imageOrientation: ImageOrientation =
    magnification > 0 ? 'droite' : magnification < 0 ? 'renversee' : 'indefinie';
  const newtonFpAp = oaPrime - fPrime;

  // Construction des 3 rayons particuliers (pour objet réel ou virtuel)
  const xEnd = Math.max(Math.abs(fPrime) * 2.5, Math.abs(oaPrime) * 1.2, 0.5);
  // Rayon 1 : incident // axe (y = ab), frappe la lentille en I(0, ab), passe par F'(f', 0)
  const slope1 = -ab / fPrime;
  const ray1Real: Vec2[] =
    oa < 0
      ? [
          { x: oa, y: ab },
          { x: 0, y: ab },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: ab + slope1 * (oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd) },
        ]
      : [
          { x: -xEnd, y: ab },
          { x: 0, y: ab },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: ab + slope1 * (oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd) },
        ];
  const ray1Virtual: Vec2[] =
    oaPrime < 0
      ? [
          { x: 0, y: ab },
          { x: oaPrime, y: imageHeight },
        ]
      : [];

  // Rayon 2 : passe par O(0, 0), non dévié (pente ab / oa)
  const slope2 = ab / oa;
  const ray2Real: Vec2[] =
    oa < 0
      ? [
          { x: oa, y: ab },
          { x: 0, y: 0 },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: slope2 * (oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd) },
        ]
      : [
          { x: -xEnd, y: -slope2 * xEnd },
          { x: 0, y: 0 },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: slope2 * (oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd) },
        ];
  const ray2Virtual: Vec2[] =
    oaPrime < 0
      ? [
          { x: 0, y: 0 },
          { x: oaPrime, y: imageHeight },
        ]
      : [];

  // Rayon 3 : passe par F(-f', 0), frappe la lentille en H(0, imageHeight), émerge // axe
  const ray3Real: Vec2[] =
    oa < 0
      ? [
          { x: oa, y: ab },
          { x: 0, y: imageHeight },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: imageHeight },
        ]
      : [
          { x: -xEnd, y: imageHeight + ((ab - imageHeight) / oa) * -xEnd },
          { x: 0, y: imageHeight },
          { x: oaPrime > 0 ? Math.max(xEnd, oaPrime) : xEnd, y: imageHeight },
        ];
  const ray3Virtual: Vec2[] =
    oaPrime < 0
      ? [
          { x: 0, y: imageHeight },
          { x: oaPrime, y: imageHeight },
        ]
      : [];

  return {
    lensType,
    focalLength: fPrime,
    vergence,
    focalObjectPosition,
    focalImagePosition,
    objectNature,
    imageAtInfinity: false,
    imagePosition: oaPrime,
    magnification,
    imageHeight,
    imageNature,
    imageOrientation,
    newtonFA,
    newtonFpAp,
    rays: [
      { kind: 'parallel-to-Fprime', realPath: ray1Real, virtualExtension: ray1Virtual },
      { kind: 'through-O', realPath: ray2Real, virtualExtension: ray2Virtual },
      { kind: 'through-F-to-parallel', realPath: ray3Real, virtualExtension: ray3Virtual },
    ],
  };
}

// ============================================================================
// 3. DOUBLET DE LENTILLES MINCES & LUNETTE AFOCALE
// ============================================================================

export interface LensDoubletParams {
  /** Focale de la 1re lentille L₁ (m, non nulle) */
  readonly f1: number;
  /** Focale de la 2e lentille L₂ (m, non nulle) */
  readonly f2: number;
  /** Distance entre les deux lentilles e = O₁O₂ > 0 (m, domaine : (0, 10]) */
  readonly separation: number;
  /** Position de l'objet par rapport à L₁ : O₁A (m) */
  readonly objectPosition: number;
  /** Hauteur algébrique de l'objet AB (m) */
  readonly objectHeight: number;
}

export interface LensDoubletResult {
  /** Résultat de la 1re lentille L₁ (image intermédiaire A_i dans le repère de O₁) */
  readonly firstLens: ThinLensResult;
  /** Position de l'objet intermédiaire dans le repère de O₂ : O₂A_i = O₁A_i - e (m) */
  readonly intermediateObjectForL2: number;
  /** Résultat de la 2e lentille L₂ (image finale A' dans le repère de O₂) */
  readonly secondLens: ThinLensResult;
  /** Grandissement transversal total γ = γ₁ · γ₂ (null si image finale ou intermédiaire à l'infini) */
  readonly totalMagnification: number | null;
  /** Vrai si le doublet est afocal : |e - (f'₁ + f'₂)| < 1e-6 m */
  readonly isAfocal: boolean;
  /** Grossissement angulaire afocal G = -f'₁ / f'₂ (null si non afocal) */
  readonly afocalAngularMagnification: number | null;
}

/**
 * Évalue un doublet de deux lentilles minces coaxiales séparées de e = O₁O₂.
 */
export function evaluateLensDoublet(params: LensDoubletParams): LensDoubletResult {
  assertFinite('separation', params.separation);
  if (params.separation <= 0 || params.separation > 10) {
    throw new RangeError(`separation doit être compris dans (0, 10] (reçu ${params.separation}).`);
  }

  const firstLens = evaluateThinLens({
    focalLength: params.f1,
    objectPosition: params.objectPosition,
    objectHeight: params.objectHeight,
  });

  const isAfocal = Math.abs(params.separation - (params.f1 + params.f2)) < 1e-6;
  const afocalAngularMagnification = isAfocal ? -params.f1 / params.f2 : null;

  if (firstLens.imageAtInfinity) {
    // Objet intermédiaire à l'infini pour L₂ : l'image finale se forme en F'₂ (O₂A' = f'₂)
    const fakeL2: ThinLensResult = {
      lensType: params.f2 > 0 ? 'convergente' : 'divergente',
      focalLength: params.f2,
      vergence: 1 / params.f2,
      focalObjectPosition: -params.f2,
      focalImagePosition: params.f2,
      objectNature: 'infini',
      imageAtInfinity: false,
      imagePosition: params.f2,
      magnification: 0,
      imageHeight: 0,
      imageNature: params.f2 > 0 ? 'reel' : 'virtuel',
      imageOrientation: 'indefinie',
      newtonFA: Infinity,
      newtonFpAp: 0,
      rays: [],
    };
    return {
      firstLens,
      intermediateObjectForL2: Infinity,
      secondLens: fakeL2,
      totalMagnification: null,
      isAfocal,
      afocalAngularMagnification,
    };
  }

  const intermediateObjectForL2 = firstLens.imagePosition - params.separation;
  const secondLens = evaluateThinLens({
    focalLength: params.f2,
    objectPosition: intermediateObjectForL2,
    objectHeight: firstLens.imageHeight,
  });

  const totalMagnification = secondLens.imageAtInfinity
    ? null
    : firstLens.magnification * secondLens.magnification;

  return {
    firstLens,
    intermediateObjectForL2,
    secondLens,
    totalMagnification,
    isAfocal,
    afocalAngularMagnification,
  };
}
