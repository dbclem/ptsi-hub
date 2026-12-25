/**
 * Module de calcul pur et déterministe pour :
 * 1. L'oscillateur harmonique (Physique — Outils 3)
 * 2. L'oscillateur amorti (Physique — Outils 4 / Électricité 2)
 * 3. Les réponses indicielles SLCI 1er et 2nd ordre (SI — Cours 4B / 4D)
 * 4. Les diagrammes de Bode 1er et 2nd ordre (SI — Cours 4E)
 *
 * Toutes les grandeurs sont exprimées en unités du Système International (SI) :
 * - Temps / constante de temps / période : s
 * - Pulsation : rad·s⁻¹
 * - Fréquence : Hz (s⁻¹)
 * - Phase : rad (avec conversion degrés fournie pour Bode)
 * - Gain harmonique : sans unité et dB (20·log10|H(jω)|)
 * - Facteur d'amortissement réduit ζ (= ξ_SI) et facteur de qualité Q : sans unité
 * - Coefficient d'amortissement physique ξ_phys = ζ·ω₀ : s⁻¹
 *
 * Zéro dépendance DOM/UI.
 */

import type { ParamBound } from './cinematique3d';

const EPSILON = 1e-9;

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

function assertStrictlyPositive(name: string, value: number, max?: number): void {
  assertFinite(name, value);
  if (value <= 0 || (max !== undefined && value > max)) {
    const upper = max !== undefined ? `${max}]` : '+∞)';
    throw new RangeError(`${name} doit être compris dans (0, ${upper} (reçu ${value}).`);
  }
}

function assertSampleCount(sampleCount: number, min = 2): void {
  if (!Number.isInteger(sampleCount) || sampleCount < min) {
    throw new RangeError(`sampleCount doit être un entier >= ${min} (reçu ${sampleCount}).`);
  }
}

// ============================================================================
// 1. OSCILLATEUR HARMONIQUE : d²x/dt² + ω₀² x(t) = B₀
// ============================================================================

export interface HarmonicOscillatorParams {
  /** Pulsation propre ω₀ en rad·s⁻¹ (domaine : (0, 100]) */
  readonly omega0: number;
  /** Position initiale x(0) en unité de x (ex. m) (domaine : [-100, 100]) */
  readonly x0: number;
  /** Vitesse initiale dx/dt(0) en unité de x·s⁻¹ (domaine : [-1000, 1000]) */
  readonly v0: number;
  /** Second membre constant B₀ en unité de x·s⁻² (domaine : [-1000, 1000]) */
  readonly b0: number;
  /** Durée d'observation en s (domaine : (0, 60]) */
  readonly duration: number;
}

export const HARMONIC_PARAM_BOUNDS: Readonly<Record<keyof HarmonicOscillatorParams, ParamBound>> = {
  omega0: { min: 0.1, max: 100, step: 0.1, unit: 'rad/s' },
  x0: { min: -100, max: 100, step: 0.1, unit: 'm' },
  v0: { min: -1000, max: 1000, step: 0.1, unit: 'm/s' },
  b0: { min: -1000, max: 1000, step: 0.5, unit: 'm/s²' },
  duration: { min: 0.5, max: 60, step: 0.5, unit: 's' },
};

export const DEFAULT_HARMONIC_PARAMS: HarmonicOscillatorParams = {
  omega0: 2 * Math.PI,
  x0: 1.0,
  v0: 0.0,
  b0: 0.0,
  duration: 4.0,
};

export interface HarmonicCharacteristics {
  /** Position d'équilibre (valeur moyenne) x_p = B₀ / ω₀² */
  readonly equilibrium: number;
  /** Coefficient cosinus K'₁ = x(0) - x_p */
  readonly k1: number;
  /** Coefficient sinus K'₂ = v(0) / ω₀ */
  readonly k2: number;
  /** Amplitude A_m = √(K'₁² + K'₂²) >= 0 */
  readonly amplitude: number;
  /** Phase à l'origine φ ∈ ]-π, π] (rad) telle que x(t) = x_p + A_m cos(ω₀ t + φ) */
  readonly phaseRad: number;
  /** Décalage temporel τ_déc = -φ / ω₀ (s) */
  readonly timeShift: number;
  /** Période propre T₀ = 2π / ω₀ (s) */
  readonly period: number;
  /** Fréquence propre f₀ = ω₀ / (2π) (Hz) */
  readonly frequency: number;
  /** Énergie mécanique réduite E_m / m = ½ v² + ½ ω₀² (x - x_p)² (J·kg⁻¹, constante) */
  readonly reducedEnergy: number;
}

export interface OscillatorSample {
  /** Instant t (s) */
  readonly t: number;
  /** Élongation x(t) */
  readonly x: number;
  /** Vitesse dx/dt(t) */
  readonly v: number;
  /** Accélération d²x/dt²(t) */
  readonly a: number;
  /** Enveloppe supérieure (x_p + A_env·e^{-ζω₀t}) */
  readonly envelopeUpper: number;
  /** Enveloppe inférieure (x_p - A_env·e^{-ζω₀t}) */
  readonly envelopeLower: number;
}

export function validateHarmonicParams(params: HarmonicOscillatorParams): void {
  assertStrictlyPositive('omega0', params.omega0, HARMONIC_PARAM_BOUNDS.omega0.max);
  assertInRange('x0', params.x0, HARMONIC_PARAM_BOUNDS.x0.min, HARMONIC_PARAM_BOUNDS.x0.max);
  assertInRange('v0', params.v0, HARMONIC_PARAM_BOUNDS.v0.min, HARMONIC_PARAM_BOUNDS.v0.max);
  assertInRange('b0', params.b0, HARMONIC_PARAM_BOUNDS.b0.min, HARMONIC_PARAM_BOUNDS.b0.max);
  assertStrictlyPositive('duration', params.duration, HARMONIC_PARAM_BOUNDS.duration.max);
}

/**
 * Calcule les grandeurs analytiques de l'oscillateur harmonique.
 * Cas limite : si x(0) = x_p et v(0) = 0, A_m = 0, φ = 0, τ_déc = 0.
 */
export function analyzeHarmonicOscillator(
  params: HarmonicOscillatorParams,
): HarmonicCharacteristics {
  validateHarmonicParams(params);
  const { omega0, x0, v0, b0 } = params;

  const equilibrium = b0 / (omega0 * omega0);
  const k1 = x0 - equilibrium;
  const k2 = v0 / omega0;
  const amplitude = Math.hypot(k1, k2);
  let phaseRad = amplitude === 0 ? 0 : Math.atan2(-k2, k1);
  // Convention ]-π, π] : convertir -π en +π
  if (phaseRad <= -Math.PI) {
    phaseRad = Math.PI;
  }
  const timeShift = -phaseRad / omega0;
  const period = (2 * Math.PI) / omega0;
  const frequency = omega0 / (2 * Math.PI);
  const reducedEnergy = 0.5 * (v0 * v0 + omega0 * omega0 * k1 * k1);

  return {
    equilibrium,
    k1,
    k2,
    amplitude,
    phaseRad,
    timeShift,
    period,
    frequency,
    reducedEnergy,
  };
}

/**
 * Évalue l'oscillateur harmonique à l'instant t (s).
 */
export function evaluateHarmonicOscillator(
  params: HarmonicOscillatorParams,
  t: number,
): OscillatorSample {
  assertFinite('t', t);
  const c = analyzeHarmonicOscillator(params);
  const { omega0 } = params;
  const cosWt = Math.cos(omega0 * t);
  const sinWt = Math.sin(omega0 * t);

  const dx = c.k1 * cosWt + c.k2 * sinWt;
  const x = c.equilibrium + dx;
  const v = omega0 * (-c.k1 * sinWt + c.k2 * cosWt);
  const a = -omega0 * omega0 * dx;

  return {
    t,
    x,
    v,
    a,
    envelopeUpper: c.equilibrium + c.amplitude,
    envelopeLower: c.equilibrium - c.amplitude,
  };
}

/**
 * Échantillonne la réponse temporelle et le portrait de phase (x, v) sur [0, duration].
 */
export function sampleHarmonicOscillator(
  params: HarmonicOscillatorParams,
  sampleCount = 240,
): OscillatorSample[] {
  validateHarmonicParams(params);
  assertSampleCount(sampleCount);

  const samples: OscillatorSample[] = new Array(sampleCount);
  const dt = params.duration / (sampleCount - 1);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? params.duration : i * dt;
    samples[i] = evaluateHarmonicOscillator(params, t);
  }
  return samples;
}

// ============================================================================
// 2. OSCILLATEUR AMORTI : d²x/dt² + 2·ζ·ω₀·dx/dt + ω₀²·x = B₀
//    (Correspondance Physique Outils 4 : ξ_phys = ζ·ω₀ en s⁻¹, Q = 1/(2ζ))
// ============================================================================

export type DampingRegime = 'harmonique' | 'pseudo-periodique' | 'critique' | 'aperiodique';

export interface DampedOscillatorParams {
  /** Pulsation propre non amortie ω₀ en rad·s⁻¹ (domaine : (0, 100]) */
  readonly omega0: number;
  /** Facteur d'amortissement réduit ζ = ξ_phys / ω₀ (sans unité, domaine : [0, 10]) */
  readonly dampingRatio: number;
  /** Position initiale x(0) (domaine : [-100, 100]) */
  readonly x0: number;
  /** Vitesse initiale dx/dt(0) (domaine : [-1000, 1000]) */
  readonly v0: number;
  /** Second membre constant B₀ (domaine : [-1000, 1000]) */
  readonly b0: number;
  /** Durée d'observation en s (domaine : (0, 60]) */
  readonly duration: number;
}

export const DAMPED_PARAM_BOUNDS: Readonly<Record<keyof DampedOscillatorParams, ParamBound>> = {
  omega0: { min: 0.1, max: 100, step: 0.1, unit: 'rad/s' },
  dampingRatio: { min: 0, max: 10, step: 0.05, unit: '' },
  x0: { min: -100, max: 100, step: 0.1, unit: 'm' },
  v0: { min: -1000, max: 1000, step: 0.1, unit: 'm/s' },
  b0: { min: -1000, max: 1000, step: 0.5, unit: 'm/s²' },
  duration: { min: 0.5, max: 60, step: 0.5, unit: 's' },
};

export const DEFAULT_DAMPED_PARAMS: DampedOscillatorParams = {
  omega0: 5.0,
  dampingRatio: 0.2,
  x0: 1.0,
  v0: 0.0,
  b0: 0.0,
  duration: 6.0,
};

export interface DampedOscillatorCharacteristics {
  /** Régime libre : harmonique (ζ=0), pseudo-périodique (0<ζ<1), critique (ζ=1), apériodique (ζ>1) */
  readonly regime: DampingRegime;
  /** Position stationnaire x_stat = B₀ / ω₀² */
  readonly equilibrium: number;
  /** Coefficient d'amortissement physique ξ_phys = ζ·ω₀ (s⁻¹) */
  readonly dampingCoeff: number;
  /** Facteur de qualité Q = 1 / (2ζ) (sans unité, +Infinity si ζ = 0) */
  readonly qualityFactor: number;
  /** Pseudo-pulsation ω' = ω₀√(1 - ζ²) en rad·s⁻¹ (null si ζ >= 1) */
  readonly pseudoOmega: number | null;
  /** Pseudo-période T' = 2π / ω' en s (null si ζ >= 1) */
  readonly pseudoPeriod: number | null;
  /** Constante de temps de décroissance dominante τ_décr en s (+Infinity si ζ = 0) */
  readonly decayTimeConstant: number;
}

export function validateDampedParams(params: DampedOscillatorParams): void {
  assertStrictlyPositive('omega0', params.omega0, DAMPED_PARAM_BOUNDS.omega0.max);
  assertInRange(
    'dampingRatio',
    params.dampingRatio,
    DAMPED_PARAM_BOUNDS.dampingRatio.min,
    DAMPED_PARAM_BOUNDS.dampingRatio.max,
  );
  assertInRange('x0', params.x0, DAMPED_PARAM_BOUNDS.x0.min, DAMPED_PARAM_BOUNDS.x0.max);
  assertInRange('v0', params.v0, DAMPED_PARAM_BOUNDS.v0.min, DAMPED_PARAM_BOUNDS.v0.max);
  assertInRange('b0', params.b0, DAMPED_PARAM_BOUNDS.b0.min, DAMPED_PARAM_BOUNDS.b0.max);
  assertStrictlyPositive('duration', params.duration, DAMPED_PARAM_BOUNDS.duration.max);
}

export function classifyDampingRegime(dampingRatio: number): DampingRegime {
  assertFinite('dampingRatio', dampingRatio);
  if (dampingRatio < 0) {
    throw new RangeError(`dampingRatio doit être >= 0 (reçu ${dampingRatio}).`);
  }
  if (dampingRatio <= EPSILON) {
    return 'harmonique';
  }
  if (Math.abs(dampingRatio - 1) <= EPSILON) {
    return 'critique';
  }
  return dampingRatio < 1 ? 'pseudo-periodique' : 'aperiodique';
}

export function analyzeDampedOscillator(
  params: DampedOscillatorParams,
): DampedOscillatorCharacteristics {
  validateDampedParams(params);
  const { omega0, dampingRatio, b0 } = params;
  const regime = classifyDampingRegime(dampingRatio);
  const equilibrium = b0 / (omega0 * omega0);
  const dampingCoeff = dampingRatio * omega0;
  const qualityFactor = dampingRatio <= EPSILON ? Infinity : 1 / (2 * dampingRatio);

  if (regime === 'harmonique') {
    return {
      regime,
      equilibrium,
      dampingCoeff: 0,
      qualityFactor: Infinity,
      pseudoOmega: omega0,
      pseudoPeriod: (2 * Math.PI) / omega0,
      decayTimeConstant: Infinity,
    };
  }

  if (regime === 'pseudo-periodique') {
    const pseudoOmega = omega0 * Math.sqrt(1 - dampingRatio * dampingRatio);
    return {
      regime,
      equilibrium,
      dampingCoeff,
      qualityFactor,
      pseudoOmega,
      pseudoPeriod: (2 * Math.PI) / pseudoOmega,
      decayTimeConstant: 1 / dampingCoeff,
    };
  }

  if (regime === 'critique') {
    return {
      regime,
      equilibrium,
      dampingCoeff,
      qualityFactor: 0.5,
      pseudoOmega: null,
      pseudoPeriod: null,
      decayTimeConstant: 1 / omega0,
    };
  }

  // Apériodique : racine lente r_+ = ω₀(-ζ + √(ζ² - 1)) < 0
  const slowDecayRate = omega0 * (dampingRatio - Math.sqrt(dampingRatio * dampingRatio - 1));
  return {
    regime,
    equilibrium,
    dampingCoeff,
    qualityFactor,
    pseudoOmega: null,
    pseudoPeriod: null,
    decayTimeConstant: 1 / slowDecayRate,
  };
}

/**
 * Évalue analytiquement l'oscillateur amorti à l'instant t >= 0 (s).
 */
export function evaluateDampedOscillator(
  params: DampedOscillatorParams,
  t: number,
): OscillatorSample {
  validateDampedParams(params);
  assertFinite('t', t);
  if (t < 0) {
    throw new RangeError(`t doit être >= 0 (reçu ${t}).`);
  }

  const { omega0, dampingRatio, x0, v0, b0 } = params;
  const regime = classifyDampingRegime(dampingRatio);
  const eq = b0 / (omega0 * omega0);
  const dx0 = x0 - eq;
  const xi = dampingRatio * omega0;

  let dx: number;
  let v: number;
  let envAmp: number;

  if (regime === 'harmonique') {
    const k1 = dx0;
    const k2 = v0 / omega0;
    const cosWt = Math.cos(omega0 * t);
    const sinWt = Math.sin(omega0 * t);
    dx = k1 * cosWt + k2 * sinWt;
    v = omega0 * (-k1 * sinWt + k2 * cosWt);
    envAmp = Math.hypot(k1, k2);
  } else if (regime === 'pseudo-periodique') {
    const wp = omega0 * Math.sqrt(1 - dampingRatio * dampingRatio);
    const k1 = dx0;
    const k2 = (v0 + xi * dx0) / wp;
    const decay = Math.exp(-xi * t);
    const cosWt = Math.cos(wp * t);
    const sinWt = Math.sin(wp * t);
    dx = decay * (k1 * cosWt + k2 * sinWt);
    v = decay * ((k2 * wp - k1 * xi) * cosWt - (k1 * wp + k2 * xi) * sinWt);
    envAmp = Math.hypot(k1, k2) * decay;
  } else if (regime === 'critique') {
    const k2 = dx0;
    const k1 = v0 + omega0 * dx0;
    const decay = Math.exp(-omega0 * t);
    dx = (k1 * t + k2) * decay;
    v = (k1 - omega0 * (k1 * t + k2)) * decay;
    envAmp = Math.abs(dx);
  } else {
    const s = omega0 * Math.sqrt(dampingRatio * dampingRatio - 1);
    const rPlus = -xi + s;
    const rMinus = -xi - s;
    const cPlus = (v0 - rMinus * dx0) / (rPlus - rMinus);
    const cMinus = dx0 - cPlus;
    const ePlus = Math.exp(rPlus * t);
    const eMinus = Math.exp(rMinus * t);
    dx = cPlus * ePlus + cMinus * eMinus;
    v = cPlus * rPlus * ePlus + cMinus * rMinus * eMinus;
    envAmp = Math.abs(dx);
  }

  const a = -2 * xi * v - omega0 * omega0 * dx;

  return {
    t,
    x: eq + dx,
    v,
    a,
    envelopeUpper: eq + envAmp,
    envelopeLower: eq - envAmp,
  };
}

export function sampleDampedOscillator(
  params: DampedOscillatorParams,
  sampleCount = 240,
): OscillatorSample[] {
  validateDampedParams(params);
  assertSampleCount(sampleCount);

  const samples: OscillatorSample[] = new Array(sampleCount);
  const dt = params.duration / (sampleCount - 1);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? params.duration : i * dt;
    samples[i] = evaluateDampedOscillator(params, t);
  }
  return samples;
}

// ============================================================================
// 3. SLCI — RÉPONSES INDICIELLES 1er ORDRE & 2nd ORDRE
// ============================================================================

export interface SlciFirstOrderParams {
  /** Gain statique K (domaine : [-1000, 1000], non nul recommandé) */
  readonly gain: number;
  /** Constante de temps τ en s (domaine : (0, 100]) */
  readonly tau: number;
  /** Amplitude de l'échelon d'entrée e₀ (domaine : [-1000, 1000]) */
  readonly stepAmplitude: number;
  /** Durée d'observation en s (domaine : (0, 300]) */
  readonly duration: number;
}

export const SLCI_FIRST_ORDER_BOUNDS: Readonly<Record<keyof SlciFirstOrderParams, ParamBound>> = {
  gain: { min: -1000, max: 1000, step: 0.1, unit: '' },
  tau: { min: 0.05, max: 100, step: 0.05, unit: 's' },
  stepAmplitude: { min: -1000, max: 1000, step: 0.1, unit: '' },
  duration: { min: 0.5, max: 300, step: 0.5, unit: 's' },
};

export const DEFAULT_SLCI_FIRST_ORDER_PARAMS: SlciFirstOrderParams = {
  gain: 2.0,
  tau: 1.0,
  stepAmplitude: 1.0,
  duration: 6.0,
};

export interface SlciStepSample {
  /** Instant t (s) */
  readonly t: number;
  /** Entrée e(t) */
  readonly input: number;
  /** Sortie s(t) */
  readonly output: number;
  /** Dérivée ds/dt(t) */
  readonly derivative: number;
}

export interface SlciFirstOrderMetrics {
  /** Valeur finale s_∞ = K·e₀ */
  readonly steadyState: number;
  /** Pente à l'origine s'(0⁺) = K·e₀ / τ */
  readonly initialSlope: number;
  /** Valeur à t = τ : s(τ) = K·e₀·(1 - e⁻¹) ≈ 0,632·s_∞ */
  readonly valueAtTau: number;
  /** Temps de réponse à 5 % exact : t_5% = τ·ln(20) ≈ 2,9957·τ (s) */
  readonly settlingTime5Percent: number;
}

export function validateSlciFirstOrderParams(params: SlciFirstOrderParams): void {
  assertInRange(
    'gain',
    params.gain,
    SLCI_FIRST_ORDER_BOUNDS.gain.min,
    SLCI_FIRST_ORDER_BOUNDS.gain.max,
  );
  assertStrictlyPositive('tau', params.tau, SLCI_FIRST_ORDER_BOUNDS.tau.max);
  assertInRange(
    'stepAmplitude',
    params.stepAmplitude,
    SLCI_FIRST_ORDER_BOUNDS.stepAmplitude.min,
    SLCI_FIRST_ORDER_BOUNDS.stepAmplitude.max,
  );
  assertStrictlyPositive('duration', params.duration, SLCI_FIRST_ORDER_BOUNDS.duration.max);
}

export function analyzeSlciFirstOrder(params: SlciFirstOrderParams): SlciFirstOrderMetrics {
  validateSlciFirstOrderParams(params);
  const steadyState = params.gain * params.stepAmplitude;
  return {
    steadyState,
    initialSlope: steadyState / params.tau,
    valueAtTau: steadyState * (1 - Math.exp(-1)),
    settlingTime5Percent: params.tau * Math.LN10 + params.tau * Math.LN2, // tau * ln(20)
  };
}

/**
 * Évalue la réponse indicielle causale d'un 1er ordre : s(t) = K·e₀·(1 - e^{-t/τ})·u(t).
 */
export function evaluateSlciFirstOrderStep(
  params: SlciFirstOrderParams,
  t: number,
): SlciStepSample {
  validateSlciFirstOrderParams(params);
  assertFinite('t', t);

  if (t < 0) {
    return { t, input: 0, output: 0, derivative: 0 };
  }

  const sInf = params.gain * params.stepAmplitude;
  const expTerm = Math.exp(-t / params.tau);
  return {
    t,
    input: params.stepAmplitude,
    output: sInf * (1 - expTerm),
    derivative: (sInf / params.tau) * expTerm,
  };
}

export function sampleSlciFirstOrderStep(
  params: SlciFirstOrderParams,
  sampleCount = 200,
): SlciStepSample[] {
  validateSlciFirstOrderParams(params);
  assertSampleCount(sampleCount);

  const samples: SlciStepSample[] = new Array(sampleCount);
  const dt = params.duration / (sampleCount - 1);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? params.duration : i * dt;
    samples[i] = evaluateSlciFirstOrderStep(params, t);
  }
  return samples;
}

// --- SLCI 2nd ordre ---

export interface SlciSecondOrderParams {
  /** Gain statique K (domaine : [-1000, 1000]) */
  readonly gain: number;
  /** Pulsation propre non amortie ω₀ en rad·s⁻¹ (domaine : (0, 200]) */
  readonly omega0: number;
  /** Facteur d'amortissement ξ (= ζ, sans unité, domaine : [0, 10]) */
  readonly dampingRatio: number;
  /** Amplitude de l'échelon d'entrée e₀ (domaine : [-1000, 1000]) */
  readonly stepAmplitude: number;
  /** Durée d'observation en s (domaine : (0, 120]) */
  readonly duration: number;
}

export const SLCI_SECOND_ORDER_BOUNDS: Readonly<Record<keyof SlciSecondOrderParams, ParamBound>> = {
  gain: { min: -1000, max: 1000, step: 0.1, unit: '' },
  omega0: { min: 0.1, max: 200, step: 0.1, unit: 'rad/s' },
  dampingRatio: { min: 0, max: 10, step: 0.05, unit: '' },
  stepAmplitude: { min: -1000, max: 1000, step: 0.1, unit: '' },
  duration: { min: 0.5, max: 120, step: 0.5, unit: 's' },
};

export const DEFAULT_SLCI_SECOND_ORDER_PARAMS: SlciSecondOrderParams = {
  gain: 1.0,
  omega0: 4.0,
  dampingRatio: 0.4,
  stepAmplitude: 1.0,
  duration: 5.0,
};

export interface SlciSecondOrderMetrics {
  readonly regime: DampingRegime;
  /** Valeur finale s_∞ = K·e₀ */
  readonly steadyState: number;
  /** Pseudo-pulsation ω_p = ω₀√(1 - ξ²) en rad·s⁻¹ (null si ξ >= 1) */
  readonly pseudoOmega: number | null;
  /** Pseudo-période T_p = 2π / ω_p en s (null si ξ >= 1) */
  readonly pseudoPeriod: number | null;
  /** Instant du premier pic t₁ = π / ω_p en s (null si ξ >= 1 ou ξ = 0 -> π/ω₀) */
  readonly peakTime: number | null;
  /** Premier dépassement relatif D₁% (en %, 0 si ξ >= 1, 100 si ξ = 0) */
  readonly overshootPercent: number;
  /** Temps de réponse à 5 % t_5% en s (+Infinity si ξ = 0) */
  readonly settlingTime5Percent: number;
}

export function validateSlciSecondOrderParams(params: SlciSecondOrderParams): void {
  assertInRange(
    'gain',
    params.gain,
    SLCI_SECOND_ORDER_BOUNDS.gain.min,
    SLCI_SECOND_ORDER_BOUNDS.gain.max,
  );
  assertStrictlyPositive('omega0', params.omega0, SLCI_SECOND_ORDER_BOUNDS.omega0.max);
  assertInRange(
    'dampingRatio',
    params.dampingRatio,
    SLCI_SECOND_ORDER_BOUNDS.dampingRatio.min,
    SLCI_SECOND_ORDER_BOUNDS.dampingRatio.max,
  );
  assertInRange(
    'stepAmplitude',
    params.stepAmplitude,
    SLCI_SECOND_ORDER_BOUNDS.stepAmplitude.min,
    SLCI_SECOND_ORDER_BOUNDS.stepAmplitude.max,
  );
  assertStrictlyPositive('duration', params.duration, SLCI_SECOND_ORDER_BOUNDS.duration.max);
}

/**
 * Réponse indicielle normalisée y(u) pour u = ω₀·t >= 0 (K·e₀ = 1).
 */
function normalizedSecondOrderStep(dampingRatio: number, u: number): { y: number; dydu: number } {
  const regime = classifyDampingRegime(dampingRatio);

  if (regime === 'harmonique') {
    return { y: 1 - Math.cos(u), dydu: Math.sin(u) };
  }

  if (regime === 'pseudo-periodique') {
    const beta = Math.sqrt(1 - dampingRatio * dampingRatio);
    const expTerm = Math.exp(-dampingRatio * u);
    const cosBu = Math.cos(beta * u);
    const sinBu = Math.sin(beta * u);
    const y = 1 - expTerm * (cosBu + (dampingRatio / beta) * sinBu);
    const dydu = (expTerm / beta) * sinBu;
    return { y, dydu };
  }

  if (regime === 'critique') {
    const expTerm = Math.exp(-u);
    return { y: 1 - (1 + u) * expTerm, dydu: u * expTerm };
  }

  const root = Math.sqrt(dampingRatio * dampingRatio - 1);
  const r1 = -dampingRatio + root; // lent (< 0)
  const r2 = -dampingRatio - root; // rapide (< r1 < 0)
  const e1 = Math.exp(r1 * u);
  const e2 = Math.exp(r2 * u);
  const denom = r1 - r2; // 2 * root > 0
  const y = 1 - (r1 * e2 - r2 * e1) / denom;
  const dydu = (r1 * r2 * (e2 - e1)) / denom;
  return { y, dydu };
}

/**
 * Calcule le temps de réponse réduit ω₀·t_5% (dernier instant de sortie de la bande [0.95, 1.05]).
 */
function computeNormalizedSettlingTime5Percent(dampingRatio: number): number {
  const regime = classifyDampingRegime(dampingRatio);
  if (regime === 'harmonique') {
    return Infinity;
  }

  const tol = 0.05;
  if (regime === 'critique' || regime === 'aperiodique') {
    // Réponse strictement croissante de 0 à 1 : résoudre y(u) = 0.95 par dichotomie
    let lo = 0;
    let hi = regime === 'critique' ? 6 : 6 * (2 * dampingRatio);
    while (normalizedSecondOrderStep(dampingRatio, hi).y < 1 - tol) {
      hi *= 2;
    }
    for (let i = 0; i < 64; i += 1) {
      const mid = 0.5 * (lo + hi);
      if (normalizedSecondOrderStep(dampingRatio, mid).y < 1 - tol) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return 0.5 * (lo + hi);
  }

  // Pseudo-périodique : enveloppe supérieure bornée par (1/β)·e^{-ζu} <= 0.05
  const beta = Math.sqrt(1 - dampingRatio * dampingRatio);
  const uUpper = Math.max(1, Math.log(1 / (tol * beta)) / dampingRatio) + Math.PI / beta;
  const steps = Math.max(2000, Math.ceil((uUpper * beta) / Math.PI) * 200);
  const du = uUpper / steps;

  let lastOutside = 0;
  for (let i = steps; i >= 0; i -= 1) {
    const u = i * du;
    const { y } = normalizedSecondOrderStep(dampingRatio, u);
    if (Math.abs(y - 1) > tol) {
      lastOutside = u;
      break;
    }
  }

  // Affiner par dichotomie entre lastOutside et lastOutside + du
  let lo = lastOutside;
  let hi = Math.min(uUpper, lastOutside + du);
  for (let i = 0; i < 40; i += 1) {
    const mid = 0.5 * (lo + hi);
    const { y } = normalizedSecondOrderStep(dampingRatio, mid);
    if (Math.abs(y - 1) > tol) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

export function analyzeSlciSecondOrder(params: SlciSecondOrderParams): SlciSecondOrderMetrics {
  validateSlciSecondOrderParams(params);
  const { gain, omega0, dampingRatio, stepAmplitude } = params;
  const regime = classifyDampingRegime(dampingRatio);
  const steadyState = gain * stepAmplitude;

  if (regime === 'harmonique') {
    return {
      regime,
      steadyState,
      pseudoOmega: omega0,
      pseudoPeriod: (2 * Math.PI) / omega0,
      peakTime: Math.PI / omega0,
      overshootPercent: 100,
      settlingTime5Percent: Infinity,
    };
  }

  const u5 = computeNormalizedSettlingTime5Percent(dampingRatio);
  const settlingTime5Percent = u5 / omega0;

  if (regime === 'pseudo-periodique') {
    const beta = Math.sqrt(1 - dampingRatio * dampingRatio);
    const pseudoOmega = omega0 * beta;
    const overshootPercent = 100 * Math.exp((-Math.PI * dampingRatio) / beta);
    return {
      regime,
      steadyState,
      pseudoOmega,
      pseudoPeriod: (2 * Math.PI) / pseudoOmega,
      peakTime: Math.PI / pseudoOmega,
      overshootPercent,
      settlingTime5Percent,
    };
  }

  return {
    regime,
    steadyState,
    pseudoOmega: null,
    pseudoPeriod: null,
    peakTime: null,
    overshootPercent: 0,
    settlingTime5Percent,
  };
}

/**
 * Évalue la réponse indicielle causale d'un 2nd ordre à l'instant t (s).
 */
export function evaluateSlciSecondOrderStep(
  params: SlciSecondOrderParams,
  t: number,
): SlciStepSample {
  validateSlciSecondOrderParams(params);
  assertFinite('t', t);

  if (t < 0) {
    return { t, input: 0, output: 0, derivative: 0 };
  }

  const sInf = params.gain * params.stepAmplitude;
  const { y, dydu } = normalizedSecondOrderStep(params.dampingRatio, params.omega0 * t);
  return {
    t,
    input: params.stepAmplitude,
    output: sInf * y,
    derivative: sInf * params.omega0 * dydu,
  };
}

export function sampleSlciSecondOrderStep(
  params: SlciSecondOrderParams,
  sampleCount = 240,
): SlciStepSample[] {
  validateSlciSecondOrderParams(params);
  assertSampleCount(sampleCount);

  const samples: SlciStepSample[] = new Array(sampleCount);
  const dt = params.duration / (sampleCount - 1);
  for (let i = 0; i < sampleCount; i += 1) {
    const t = i === sampleCount - 1 ? params.duration : i * dt;
    samples[i] = evaluateSlciSecondOrderStep(params, t);
  }
  return samples;
}

// ============================================================================
// 4. ANALYSE HARMONIQUE — DIAGRAMMES DE BODE (1er & 2nd ORDRE)
// ============================================================================

export interface BodePoint {
  /** Pulsation ω en rad·s⁻¹ */
  readonly omega: number;
  /** log10(ω) */
  readonly log10Omega: number;
  /** Module |H(jω)| (sans unité) */
  readonly magnitude: number;
  /** Gain en décibels G_dB = 20·log10|H(jω)| (dB) */
  readonly gainDb: number;
  /** Gain asymptotique (dB) */
  readonly asymptoticGainDb: number;
  /** Phase réelle φ(ω) en radians */
  readonly phaseRad: number;
  /** Phase réelle φ(ω) en degrés */
  readonly phaseDeg: number;
  /** Phase asymptotique en degrés */
  readonly asymptoticPhaseDeg: number;
}

export interface BodeFirstOrderParams {
  /** Gain statique K > 0 (sans unité, domaine : (0, 1000]) */
  readonly gain: number;
  /** Pulsation de cassure ω₀ = 1/τ en rad·s⁻¹ (domaine : (0, 10000]) */
  readonly omega0: number;
}

export interface BodeSecondOrderParams {
  /** Gain statique K > 0 (sans unité, domaine : (0, 1000]) */
  readonly gain: number;
  /** Pulsation propre ω₀ en rad·s⁻¹ (domaine : (0, 10000]) */
  readonly omega0: number;
  /** Facteur d'amortissement ξ > 0 (sans unité, domaine : (0, 10]) */
  readonly dampingRatio: number;
}

export interface BodeSecondOrderResonance {
  /** Vrai ssi ξ < √2 / 2 ≈ 0.7071 */
  readonly hasResonance: boolean;
  /** Facteur de qualité Q = 1 / (2ξ) */
  readonly qualityFactor: number;
  /** Pulsation de résonance ω_r = ω₀√(1 - 2ξ²) en rad·s⁻¹ (null si pas de résonance) */
  readonly resonanceOmega: number | null;
  /** Gain maximal au pic de résonance en dB (null si pas de résonance) */
  readonly resonanceGainDb: number | null;
  /** Gain en ω = ω₀ : 20·log10(K·Q) en dB */
  readonly gainAtOmega0Db: number;
}

const RAD_TO_DEG = 180 / Math.PI;

export function evaluateBodeFirstOrder(params: BodeFirstOrderParams, omega: number): BodePoint {
  assertStrictlyPositive('gain', params.gain, 1000);
  assertStrictlyPositive('omega0', params.omega0, 10000);
  assertStrictlyPositive('omega', omega);

  const u = omega / params.omega0;
  const magnitude = params.gain / Math.hypot(1, u);
  const gainDb = 20 * Math.log10(magnitude);
  const gainBfDb = 20 * Math.log10(params.gain);
  const asymptoticGainDb = u <= 1 ? gainBfDb : gainBfDb - 20 * Math.log10(u);
  const phaseRad = -Math.atan(u);
  const phaseDeg = phaseRad * RAD_TO_DEG;
  const asymptoticPhaseDeg = u < 1 ? 0 : u > 1 ? -90 : -45;

  return {
    omega,
    log10Omega: Math.log10(omega),
    magnitude,
    gainDb,
    asymptoticGainDb,
    phaseRad,
    phaseDeg,
    asymptoticPhaseDeg,
  };
}

export function analyzeBodeSecondOrderResonance(
  params: BodeSecondOrderParams,
): BodeSecondOrderResonance {
  assertStrictlyPositive('gain', params.gain, 1000);
  assertStrictlyPositive('omega0', params.omega0, 10000);
  assertStrictlyPositive('dampingRatio', params.dampingRatio, 10);

  const { gain, omega0, dampingRatio } = params;
  const qualityFactor = 1 / (2 * dampingRatio);
  const gainAtOmega0Db = 20 * Math.log10(gain * qualityFactor);
  const hasResonance = dampingRatio < Math.SQRT1_2 - EPSILON;

  if (!hasResonance) {
    return {
      hasResonance: false,
      qualityFactor,
      resonanceOmega: null,
      resonanceGainDb: null,
      gainAtOmega0Db,
    };
  }

  const resonanceOmega = omega0 * Math.sqrt(1 - 2 * dampingRatio * dampingRatio);
  const resonanceMag = gain / (2 * dampingRatio * Math.sqrt(1 - dampingRatio * dampingRatio));
  return {
    hasResonance: true,
    qualityFactor,
    resonanceOmega,
    resonanceGainDb: 20 * Math.log10(resonanceMag),
    gainAtOmega0Db,
  };
}

export function evaluateBodeSecondOrder(params: BodeSecondOrderParams, omega: number): BodePoint {
  assertStrictlyPositive('gain', params.gain, 1000);
  assertStrictlyPositive('omega0', params.omega0, 10000);
  assertStrictlyPositive('dampingRatio', params.dampingRatio, 10);
  assertStrictlyPositive('omega', omega);

  const u = omega / params.omega0;
  const realDen = 1 - u * u;
  const imagDen = 2 * params.dampingRatio * u;
  const magnitude = params.gain / Math.hypot(realDen, imagDen);
  const gainDb = 20 * Math.log10(magnitude);
  const gainBfDb = 20 * Math.log10(params.gain);
  const asymptoticGainDb = u <= 1 ? gainBfDb : gainBfDb - 40 * Math.log10(u);

  // imagDen > 0 donc atan2(imagDen, realDen) ∈ ]0, π[, phase ∈ ]-π, 0[
  const phaseRad = -Math.atan2(imagDen, realDen);
  const phaseDeg = phaseRad * RAD_TO_DEG;
  const asymptoticPhaseDeg = u < 1 ? 0 : u > 1 ? -180 : -90;

  return {
    omega,
    log10Omega: Math.log10(omega),
    magnitude,
    gainDb,
    asymptoticGainDb,
    phaseRad,
    phaseDeg,
    asymptoticPhaseDeg,
  };
}

function generateLogFrequencies(
  omegaMin: number,
  omegaMax: number,
  sampleCount: number,
): number[] {
  assertStrictlyPositive('omegaMin', omegaMin);
  assertStrictlyPositive('omegaMax', omegaMax);
  if (omegaMax <= omegaMin) {
    throw new RangeError(`omegaMax (${omegaMax}) doit être strictement supérieur à omegaMin (${omegaMin}).`);
  }
  assertSampleCount(sampleCount);

  const logMin = Math.log10(omegaMin);
  const logMax = Math.log10(omegaMax);
  const step = (logMax - logMin) / (sampleCount - 1);
  const freqs: number[] = new Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    freqs[i] = i === sampleCount - 1 ? omegaMax : Math.pow(10, logMin + i * step);
  }
  return freqs;
}

export function sampleBodeFirstOrder(
  params: BodeFirstOrderParams,
  omegaMin = 0.01 * params.omega0,
  omegaMax = 100 * params.omega0,
  sampleCount = 200,
): BodePoint[] {
  return generateLogFrequencies(omegaMin, omegaMax, sampleCount).map((w) =>
    evaluateBodeFirstOrder(params, w),
  );
}

export function sampleBodeSecondOrder(
  params: BodeSecondOrderParams,
  omegaMin = 0.01 * params.omega0,
  omegaMax = 100 * params.omega0,
  sampleCount = 240,
): BodePoint[] {
  return generateLogFrequencies(omegaMin, omegaMax, sampleCount).map((w) =>
    evaluateBodeSecondOrder(params, w),
  );
}
