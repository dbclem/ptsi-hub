import { describe, expect, it } from 'vitest';
import {
  analyzeBodeSecondOrderResonance,
  analyzeDampedOscillator,
  analyzeHarmonicOscillator,
  analyzeSlciFirstOrder,
  analyzeSlciSecondOrder,
  DEFAULT_DAMPED_PARAMS,
  DEFAULT_HARMONIC_PARAMS,
  DEFAULT_SLCI_FIRST_ORDER_PARAMS,
  DEFAULT_SLCI_SECOND_ORDER_PARAMS,
  evaluateBodeFirstOrder,
  evaluateBodeSecondOrder,
  evaluateDampedOscillator,
  evaluateHarmonicOscillator,
  evaluateSlciFirstOrderStep,
  evaluateSlciSecondOrderStep,
  sampleBodeFirstOrder,
  sampleBodeSecondOrder,
  sampleDampedOscillator,
  sampleHarmonicOscillator,
  sampleSlciFirstOrderStep,
  sampleSlciSecondOrderStep,
} from './oscillateursSlci';

describe('oscillateursSlci — oscillateur harmonique', () => {
  it('résout exactement l’exercice du cours Outils 3 : x\'\' + 4x = 12, x(0)=2, v(0)=2√3', () => {
    const params = { omega0: 2, x0: 2, v0: 2 * Math.sqrt(3), b0: 12, duration: 6 };
    const c = analyzeHarmonicOscillator(params);

    expect(c.equilibrium).toBeCloseTo(3, 12);
    expect(c.k1).toBeCloseTo(-1, 12);
    expect(c.k2).toBeCloseTo(Math.sqrt(3), 12);
    expect(c.amplitude).toBeCloseTo(2, 12);
    expect(c.phaseRad).toBeCloseTo((-2 * Math.PI) / 3, 12);
    expect(c.period).toBeCloseTo(Math.PI, 12);

    const s0 = evaluateHarmonicOscillator(params, 0);
    expect(s0.x).toBeCloseTo(2, 12);
    expect(s0.v).toBeCloseTo(2 * Math.sqrt(3), 12);
  });

  it('conserve l’énergie mécanique réduite et vérifie l’EDL2 sur toute la durée', () => {
    const params = { omega0: 3.5, x0: -1.2, v0: 4.1, b0: 7.0, duration: 5 };
    const c = analyzeHarmonicOscillator(params);
    const samples = sampleHarmonicOscillator(params, 100);

    expect(samples).toHaveLength(100);
    for (const s of samples) {
      const em = 0.5 * (s.v * s.v + params.omega0 * params.omega0 * (s.x - c.equilibrium) ** 2);
      expect(em).toBeCloseTo(c.reducedEnergy, 10);
      expect(s.a + params.omega0 * params.omega0 * s.x).toBeCloseTo(params.b0, 10);
    }
  });

  it('gère le cas limite d’équilibre immobile x(0) = x_p, v(0) = 0', () => {
    const c = analyzeHarmonicOscillator({ omega0: 2, x0: 3, v0: 0, b0: 12, duration: 2 });
    expect(c.amplitude).toBe(0);
    expect(c.phaseRad).toBe(0);
    expect(c.reducedEnergy).toBe(0);
  });
});

describe('oscillateursSlci — oscillateur amorti', () => {
  it('reproduit exactement les 3 régimes (pseudo-périodique, critique, apériodique) et vérifie l’EDL2 par différences finies', () => {
    const h = 1e-6;
    const cases = [
      { omega0: 5, dampingRatio: 0.4, expectedRegime: 'pseudo-periodique' as const },
      { omega0: 5, dampingRatio: 1.0, expectedRegime: 'critique' as const },
      { omega0: 5, dampingRatio: 1.8, expectedRegime: 'aperiodique' as const },
      { omega0: 5, dampingRatio: 0.0, expectedRegime: 'harmonique' as const },
    ];

    for (const tc of cases) {
      const params = { ...DEFAULT_DAMPED_PARAMS, omega0: tc.omega0, dampingRatio: tc.dampingRatio, x0: 1.5, v0: -0.8, b0: 50 };
      const c = analyzeDampedOscillator(params);
      expect(c.regime).toBe(tc.expectedRegime);
      expect(c.equilibrium).toBeCloseTo(2, 12);

      // CI exactes en t = 0
      const s0 = evaluateDampedOscillator(params, 0);
      expect(s0.x).toBeCloseTo(params.x0, 12);
      expect(s0.v).toBeCloseTo(params.v0, 12);

      // Vérification EDL2 + dérivées numériques en t = 0.7 s
      const t = 0.7;
      const st = evaluateDampedOscillator(params, t);
      const prev = evaluateDampedOscillator(params, t - h);
      const next = evaluateDampedOscillator(params, t + h);
      const vNum = (next.x - prev.x) / (2 * h);
      const aNum = (next.v - prev.v) / (2 * h);

      expect(Math.abs(st.v - vNum)).toBeLessThan(1e-7);
      expect(Math.abs(st.a - aNum)).toBeLessThan(1e-6);
      expect(st.a + 2 * c.dampingCoeff * st.v + params.omega0 ** 2 * st.x).toBeCloseTo(params.b0, 10);
    }
  });

  it('vérifie Q = 1.25 et ω\' = √21 pour l’exemple Outils 4 (ω₀=5, ξ_phys=2 => ζ=0.4)', () => {
    const c = analyzeDampedOscillator({ omega0: 5, dampingRatio: 0.4, x0: 1, v0: 0, b0: 50, duration: 5 });
    expect(c.dampingCoeff).toBeCloseTo(2, 12);
    expect(c.qualityFactor).toBeCloseTo(1.25, 12);
    expect(c.pseudoOmega).toBeCloseTo(Math.sqrt(21), 12);
    expect(sampleDampedOscillator({ ...DEFAULT_DAMPED_PARAMS }, 50)).toHaveLength(50);
  });
});

describe('oscillateursSlci — SLCI 1er et 2nd ordre', () => {
  it('calcule exactement la réponse indicielle 1er ordre (63.2 % à τ, 95 % à t_5%, causalité t < 0)', () => {
    const params = { gain: 5, tau: 0.4, stepAmplitude: 2, duration: 2 };
    const m = analyzeSlciFirstOrder(params);

    expect(m.steadyState).toBeCloseTo(10, 12);
    expect(m.initialSlope).toBeCloseTo(25, 12);
    expect(m.valueAtTau).toBeCloseTo(10 * (1 - Math.exp(-1)), 12);
    expect(m.settlingTime5Percent).toBeCloseTo(0.4 * Math.log(20), 12);

    expect(evaluateSlciFirstOrderStep(params, -0.1).output).toBe(0);
    expect(evaluateSlciFirstOrderStep(params, 0).output).toBe(0);
    expect(evaluateSlciFirstOrderStep(params, params.tau).output).toBeCloseTo(m.valueAtTau, 12);
    expect(evaluateSlciFirstOrderStep(params, m.settlingTime5Percent).output).toBeCloseTo(9.5, 12);
    expect(sampleSlciFirstOrderStep(DEFAULT_SLCI_FIRST_ORDER_PARAMS, 60)).toHaveLength(60);
  });

  it('calcule exactement le 2nd ordre : tangente horizontale en 0+, dépassement D1% et t_5% optimal (ξ ≈ 0.70)', () => {
    const params = { gain: 4, omega0: 10, dampingRatio: 0.7, stepAmplitude: 1, duration: 2 };
    const m = analyzeSlciSecondOrder(params);

    expect(m.regime).toBe('pseudo-periodique');
    expect(m.steadyState).toBeCloseTo(4, 12);
    expect(m.overshootPercent).toBeCloseTo(4.6, 1); // ~4.6 % à ξ = 0.70 (< 5 %)
    expect(m.settlingTime5Percent * params.omega0).toBeCloseTo(2.9, 1); // ω₀·t_5% ≈ 2.90 (optimum ≈ 3)

    // Discontinuité de l'abaque autour de ξ_opt ≈ 0.6901 (D1% = 5 %)
    const justBelowOpt = analyzeSlciSecondOrder({ ...params, dampingRatio: 0.689 });
    const justAboveOpt = analyzeSlciSecondOrder({ ...params, dampingRatio: 0.691 });
    expect(justBelowOpt.overshootPercent).toBeGreaterThan(5);
    expect(justAboveOpt.overshootPercent).toBeLessThan(5);
    expect(justBelowOpt.settlingTime5Percent).toBeGreaterThan(justAboveOpt.settlingTime5Percent);

    // Tangente horizontale à l'origine
    const s0 = evaluateSlciSecondOrderStep(params, 0);
    expect(s0.output).toBe(0);
    expect(s0.derivative).toBeCloseTo(0, 12);

    // Valeur au premier pic t1 = π / ω_p
    const sPeak = evaluateSlciSecondOrderStep(params, m.peakTime!);
    expect(sPeak.derivative).toBeCloseTo(0, 10);
    expect(((sPeak.output - m.steadyState) / m.steadyState) * 100).toBeCloseTo(m.overshootPercent, 10);

    // Régime critique : ω₀·t_5% ≈ 4.744
    const crit = analyzeSlciSecondOrder({ ...params, dampingRatio: 1 });
    expect(crit.overshootPercent).toBe(0);
    expect(crit.settlingTime5Percent * params.omega0).toBeCloseTo(4.744, 2);

    // Régime harmonique : t_5% = +Infinity, D1% = 100 %
    const harm = analyzeSlciSecondOrder({ ...params, dampingRatio: 0 });
    expect(harm.settlingTime5Percent).toBe(Infinity);
    expect(harm.overshootPercent).toBe(100);

    expect(sampleSlciSecondOrderStep(DEFAULT_SLCI_SECOND_ORDER_PARAMS, 80)).toHaveLength(80);
  });
});

describe('oscillateursSlci — diagrammes de Bode', () => {
  it('vérifie les repères exacts du 1er ordre (-3 dB et -45° en ω₀, pente -20 dB/déc)', () => {
    const p = { gain: 10, omega0: 50 };
    const atW0 = evaluateBodeFirstOrder(p, 50);
    expect(atW0.gainDb).toBeCloseTo(20 - 10 * Math.log10(2), 10);
    expect(atW0.phaseDeg).toBeCloseTo(-45, 10);

    const at100W0 = evaluateBodeFirstOrder(p, 5000);
    const at1000W0 = evaluateBodeFirstOrder(p, 50000);
    expect(at1000W0.gainDb - at100W0.gainDb).toBeCloseTo(-20, 2);
    expect(sampleBodeFirstOrder(p, 0.5, 5000, 100)).toHaveLength(100);
  });

  it('vérifie l’exercice du cours SI 4E (K=10, ω₀=50, ξ=0.5) et le seuil de résonance ξ < √2/2', () => {
    const p = { gain: 10, omega0: 50, dampingRatio: 0.5 };
    const res = analyzeBodeSecondOrderResonance(p);
    expect(res.hasResonance).toBe(true);
    expect(res.resonanceOmega).toBeCloseTo(50 * Math.SQRT1_2, 10);
    expect(res.gainAtOmega0Db).toBeCloseTo(20, 10);

    const atW0 = evaluateBodeSecondOrder(p, 50);
    expect(atW0.gainDb).toBeCloseTo(20, 10);
    expect(atW0.phaseDeg).toBeCloseTo(-90, 10);

    // Continuité de la phase en passant ω₀ (reste dans ]-180°, 0°[)
    const below = evaluateBodeSecondOrder(p, 49);
    const above = evaluateBodeSecondOrder(p, 51);
    expect(below.phaseDeg).toBeGreaterThan(-90);
    expect(above.phaseDeg).toBeLessThan(-90);
    expect(above.phaseDeg).toBeGreaterThan(-180);

    // Pas de résonance pour ξ >= √2/2
    const noRes = analyzeBodeSecondOrderResonance({ gain: 10, omega0: 50, dampingRatio: 0.71 });
    expect(noRes.hasResonance).toBe(false);
    expect(noRes.resonanceOmega).toBeNull();
    expect(sampleBodeSecondOrder(p, 0.5, 5000, 120)).toHaveLength(120);
  });

  it('rejette les paramètres hors domaine ou non finis', () => {
    expect(() => analyzeHarmonicOscillator({ ...DEFAULT_HARMONIC_PARAMS, omega0: 0 })).toThrow(RangeError);
    expect(() => evaluateDampedOscillator(DEFAULT_DAMPED_PARAMS, -0.5)).toThrow(RangeError);
    expect(() => analyzeSlciFirstOrder({ ...DEFAULT_SLCI_FIRST_ORDER_PARAMS, tau: -1 })).toThrow(RangeError);
    expect(() => evaluateBodeFirstOrder({ gain: 0, omega0: 10 }, 10)).toThrow(RangeError);
    expect(() => sampleBodeSecondOrder({ gain: 1, omega0: 10, dampingRatio: 0.5 }, 100, 10)).toThrow(RangeError);
  });
});
