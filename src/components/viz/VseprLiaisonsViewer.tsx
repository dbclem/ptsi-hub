import { useMemo, useRef, useState } from 'react';
import {
  MECHANICAL_JOINTS,
  MECHANICAL_JOINT_IDS,
  VSEPR_TYPES,
  buildVsepr3DModel,
  computeMolecularPolarity,
  evaluateJointPose,
  transformPointByJointPose,
  type MechanicalJointId,
  type Vec3,
  type VseprType,
} from '../../sim';
import {
  InteractivePanel,
  type InteractiveLegendItem,
  type InteractiveReadoutItem,
} from '../InteractivePanel';

export type VseprLiaisonsMode = 'vsepr' | 'liaisons';

export interface VseprLiaisonsViewerProps {
  mode: VseprLiaisonsMode;
  inline?: boolean;
}

const COLOR_BG = '#14171A';
const COLOR_PRIMARY_3D = '#79C0FF';
const COLOR_NEUTRAL_3D = '#E6EDF3';
const COLOR_VEC1_3D = '#3FB950';
const COLOR_VEC2_3D = '#F0883E';
const COLOR_AXIS_3D = '#6E7681';

interface Camera3D {
  yaw: number;
  pitch: number;
}

const DEFAULT_CAMERA: Camera3D = { yaw: 0.65, pitch: 0.42 };

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function fmt(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '∞';
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(digits).replace('.', ',');
}

function project3D(
  p: Vec3,
  cam: Camera3D,
  cx: number,
  cy: number,
  scale: number,
): { x: number; y: number; depth: number } {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const rx = -sinY * p.x + cosY * p.y;
  const ry = -sinP * (cosY * p.x + sinY * p.y) + cosP * p.z;
  const rz = cosP * (cosY * p.x + sinY * p.y) + sinP * p.z;

  const persp = 4.5 / (4.5 - rz * 0.35);
  return {
    x: cx + rx * scale * persp,
    y: cy - ry * scale * persp,
    depth: rz,
  };
}

// Parallélépipède de référence pour le solide mobile S2 (demi-arêtes en m)
const BOX_VERTS: readonly Vec3[] = [
  { x: -0.45, y: -0.25, z: -0.25 },
  { x: 0.45, y: -0.25, z: -0.25 },
  { x: 0.45, y: 0.25, z: -0.25 },
  { x: -0.45, y: 0.25, z: -0.25 },
  { x: -0.45, y: -0.25, z: 0.25 },
  { x: 0.45, y: -0.25, z: 0.25 },
  { x: 0.45, y: 0.25, z: 0.25 },
  { x: -0.45, y: 0.25, z: 0.25 },
];

const BOX_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export function VseprLiaisonsViewer({ mode, inline = true }: VseprLiaisonsViewerProps) {
  const [camera, setCamera] = useState<Camera3D>(DEFAULT_CAMERA);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  // État VSEPR
  const [vseprType, setVseprType] = useState<VseprType>('AX4');
  const [bondDipole, setBondDipole] = useState<number>(1.5);

  // État Liaisons mécaniques
  const [jointId, setJointId] = useState<MechanicalJointId>('pivot');
  const [tSlide, setTSlide] = useState<number>(0.25);
  const [rAngleDeg, setRAngleDeg] = useState<number>(45);

  const handleReset = () => {
    setCamera(DEFAULT_CAMERA);
    setVseprType('AX4');
    setBondDipole(1.5);
    setJointId('pivot');
    setTSlide(0.25);
    setRAngleDeg(45);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    setCamera((prev) => ({
      yaw: prev.yaw - dx * 0.01,
      pitch: clamp(prev.pitch + dy * 0.01, -1.35, 1.35),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const vseprModel = useMemo(() => {
    if (mode !== 'vsepr') return null;
    return {
      model: buildVsepr3DModel(vseprType, 1.0),
      polarity: computeMolecularPolarity(vseprType, bondDipole),
    };
  }, [mode, vseprType, bondDipole]);

  const jointData = useMemo(() => {
    if (mode !== 'liaisons') return null;
    const rad = (rAngleDeg * Math.PI) / 180;
    const pose = evaluateJointPose(jointId, {
      tx: tSlide,
      ty: tSlide * 0.6,
      tz: tSlide * 0.4,
      rx: rad,
      ry: rad * 0.7,
      rz: rad * 0.5,
      pitchMeters: 0.4,
    });
    const movedVerts = BOX_VERTS.map((v) => transformPointByJointPose(v, pose));
    return { spec: MECHANICAL_JOINTS[jointId], pose, movedVerts };
  }, [mode, jointId, tSlide, rAngleDeg]);

  const W = 640;
  const H = 380;
  const cx = W * 0.5;
  const cy = H * 0.5;

  if (mode === 'vsepr' && vseprModel) {
    const { model, polarity } = vseprModel;
    const scale = 110;
    const origin = project3D(model.centralAtom, camera, cx, cy, scale);

    const items: Array<{
      key: string;
      depth: number;
      kind: 'ligand' | 'lonePair';
      pos: { x: number; y: number; depth: number };
      label: string;
    }> = [
      ...model.ligandPositions.map((p, i) => {
        const proj = project3D(p, camera, cx, cy, scale);
        return { key: `X${i}`, depth: proj.depth, kind: 'ligand' as const, pos: proj, label: `X${i + 1}` };
      }),
      ...model.lonePairPositions.map((p, i) => {
        const proj = project3D(p, camera, cx, cy, scale);
        return { key: `E${i}`, depth: proj.depth, kind: 'lonePair' as const, pos: proj, label: `E${i + 1}` };
      }),
    ].sort((a, b) => a.depth - b.depth);

    const dipoleNorm =
      polarity.isPolar && polarity.magnitudeDebye > 0
        ? {
            x: (polarity.totalDipole.x / polarity.magnitudeCoulombMeter) * 0.9,
            y: (polarity.totalDipole.y / polarity.magnitudeCoulombMeter) * 0.9,
            z: (polarity.totalDipole.z / polarity.magnitudeCoulombMeter) * 0.9,
          }
        : null;
    const dipoleEnd = dipoleNorm ? project3D(dipoleNorm, camera, cx, cy, scale) : null;

    const legend: InteractiveLegendItem[] = [
      { label: 'Atome central A', color: COLOR_NEUTRAL_3D },
      { label: 'Liaisons A–X', color: COLOR_PRIMARY_3D },
      { label: 'Atomes liés X', color: COLOR_VEC1_3D },
      { label: 'Doublets E / dipôle m', color: COLOR_VEC2_3D },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'Géométrie', value: model.spec.molecularGeometry },
      { label: 'Angle X–A–X', value: fmt(model.spec.typicalAngleDeg, 1), unit: '°' },
      { label: 'Polarité', value: polarity.isPolar ? 'Polaire' : 'Apolaire' },
      { label: '||m_tot||', value: fmt(polarity.magnitudeDebye, 2), unit: 'D' },
    ];

    return (
      <InteractivePanel
        title={`Géométrie moléculaire 3D VSEPR · ${model.spec.type} (${model.spec.examples.join(', ')})`}
        theme="dark"
        badge="SIMULATION 3D"
        inline={inline}
        onReset={handleReset}
        resetLabel="Réinitialiser la vue"
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <label className="interactive-panel__control">
              <span className="interactive-panel__control-label">Type VSEPR (AX_nE_m)</span>
              <select
                className="interactive-panel__select"
                value={vseprType}
                onChange={(e) => setVseprType(e.target.value as VseprType)}
              >
                {VSEPR_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t} — {buildVsepr3DModel(t).spec.molecularGeometry}
                  </option>
                ))}
              </select>
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Moment dipolaire liaison μ₀</span>
                <span className="interactive-panel__control-value">{fmt(bondDipole, 2)} D</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={0}
                max={3}
                step={0.1}
                value={bondDipole}
                onChange={(e) => setBondDipole(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="interactive-panel__canvas-3d"
          role="img"
          aria-label="Modèle moléculaire 3D VSEPR orientable"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <rect x={0} y={0} width={W} height={H} fill={COLOR_BG} />

          {/* Liaisons et doublets triés par profondeur */}
          {items.map((item) => (
            <g key={item.key}>
              <line
                x1={origin.x}
                y1={origin.y}
                x2={item.pos.x}
                y2={item.pos.y}
                stroke={item.kind === 'ligand' ? COLOR_PRIMARY_3D : COLOR_VEC2_3D}
                strokeWidth={item.kind === 'ligand' ? 3 : 2}
                strokeDasharray={item.kind === 'lonePair' ? '5 4' : undefined}
              />
              <circle
                cx={item.pos.x}
                cy={item.pos.y}
                r={item.kind === 'ligand' ? 12 : 9}
                fill={item.kind === 'ligand' ? COLOR_VEC1_3D : COLOR_BG}
                stroke={item.kind === 'ligand' ? COLOR_NEUTRAL_3D : COLOR_VEC2_3D}
                strokeWidth={2}
              />
              <text
                x={item.pos.x - 7}
                y={item.pos.y + 4}
                fill={item.kind === 'ligand' ? COLOR_BG : COLOR_VEC2_3D}
                fontSize={10}
                fontWeight={600}
                fontFamily="JetBrains Mono, monospace"
              >
                {item.label}
              </text>
            </g>
          ))}

          {/* Atome central A */}
          <circle cx={origin.x} cy={origin.y} r={16} fill={COLOR_NEUTRAL_3D} />
          <text
            x={origin.x - 4}
            y={origin.y + 4}
            fill={COLOR_BG}
            fontSize={12}
            fontWeight={700}
            fontFamily="JetBrains Mono, monospace"
          >
            A
          </text>

          {/* Moment dipolaire résultant */}
          {dipoleEnd && (
            <g>
              <line
                x1={origin.x}
                y1={origin.y}
                x2={dipoleEnd.x}
                y2={dipoleEnd.y}
                stroke={COLOR_VEC2_3D}
                strokeWidth={3}
              />
              <circle cx={dipoleEnd.x} cy={dipoleEnd.y} r={4} fill={COLOR_VEC2_3D} />
              <text
                x={dipoleEnd.x + 8}
                y={dipoleEnd.y + 4}
                fill={COLOR_VEC2_3D}
                fontSize={11}
                fontFamily="JetBrains Mono, monospace"
              >
                m_tot
              </text>
            </g>
          )}
        </svg>
      </InteractivePanel>
    );
  }

  // Mode liaisons mécaniques NF EN ISO 3952
  if (mode === 'liaisons' && jointData) {
    const { spec, pose, movedVerts } = jointData;
    const scale = 125;
    const origin = project3D({ x: 0, y: 0, z: 0 }, camera, cx, cy, scale);
    const axisX = project3D({ x: 1.2, y: 0, z: 0 }, camera, cx, cy, scale);
    const axisY = project3D({ x: 0, y: 1.2, z: 0 }, camera, cx, cy, scale);
    const axisZ = project3D({ x: 0, y: 0, z: 1.2 }, camera, cx, cy, scale);

    const fixedProj = BOX_VERTS.map((v) => project3D(v, camera, cx, cy, scale));
    const movedProj = movedVerts.map((v) => project3D(v, camera, cx, cy, scale));

    const m = spec.dofMatrix;
    const activeDofs = [
      m.tx ? 'Tx' : null,
      m.ty ? 'Ty' : null,
      m.tz ? 'Tz' : null,
      m.rx ? 'Rx' : null,
      m.ry ? 'Ry' : null,
      m.rz ? 'Rz' : null,
    ].filter(Boolean);

    const legend: InteractiveLegendItem[] = [
      { label: 'Solide fixe S₁ (référence)', color: COLOR_AXIS_3D, dashed: true },
      { label: 'Solide mobile S₂', color: COLOR_PRIMARY_3D },
      { label: 'Repère (O, x, y, z)', color: COLOR_NEUTRAL_3D },
    ];

    const readouts: InteractiveReadoutItem[] = [
      { label: 'DDL', value: `${spec.dof} (${activeDofs.length > 0 ? activeDofs.join(', ') : 'aucun'})` },
      { label: 'DL', value: String(spec.constraints) },
      { label: 'Repère', value: spec.referenceFrame },
      { label: 'Tx', value: fmt(pose.translation.x, 2), unit: 'm' },
    ];

    return (
      <InteractivePanel
        title={`Liaisons mécaniques 3D (NF EN ISO 3952) · ${spec.name}`}
        theme="dark"
        badge="SIMULATION 3D"
        inline={inline}
        onReset={handleReset}
        resetLabel="Réinitialiser la vue"
        legend={legend}
        readouts={readouts}
        controls={
          <div className="interactive-panel__control-grid">
            <label className="interactive-panel__control">
              <span className="interactive-panel__control-label">Liaison normalisée</span>
              <select
                className="interactive-panel__select"
                value={jointId}
                onChange={(e) => setJointId(e.target.value as MechanicalJointId)}
              >
                {MECHANICAL_JOINT_IDS.map((id) => (
                  <option key={id} value={id}>
                    {MECHANICAL_JOINTS[id].name} ({MECHANICAL_JOINTS[id].dof} DDL)
                  </option>
                ))}
              </select>
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Commande translation</span>
                <span className="interactive-panel__control-value">{fmt(tSlide, 2)} m</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-0.6}
                max={0.6}
                step={0.05}
                value={tSlide}
                onChange={(e) => setTSlide(Number(e.target.value))}
              />
            </label>

            <label className="interactive-panel__control">
              <span className="interactive-panel__control-header">
                <span className="interactive-panel__control-label">Commande rotation</span>
                <span className="interactive-panel__control-value">{fmt(rAngleDeg, 0)} °</span>
              </span>
              <input
                type="range"
                className="interactive-panel__range"
                min={-180}
                max={180}
                step={5}
                value={rAngleDeg}
                onChange={(e) => setRAngleDeg(Number(e.target.value))}
              />
            </label>
          </div>
        }
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="interactive-panel__canvas-3d"
          role="img"
          aria-label="Liaison mécanique 3D orientable"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <rect x={0} y={0} width={W} height={H} fill={COLOR_BG} />

          {/* Axes du repère local */}
          <line x1={origin.x} y1={origin.y} x2={axisX.x} y2={axisX.y} stroke={COLOR_VEC2_3D} strokeWidth={1.5} />
          <text x={axisX.x + 5} y={axisX.y + 4} fill={COLOR_VEC2_3D} fontSize={12} fontFamily="JetBrains Mono, monospace">
            x
          </text>
          <line x1={origin.x} y1={origin.y} x2={axisY.x} y2={axisY.y} stroke={COLOR_VEC1_3D} strokeWidth={1.5} />
          <text x={axisY.x + 5} y={axisY.y + 4} fill={COLOR_VEC1_3D} fontSize={12} fontFamily="JetBrains Mono, monospace">
            y
          </text>
          <line x1={origin.x} y1={origin.y} x2={axisZ.x} y2={axisZ.y} stroke={COLOR_NEUTRAL_3D} strokeWidth={1.5} />
          <text x={axisZ.x + 5} y={axisZ.y + 4} fill={COLOR_NEUTRAL_3D} fontSize={12} fontFamily="JetBrains Mono, monospace">
            z
          </text>

          {/* Solide fixe S1 (référence pointillée) */}
          {BOX_EDGES.map(([a, b], idx) => (
            <line
              key={`f-${idx}`}
              x1={fixedProj[a].x}
              y1={fixedProj[a].y}
              x2={fixedProj[b].x}
              y2={fixedProj[b].y}
              stroke={COLOR_AXIS_3D}
              strokeWidth={1.25}
              strokeDasharray="4 4"
            />
          ))}

          {/* Solide mobile S2 */}
          {BOX_EDGES.map(([a, b], idx) => (
            <line
              key={`m-${idx}`}
              x1={movedProj[a].x}
              y1={movedProj[a].y}
              x2={movedProj[b].x}
              y2={movedProj[b].y}
              stroke={COLOR_PRIMARY_3D}
              strokeWidth={2.25}
            />
          ))}
        </svg>
      </InteractivePanel>
    );
  }

  return null;
}
