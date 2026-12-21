import { describe, expect, it } from 'vitest';
import {
  DEFAULT_HELICAL_PARAMS,
  evaluateHelicalKinematics,
  sampleHelicalTrajectory,
  vec3Dot,
  type HelicalParams,
} from './cinematique3d';

describe('cinematique3d — modèle analytique et tests numériques', () => {
  it('calcule exactement la position, vitesse et accélération à t = 0 et t = π/(2ω)', () => {
    const params: HelicalParams = { radius: 2, omega: 3, vz: 1.5, duration: 5 };

    const s0 = evaluateHelicalKinematics(params, 0);
    expect(s0.position.x).toBeCloseTo(2, 12);
    expect(s0.position.y).toBeCloseTo(0, 12);
    expect(s0.position.z).toBeCloseTo(0, 12);
    expect(s0.velocity.x).toBeCloseTo(0, 12);
    expect(s0.velocity.y).toBeCloseTo(6, 12);
    expect(s0.velocity.z).toBeCloseTo(1.5, 12);
    expect(s0.acceleration.x).toBeCloseTo(-18, 12);
    expect(s0.acceleration.y).toBeCloseTo(0, 12);
    expect(s0.acceleration.z).toBeCloseTo(0, 12);

    const tQuarter = Math.PI / (2 * params.omega);
    const sQ = evaluateHelicalKinematics(params, tQuarter);
    expect(sQ.position.x).toBeCloseTo(0, 12);
    expect(sQ.position.y).toBeCloseTo(2, 12);
    expect(sQ.position.z).toBeCloseTo(1.5 * tQuarter, 12);
    expect(sQ.velocity.x).toBeCloseTo(-6, 12);
    expect(sQ.velocity.y).toBeCloseTo(0, 12);
    expect(sQ.acceleration.x).toBeCloseTo(0, 12);
    expect(sQ.acceleration.y).toBeCloseTo(-18, 12);
  });

  it('préserve les invariants physiques : norme de vitesse constante et orthogonalité v · a = 0', () => {
    const params = DEFAULT_HELICAL_PARAMS;
    const expectedSpeed = Math.hypot(params.radius * params.omega, params.vz);
    const expectedAcc = Math.abs(params.radius * params.omega * params.omega);

    for (let i = 0; i <= 20; i += 1) {
      const t = (params.duration * i) / 20;
      const state = evaluateHelicalKinematics(params, t);
      expect(state.speed).toBeCloseTo(expectedSpeed, 12);
      expect(state.accelerationNorm).toBeCloseTo(expectedAcc, 12);
      expect(vec3Dot(state.velocity, state.acceleration)).toBeCloseTo(0, 12);
    }
  });

  it('correspond aux dérivées numériques par différences finies centrées (précision < 1e-8)', () => {
    const params: HelicalParams = { radius: 1.8, omega: -2.4, vz: 0.9, duration: 8 };
    const h = 1e-6;
    const instants = [0.25, 1.37, 3.81, 6.5];

    for (const t of instants) {
      const state = evaluateHelicalKinematics(params, t);
      const prev = evaluateHelicalKinematics(params, t - h);
      const next = evaluateHelicalKinematics(params, t + h);

      const vxNum = (next.position.x - prev.position.x) / (2 * h);
      const vyNum = (next.position.y - prev.position.y) / (2 * h);
      const vzNum = (next.position.z - prev.position.z) / (2 * h);

      expect(Math.abs(state.velocity.x - vxNum)).toBeLessThan(1e-8);
      expect(Math.abs(state.velocity.y - vyNum)).toBeLessThan(1e-8);
      expect(Math.abs(state.velocity.z - vzNum)).toBeLessThan(1e-8);

      const axNum = (next.velocity.x - prev.velocity.x) / (2 * h);
      const ayNum = (next.velocity.y - prev.velocity.y) / (2 * h);
      const azNum = (next.velocity.z - prev.velocity.z) / (2 * h);

      expect(Math.abs(state.acceleration.x - axNum)).toBeLessThan(1e-7);
      expect(Math.abs(state.acceleration.y - ayNum)).toBeLessThan(1e-7);
      expect(Math.abs(state.acceleration.z - azNum)).toBeLessThan(1e-8);
    }
  });

  it('gère les cas limites : R = 0, ω = 0 (rectiligne uniforme) et v_z = 0 (circulaire uniforme)', () => {
    const rectilinearR0 = evaluateHelicalKinematics({ radius: 0, omega: 2, vz: 1.2, duration: 4 }, 2);
    expect(rectilinearR0.accelerationNorm).toBe(0);
    expect(rectilinearR0.curvatureRadius).toBe(Infinity);
    expect(rectilinearR0.speed).toBeCloseTo(1.2, 12);

    const rectilinearW0 = evaluateHelicalKinematics({ radius: 2, omega: 0, vz: -0.5, duration: 4 }, 3);
    expect(rectilinearW0.accelerationNorm).toBe(0);
    expect(rectilinearW0.curvatureRadius).toBe(Infinity);
    expect(rectilinearW0.speed).toBeCloseTo(0.5, 12);

    const circular = evaluateHelicalKinematics({ radius: 2.5, omega: 2, vz: 0, duration: 4 }, 1.1);
    expect(circular.position.z).toBe(0);
    expect(circular.curvatureRadius).toBeCloseTo(2.5, 12);
  });

  it('échantillonne la trajectoire de façon déterministe entre t = 0 et t = duration', () => {
    const points = sampleHelicalTrajectory(DEFAULT_HELICAL_PARAMS, 50);
    expect(points).toHaveLength(50);

    const start = evaluateHelicalKinematics(DEFAULT_HELICAL_PARAMS, 0).position;
    const end = evaluateHelicalKinematics(
      DEFAULT_HELICAL_PARAMS,
      DEFAULT_HELICAL_PARAMS.duration,
    ).position;

    expect(points[0]).toEqual(start);
    expect(points[points.length - 1]).toEqual(end);
  });

  it('rejette les paramètres hors domaine ou non finis', () => {
    expect(() =>
      evaluateHelicalKinematics({ ...DEFAULT_HELICAL_PARAMS, radius: -1 }, 0),
    ).toThrow(RangeError);
    expect(() =>
      evaluateHelicalKinematics({ ...DEFAULT_HELICAL_PARAMS, duration: 0 }, 0),
    ).toThrow(RangeError);
    expect(() => evaluateHelicalKinematics(DEFAULT_HELICAL_PARAMS, Number.NaN)).toThrow(RangeError);
    expect(() => sampleHelicalTrajectory(DEFAULT_HELICAL_PARAMS, 1)).toThrow(RangeError);
  });
});
