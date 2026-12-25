import { useMemo, useState } from 'react';
import {
  DEFAULT_SNELL_PARAMS,
  DEFAULT_THIN_LENS_PARAMS,
  evaluateLensDoublet,
  evaluateSnellDescartes,
  evaluateThinLens,
  type Vec2,
} from '../../sim';
import {
  InteractivePanel,
  type InteractiveLegendItem,
  type InteractiveReadoutItem,
} from '../InteractivePanel';

export type OptiqueMode = 'snell' | 'lentille' | 'doublet';

export interface OptiqueViewerProps {
  mode: OptiqueMode;
  inline?: boolean;
}

const COLOR_PRIMARY = '#1D3557';
const COLOR_SECONDARY = '#0F5C5C';
const COLOR_ACCENT = '#9A3B1B';
const COLOR_AUX = '#475569';
const COLOR_AXIS = '#525B65';

function fmt(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '∞';
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(digits).replace('.', ',');
}

function polylineString(pts: readonly Vec2[], map: (p: Vec2) => { x: number; y: number }): string {
  return pts
    .map((p) => {
      const s = map(p);
      return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
    })
    .join(' ');
}

export function OptiqueViewer({ mode, inline = true }: OptiqueViewerProps) {
  // Snell-Descartes
  const [n1, setN1] = useState<number>(DEFAULT_SNELL_PARAMS.n1);
  const [n2, setN2] = useState<number>(DEFAULT_SNELL_PARAMS.n2);
  const [thetaDeg, setThetaDeg] = useState<number>(30);

  // Lentille mince
  const [lensSign, setLensSign] = useState<1 | -1>(1);
  const [absFocal, setAbsFocal] = useState<number>(DEFAULT_THIN_LENS_PARAMS.focalLength);
  const [objPos, setObjPos] = useState<number>(DEFAULT_THIN_LENS_PARAMS.objectPosition);
  const [objHeight, setObjHeight] = useState<number>(DEFAULT_THIN_LENS_PARAMS.objectHeight);

  // Doublet / lunette
  const [f1, setF1] = useState<number>(0.3);
  const [f2, setF2] = useState<number>(0.1);
  const [separation, setSeparation] = useState<number>(0.4); // afocal par défaut : f1 + f2
  const [doubletObjPos, setDoubletObjPos] = useState<number>(-1.2);

  const handleReset = () => {
    setN1(DEFAULT_SNELL_PARAMS.n1);
    setN2(DEFAULT_SNELL_PARAMS.n2);
    setThetaDeg(30);

    setLensSign(1);
    setAbsFocal(DEFAULT_THIN_LENS_PARAMS.focalLength);
    setObjPos(DEFAULT_THIN_LENS_PARAMS.objectPosition);
    setObjHeight(DEFAULT_THIN_LENS_PARAMS.objectHeight);

    setF1(0.3);
    setF2(0.1);
    setSeparation(0.4);
    setDoubletObjPos(-1.2);
  };

  const snellResult = useMemo(() => {
    if (mode !== 'snell') return null;
    return evaluateSnellDescartes({
      n1,
      n2,
      incidentAngleRad: (thetaDeg * Math.PI) / 180,
    });
  }, [mode, n1, n2, thetaDeg]);

  const lensResult = useMemo(() => {
    if (mode !== 'lentille') return null;
    return evaluateThinLens({
      focalLength: lensSign * absFocal,
      objectPosition: objPos,
      objectHeight: objHeight,
    });
  }, [mode, lensSign, absFocal, objPos, objHeight]);

  const doubletResult = useMemo(() => {
    if (mode !== 'doublet') return null;
    return evaluateLensDoublet({
      f1,
      f2,
      separation,
      objectPosition: doubletObjPos,
      objectHeight: 0.05,
    });
  }, [mode, f1, f2, separation, doubletObjPos]);

  const W = 640;
  const H = 350;

  if (mode === 'snell' && snellResult) {
    const cx = W * 0.5;
    const cy = H * 0.5;
    const rayLen = 145;

    // Direction incidentDirection va vers (0, 0) depuis y > 0
    const incStart = {
      x: cx - snellResult.incidentDirection.x * rayLen,
      y: cy + snellResult.incidentDirection.y * rayLen,
    };
    const refEnd = {
      x: cx + snellResult.reflectedDirection.x * rayLen,
      y: cy - snellResult.reflectedDirection.y * rayLen,
    };
    const transEnd = snellResult.refractedDirection
      ? {
          x: cx + snellResult.refractedDirection.x * rayLen,
          y: cy - snellResult.refractedDirection.y * rayLen,
        }
      : null;

    const legend: InteractiveLegendItem[] = [
      { label: 'Rayon incident', color: COLOR_PRIMARY },
      { label: 'Rayon réfléchi', color: COLOR_ACCENT },
      ...(snellResult.isTotalInternalReflection
        ? []
        : [{ label: 'Rayon réfracté', color: COLOR_SECONDARY }]),
      { label: 'Normale au dioptre', color: COLOR_AUX, dashed: true },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'θ_i', value: fmt(snellResult.incidentAngleDeg, 1), unit: '°' },
      { label: 'θ_r', value: fmt(snellResult.reflectedAngleDeg, 1), unit: '°' },
      {
        label: 'r',
        value: snellResult.isTotalInternalReflection
          ? 'Réflexion totale'
          : `${fmt(snellResult.refractedAngleDeg ?? 0, 1)} °`,
      },
      ...(snellResult.criticalAngleDeg !== null
        ? [{ label: 'θ_lim', value: fmt(snellResult.criticalAngleDeg, 1), unit: '°' }]
        : []),
    ];

    return (
      <InteractivePanel
        title="Optique géométrique · Dioptre plan et lois de Snell-Descartes"
        theme="light"
        badge="OPTIQUE 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Configuration rapide</span>
              <div className="interactive-panel__segmented" role="group" aria-label="Configurations optiques">
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={n1 === 1 && n2 === 1.5}
                  onClick={() => {
                    setN1(1.0);
                    setN2(1.5);
                    setThetaDeg(35);
                  }}
                >
                  Air → Verre
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={n1 === 1.5 && n2 === 1}
                  onClick={() => {
                    setN1(1.5);
                    setN2(1.0);
                    setThetaDeg(50);
                  }}
                >
                  Verre → Air
                </button>
              </div>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Indice milieu 1 (n₁)</span>
                <span className="interactive-panel__control-value">{fmt(n1)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1.0}
                max={2.4}
                step={0.05}
                value={n1}
                onChange={(e) => setN1(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Indice milieu 2 (n₂)</span>
                <span className="interactive-panel__control-value">{fmt(n2)}</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={1.0}
                max={2.4}
                step={0.05}
                value={n2}
                onChange={(e) => setN2(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Angle d'incidence θ_i</span>
                <span className="interactive-panel__control-value">{fmt(thetaDeg, 0)} °</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0}
                max={85}
                step={1}
                value={thetaDeg}
                onChange={(e) => setThetaDeg(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Dioptre plan Snell-Descartes">
          {/* Milieu 1 (haut) et Milieu 2 (bas) */}
          <rect x={0} y={0} width={W} height={cy} fill="#FFFFFF" />
          <rect x={0} y={cy} width={W} height={H - cy} fill="#F4F7FA" />
          {/* Dioptre */}
          <line x1={24} y1={cy} x2={W - 24} y2={cy} stroke={COLOR_AXIS} strokeWidth={2} />
          {/* Normale */}
          <line x1={cx} y1={20} x2={cx} y2={H - 20} stroke={COLOR_AUX} strokeWidth={1.25} strokeDasharray="5 4" />

          {/* Libellés milieux */}
          <text x={32} y={36} fill={COLOR_AXIS} fontSize={12} fontFamily="JetBrains Mono, monospace">
            Milieu 1 : n₁ = {fmt(n1)}
          </text>
          <text x={32} y={H - 24} fill={COLOR_AXIS} fontSize={12} fontFamily="JetBrains Mono, monospace">
            Milieu 2 : n₂ = {fmt(n2)}
          </text>

          {/* Rayon incident */}
          <line x1={incStart.x} y1={incStart.y} x2={cx} y2={cy} stroke={COLOR_PRIMARY} strokeWidth={2.5} />
          {/* Rayon réfléchi */}
          <line x1={cx} y1={cy} x2={refEnd.x} y2={refEnd.y} stroke={COLOR_ACCENT} strokeWidth={2.25} />
          {/* Rayon réfracté */}
          {transEnd ? (
            <line x1={cx} y1={cy} x2={transEnd.x} y2={transEnd.y} stroke={COLOR_SECONDARY} strokeWidth={2.5} />
          ) : (
            <text
              x={cx + 16}
              y={cy + 36}
              fill={COLOR_ACCENT}
              fontSize={12}
              fontWeight={600}
              fontFamily="JetBrains Mono, monospace"
            >
              Réflexion totale (|θ_i| &gt; θ_lim)
            </text>
          )}
          <circle cx={cx} cy={cy} r={4} fill={COLOR_AXIS} />
        </svg>
      </InteractivePanel>
    );
  }

  if (mode === 'lentille' && lensResult) {
    const xSpan = 1.2;
    const ySpan = 0.25;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const map = (p: Vec2) => ({
      x: cx + (p.x / xSpan) * (W * 0.45),
      y: cy - (p.y / ySpan) * (H * 0.42),
    });

    const fObjSvg = map({ x: lensResult.focalObjectPosition, y: 0 });
    const fImgSvg = map({ x: lensResult.focalImagePosition, y: 0 });
    const objBase = map({ x: objPos, y: 0 });
    const objTop = map({ x: objPos, y: objHeight });
    const hasFiniteImg =
      !lensResult.imageAtInfinity &&
      Number.isFinite(lensResult.imagePosition) &&
      Math.abs(lensResult.imagePosition) < 5;
    const imgBase = hasFiniteImg ? map({ x: lensResult.imagePosition, y: 0 }) : null;
    const imgTop = hasFiniteImg
      ? map({ x: lensResult.imagePosition, y: lensResult.imageHeight })
      : null;

    const legend: InteractiveLegendItem[] = [
      { label: 'Objet AB', color: COLOR_PRIMARY },
      {
        label: lensResult.imageNature === 'virtuel' ? "Image virtuelle A'B'" : "Image réelle A'B'",
        color: COLOR_SECONDARY,
        dashed: lensResult.imageNature === 'virtuel',
      },
      { label: 'Rayons particuliers', color: COLOR_ACCENT },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'V', value: fmt(lensResult.vergence, 1), unit: 'δ' },
      {
        label: "OA'",
        value: lensResult.imageAtInfinity ? '∞' : fmt(lensResult.imagePosition, 2),
        unit: lensResult.imageAtInfinity ? '' : 'm',
      },
      { label: 'γ', value: lensResult.imageAtInfinity ? '∞' : fmt(lensResult.magnification, 2) },
      { label: 'Image', value: `${lensResult.imageNature} · ${lensResult.imageOrientation}` },
    ];

    return (
      <InteractivePanel
        title="Optique géométrique · Lentille mince (Descartes, Newton & 3 rayons)"
        theme="light"
        badge="OPTIQUE 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Type de lentille</span>
              <div className="interactive-panel__segmented" role="group" aria-label="Type de lentille">
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={lensSign === 1}
                  onClick={() => setLensSign(1)}
                >
                  Convergente (f' &gt; 0)
                </button>
                <button
                  type="button"
                  className="interactive-panel__segmented-btn"
                  aria-pressed={lensSign === -1}
                  onClick={() => setLensSign(-1)}
                >
                  Divergente (f' &lt; 0)
                </button>
              </div>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Distance focale |f'|</span>
                <span className="interactive-panel__control-value">{fmt(lensSign * absFocal, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.1}
                max={0.5}
                step={0.02}
                value={absFocal}
                onChange={(e) => setAbsFocal(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Position objet OA</span>
                <span className="interactive-panel__control-value">{fmt(objPos, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-1.0}
                max={-0.08}
                step={0.02}
                value={objPos}
                onChange={(e) => setObjPos(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Hauteur objet AB</span>
                <span className="interactive-panel__control-value">{fmt(objHeight * 100, 1)} cm</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.02}
                max={0.12}
                step={0.01}
                value={objHeight}
                onChange={(e) => setObjHeight(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Lentille mince et 3 rayons particuliers">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          {/* Grille */}
          <line x1={16} y1={cy} x2={W - 16} y2={cy} stroke={COLOR_AXIS} strokeWidth={1.5} />
          {/* Symbole lentille */}
          <line x1={cx} y1={32} x2={cx} y2={H - 32} stroke={COLOR_PRIMARY} strokeWidth={2.5} />
          {lensSign === 1 ? (
            <>
              <polyline points={`${cx - 8},44 ${cx},32 ${cx + 8},44`} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2} />
              <polyline points={`${cx - 8},${H - 44} ${cx},${H - 32} ${cx + 8},${H - 44}`} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2} />
            </>
          ) : (
            <>
              <polyline points={`${cx - 8},24 ${cx},36 ${cx + 8},24`} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2} />
              <polyline points={`${cx - 8},${H - 24} ${cx},${H - 36} ${cx + 8},${H - 24}`} fill="none" stroke={COLOR_PRIMARY} strokeWidth={2} />
            </>
          )}

          {/* Foyers F et F' */}
          <circle cx={fObjSvg.x} cy={cy} r={3.5} fill={COLOR_ACCENT} />
          <text x={fObjSvg.x - 5} y={cy + 16} fill={COLOR_ACCENT} fontSize={11} fontFamily="JetBrains Mono, monospace">
            F
          </text>
          <circle cx={fImgSvg.x} cy={cy} r={3.5} fill={COLOR_ACCENT} />
          <text x={fImgSvg.x - 5} y={cy + 16} fill={COLOR_ACCENT} fontSize={11} fontFamily="JetBrains Mono, monospace">
            F'
          </text>

          {/* 3 rayons particuliers */}
          {lensResult.rays.map((ray) => (
            <g key={ray.kind}>
              <polyline
                points={polylineString(ray.realPath, map)}
                fill="none"
                stroke={COLOR_ACCENT}
                strokeWidth={1.5}
              />
              {ray.virtualExtension.length > 0 && (
                <polyline
                  points={polylineString(ray.virtualExtension, map)}
                  fill="none"
                  stroke={COLOR_AUX}
                  strokeWidth={1.25}
                  strokeDasharray="4 3"
                />
              )}
            </g>
          ))}

          {/* Objet AB */}
          <line x1={objBase.x} y1={objBase.y} x2={objTop.x} y2={objTop.y} stroke={COLOR_PRIMARY} strokeWidth={3} />
          <circle cx={objTop.x} cy={objTop.y} r={3.5} fill={COLOR_PRIMARY} />
          <text x={objTop.x - 14} y={objTop.y - 6} fill={COLOR_PRIMARY} fontSize={12} fontFamily="JetBrains Mono, monospace">
            B
          </text>

          {/* Image A'B' */}
          {imgBase && imgTop && (
            <g>
              <line
                x1={imgBase.x}
                y1={imgBase.y}
                x2={imgTop.x}
                y2={imgTop.y}
                stroke={COLOR_SECONDARY}
                strokeWidth={3}
                strokeDasharray={lensResult.imageNature === 'virtuel' ? '5 3' : undefined}
              />
              <circle cx={imgTop.x} cy={imgTop.y} r={3.5} fill={COLOR_SECONDARY} />
              <text x={imgTop.x + 6} y={imgTop.y + 4} fill={COLOR_SECONDARY} fontSize={12} fontFamily="JetBrains Mono, monospace">
                B'
              </text>
            </g>
          )}
        </svg>
      </InteractivePanel>
    );
  }

  // Mode doublet / lunette afocale
  if (mode === 'doublet' && doubletResult) {
    const cy = H * 0.5;
    const xL1 = 220;
    const pxPerM = 280;
    const xL2 = xL1 + separation * pxPerM;
    const mapX = (xFromL1: number) => xL1 + xFromL1 * pxPerM;
    const mapY = (yM: number) => cy - yM * 700;

    const xObj = Math.max(24, mapX(doubletObjPos));
    const yObj = mapY(0.05);

    const hasInter =
      !doubletResult.firstLens.imageAtInfinity &&
      Number.isFinite(doubletResult.firstLens.imagePosition);
    const xInter = hasInter ? mapX(doubletResult.firstLens.imagePosition) : null;
    const yInter = hasInter ? mapY(doubletResult.firstLens.imageHeight) : null;

    const hasFinal =
      !doubletResult.secondLens.imageAtInfinity &&
      Number.isFinite(doubletResult.secondLens.imagePosition);
    const xFinal = hasFinal ? xL2 + doubletResult.secondLens.imagePosition * pxPerM : null;
    const yFinal = hasFinal ? mapY(doubletResult.secondLens.imageHeight) : null;

    const legend: InteractiveLegendItem[] = [
      { label: 'Objet AB', color: COLOR_PRIMARY },
      { label: 'Image intermédiaire A_iB_i', color: COLOR_AUX, dashed: true },
      { label: "Image finale A'B'", color: COLOR_SECONDARY },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'e = O₁O₂', value: fmt(separation, 2), unit: 'm' },
      { label: 'Réglage', value: doubletResult.isAfocal ? 'Afocal (F\'₁ = F₂)' : 'Non afocal' },
      ...(doubletResult.isAfocal && doubletResult.afocalAngularMagnification !== null
        ? [{ label: 'Grossissement G', value: fmt(doubletResult.afocalAngularMagnification, 2) }]
        : [
            {
              label: 'γ_tot',
              value:
                doubletResult.totalMagnification === null
                  ? '∞'
                  : fmt(doubletResult.totalMagnification, 2),
            },
          ]),
    ];

    return (
      <InteractivePanel
        title="Dispositifs optiques · Doublet de lentilles et lunette afocale"
        theme="light"
        badge="OPTIQUE 2D"
        inline={inline}
        onReset={handleReset}
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <div className="interactive-panel__control">
              <span className="interactive-panel__control-label">Réglage afocal</span>
              <button
                type="button"
                className="interactive-panel__segmented-btn"
                aria-pressed={doubletResult.isAfocal}
                onClick={() => setSeparation(Number((f1 + f2).toFixed(2)))}
              >
                Poser e = f'₁ + f'₂
              </button>
            </div>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Objectif f'₁</span>
                <span className="interactive-panel__control-value">{fmt(f1, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.15}
                max={0.5}
                step={0.05}
                value={f1}
                onChange={(e) => setF1(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Oculaire f'₂</span>
                <span className="interactive-panel__control-value">{fmt(f2, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.05}
                max={0.3}
                step={0.05}
                value={f2}
                onChange={(e) => setF2(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Séparation e = O₁O₂</span>
                <span className="interactive-panel__control-value">{fmt(separation, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0.15}
                max={0.9}
                step={0.01}
                value={separation}
                onChange={(e) => setSeparation(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="interactive-panel__canvas-2d" role="img" aria-label="Doublet de lentilles et lunette afocale">
          <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />
          <line x1={16} y1={cy} x2={W - 16} y2={cy} stroke={COLOR_AXIS} strokeWidth={1.5} />

          {/* Lentille L1 */}
          <line x1={xL1} y1={36} x2={xL1} y2={H - 36} stroke={COLOR_PRIMARY} strokeWidth={2.5} />
          <text x={xL1 - 8} y={26} fill={COLOR_PRIMARY} fontSize={12} fontFamily="JetBrains Mono, monospace">
            L₁
          </text>

          {/* Lentille L2 */}
          <line x1={xL2} y1={36} x2={xL2} y2={H - 36} stroke={COLOR_SECONDARY} strokeWidth={2.5} />
          <text x={xL2 - 8} y={26} fill={COLOR_SECONDARY} fontSize={12} fontFamily="JetBrains Mono, monospace">
            L₂
          </text>

          {/* Foyers F'1 et F2 */}
          <circle cx={mapX(f1)} cy={cy} r={3.5} fill={COLOR_ACCENT} />
          <text x={mapX(f1) - 10} y={cy + 18} fill={COLOR_ACCENT} fontSize={11} fontFamily="JetBrains Mono, monospace">
            F'₁
          </text>
          <circle cx={xL2 - f2 * pxPerM} cy={cy} r={3.5} fill={COLOR_SECONDARY} />
          <text x={xL2 - f2 * pxPerM - 6} y={cy - 10} fill={COLOR_SECONDARY} fontSize={11} fontFamily="JetBrains Mono, monospace">
            F₂
          </text>

          {/* Objet AB */}
          <line x1={xObj} y1={cy} x2={xObj} y2={yObj} stroke={COLOR_PRIMARY} strokeWidth={2.5} />

          {/* Image intermédiaire */}
          {xInter !== null && yInter !== null && xInter > 16 && xInter < W - 16 && (
            <line
              x1={xInter}
              y1={cy}
              x2={xInter}
              y2={Math.max(24, Math.min(H - 24, yInter))}
              stroke={COLOR_AUX}
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          )}

          {/* Image finale */}
          {xFinal !== null && yFinal !== null && xFinal > 16 && xFinal < W - 16 && (
            <line
              x1={xFinal}
              y1={cy}
              x2={xFinal}
              y2={Math.max(24, Math.min(H - 24, yFinal))}
              stroke={COLOR_SECONDARY}
              strokeWidth={2.5}
            />
          )}

          {/* Badge afocal */}
          {doubletResult.isAfocal && (
            <text x={24} y={32} fill={COLOR_ACCENT} fontSize={12} fontWeight={600} fontFamily="JetBrains Mono, monospace">
              Système afocal : F'₁ = F₂ · G = {fmt(doubletResult.afocalAngularMagnification ?? 0, 2)}
            </text>
          )}
        </svg>
      </InteractivePanel>
    );
  }

  return null;
}
