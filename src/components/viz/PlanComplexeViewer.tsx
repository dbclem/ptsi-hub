import { useMemo, useState } from 'react';
import {
  applyTransformToPoints,
  classifyAffineTransform,
  complexConj,
  complexFromPolar,
  computeRootsOfUnity,
  sampleComplexCircle,
  toPolar,
  type AffineTransformKind,
  type Complex,
} from '../../sim';
import {
  InteractivePanel,
  type InteractiveLegendItem,
  type InteractiveReadoutItem,
} from '../InteractivePanel';

export type PlanComplexeMode = 'polaire' | 'transformations' | 'racines';

export interface PlanComplexeViewerProps {
  inline?: boolean;
  initialMode?: PlanComplexeMode;
}

const COLOR_PRIMARY = '#1D3557';
const COLOR_SECONDARY = '#0F5C5C';
const COLOR_ACCENT = '#9A3B1B';
const COLOR_AUX = '#475569';
const COLOR_GRID = '#E5E9EF';
const COLOR_AXIS = '#525B65';

const BASE_TRIANGLE: readonly Complex[] = [
  { re: 1.0, im: 0.4 },
  { re: 2.2, im: 0.4 },
  { re: 1.3, im: 1.6 },
];

const TRANSFORM_LABELS: Readonly<Record<AffineTransformKind, string>> = {
  identite: 'Identité',
  translation: 'Translation',
  homothetie: 'Homothétie',
  rotation: 'Rotation',
  'similitude-directe': 'Similitude directe',
};

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '∞';
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(digits).replace('.', ',');
}

function fmtComplex(z: Complex): string {
  const re = Math.abs(z.re) < 1e-9 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-9 ? 0 : z.im;
  const sign = im >= 0 ? '+' : '−';
  return `${fmt(re)} ${sign} ${fmt(Math.abs(im))}i`;
}

export function PlanComplexeViewer({
  inline = true,
  initialMode = 'polaire',
}: PlanComplexeViewerProps) {
  const [mode, setMode] = useState<PlanComplexeMode>(initialMode);

  // Mode polaire
  const [reZ, setReZ] = useState<number>(2.0);
  const [imZ, setImZ] = useState<number>(1.5);

  // Mode transformations z' = a z + b
  const [modA, setModA] = useState<number>(1.0);
  const [argADeg, setArgADeg] = useState<number>(60);
  const [reB, setReB] = useState<number>(0.0);
  const [imB, setImB] = useState<number>(0.0);

  // Mode racines n-ièmes
  const [rootOrder, setRootOrder] = useState<number>(6);

  const z: Complex = useMemo(() => ({ re: reZ, im: imZ }), [reZ, imZ]);
  const polar = useMemo(() => toPolar(z), [z]);
  const zConj = useMemo(() => complexConj(z), [z]);

  const aComplex = useMemo(
    () => complexFromPolar(modA, (argADeg * Math.PI) / 180),
    [modA, argADeg],
  );
  const bComplex: Complex = useMemo(() => ({ re: reB, im: imB }), [reB, imB]);
  const transformInfo = useMemo(
    () => classifyAffineTransform(aComplex, bComplex),
    [aComplex, bComplex],
  );
  const transformedTriangle = useMemo(
    () => applyTransformToPoints(BASE_TRIANGLE, aComplex, bComplex),
    [aComplex, bComplex],
  );

  const rootsData = useMemo(() => computeRootsOfUnity(rootOrder), [rootOrder]);
  const unitCircle = useMemo(
    () => sampleComplexCircle({ re: 0, im: 0 }, 1, 96),
    [],
  );

  const handleReset = () => {
    setMode(initialMode);
    setReZ(2.0);
    setImZ(1.5);
    setModA(1.0);
    setArgADeg(60);
    setReB(0.0);
    setImB(0.0);
    setRootOrder(6);
  };

  // Système de coordonnées SVG
  const width = 640;
  const height = 360;
  const range = mode === 'racines' ? 1.55 : 4.2;
  const scale = (Math.min(width, height) * 0.44) / range;
  const cx = width * 0.5;
  const cy = height * 0.5;

  const toSvg = (p: Complex) => ({
    x: cx + p.re * scale,
    y: cy - p.im * scale,
  });

  const gridStep = mode === 'racines' ? 0.5 : 1;
  const gridTicks: number[] = [];
  const maxTick = Math.floor(range / gridStep);
  for (let i = -maxTick; i <= maxTick; i += 1) {
    gridTicks.push(Number((i * gridStep).toFixed(2)));
  }

  const unitCirclePath = unitCircle
    .map((p, idx) => {
      const s = toSvg(p);
      return `${idx === 0 ? 'M' : 'L'} ${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    })
    .join(' ');

  let legend: InteractiveLegendItem[] = [];
  let readouts: InteractiveReadoutItem[] = [];

  if (mode === 'polaire') {
    legend = [
      { label: 'Affixe M(z)', color: COLOR_PRIMARY },
      { label: 'Conjugué M̄(z̄)', color: COLOR_SECONDARY, dashed: true },
      { label: 'Cercle unité', color: COLOR_AUX, dashed: true },
    ];
    readouts = [
      { label: 'z', value: fmtComplex(z) },
      { label: '|z|', value: fmt(polar.modulus) },
      {
        label: 'arg(z)',
        value:
          polar.argumentRad === null
            ? 'indéfini'
            : `${fmt(polar.argumentRad)} rad (${fmt(polar.argumentDeg ?? 0, 1)}°)`,
      },
    ];
  } else if (mode === 'transformations') {
    legend = [
      { label: 'Figure initiale ABC', color: COLOR_PRIMARY },
      { label: "Image A'B'C'", color: COLOR_SECONDARY },
      { label: 'Centre invariant Ω', color: COLOR_ACCENT },
    ];
    readouts = [
      { label: 'Nature', value: TRANSFORM_LABELS[transformInfo.kind] },
      { label: 'Rapport k', value: fmt(transformInfo.ratio) },
      { label: 'Angle θ', value: fmt(transformInfo.angleDeg, 1), unit: '°' },
      transformInfo.center
        ? { label: 'Centre Ω', value: fmtComplex(transformInfo.center) }
        : { label: 'Vecteur b', value: fmtComplex(bComplex) },
    ];
  } else {
    legend = [
      { label: 'Polygone régulier U_n', color: COLOR_PRIMARY },
      { label: 'Cercle unité |z| = 1', color: COLOR_AUX, dashed: true },
    ];
    readouts = [
      { label: 'Ordre n', value: String(rootsData.n) },
      { label: 'Côté', value: fmt(rootsData.sideLength, 3) },
      { label: 'Périmètre', value: fmt(rootsData.perimeter, 3) },
      { label: 'Aire', value: fmt(rootsData.area, 3) },
    ];
  }

  const originSvg = toSvg({ re: 0, im: 0 });
  const zSvg = toSvg(z);
  const zConjSvg = toSvg(zConj);

  const polygonPoints = (pts: readonly Complex[]) =>
    pts
      .map((p) => {
        const s = toSvg(p);
        return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <InteractivePanel
      title="Plan complexe · Module, transformations affines et racines n-ièmes"
      theme="light"
      badge="GÉOMÉTRIE 2D"
      inline={inline}
      onReset={handleReset}
      legend={legend}
      readouts={readouts}
      controls={
        <div className="interactive-panel__control-grid">
          <div className="interactive-panel__control">
            <span className="interactive-panel__control-label">Mode d'exploration</span>
            <div className="interactive-panel__segmented" role="group" aria-label="Mode du plan complexe">
              <button
                type="button"
                className="interactive-panel__segmented-btn"
                aria-pressed={mode === 'polaire'}
                onClick={() => setMode('polaire')}
              >
                Polaire
              </button>
              <button
                type="button"
                className="interactive-panel__segmented-btn"
                aria-pressed={mode === 'transformations'}
                onClick={() => setMode('transformations')}
              >
                z' = az + b
              </button>
              <button
                type="button"
                className="interactive-panel__segmented-btn"
                aria-pressed={mode === 'racines'}
                onClick={() => setMode('racines')}
              >
                Racines U_n
              </button>
            </div>
          </div>

          {mode === 'polaire' && (
            <>
              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Partie réelle Re(z)</span>
                  <span className="interactive-panel__control-value">{fmt(reZ)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={-3.5}
                  max={3.5}
                  step={0.1}
                  value={reZ}
                  onChange={(e) => setReZ(Number(e.target.value))}
                />
              </label>

              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Partie imaginaire Im(z)</span>
                  <span className="interactive-panel__control-value">{fmt(imZ)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={-3.5}
                  max={3.5}
                  step={0.1}
                  value={imZ}
                  onChange={(e) => setImZ(Number(e.target.value))}
                />
              </label>
            </>
          )}

          {mode === 'transformations' && (
            <>
              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Rapport |a|</span>
                  <span className="interactive-panel__control-value">{fmt(modA)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={0.3}
                  max={2.0}
                  step={0.1}
                  value={modA}
                  onChange={(e) => setModA(Number(e.target.value))}
                />
              </label>

              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Angle arg(a)</span>
                  <span className="interactive-panel__control-value">{fmt(argADeg, 0)} °</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={-180}
                  max={180}
                  step={5}
                  value={argADeg}
                  onChange={(e) => setArgADeg(Number(e.target.value))}
                />
              </label>

              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Translation Re(b)</span>
                  <span className="interactive-panel__control-value">{fmt(reB)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={-2.5}
                  max={2.5}
                  step={0.1}
                  value={reB}
                  onChange={(e) => setReB(Number(e.target.value))}
                />
              </label>

              <label className="interactive-panel__control">
                <span className="interactive-panel__control-header">
                  <span className="interactive-panel__control-label">Translation Im(b)</span>
                  <span className="interactive-panel__control-value">{fmt(imB)}</span>
                </span>
                <input
                  type="range"
                  className="interactive-panel__range"
                  min={-2.5}
                  max={2.5}
                  step={0.1}
                  value={imB}
                  onChange={(e) => setImB(Number(e.target.value))}
                />
              </label>
            </>
          )}

          {mode === 'racines' && (
            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Ordre n de U_n</span>
                <span className="interactive-panel__control-value">n = {rootOrder}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={2}
                max={16}
                step={1}
                value={rootOrder}
                onChange={(e) => setRootOrder(Number(e.target.value))}
              />
            </label>
          )}
        </div>
      }
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="interactive-panel__canvas-2d"
        role="img"
        aria-label="Représentation interactive dans le plan complexe"
      >
        <rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />

        {/* Quadrillage */}
        {gridTicks.map((tick) => {
          const vx = cx + tick * scale;
          const hy = cy - tick * scale;
          return (
            <g key={tick}>
              {vx >= 16 && vx <= width - 16 && (
                <line x1={vx} y1={16} x2={vx} y2={height - 16} stroke={COLOR_GRID} strokeWidth={1} />
              )}
              {hy >= 16 && hy <= height - 16 && (
                <line x1={16} y1={hy} x2={width - 16} y2={hy} stroke={COLOR_GRID} strokeWidth={1} />
              )}
            </g>
          );
        })}

        {/* Axes Re / Im */}
        <line x1={16} y1={cy} x2={width - 16} y2={cy} stroke={COLOR_AXIS} strokeWidth={1.5} />
        <line x1={cx} y1={16} x2={cx} y2={height - 16} stroke={COLOR_AXIS} strokeWidth={1.5} />
        <text x={width - 52} y={cy - 8} fill={COLOR_AXIS} fontSize={12} fontFamily="JetBrains Mono, monospace">
          Re(z)
        </text>
        <text x={cx + 8} y={28} fill={COLOR_AXIS} fontSize={12} fontFamily="JetBrains Mono, monospace">
          Im(z)
        </text>

        {/* Graduations clés */}
        {gridTicks
          .filter((t) => t !== 0 && Number.isInteger(t))
          .map((t) => {
            const p = toSvg({ re: t, im: 0 });
            const q = toSvg({ re: 0, im: t });
            return (
              <g key={`lbl-${t}`} fill={COLOR_AXIS} fontSize={11} fontFamily="JetBrains Mono, monospace">
                {p.x > 24 && p.x < width - 24 && (
                  <text x={p.x - 4} y={cy + 14}>
                    {t}
                  </text>
                )}
                {q.y > 24 && q.y < height - 20 && (
                  <text x={cx + 6} y={q.y + 4}>
                    {t}i
                  </text>
                )}
              </g>
            );
          })}

        {/* Cercle unité */}
        <path
          d={unitCirclePath}
          fill="none"
          stroke={COLOR_AUX}
          strokeWidth={1.25}
          strokeDasharray="4 4"
        />

        {mode === 'polaire' && (
          <g>
            {/* Projections orthogonales */}
            <line
              x1={zSvg.x}
              y1={zSvg.y}
              x2={zSvg.x}
              y2={cy}
              stroke={COLOR_AUX}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <line
              x1={zSvg.x}
              y1={zSvg.y}
              x2={cx}
              y2={zSvg.y}
              stroke={COLOR_AUX}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            {/* Conjugué */}
            <line
              x1={originSvg.x}
              y1={originSvg.y}
              x2={zConjSvg.x}
              y2={zConjSvg.y}
              stroke={COLOR_SECONDARY}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            <circle cx={zConjSvg.x} cy={zConjSvg.y} r={4.5} fill={COLOR_SECONDARY} />
            <text
              x={zConjSvg.x + 8}
              y={zConjSvg.y + 14}
              fill={COLOR_SECONDARY}
              fontSize={12}
              fontFamily="JetBrains Mono, monospace"
            >
              z̄
            </text>

            {/* Vecteur OM */}
            <line
              x1={originSvg.x}
              y1={originSvg.y}
              x2={zSvg.x}
              y2={zSvg.y}
              stroke={COLOR_PRIMARY}
              strokeWidth={2.25}
            />
            <circle cx={zSvg.x} cy={zSvg.y} r={5.5} fill={COLOR_PRIMARY} />
            <text
              x={zSvg.x + 8}
              y={zSvg.y - 8}
              fill={COLOR_PRIMARY}
              fontSize={12}
              fontWeight={600}
              fontFamily="JetBrains Mono, monospace"
            >
              M(z)
            </text>
          </g>
        )}

        {mode === 'transformations' && (
          <g>
            <polygon
              points={polygonPoints(BASE_TRIANGLE)}
              fill="rgba(29, 53, 87, 0.1)"
              stroke={COLOR_PRIMARY}
              strokeWidth={2}
            />
            <polygon
              points={polygonPoints(transformedTriangle)}
              fill="rgba(15, 92, 92, 0.12)"
              stroke={COLOR_SECONDARY}
              strokeWidth={2}
            />
            {BASE_TRIANGLE.map((p, idx) => {
              const s1 = toSvg(p);
              const s2 = toSvg(transformedTriangle[idx]);
              const label = ['A', 'B', 'C'][idx];
              return (
                <g key={label}>
                  <line
                    x1={s1.x}
                    y1={s1.y}
                    x2={s2.x}
                    y2={s2.y}
                    stroke={COLOR_AUX}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                  <circle cx={s1.x} cy={s1.y} r={3.5} fill={COLOR_PRIMARY} />
                  <circle cx={s2.x} cy={s2.y} r={3.5} fill={COLOR_SECONDARY} />
                  <text
                    x={s1.x - 12}
                    y={s1.y - 6}
                    fill={COLOR_PRIMARY}
                    fontSize={11}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {label}
                  </text>
                  <text
                    x={s2.x + 6}
                    y={s2.y - 6}
                    fill={COLOR_SECONDARY}
                    fontSize={11}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {label}'
                  </text>
                </g>
              );
            })}

            {transformInfo.center && (
              <g>
                <circle
                  cx={toSvg(transformInfo.center).x}
                  cy={toSvg(transformInfo.center).y}
                  r={5}
                  fill={COLOR_ACCENT}
                />
                <text
                  x={toSvg(transformInfo.center).x + 8}
                  y={toSvg(transformInfo.center).y - 6}
                  fill={COLOR_ACCENT}
                  fontSize={12}
                  fontWeight={600}
                  fontFamily="JetBrains Mono, monospace"
                >
                  Ω
                </text>
              </g>
            )}
          </g>
        )}

        {mode === 'racines' && (
          <g>
            {rootsData.roots.length >= 2 && (
              <polygon
                points={polygonPoints(rootsData.roots)}
                fill="rgba(29, 53, 87, 0.09)"
                stroke={COLOR_PRIMARY}
                strokeWidth={2}
              />
            )}
            {rootsData.roots.map((r, k) => {
              const s = toSvg(r);
              return (
                <g key={k}>
                  <line
                    x1={originSvg.x}
                    y1={originSvg.y}
                    x2={s.x}
                    y2={s.y}
                    stroke={COLOR_AUX}
                    strokeWidth={1}
                    strokeDasharray="2 3"
                  />
                  <circle cx={s.x} cy={s.y} r={4.5} fill={k === 0 ? COLOR_ACCENT : COLOR_PRIMARY} />
                  {rootsData.n <= 12 && (
                    <text
                      x={s.x + (r.re >= 0 ? 8 : -20)}
                      y={s.y + (r.im >= 0 ? -8 : 14)}
                      fill={COLOR_PRIMARY}
                      fontSize={11}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      z{k}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </InteractivePanel>
  );
}
