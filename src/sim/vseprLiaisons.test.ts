import { describe, expect, it } from 'vitest';
import { vec3Norm } from './cinematique3d';
import {
  buildVsepr3DModel,
  computeCyclomaticNumber,
  computeMolecularPolarity,
  DEBYE_TO_COULOMB_METER,
  evaluateJointPose,
  MECHANICAL_JOINT_IDS,
  MECHANICAL_JOINTS,
  transformPointByJointPose,
  VSEPR_TYPES,
  type Mat3,
} from './vseprLiaisons';

function determinant3x3(m: Mat3): number {
  return (
    m[0] * (m[4] * m[8] - m[5] * m[7]) -
    m[1] * (m[3] * m[8] - m[5] * m[6]) +
    m[2] * (m[3] * m[7] - m[4] * m[6])
  );
}

describe('vseprLiaisons — géométrie moléculaire VSEPR & polarité', () => {
  it('construit des modèles 3D normalisés avec les angles attendus pour les 8 géométries du cours', () => {
    expect(VSEPR_TYPES).toHaveLength(8);

    const d = 1.2e-10; // 120 pm
    for (const type of VSEPR_TYPES) {
      const model = buildVsepr3DModel(type, d);
      expect(model.ligandPositions).toHaveLength(model.spec.bondedCount);
      expect(model.lonePairPositions).toHaveLength(model.spec.lonePairCount);
      expect(model.spec.bondedCount + model.spec.lonePairCount).toBe(model.spec.stericNumber);

      for (const pos of model.ligandPositions) {
        expect(vec3Norm(pos)).toBeCloseTo(d, 20);
      }
    }

    // Vérification précise des angles X-A-X
    expect(buildVsepr3DModel('AX2').measuredAnglesDeg[0]).toBeCloseTo(180, 10);
    for (const a of buildVsepr3DModel('AX3').measuredAnglesDeg) {
      expect(a).toBeCloseTo(120, 10);
    }
    for (const a of buildVsepr3DModel('AX4').measuredAnglesDeg) {
      expect(a).toBeCloseTo(109.47122, 4);
    }
    for (const a of buildVsepr3DModel('AX3E1').measuredAnglesDeg) {
      expect(a).toBeCloseTo(107, 8);
    }
    expect(buildVsepr3DModel('AX2E2').measuredAnglesDeg[0]).toBeCloseTo(104.5, 8);
  });

  it('distingue exactement molécules apolaires (symétriques) et polaires (Q2 Chimie 01 : CO₂ vs H₂O)', () => {
    const apolarTypes = ['AX2', 'AX3', 'AX4', 'AX5', 'AX6'] as const;
    for (const t of apolarTypes) {
      const pol = computeMolecularPolarity(t, 1.5);
      expect(pol.isPolar).toBe(false);
      expect(pol.magnitudeDebye).toBe(0);
    }

    const polarTypes = ['AX2E1', 'AX3E1', 'AX2E2'] as const;
    for (const t of polarTypes) {
      const pol = computeMolecularPolarity(t, 1.5);
      expect(pol.isPolar).toBe(true);
      expect(pol.magnitudeDebye).toBeGreaterThan(0);
      expect(pol.magnitudeCoulombMeter).toBeCloseTo(
        pol.magnitudeDebye * DEBYE_TO_COULOMB_METER,
        40,
      );
    }

    // Pour H₂O (AX2E2, 104.5°), ||m_tot|| = 2·m·cos(52.25°)
    const h2o = computeMolecularPolarity('AX2E2', 1.5);
    expect(h2o.magnitudeDebye).toBeCloseTo(2 * 1.5 * Math.cos((52.25 * Math.PI) / 180), 10);
  });
});

describe('vseprLiaisons — 11 liaisons mécaniques normalisées (NF EN ISO 3952)', () => {
  it('répertorie exactement les 11 liaisons avec dof + constraints = 6', () => {
    expect(MECHANICAL_JOINT_IDS).toHaveLength(11);
    for (const id of MECHANICAL_JOINT_IDS) {
      const spec = MECHANICAL_JOINTS[id];
      expect(spec.dof + spec.constraints).toBe(6);
      const activeCount = Object.values(spec.dofMatrix).filter(Boolean).length;
      if (spec.coupledDof) {
        expect(spec.dof).toBe(1);
        expect(activeCount).toBe(2); // Tx et Rx couplées pour l'hélicoïdale
      } else {
        expect(activeCount).toBe(spec.dof);
      }
    }
  });

  it('bloque strictement les degrés de liaison et couple Tx = (p/2π)·Rx pour l’hélicoïdale', () => {
    const fullInput = { tx: 0.5, ty: 0.4, tz: 0.3, rx: Math.PI, ry: 0.7, rz: 0.9, pitchMeters: 0.02 };

    // Encastrement : tout est nul
    const enc = evaluateJointPose('encastrement', fullInput);
    expect(enc.translation).toEqual({ x: 0, y: 0, z: 0 });
    expect(enc.rotationAnglesRad).toEqual({ x: 0, y: 0, z: 0 });

    // Hélicoïdale : 1 tour (2π rad) avance exactement d'un pas p = 0.02 m -> π rad avance de 0.01 m
    const hel = evaluateJointPose('helicoidale', fullInput);
    expect(hel.translation.x).toBeCloseTo(0.01, 12);
    expect(hel.translation.y).toBe(0);
    expect(hel.translation.z).toBe(0);
    expect(hel.rotationAnglesRad.x).toBeCloseTo(Math.PI, 12);
    expect(hel.rotationAnglesRad.y).toBe(0);
    expect(hel.rotationAnglesRad.z).toBe(0);

    // Cylindre-plan (Q1 SI 5B) : Tx, Ty, Rx, Rz libres ; Tz et Ry bloquées
    const cyl = evaluateJointPose('cylindre-plan', fullInput);
    expect(cyl.translation).toEqual({ x: 0.5, y: 0.4, z: 0 });
    expect(cyl.rotationAnglesRad).toEqual({ x: Math.PI, y: 0, z: 0.9 });
  });

  it('produit des matrices de rotation orthonormales directes (det = +1) qui préservent les normes', () => {
    const pose = evaluateJointPose('spherique', { rx: 0.4, ry: -0.7, rz: 1.1 });
    expect(determinant3x3(pose.rotationMatrix)).toBeCloseTo(1, 12);

    const pt = { x: 1.2, y: -0.5, z: 2.3 };
    const transformed = transformPointByJointPose(pt, pose);
    expect(vec3Norm(transformed)).toBeCloseTo(vec3Norm(pt), 12);
  });

  it('calcule exactement le nombre cyclomatique μ = n_L - n_P + 1 (Q2 SI 5B)', () => {
    const closed = computeCyclomaticNumber(5, 4);
    expect(closed.cyclomaticNumber).toBe(2);
    expect(closed.chainType).toBe('fermee');

    const open = computeCyclomaticNumber(3, 4);
    expect(open.cyclomaticNumber).toBe(0);
    expect(open.chainType).toBe('ouverte');

    expect(() => computeCyclomaticNumber(2, 4)).toThrow(RangeError);
    expect(() => buildVsepr3DModel('AX4', 0)).toThrow(RangeError);
    expect(() => computeMolecularPolarity('AX2E2', -1)).toThrow(RangeError);
  });
});
