import { useMemo, useState } from 'react';
import {
  DEFAULT_DAMPED_PARAMS,
  DEFAULT_HARMONIC_PARAMS,
  DEFAULT_SLCI_FIRST_ORDER_PARAMS,
  DEFAULT_SLCI_SECOND_ORDER_PARAMS,
  analyzeBodeSecondOrderResonance,
  analyzeDampedOscillator,
  analyzeHarmonicOscillator,
  analyzeSlciFirstOrder,
  analyzeSlciSecondOrder,
  sampleBodeFirstOrder,
  sampleBodeSecondOrder,
  sampleDampedOscillator,
  sampleHarmonicOscillator,
  sampleSlciFirstOrderStep,
  sampleSlciSecondOrderStep,
  type DampingRegime,
} from '../../sim';
import {
  InteractivePanel,
  type InteractiveLegendItem,
  type InteractiveReadoutItem,
} from '../InteractivePanel';

export type OscillateurSlciMode =
  | 'harmonique'
  | 'amorti'
  | 'slci-1'
  | 'slci-2'
  | 'bode';

export interface OscillateurSlciViewerProps {
  mode: OscillateurSlciMode;
  inline?: boolean;
  initialSubView?: 'temporel' | 'phase';
}

const COLOR_PRIMARY = '#1D3557';
const COLOR_SECONDARY = '#0F5C5C';
const COLOR_ACCENT = '#9A3B1B';
const COLOR_AUX = '#475569';
const COLOR_GRID = '#E5E9EF';
const COLOR_AXIS = '#525B65';

const REGIME_LABELS: Readonly<Record<DampingRegime, string>> = {
  harmonique: 'Harmonique (non amorti)',
  'pseudo-periodique': 'Pseudo-périodique',
  critique: 'Critique',
  aperiodique: 'Apériodique',
};

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '∞';
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(digits).replace('.', ',');
}

function buildPolylinePath(
  points: ReadonlyArray<{ x: number; y: number }>,
): string {
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

export function OscillateurSlciViewer({
  mode,
  inline = true,
  initialSubView = 'temporel',
}: OscillateurSlciViewerProps) {
  // Harmonique
  const [hOmega0, setHOmega0] = useState<number>(Number(DEFAULT_HARMONIC_PARAMS.omega0.toFixed(1)));
  const [hX0, setHX0] = useState<number>(DEFAULT_HARMONIC_PARAMS.x0);
  const [hV0, setHV0] = useState<number>(DEFAULT_HARMONIC_PARAMS.v0);
  const [hB0, setHB0] = useState<number>(DEFAULT_HARMONIC_PARAMS.b0);
  const [hView, setHView] = useState<'temporel' | 'phase'>(initialSubView);

  // Amorti
  const [dOmega0, setDOmega0] = useState<number>(DEFAULT_DAMPED_PARAMS.omega0);
  const [dZeta, setDZeta] = useState<number>(DEFAULT_DAMPED_PARAMS.dampingRatio);
  const [dX0, setDX0] = useState<number>(DEFAULT_DAMPED_PARAMS.x0);
  const [dV0, setDV0] = useState<number>(DEFAULT_DAMPED_PARAMS.v0);

  // SLCI 1er ordre
  const [s1Gain, setS1Gain] = useState<number>(DEFAULT_SLCI_FIRST_ORDER_PARAMS.gain);
  const [s1Tau, setS1Tau] = useState<number>(DEFAULT_SLCI_FIRST_ORDER_PARAMS.tau);
  const [s1Step, setS1Step] = useState<number>(DEFAULT_SLCI_FIRST_ORDER_PARAMS.stepAmplitude);

  // SLCI 2nd ordre
  const [s2Gain, setS2Gain] = useState<number>(DEFAULT_SLCI_SECOND_ORDER_PARAMS.gain);
  const [s2Omega0, setS2Omega0] = useState<number>(DEFAULT_SLCI_SECOND_ORDER_PARAMS.omega0);
  const [s2Zeta, setS2Zeta] = useState<number>(DEFAULT_SLCI_SECOND_ORDER_PARAMS.dampingRatio);

  // Bode
  const [bodeOrder, setBodeOrder] = useState<1 | 2>(2);
  const [bodeGain, setBodeGain] = useState<number>(1.0);
  const [bodeOmega0, setBodeOmega0] = useState<number>(10.0);
  const [bodeZeta, setBodeZeta] = useState<number>(0.3);

  const handleReset = () => {
    setHOmega0(Number(DEFAULT_HARMONIC_PARAMS.omega0.toFixed(1)));
    setHX0(DEFAULT_HARMONIC_PARAMS.x0);
    setHV0(DEFAULT_HARMONIC_PARAMS.v0);
    setHB0(DEFAULT_HARMONIC_PARAMS.b0);
    setHView(initialSubView);

    setDOmega0(DEFAULT_DAMPED_PARAMS.omega0);
    setDZeta(DEFAULT_DAMPED_PARAMS.dampingRatio);
    setDX0(DEFAULT_DAMPED_PARAMS.x0);
    setDV0(DEFAULT_DAMPED_PARAMS.v0);

    setS1Gain(DEFAULT_SLCI_FIRST_ORDER_PARAMS.gain);
    setS1Tau(DEFAULT_SLCI_FIRST_ORDER_PARAMS.tau);
    setS1Step(DEFAULT_SLCI_FIRST_ORDER_PARAMS.stepAmplitude);

    setS2Gain(DEFAULT_SLCI_SECOND_ORDER_PARAMS.gain);
    setS2Omega0(DEFAULT_SLCI_SECOND_ORDER_PARAMS.omega0);
    setS2Zeta(DEFAULT_SLCI_SECOND_ORDER_PARAMS.dampingRatio);

    setBodeOrder(2);
    setBodeGain(1.0);
    setBodeOmega0(10.0);
    setBodeZeta(0.3);
  };

  // Calculs purs consommés depuis src/sim/oscillateursSlci.ts
  const harmonicData = useMemo(() => {
    if (mode !== 'harmonique') return null;
    const params = {
      omega0: hOmega0,
      x0: hX0,
      v0: hV0,
      b0: hB0,
      duration: Math.max(3, Math.min(12, (3 * 2 * Math.PI) / hOmega0)),
    };
    return {
      params,
      info: analyzeHarmonicOscillator(params),
      samples: sampleHarmonicOscillator(params, 200),
    };
  }, [mode, hOmega0, hX0, hV0, hB0]);

  const dampedData = useMemo(() => {
    if (mode !== 'amorti') return null;
    const params = {
      omega0: dOmega0,
      dampingRatio: dZeta,
      x0: dX0,
      v0: dV0,
      b0: 0,
      duration: 6.0,
    };
    const critParams = { ...params, dampingRatio: 1.0 };
    return {
      params,
      info: analyzeDampedOscillator(params),
      samples: sampleDampedOscillator(params, 220),
      critSamples: sampleDampedOscillator(critParams, 220),
    };
  }, [mode, dOmega0, dZeta, dX0, dV0]);

  const slci1Data = useMemo(() => {
    if (mode !== 'slci-1') return null;
    const duration = Math.max(3, Math.min(30, 5.5 * s1Tau));
    const params = { gain: s1Gain, tau: s1Tau, stepAmplitude: s1Step, duration };
    return {
      params,
      info: analyzeSlciFirstOrder(params),
      samples: sampleSlciFirstOrderStep(params, 180),
    };
  }, [mode, s1Gain, s1Tau, s1Step]);

  const slci2Data = useMemo(() => {
    if (mode !== 'slci-2') return null;
    const duration = Math.max(3, Math.min(25, (14 / s2Omega0) * Math.max(1, s2Zeta)));
    const params = {
      gain: s2Gain,
      omega0: s2Omega0,
      dampingRatio: s2Zeta,
      stepAmplitude: 1.0,
      duration,
    };
    return {
      params,
      info: analyzeSlciSecondOrder(params),
      samples: sampleSlciSecondOrderStep(params, 220),
    };
  }, [mode, s2Gain, s2Omega0, s2Zeta]);

  const bodeData = useMemo(() => {
    if (mode !== 'bode') return null;
    const omegaMin = 0.01 * bodeOmega0;
    const omegaMax = 100 * bodeOmega0;
    if (bodeOrder === 1) {
      return {
        order: 1 as const,
        omegaMin,
        omegaMax,
        points: sampleBodeFirstOrder({ gain: bodeGain, omega0: bodeOmega0 }, omegaMin, omegaMax, 180),
        resonance: null,
      };
    }
    const params = { gain: bodeGain, omega0: bodeOmega0, dampingRatio: bodeZeta };
    return {
      order: 2 as const,
      omegaMin,
      omegaMax,
      points: sampleBodeSecondOrder(params, omegaMin, omegaMax, 200),
      resonance: analyzeBodeSecondOrderResonance(params),
    };
  }, [mode, bodeOrder, bodeGain, bodeOmega0, bodeZeta]);

  // Rendu SVG 2D
  const W = 640;
  const H = 350;
  const pad = { left: 56, right: 24, top: 22, bottom: 38 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  if (mode === 'harmonique' && harmonicData) {
    const { params, info, samples } = harmonicData;
    const readouts: InteractiveReadoutItem[] = [
      { label: 'T₀', value: fmt(info.period), unit: 's' },
      { label: 'f₀', value: fmt(info.frequency), unit: 'Hz' },
      { label: 'A_m', value: fmt(info.amplitude), unit: 'm' },
      { label: 'φ', value: fmt(info.phaseRad), unit: 'rad' },
      { label: 'E_m/m', value: fmt(info.reducedEnergy), unit: 'J/kg' },
    ];

    const legend: InteractiveLegendItem[] =
      hView === 'temporel'
        ? [
            { label: 'Élongation x(t)', color: COLOR_PRIMARY },
            { label: 'Équilibre x_p', color: COLOR_ACCENT, dashed: true },
            { label: 'Enveloppe x_p ± A_m', color: COLOR_AUX, dashed: true },
          ]
        : [
            { label: 'Trajectoire de phase (x, v)', color: COLOR_PRIMARY },
            { label: 'Condition initiale (x₀, v₀)', color: COLOR_ACCENT },
          ];

    let svgContent: React.ReactNode;
    if (hView === 'temporel') {
      const yMinRaw = info.equilibrium - Math.max(info.amplitude, 0.5) * 1.25;
      const yMaxRaw = info.equilibrium + Math.max(info.amplitude, 0.5) * 1.25;
      const mapX = (t: number) => pad.left + (t / params.duration) * plotW;
      const mapY = (y: number) => pad.top + ((yMaxRaw - y) / (yMaxRaw - yMinRaw)) * plotH;

      const curvePath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.x) })));
      const yZero = mapY(0);
      const yEq = mapY(info.equilibrium);
      const yUp = mapY(info.equilibrium + info.amplitude);
      const yLow = mapY(info.equilibrium - info.amplitude);

      svgContent = (
        <>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = pad.left + f * plotW;
            const y = pad.top + f * plotH;
            return (
              <g key={f}>
                <line x1={x} y1={pad.top} x2={x} y2={H - pad.bottom} stroke={COLOR_GRID} />
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={COLOR_GRID} />
                <text x={x - 10} y={H - 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
                  {fmt(f * params.duration, 1)}s
                </text>
              </g>
            );
          })}
          {yZero >= pad.top && yZero <= H - pad.bottom && (
            <line x1={pad.left} y1={yZero} x2={W - pad.right} y2={yZero} stroke={COLOR_AXIS} strokeWidth={1.25} />
          )}
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={H - pad.bottom} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <line x1={pad.left} y1={yEq} x2={W - pad.right} y2={yEq} stroke={COLOR_ACCENT} strokeDasharray="5 4" strokeWidth={1.25} />
          <line x1={pad.left} y1={yUp} x2={W - pad.right} y2={yUp} stroke={COLOR_AUX} strokeDasharray="3 4" strokeWidth={1} />
          <line x1={pad.left} y1={yLow} x2={W - pad.right} y2={yLow} stroke={COLOR_AUX} strokeDasharray="3 4" strokeWidth={1} />
          <path d={curvePath} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.25} />
          <text x={pad.left + 8} y={pad.top + 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
            x(t) [m]
          </text>
        </>
      );
    } else {
      const maxDx = Math.max(info.amplitude, 0.5) * 1.3;
      const maxV = Math.max(info.amplitude * params.omega0, 1) * 1.3;
      const mapX = (xVal: number) =>
        pad.left + ((xVal - (info.equilibrium - maxDx)) / (2 * maxDx)) * plotW;
      const mapY = (vVal: number) => pad.top + ((maxV - vVal) / (2 * maxV)) * plotH;
      const path = buildPolylinePath(samples.map((s) => ({ x: mapX(s.x), y: mapY(s.v) })));
      const cx = mapX(info.equilibrium);
      const cy = mapY(0);
      svgContent = (
        <>
          <line x1={pad.left} y1={cy} x2={W - pad.right} y2={cy} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <line x1={cx} y1={pad.top} x2={cx} y2={H - pad.bottom} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <path d={path} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.25} />
          <circle cx={mapX(params.x0)} cy={mapY(params.v0)} r={5} fill={COLOR_ACCENT} />
          <text x={W - 64} y={cy - 8} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
            x [m]
          </text>
          <text x={cx + 8} y={pad.top + 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
            v = dx/dt [m/s]
          </text>
        </>
      );
    }

    return (
      <InteractivePanel
        title="Oscillateur harmonique · Réponse temporelle et portrait de phase"
        theme="light"
        badge="SIMULATION 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Représentation</span>
              <div className="interactive-panel__segmented" role="group" aria-label="Vue oscillateur harmonique">
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={hView === 'temporel'}
                  onClick={() => setHView('temporel')}
                >
                  Temporel x(t)
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={hView === 'phase'}
                  onClick={() => setHView('phase')}
                >
                  Portrait de phase
                </button>
              </div>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Pulsation propre ω₀</span>
                <span className="interactive-panel__control-value">{fmt(hOmega0, 1)} rad/s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1}
                max={20}
                step={0.5}
                value={hOmega0}
                onChange={(e) => setHOmega0(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Position initiale x₀</span>
                <span className="interactive-panel__control-value">{fmt(hX0, 1)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-3}
                max={3}
                step={0.1}
                value={hX0}
                onChange={(e) => setHX0(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Vitesse initiale v₀</span>
                <span className="interactive-panel__control-value">{fmt(hV0, 1)} m/s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-10}
                max={10}
                step={0.5}
                value={hV0}
                onChange={(e) => setHV0(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Second membre B₀</span>
                <span className="interactive-panel__control-value">{fmt(hB0, 1)} m/s²</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-20}
                max={20}
                step={1}
                value={hB0}
                onChange={(e) => setHB0(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Oscillateur harmonique">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {svgContent}
        </svg>
      </InteractivePanel>
    );
  }

  if (mode === 'amorti' && dampedData) {
    const { params, info, samples, critSamples } = dampedData;
    const maxAbs = Math.max(
      1,
      ...samples.map((s) => Math.max(Math.abs(s.x), Math.abs(s.envelopeUpper))),
    );
    const yBound = maxAbs * 1.15;
    const mapX = (t: number) => pad.left + (t / params.duration) * plotW;
    const mapY = (y: number) => pad.top + ((yBound - y) / (2 * yBound)) * plotH;

    const curvePath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.x) })));
    const critPath = buildPolylinePath(critSamples.map((s) => ({ x: mapX(s.t), y: mapY(s.x) })));
    const envUpPath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.envelopeUpper) })));
    const envLowPath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.envelopeLower) })));

    const legend: InteractiveLegendItem[] = [
      { label: 'Réponse libre x(t)', color: COLOR_PRIMARY },
      { label: 'Référence critique (ζ = 1)', color: COLOR_SECONDARY, dashed: true },
      ...(info.regime === 'pseudo-periodique'
        ? [{ label: 'Enveloppe ±e^(-ζω₀t)', color: COLOR_ACCENT, dashed: true }]
        : []),
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'Régime', value: REGIME_LABELS[info.regime] },
      { label: 'Q', value: fmt(info.qualityFactor) },
      { label: 'τ_décr', value: fmt(info.decayTimeConstant), unit: 's' },
      ...(info.pseudoPeriod !== null
        ? [{ label: "T'", value: fmt(info.pseudoPeriod), unit: 's' }]
        : []),
    ];

    return (
      <InteractivePanel
        title="Oscillateur amorti & circuit RLC libre · Régimes transitoires"
        theme="light"
        badge="SIMULATION 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Régime rapide</span>
              <div className="interactive-panel__segmented" role="group" aria-label="Régimes amortis">
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={dZeta < 0.99}
                  onClick={() => setDZeta(0.2)}
                >
                  Pseudo-pér.
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={Math.abs(dZeta - 1) <= 0.01}
                  onClick={() => setDZeta(1.0)}
                >
                  Critique
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={dZeta > 1.01}
                  onClick={() => setDZeta(2.0)}
                >
                  Apériodique
                </button>
              </div>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Amortissement réduit ζ</span>
                <span className="interactive-panel__control-value">{fmt(dZeta)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0}
                max={3}
                step={0.05}
                value={dZeta}
                onChange={(e) => setDZeta(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Pulsation propre ω₀</span>
                <span className="interactive-panel__control-value">{fmt(dOmega0, 1)} rad/s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1}
                max={15}
                step={0.5}
                value={dOmega0}
                onChange={(e) => setDOmega0(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Position initiale x₀</span>
                <span className="interactive-panel__control-value">{fmt(dX0, 1)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-2}
                max={2}
                step={0.1}
                value={dX0}
                onChange={(e) => setDX0(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Oscillateur amorti">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = pad.left + f * plotW;
            const y = pad.top + f * plotH;
            return (
              <g key={f}>
                <line x1={x} y1={pad.top} x2={x} y2={H - pad.bottom} stroke={COLOR_GRID} />
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={COLOR_GRID} />
                <text x={x - 10} y={H - 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
                  {fmt(f * params.duration, 1)}s
                </text>
              </g>
            );
          })}
          <line x1={pad.left} y1={mapY(0)} x2={W - pad.right} y2={mapY(0)} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={H - pad.bottom} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <path d={critPath} fill="none" stroke={COLOR_SECONDARY} strokeWidth={1.5} strokeDasharray="5 4" />
          {info.regime === 'pseudo-periodique' && (
            <>
              <path d={envUpPath} fill="none" stroke={COLOR_ACCENT} strokeWidth={1.25} strokeDasharray="4 4" />
              <path d={envLowPath} fill="none" stroke={COLOR_ACCENT} strokeWidth={1.25} strokeDasharray="4 4" />
            </>
          )}
          <path d={curvePath} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.25} />
          <text x={pad.left + 8} y={pad.top + 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
            x(t) ou u_C(t)
          </text>
        </svg>
      </InteractivePanel>
    );
  }

  if (mode === 'slci-1' && slci1Data) {
    const { params, info, samples } = slci1Data;
    const yMax = Math.max(Math.abs(info.steadyState) * 1.25, 1);
    const yMin = info.steadyState < 0 ? -yMax : -0.1 * yMax;
    const mapX = (t: number) => pad.left + (t / params.duration) * plotW;
    const mapY = (y: number) => pad.top + ((yMax - y) / (yMax - yMin)) * plotH;

    const curvePath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.output) })));
    const xTau = mapX(params.tau);
    const yTau = mapY(info.valueAtTau);
    const xT5 = mapX(info.settlingTime5Percent);
    const yInf = mapY(info.steadyState);

    const legend: InteractiveLegendItem[] = [
      { label: 'Réponse indicielle s(t)', color: COLOR_PRIMARY },
      { label: 'Tangente en 0⁺ (coupe K·e₀ en τ)', color: COLOR_SECONDARY, dashed: true },
      { label: 'Asymptote K·e₀', color: COLOR_ACCENT, dashed: true },
    ];
    const readouts: InteractiveReadoutItem[] = [
      { label: 's_∞', value: fmt(info.steadyState) },
      { label: 's(τ)', value: fmt(info.valueAtTau) },
      { label: 't_5%', value: fmt(info.settlingTime5Percent), unit: 's' },
      { label: "s'(0⁺)", value: fmt(info.initialSlope), unit: 's⁻¹' },
    ];

    return (
      <InteractivePanel
        title="SLCI · Réponse indicielle d'un système du 1er ordre"
        theme="light"
        badge="SIMULATION 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Gain statique K</span>
                <span className="interactive-panel__control-value">{fmt(s1Gain, 1)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.5}
                max={5}
                step={0.1}
                value={s1Gain}
                onChange={(e) => setS1Gain(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Constante de temps τ</span>
                <span className="interactive-panel__control-value">{fmt(s1Tau, 2)} s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.2}
                max={4}
                step={0.1}
                value={s1Tau}
                onChange={(e) => setS1Tau(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Échelon d'entrée e₀</span>
                <span className="interactive-panel__control-value">{fmt(s1Step, 1)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.5}
                max={3}
                step={0.1}
                value={s1Step}
                onChange={(e) => setS1Step(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Réponse indicielle SLCI 1er ordre">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = pad.left + f * plotW;
            const y = pad.top + f * plotH;
            return (
              <g key={f}>
                <line x1={x} y1={pad.top} x2={x} y2={H - pad.bottom} stroke={COLOR_GRID} />
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={COLOR_GRID} />
                <text x={x - 10} y={H - 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
                  {fmt(f * params.duration, 1)}s
                </text>
              </g>
            );
          })}
          <line x1={pad.left} y1={mapY(0)} x2={W - pad.right} y2={mapY(0)} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={H - pad.bottom} stroke={COLOR_AXIS} strokeWidth={1.25} />
          {/* Asymptote */}
          <line x1={pad.left} y1={yInf} x2={W - pad.right} y2={yInf} stroke={COLOR_ACCENT} strokeDasharray="5 4" strokeWidth={1.5} />
          {/* Tangente en 0+ */}
          <line x1={mapX(0)} y1={mapY(0)} x2={xTau} y2={yInf} stroke={COLOR_SECONDARY} strokeDasharray="4 3" strokeWidth={1.5} />
          {/* Repères τ et t5% */}
          <line x1={xTau} y1={mapY(0)} x2={xTau} y2={yInf} stroke={COLOR_AUX} strokeDasharray="2 3" />
          <line x1={xT5} y1={mapY(0)} x2={xT5} y2={mapY(0.95 * info.steadyState)} stroke={COLOR_AUX} strokeDasharray="2 3" />
          <path d={curvePath} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.5} />
          <circle cx={xTau} cy={yTau} r={4.5} fill={COLOR_SECONDARY} />
          <circle cx={xT5} cy={mapY(0.95 * info.steadyState)} r={4.5} fill={COLOR_ACCENT} />
          <text x={xTau + 5} y={yTau + 14} fill={COLOR_SECONDARY} fontSize={11} fontFamily="JetBrains Mono, monospace">
            63% (τ)
          </text>
          <text x={xT5 + 5} y={mapY(0.95 * info.steadyState) + 14} fill={COLOR_ACCENT} fontSize={11} fontFamily="JetBrains Mono, monospace">
            t_5% ≈ 3τ
          </text>
        </svg>
      </InteractivePanel>
    );
  }

  if (mode === 'slci-2' && slci2Data) {
    const { params, info, samples } = slci2Data;
    const peakVal = Math.max(info.steadyState * 1.15, ...samples.map((s) => s.output));
    const yMax = Math.max(peakVal * 1.12, 1.2);
    const yMin = -0.1 * yMax;
    const mapX = (t: number) => pad.left + (t / params.duration) * plotW;
    const mapY = (y: number) => pad.top + ((yMax - y) / (yMax - yMin)) * plotH;

    const curvePath = buildPolylinePath(samples.map((s) => ({ x: mapX(s.t), y: mapY(s.output) })));
    const yInf = mapY(info.steadyState);
    const yPlus5 = mapY(info.steadyState * 1.05);
    const yMinus5 = mapY(info.steadyState * 0.95);

    const legend: InteractiveLegendItem[] = [
      { label: 'Sortie s(t)', color: COLOR_PRIMARY },
      { label: 'Valeur finale s_∞', color: COLOR_ACCENT, dashed: true },
      { label: 'Bande ±5 %', color: COLOR_AUX, dashed: true },
      ...(Number.isFinite(info.settlingTime5Percent)
        ? [{ label: 'Temps de réponse t_5%', color: COLOR_SECONDARY, dashed: true }]
        : []),
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'Régime', value: REGIME_LABELS[info.regime] },
      { label: 'D₁%', value: fmt(info.overshootPercent, 1), unit: '%' },
      { label: 't_5%', value: fmt(info.settlingTime5Percent), unit: 's' },
      ...(info.peakTime !== null ? [{ label: 't₁', value: fmt(info.peakTime), unit: 's' }] : []),
    ];

    return (
      <InteractivePanel
        title="SLCI · Réponse indicielle d'un système du 2nd ordre"
        theme="light"
        badge="SIMULATION 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Amortissement ξ</span>
                <span className="interactive-panel__control-value">{fmt(s2Zeta)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.05}
                max={2.5}
                step={0.05}
                value={s2Zeta}
                onChange={(e) => setS2Zeta(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Pulsation propre ω₀</span>
                <span className="interactive-panel__control-value">{fmt(s2Omega0, 1)} rad/s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1}
                max={15}
                step={0.5}
                value={s2Omega0}
                onChange={(e) => setS2Omega0(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Gain statique K</span>
                <span className="interactive-panel__control-value">{fmt(s2Gain, 1)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.5}
                max={4}
                step={0.1}
                value={s2Gain}
                onChange={(e) => setS2Gain(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Réponse indicielle SLCI 2nd ordre">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const x = pad.left + f * plotW;
            const y = pad.top + f * plotH;
            return (
              <g key={f}>
                <line x1={x} y1={pad.top} x2={x} y2={H - pad.bottom} stroke={COLOR_GRID} />
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={COLOR_GRID} />
                <text x={x - 10} y={H - 14} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
                  {fmt(f * params.duration, 1)}s
                </text>
              </g>
            );
          })}
          {/* Bande ±5% */}
          <rect
            x={pad.left}
            y={Math.min(yPlus5, yMinus5)}
            width={plotW}
            height={Math.abs(yMinus5 - yPlus5)}
            fill="rgba(71, 85, 105, 0.08)"
          />
          <line x1={pad.left} y1={yPlus5} x2={W - pad.right} y2={yPlus5} stroke={COLOR_AUX} strokeDasharray="3 3" />
          <line x1={pad.left} y1={yMinus5} x2={W - pad.right} y2={yMinus5} stroke={COLOR_AUX} strokeDasharray="3 3" />
          <line x1={pad.left} y1={yInf} x2={W - pad.right} y2={yInf} stroke={COLOR_ACCENT} strokeDasharray="5 4" strokeWidth={1.25} />
          <line x1={pad.left} y1={mapY(0)} x2={W - pad.right} y2={mapY(0)} stroke={COLOR_AXIS} strokeWidth={1.25} />
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={H - pad.bottom} stroke={COLOR_AXIS} strokeWidth={1.25} />
          {Number.isFinite(info.settlingTime5Percent) && info.settlingTime5Percent <= params.duration && (
            <line
              x1={mapX(info.settlingTime5Percent)}
              y1={pad.top}
              x2={mapX(info.settlingTime5Percent)}
              y2={H - pad.bottom}
              stroke={COLOR_SECONDARY}
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
          )}
          <path d={curvePath} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.5} />
        </svg>
      </InteractivePanel>
    );
  }

  // Mode Bode
  if (mode === 'bode' && bodeData) {
    const { points, omegaMin, omegaMax, resonance, order } = bodeData;
    const logMin = Math.log10(omegaMin);
    const logMax = Math.log10(omegaMax);
    const mapX = (logW: number) => pad.left + ((logW - logMin) / (logMax - logMin)) * plotW;

    const gainTop = 18;
    const gainH = 140;
    const phaseTop = 182;
    const phaseH = 130;

    const gMin = -60;
    const gMax = 30;
    const mapGain = (db: number) => gainTop + ((gMax - Math.max(gMin, Math.min(gMax, db))) / (gMax - gMin)) * gainH;

    const pMin = order === 1 ? -100 : -190;
    const pMax = 10;
    const mapPhase = (deg: number) => phaseTop + ((pMax - deg) / (pMax - pMin)) * phaseH;

    const realGainPath = buildPolylinePath(points.map((p) => ({ x: mapX(p.log10Omega), y: mapGain(p.gainDb) })));
    const asympGainPath = buildPolylinePath(points.map((p) => ({ x: mapX(p.log10Omega), y: mapGain(p.asymptoticGainDb) })));
    const realPhasePath = buildPolylinePath(points.map((p) => ({ x: mapX(p.log10Omega), y: mapPhase(p.phaseDeg) })));
    const asympPhasePath = buildPolylinePath(points.map((p) => ({ x: mapX(p.log10Omega), y: mapPhase(p.asymptoticPhaseDeg) })));

    const xW0 = mapX(Math.log10(bodeOmega0));
    const gainBfDb = 20 * Math.log10(bodeGain);

    const legend: InteractiveLegendItem[] = [
      { label: 'Gain réel G_dB', color: COLOR_PRIMARY },
      { label: 'Asymptote gain', color: COLOR_ACCENT, dashed: true },
      { label: 'Phase réelle φ', color: COLOR_SECONDARY },
      { label: 'Asymptote phase', color: COLOR_AUX, dashed: true },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: '20 log K', value: fmt(gainBfDb, 1), unit: 'dB' },
      { label: 'ω₀', value: fmt(bodeOmega0, 1), unit: 'rad/s' },
      ...(resonance
        ? [
            { label: 'Q', value: fmt(resonance.qualityFactor) },
            {
              label: 'Résonance ω_r',
              value:
                resonance.hasResonance && resonance.resonanceOmega !== null
                  ? `${fmt(resonance.resonanceOmega, 1)} rad/s (${fmt(resonance.resonanceGainDb ?? 0, 1)} dB)`
                  : 'Aucune (ξ ≥ √2/2)',
            },
          ]
        : [{ label: 'Pente HF', value: '−20', unit: 'dB/déc' }]),
    ];

    return (
      <InteractivePanel
        title="Analyse harmonique · Diagramme de Bode (gain et phase)"
        theme="light"
        badge="SIMULATION 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Ordre du filtre</span>
              <div className="interactive-panel__segmented" role="group" aria-label="Ordre du diagramme de Bode">
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={bodeOrder === 1}
                  onClick={() => setBodeOrder(1)}
                >
                  1er ordre
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={bodeOrder === 2}
                  onClick={() => setBodeOrder(2)}
                >
                  2nd ordre
                </button>
              </div>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Gain statique K</span>
                <span className="interactive-panel__control-value">{fmt(bodeGain, 1)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.2}
                max={10}
                step={0.2}
                value={bodeGain}
                onChange={(e) => setBodeGain(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Pulsation de cassure ω₀</span>
                <span className="interactive-panel__control-value">{fmt(bodeOmega0, 0)} rad/s</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1}
                max={100}
                step={1}
                value={bodeOmega0}
                onChange={(e) => setBodeOmega0(Number(e.target.value))}
              />
            </label>

            {bodeOrder === 2 && (
              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Amortissement ξ</span>
                  <span className="interactive-panel__control-value">{fmt(bodeZeta)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={0.1}
                  max={2.0}
                  step={0.05}
                  value={bodeZeta}
                  onChange={(e) => setBodeZeta(Number(e.target.value))}
                />
              </label>
            )}
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Diagramme de Bode">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {/* Décades verticales */}
          {[-2, -1, 0, 1, 2].map((dec) => {
            const x = mapX(Math.log10(bodeOmega0) + dec);
            const wVal = bodeOmega0 * Math.pow(10, dec);
            return (
              <g key={dec}>
                <line x1={x} y1={gainTop} x2={x} y2={gainTop + gainH} stroke={COLOR_GRID} />
                <line x1={x} y1={phaseTop} x2={x} y2={phaseTop + phaseH} stroke={COLOR_GRID} />
                <text x={x - 14} y={H - 12} fill={COLOR_AXIS} fontSize={10} fontFamily="JetBrains Mono, monospace">
                  {wVal >= 1 ? wVal.toFixed(0) : wVal.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Repères gain */}
          {[-40, -20, 0, 20].map((db) => {
            const y = mapGain(db);
            return (
              <g key={db}>
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={db === 0 ? COLOR_AXIS : COLOR_GRID} />
                <text x={10} y={y + 4} fill={COLOR_AXIS} fontSize={10} fontFamily="JetBrains Mono, monospace">
                  {db} dB
                </text>
              </g>
            );
          })}

          {/* Repères phase */}
          {(order === 1 ? [0, -45, -90] : [0, -90, -180]).map((deg) => {
            const y = mapPhase(deg);
            return (
              <g key={deg}>
                <line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={deg === 0 ? COLOR_AXIS : COLOR_GRID} />
                <text x={14} y={y + 4} fill={COLOR_AXIS} fontSize={10} fontFamily="JetBrains Mono, monospace">
                  {deg}°
                </text>
              </g>
            );
          })}

          {/* Axes verticaux */}
          <line x1={pad.left} y1={gainTop} x2={pad.left} y2={gainTop + gainH} stroke={COLOR_AXIS} />
          <line x1={pad.left} y1={phaseTop} x2={pad.left} y2={phaseTop + phaseH} stroke={COLOR_AXIS} />
          <line x1={xW0} y1={gainTop} x2={xW0} y2={phaseTop + phaseH} stroke={COLOR_AUX} strokeDasharray="3 3" />

          {/* Courbes Gain */}
          <path d={asympGainPath} fill="none" stroke={COLOR_ACCENT} strokeWidth={1.5} strokeDasharray="5 4" />
          <path d={realGainPath} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2.25} />

          {/* Courbes Phase */}
          <path d={asympPhasePath} fill="none" stroke={COLOR_AUX} strokeWidth={1.25} strokeDasharray="5 4" />
          <path d={realPhasePath} fill="none" stroke={COLOR_SECONDARY} strokeWidth={2.25} />

          {/* Point de résonance */}
          {resonance?.hasResonance && resonance.resonanceOmega !== null && resonance.resonanceGainDb !== null && (
            <circle
              cx={mapX(Math.log10(resonance.resonanceOmega))}
              cy={mapGain(resonance.resonanceGainDb)}
              r={4.5}
              fill={COLOR_ACCENT}
            />
          )}
        </svg>
      </InteractivePanel>
    );
  }

  return null;
}
