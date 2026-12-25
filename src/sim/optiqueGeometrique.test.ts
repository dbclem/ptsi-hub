import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SNELL_PARAMS,
  DEFAULT_THIN_LENS_PARAMS,
  evaluateLensDoublet,
  evaluateSnellDescartes,
  evaluateThinLens,
} from './optiqueGeometrique';

describe('optiqueGeometrique — lois de Snell-Descartes', () => {
  it('vérifie la loi n₁·sin(θ_i) = n₂·sin(r) et les vecteurs directionnels unitaires', () => {
    const res = evaluateSnellDescartes({ n1: 1.0, n2: 1.5, incidentAngleRad: Math.PI / 4 });
    expect(res.isTotalInternalReflection).toBe(false);
    expect(res.criticalAngleRad).toBeNull();
    expect(res.reflectedAngleRad).toBeCloseTo(-Math.PI / 4, 12);
    expect(1.0 * Math.sin(res.incidentAngleRad)).toBeCloseTo(
      1.5 * Math.sin(res.refractedAngleRad!),
      12,
    );
    expect(Math.hypot(res.incidentDirection.x, res.incidentDirection.y)).toBeCloseTo(1, 12);
    expect(Math.hypot(res.reflectedDirection.x, res.reflectedDirection.y)).toBeCloseTo(1, 12);
    expect(Math.hypot(res.refractedDirection!.x, res.refractedDirection!.y)).toBeCloseTo(1, 12);
  });

  it('reproduit exactement la réflexion totale verre -> air (Q1 Optique 1 : θ_lim ≈ 41.81°)', () => {
    const thetaLimExpected = Math.asin(1.0 / 1.5);

    const below = evaluateSnellDescartes({ n1: 1.5, n2: 1.0, incidentAngleRad: 0.5 });
    expect(below.isTotalInternalReflection).toBe(false);
    expect(below.criticalAngleRad).toBeCloseTo(thetaLimExpected, 12);
    expect(below.criticalAngleDeg).toBeCloseTo(41.8103, 3);
    expect(below.refractedAngleRad!).toBeGreaterThan(0.5);

    // Cas limite : incidence exactement à θ_lim -> réfraction rasante r = π/2
    const grazing = evaluateSnellDescartes({ n1: 1.5, n2: 1.0, incidentAngleRad: thetaLimExpected });
    expect(grazing.isTotalInternalReflection).toBe(false);
    expect(grazing.refractedAngleRad).toBeCloseTo(Math.PI / 2, 10);

    // Au-delà : réflexion totale
    const tir = evaluateSnellDescartes({ n1: 1.5, n2: 1.0, incidentAngleRad: 1.0 });
    expect(tir.isTotalInternalReflection).toBe(true);
    expect(tir.refractedAngleRad).toBeNull();
    expect(tir.refractedDirection).toBeNull();
  });

  it('gère les cas limites : incidence normale θ_i = 0 et milieux identiques n₁ = n₂', () => {
    const normal = evaluateSnellDescartes({ ...DEFAULT_SNELL_PARAMS, incidentAngleRad: 0 });
    expect(normal.refractedAngleRad).toBe(0);
    expect(normal.reflectedAngleRad).toBe(-0);

    const same = evaluateSnellDescartes({ n1: 1.33, n2: 1.33, incidentAngleRad: 0.6 });
    expect(same.refractedAngleRad).toBeCloseTo(0.6, 12);
  });
});

describe('optiqueGeometrique — lentilles minces et doublet', () => {
  it('vérifie Descartes, Newton (FA·F\'A\' = -f\'²) et Q2 Optique 1 (loupe : V=+5δ, OA=-10cm -> OA\'=-20cm, γ=+2)', () => {
    const res = evaluateThinLens({ focalLength: 0.2, objectPosition: -0.1, objectHeight: 0.02 });
    expect(res.lensType).toBe('convergente');
    expect(res.vergence).toBeCloseTo(5.0, 12);
    expect(res.imageAtInfinity).toBe(false);
    expect(res.imagePosition).toBeCloseTo(-0.2, 12);
    expect(res.magnification).toBeCloseTo(2.0, 12);
    expect(res.imageHeight).toBeCloseTo(0.04, 12);
    expect(res.imageNature).toBe('virtuel');
    expect(res.imageOrientation).toBe('droite');
    expect(res.newtonFA * res.newtonFpAp).toBeCloseTo(-0.2 * 0.2, 12);
    expect(res.rays).toHaveLength(3);
  });

  it('vérifie le point 2f\' (γ = -1) et une lentille divergente (image virtuelle droite rétrécie)', () => {
    const repro = evaluateThinLens({ focalLength: 0.25, objectPosition: -0.5, objectHeight: 0.04 });
    expect(repro.imagePosition).toBeCloseTo(0.5, 12);
    expect(repro.magnification).toBeCloseTo(-1, 12);
    expect(repro.imageNature).toBe('reel');
    expect(repro.imageOrientation).toBe('renversee');

    const div = evaluateThinLens({ focalLength: -0.2, objectPosition: -0.2, objectHeight: 0.04 });
    expect(div.lensType).toBe('divergente');
    expect(div.imagePosition).toBeCloseTo(-0.1, 12);
    expect(div.magnification).toBeCloseTo(0.5, 12);
    expect(div.imageNature).toBe('virtuel');
    expect(div.imageOrientation).toBe('droite');
    expect(div.newtonFA * div.newtonFpAp).toBeCloseTo(-(-0.2) * (-0.2), 12);
  });

  it('gère les cas limites : objet au plan focal F (image à l’infini) et objet en O', () => {
    const inf = evaluateThinLens({ focalLength: 0.2, objectPosition: -0.2, objectHeight: 0.03 });
    expect(inf.imageAtInfinity).toBe(true);
    expect(inf.imagePosition).toBe(Infinity);
    expect(inf.imageNature).toBe('infini');

    const atO = evaluateThinLens({ focalLength: 0.2, objectPosition: 0, objectHeight: 0.03 });
    expect(atO.imagePosition).toBe(0);
    expect(atO.magnification).toBe(1);
    expect(atO.imageHeight).toBe(0.03);
  });

  it('évalue un doublet et la lunette astronomique afocale (Q1 Optique 2 : f\'₁=1.2m, f\'₂=0.03m -> G=-40)', () => {
    const lunette = evaluateLensDoublet({
      f1: 1.2,
      f2: 0.03,
      separation: 1.23,
      objectPosition: -10,
      objectHeight: 0.1,
    });
    expect(lunette.isAfocal).toBe(true);
    expect(lunette.afocalAngularMagnification).toBeCloseTo(-40, 12);

    // Changement d'origine Q3 Optique 1 : O1Ai = +0.20 m, e = 0.15 m => O2Ai = +0.05 m (virtuel)
    const doublet = evaluateLensDoublet({
      f1: 0.1,
      f2: 0.1,
      separation: 0.15,
      objectPosition: -0.2, // donne O1Ai = +0.2 m
      objectHeight: 0.02,
    });
    expect(doublet.firstLens.imagePosition).toBeCloseTo(0.2, 12);
    expect(doublet.intermediateObjectForL2).toBeCloseTo(0.05, 12);
    expect(doublet.secondLens.objectNature).toBe('virtuel');
    expect(doublet.totalMagnification).toBeCloseTo(
      doublet.firstLens.magnification * doublet.secondLens.magnification,
      12,
    );
  });

  it('rejette les paramètres hors domaine', () => {
    expect(() => evaluateSnellDescartes({ ...DEFAULT_SNELL_PARAMS, n1: 0.8 })).toThrow(RangeError);
    expect(() => evaluateThinLens({ ...DEFAULT_THIN_LENS_PARAMS, focalLength: 0 })).toThrow(RangeError);
    expect(() =>
      evaluateLensDoublet({ f1: 0.2, f2: 0.2, separation: 0, objectPosition: -0.5, objectHeight: 0.05 }),
    ).toThrow(RangeError);
  });
});
