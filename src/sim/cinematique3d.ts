/**
 * Module de calcul pur et déterministe pour la cinématique 3D du point matériel
 * (mouvement hélicoïdal uniforme en repère cartésien orthonormé direct).
 *
 * Toutes les grandeurs sont exprimées en unités du Système International (SI) :
 * - Longueurs / position : m
 * - Temps / durée : s
 * - Pulsation : rad·s⁻¹
 * - Vitesse : m·s⁻¹
 * - Accélération : m·s⁻²
 *
 * Zéro dépendance DOM/UI.
 */

export interface Vec3 {
  /** Coordonnée x (m, m·s⁻¹ ou m·s⁻²) */
  readonly x: number;
  /** Coordonnée y (m, m·s⁻¹ ou m·s⁻²) */
  readonly y: number;
  /** Coordonnée z (m, m·s⁻¹ ou m·s⁻²) */
  readonly z: number;
}

export interface HelicalParams {
  /** Rayon de l'hélice R en mètres (domaine : [0, 10]) */
  readonly radius: number;
  /** Pulsation angulaire ω en rad·s⁻¹ (domaine : [-10, 10]) */
  readonly omega: number;
  /** Vitesse axiale v_z en m·s⁻¹ (domaine : [-10, 10]) */
  readonly vz: number;
  /** Durée totale de la trajectoire T en secondes (domaine : (0, 30]) */
  readonly duration: number;
}

export interface ParamBound {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: string;
}

export const HELICAL_PARAM_BOUNDS: Readonly<Record<keyof HelicalParams, ParamBound>> = {
  radius: { min: 0, max: 10, step: 0.1, unit: 'm' },
  omega: { min: -10, max: 10, step: 0.1, unit: 'rad/s' },
  vz: { min: -10, max: 10, step: 0.1, unit: 'm/s' },
  duration: { min: 0.5, max: 30, step: 0.5, unit: 's' },
};

export const DEFAULT_HELICAL_PARAMS: HelicalParams = {
  radius: 1.5,
  omega: 2.0,
  vz: 0.6,
  duration: 6.0,
};

export interface KinematicsState {
  /** Instant d'évaluation t (s) */
  readonly t: number;
  /** Vecteur position OM(t) (m) */
  readonly position: Vec3;
  /** Vecteur vitesse v(t) = dOM/dt (m·s⁻¹) */
  readonly velocity: Vec3;
  /** Vecteur accélération a(t) = dv/dt (m·s⁻²) */
  readonly acceleration: Vec3;
  /** Norme ||OM(t)|| (m) */
  readonly positionNorm: number;
  /** Norme de la vitesse ||v(t)|| (m·s⁻¹) */
  readonly speed: number;
  /** Norme de l'accélération ||a(t)|| (m·s⁻²) */
  readonly accelerationNorm: number;
  /** Rayon de courbure R_c = ||v||² / ||a|| (m), vaut +Infinity si ||a|| = 0 */
  readonly curvatureRadius: number;
}

export function vec3Norm(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function vec3Dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function assertFiniteInRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} doit être un nombre fini.`);
  }
  if (value < min || value > max) {
    throw new RangeError(`${name} doit être compris dans [${min}, ${max}] (reçu ${value}).`);
  }
}

/**
 * Valide les paramètres du modèle hélicoïdal dans leurs domaines physiques.
 * Lève une `RangeError` en cas de paramètre hors domaine ou non fini.
 */
export function validateHelicalParams(params: HelicalParams): void {
  assertFiniteInRange(
    'radius',
    params.radius,
    HELICAL_PARAM_BOUNDS.radius.min,
    HELICAL_PARAM_BOUNDS.radius.max,
  );
  assertFiniteInRange(
    'omega',
    params.omega,
    HELICAL_PARAM_BOUNDS.omega.min,
    HELICAL_PARAM_BOUNDS.omega.max,
  );
  assertFiniteInRange('vz', params.vz, HELICAL_PARAM_BOUNDS.vz.min, HELICAL_PARAM_BOUNDS.vz.max);
  if (!Number.isFinite(params.duration) || params.duration <= 0 || params.duration > 30) {
    throw new RangeError(
      `duration doit être compris dans (0, 30] (reçu ${params.duration}).`,
    );
  }
}

/**
 * Évalue analytiquement l'état cinématique du point M à l'instant t (s).
 *
 * Équations paramétriques :
 * - OM(t) = (R cos(ωt), R sin(ωt), v_z t)
 * - v(t)  = (-Rω sin(ωt), Rω cos(ωt), v_z)
 * - a(t)  = (-Rω² cos(ωt), -Rω² sin(ωt), 0)
 *
 * Cas limites :
 * - R = 0 ou ω = 0 : mouvement rectiligne uniforme (ou immobile si v_z = 0), a(t) = 0, R_c = +Infinity.
 * - v_z = 0 et R > 0, ω ≠ 0 : mouvement circulaire uniforme dans le plan z = 0, R_c = R.
 */
export function evaluateHelicalKinematics(params: HelicalParams, t: number): KinematicsState {
  validateHelicalParams(params);
  if (!Number.isFinite(t)) {
    throw new RangeError('t doit être un nombre fini.');
  }

  const { radius, omega, vz } = params;
  const angle = omega * t;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const position: Vec3 = {
    x: radius * cosA,
    y: radius * sinA,
    z: vz * t,
  };

  const tangentialSpeed = radius * omega;
  const velocity: Vec3 = {
    x: -tangentialSpeed * sinA,
    y: tangentialSpeed * cosA,
    z: vz,
  };

  const centripetalAcc = radius * omega * omega;
  const acceleration: Vec3 = {
    x: -centripetalAcc * cosA,
    y: -centripetalAcc * sinA,
    z: 0,
  };

  const positionNorm = vec3Norm(position);
  const speed = Math.hypot(tangentialSpeed, vz);
  const accelerationNorm = Math.abs(centripetalAcc);
  const curvatureRadius = accelerationNorm === 0 ? Infinity : (speed * speed) / accelerationNorm;

  return {
    t,
    position,
    velocity,
    acceleration,
    positionNorm,
    speed,
    accelerationNorm,
    curvatureRadius,
  };
}

/**
 * Échantillonne uniformément la trajectoire 3D sur [0, duration].
 * Retourne `sampleCount` points (défaut : 180, minimum : 2).
 */
export function sampleHelicalTrajectory(params: HelicalParams, sampleCount = 180): Vec3[] {
  validateHelicalParams(params);
  if (!Number.isInteger(sampleCount) || sampleCount < 2) {
    throw new RangeError(`sampleCount doit être un entier >= 2 (reçu ${sampleCount}).`);
  }

  const points: Vec3[] = new Array(sampleCount);
  const dt = params.duration / (sampleCount - 1);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? params.duration : i * dt;
    points[i] = evaluateHelicalKinematics(params, t).position;
  }
  return points;
}
