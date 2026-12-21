import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_HELICAL_PARAMS,
  HELICAL_PARAM_BOUNDS,
  evaluateHelicalKinematics,
  sampleHelicalTrajectory,
  type HelicalParams,
  type Vec3,
} from '../sim';

interface CameraState {
  yaw: number;
  pitch: number;
  distance: number;
}

const DEFAULT_CAMERA: CameraState = {
  yaw: 0.72,
  pitch: 0.42,
  distance: 9.5,
};

const COLOR_TRAJECTORY = '#79C0FF';
const COLOR_POSITION = '#E6EDF3';
const COLOR_VELOCITY = '#3FB950';
const COLOR_ACCELERATION = '#F0883E';
const COLOR_BG = '#14171A';
const COLOR_GRID = '#242A32';
const COLOR_AXIS = '#6E7681';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function projectPoint(
  point: Vec3,
  center: Vec3,
  camera: CameraState,
  width: number,
  height: number,
): { x: number; y: number; depth: number } | null {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const dz = point.z - center.z;

  const cosY = Math.cos(camera.yaw);
  const sinY = Math.sin(camera.yaw);
  const cosP = Math.cos(camera.pitch);
  const sinP = Math.sin(camera.pitch);

  // Repère caméra Z-up : rotation azimutale (yaw) autour de Z, puis élévation (pitch)
  const rx = -sinY * dx + cosY * dy;
  const ry = -sinP * (cosY * dx + sinY * dy) + cosP * dz;
  const rz = cosP * (cosY * dx + sinY * dy) + sinP * dz;

  const depth = camera.distance - rz;
  if (depth <= 0.2) return null;

  const focal = Math.min(width, height) * 0.92;
  return {
    x: width * 0.5 + (rx * focal) / depth,
    y: height * 0.5 - (ry * focal) / depth,
    depth,
  };
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  lineWidth = 2,
): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 2) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  const headLength = Math.min(10, Math.max(6, length * 0.25));
  const angle = Math.atan2(dy, dx);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLength * Math.cos(angle - Math.PI / 6),
    to.y - headLength * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    to.x - headLength * Math.cos(angle + Math.PI / 6),
    to.y - headLength * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function formatNum(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '∞';
  const normalized = Math.abs(value) < 1e-9 ? 0 : value;
  return normalized.toFixed(digits);
}

function formatVec(v: Vec3): string {
  return `(${formatNum(v.x)}, ${formatNum(v.y)}, ${formatNum(v.z)})`;
}

export function Kinematics3DViewer() {
  const [params, setParams] = useState<HelicalParams>(DEFAULT_HELICAL_PARAMS);
  const [t, setT] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(true);
  const [camera, setCamera] = useState<CameraState>(DEFAULT_CAMERA);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const clampedT = clamp(t, 0, params.duration);
  const trajectory = useMemo(() => sampleHelicalTrajectory(params, 200), [params]);
  const state = useMemo(() => evaluateHelicalKinematics(params, clampedT), [params, clampedT]);

  // Animation temps réel
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
      lastTimestamp = now;
      setT((prev) => {
        const next = prev + dt;
        return next > params.duration ? next % params.duration : next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, params.duration]);

  // Rendu canvas 3D haute résolution
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      const width = rect.width;
      const height = rect.height;

      // Fond mat exclusif
      ctx.fillStyle = COLOR_BG;
      ctx.fillRect(0, 0, width, height);

      const center: Vec3 = { x: 0, y: 0, z: (params.vz * params.duration) * 0.5 };
      const proj = (p: Vec3) => projectPoint(p, center, camera, width, height);

      // Grille discrète z = 0
      const gridHalf = Math.max(3, Math.ceil(params.radius) + 1);
      ctx.strokeStyle = COLOR_GRID;
      ctx.lineWidth = 1;
      for (let i = -gridHalf; i <= gridHalf; i += 1) {
        const a = proj({ x: i, y: -gridHalf, z: 0 });
        const b = proj({ x: i, y: gridHalf, z: 0 });
        if (a && b) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        const c = proj({ x: -gridHalf, y: i, z: 0 });
        const d = proj({ x: gridHalf, y: i, z: 0 });
        if (c && d) {
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        }
      }

      // Repère orthonormé (O, x, y, z)
      const axisLen = Math.max(2.4, params.radius + 0.8);
      const origin = proj({ x: 0, y: 0, z: 0 });
      const axes: Array<{ end: Vec3; label: string }> = [
        { end: { x: axisLen, y: 0, z: 0 }, label: 'x' },
        { end: { x: 0, y: axisLen, z: 0 }, label: 'y' },
        { end: { x: 0, y: 0, z: Math.max(axisLen, Math.abs(params.vz * params.duration) + 0.6) }, label: 'z' },
      ];
      ctx.font = '500 12px "JetBrains Mono", monospace';
      for (const axis of axes) {
        const endProj = proj(axis.end);
        if (origin && endProj) {
          drawArrow(ctx, origin, endProj, COLOR_AXIS, 1.25);
          ctx.fillStyle = '#9CA3AF';
          ctx.fillText(axis.label, endProj.x + 6, endProj.y + 4);
        }
      }

      // Trajectoire paramétrique 3D (#79C0FF)
      ctx.save();
      ctx.strokeStyle = COLOR_TRAJECTORY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (const pt of trajectory) {
        const p2 = proj(pt);
        if (!p2) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p2.x, p2.y);
          started = true;
        } else {
          ctx.lineTo(p2.x, p2.y);
        }
      }
      ctx.stroke();
      ctx.restore();

      const pos2 = proj(state.position);
      if (pos2) {
        // Vecteur position OM(t) (#E6EDF3)
        if (origin) {
          drawArrow(ctx, origin, pos2, COLOR_POSITION, 1.75);
        }

        // Facteurs d'échelle visuels pour lisibilité des vecteurs v et a
        const velScale = state.speed > 0 ? Math.min(0.45, 1.8 / state.speed) : 0.4;
        const accScale =
          state.accelerationNorm > 0 ? Math.min(0.35, 1.6 / state.accelerationNorm) : 0.3;

        const velTip = proj({
          x: state.position.x + state.velocity.x * velScale,
          y: state.position.y + state.velocity.y * velScale,
          z: state.position.z + state.velocity.z * velScale,
        });
        if (velTip) {
          drawArrow(ctx, pos2, velTip, COLOR_VELOCITY, 2.25);
        }

        const accTip = proj({
          x: state.position.x + state.acceleration.x * accScale,
          y: state.position.y + state.acceleration.y * accScale,
          z: state.position.z + state.acceleration.z * accScale,
        });
        if (accTip && state.accelerationNorm > 0) {
          drawArrow(ctx, pos2, accTip, COLOR_ACCELERATION, 2.25);
        }

        // Point mobile M(t)
        ctx.fillStyle = COLOR_POSITION;
        ctx.beginPath();
        ctx.arc(pos2.x, pos2.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    render();
    const onResize = () => render();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [trajectory, state, camera, params.radius, params.vz, params.duration]);

  const updateParam = (key: keyof HelicalParams, rawValue: number) => {
    if (!Number.isFinite(rawValue)) return;
    const bound = HELICAL_PARAM_BOUNDS[key];
    const nextVal = clamp(rawValue, bound.min, bound.max);
    setParams((prev) => ({ ...prev, [key]: nextVal }));
  };

  const resetView = () => {
    setCamera(DEFAULT_CAMERA);
  };

  const resetAll = () => {
    setParams(DEFAULT_HELICAL_PARAMS);
    setT(0);
    setCamera(DEFAULT_CAMERA);
    setPlaying(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    setCamera((prev) => ({
      ...prev,
      yaw: prev.yaw - dx * 0.008,
      pitch: clamp(prev.pitch + dy * 0.008, -1.35, 1.35),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setCamera((prev) => ({
      ...prev,
      distance: clamp(prev.distance + e.deltaY * 0.006, 4.5, 22),
    }));
  };

  return (
    <section className="viewer3d" aria-label="Visualisation 3D — Cinématique du point">
      <div className="viewer3d__header">
        <span className="viewer3d__title mono">Cinématique 3D · Trajectoire hélicoïdale</span>
        <button type="button" className="viewer3d__header-btn" onClick={resetView}>
          Réinitialiser la vue
        </button>
      </div>

      <div className="viewer3d__viewport">
        <canvas
          ref={canvasRef}
          className="viewer3d__canvas"
          aria-label="Scène 3D interactive : glisser pour orienter la caméra"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        />
        <div className="viewer3d__legend" aria-label="Légende des vecteurs 3D">
          <span className="viewer3d__legend-item">
            <span className="viewer3d__swatch viewer3d__swatch--trajectory" />
            Trajectoire
          </span>
          <span className="viewer3d__legend-item">
            <span className="viewer3d__swatch viewer3d__swatch--position" />
            Position OM
          </span>
          <span className="viewer3d__legend-item">
            <span className="viewer3d__swatch viewer3d__swatch--velocity" />
            Vitesse v
          </span>
          <span className="viewer3d__legend-item">
            <span className="viewer3d__swatch viewer3d__swatch--acceleration" />
            Accélération a
          </span>
        </div>
      </div>

      <div className="viewer3d__controls">
        <div className="viewer3d__controls-left">
          <div className="viewer3d__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? 'Pause' : 'Lecture'}
            </button>
            <button type="button" className="btn btn--secondary" onClick={resetAll}>
              Réinitialiser
            </button>
          </div>

          <div className="viewer3d__param-grid">
            <label className="viewer3d__param">
              <span className="viewer3d__param-label">
                Instant <span className="mono">t</span> (s)
              </span>
              <div className="viewer3d__param-inputs">
                <input
                  type="range"
                  min={0}
                  max={params.duration}
                  step={0.05}
                  value={clampedT}
                  onChange={(e) => {
                    setPlaying(false);
                    setT(Number(e.target.value));
                  }}
                />
                <input
                  type="number"
                  className="viewer3d__number mono"
                  min={0}
                  max={params.duration}
                  step={0.1}
                  value={Number(clampedT.toFixed(2))}
                  onChange={(e) => {
                    setPlaying(false);
                    setT(clamp(Number(e.target.value) || 0, 0, params.duration));
                  }}
                />
              </div>
            </label>

            <label className="viewer3d__param">
              <span className="viewer3d__param-label">
                Rayon <span className="mono">R</span> ({HELICAL_PARAM_BOUNDS.radius.unit})
              </span>
              <div className="viewer3d__param-inputs">
                <input
                  type="range"
                  min={HELICAL_PARAM_BOUNDS.radius.min}
                  max={HELICAL_PARAM_BOUNDS.radius.max}
                  step={HELICAL_PARAM_BOUNDS.radius.step}
                  value={params.radius}
                  onChange={(e) => updateParam('radius', Number(e.target.value))}
                />
                <input
                  type="number"
                  className="viewer3d__number mono"
                  min={HELICAL_PARAM_BOUNDS.radius.min}
                  max={HELICAL_PARAM_BOUNDS.radius.max}
                  step={HELICAL_PARAM_BOUNDS.radius.step}
                  value={params.radius}
                  onChange={(e) => updateParam('radius', Number(e.target.value))}
                />
              </div>
            </label>

            <label className="viewer3d__param">
              <span className="viewer3d__param-label">
                Pulsation <span className="mono">ω</span> ({HELICAL_PARAM_BOUNDS.omega.unit})
              </span>
              <div className="viewer3d__param-inputs">
                <input
                  type="range"
                  min={HELICAL_PARAM_BOUNDS.omega.min}
                  max={HELICAL_PARAM_BOUNDS.omega.max}
                  step={HELICAL_PARAM_BOUNDS.omega.step}
                  value={params.omega}
                  onChange={(e) => updateParam('omega', Number(e.target.value))}
                />
                <input
                  type="number"
                  className="viewer3d__number mono"
                  min={HELICAL_PARAM_BOUNDS.omega.min}
                  max={HELICAL_PARAM_BOUNDS.omega.max}
                  step={HELICAL_PARAM_BOUNDS.omega.step}
                  value={params.omega}
                  onChange={(e) => updateParam('omega', Number(e.target.value))}
                />
              </div>
            </label>

            <label className="viewer3d__param">
              <span className="viewer3d__param-label">
                Vitesse axiale <span className="mono">v_z</span> ({HELICAL_PARAM_BOUNDS.vz.unit})
              </span>
              <div className="viewer3d__param-inputs">
                <input
                  type="range"
                  min={HELICAL_PARAM_BOUNDS.vz.min}
                  max={HELICAL_PARAM_BOUNDS.vz.max}
                  step={HELICAL_PARAM_BOUNDS.vz.step}
                  value={params.vz}
                  onChange={(e) => updateParam('vz', Number(e.target.value))}
                />
                <input
                  type="number"
                  className="viewer3d__number mono"
                  min={HELICAL_PARAM_BOUNDS.vz.min}
                  max={HELICAL_PARAM_BOUNDS.vz.max}
                  step={HELICAL_PARAM_BOUNDS.vz.step}
                  value={params.vz}
                  onChange={(e) => updateParam('vz', Number(e.target.value))}
                />
              </div>
            </label>
          </div>
        </div>

        <dl className="viewer3d__readouts mono" aria-label="Grandeurs cinématiques calculées (SI)">
          <div className="viewer3d__readout-row">
            <dt>OM(t)</dt>
            <dd>{formatVec(state.position)} m</dd>
          </div>
          <div className="viewer3d__readout-row">
            <dt>||v(t)||</dt>
            <dd>{formatNum(state.speed)} m/s</dd>
          </div>
          <div className="viewer3d__readout-row">
            <dt>v(t)</dt>
            <dd>{formatVec(state.velocity)} m/s</dd>
          </div>
          <div className="viewer3d__readout-row">
            <dt>||a(t)||</dt>
            <dd>{formatNum(state.accelerationNorm)} m/s²</dd>
          </div>
          <div className="viewer3d__readout-row">
            <dt>R_c</dt>
            <dd>{formatNum(state.curvatureRadius)} m</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
