import { describe, expect, it } from 'vitest';
import {
  analyzePointRelation,
  applyAffineTransform,
  applyHomothety,
  applyRotation,
  applyTranslation,
  classifyAffineTransform,
  complexAbs,
  complexArg,
  complexDiv,
  complexFromPolar,
  complexMul,
  complexSub,
  computeRootsOfUnity,
  sampleComplexCircle,
  toPolar,
  type Complex,
} from './planComplexe';

describe('planComplexe — algèbre et forme polaire', () => {
  it('convertit exactement entre formes algébrique et polaire et gère z = 0', () => {
    const z = complexFromPolar(2, -Math.PI / 3);
    const p = toPolar(z);
    expect(p.modulus).toBeCloseTo(2, 12);
    expect(p.argumentRad).toBeCloseTo(-Math.PI / 3, 12);
    expect(p.argumentDeg).toBeCloseTo(-60, 12);

    // -1 a pour argument principal +π (dans ]-π, π])
    expect(complexArg({ re: -1, im: 0 })).toBeCloseTo(Math.PI, 12);
    expect(complexArg({ re: 0, im: 0 })).toBeNull();
    expect(toPolar({ re: 0, im: 0 }).modulus).toBe(0);
  });

  it('vérifie la multiplicativité du module et l’additivité de l’argument', () => {
    const a: Complex = { re: 1, im: Math.sqrt(3) }; // |a|=2, arg=π/3
    const b: Complex = { re: -1, im: 1 }; // |b|=√2, arg=3π/4
    const prod = complexMul(a, b);
    expect(complexAbs(prod)).toBeCloseTo(2 * Math.SQRT2, 12);
    expect(complexDiv(prod, b).re).toBeCloseTo(a.re, 12);
    expect(complexDiv(prod, b).im).toBeCloseTo(a.im, 12);
  });
});

describe('planComplexe — transformations affines z\' = az + b', () => {
  it('classifie exactement l’exercice Q3 Maths 09 : z\' = iz + 2 (rotation centre 1+i, angle π/2)', () => {
    const cls = classifyAffineTransform({ re: 0, im: 1 }, { re: 2, im: 0 });
    expect(cls.kind).toBe('rotation');
    expect(cls.center!.re).toBeCloseTo(1, 12);
    expect(cls.center!.im).toBeCloseTo(1, 12);
    expect(cls.angleRad).toBeCloseTo(Math.PI / 2, 12);
    expect(cls.angleDeg).toBeCloseTo(90, 12);

    // Le centre est bien point invariant
    const imgCenter = applyAffineTransform(cls.center!, cls.a, cls.b);
    expect(imgCenter.re).toBeCloseTo(cls.center!.re, 12);
    expect(imgCenter.im).toBeCloseTo(cls.center!.im, 12);
  });

  it('classifie identité, translation, homothétie (k < 0 et k > 0) et similitude directe', () => {
    expect(classifyAffineTransform({ re: 1, im: 0 }, { re: 0, im: 0 }).kind).toBe('identite');
    expect(classifyAffineTransform({ re: 1, im: 0 }, { re: 3, im: -2 }).kind).toBe('translation');

    const hom = classifyAffineTransform({ re: -2, im: 0 }, { re: 3, im: 6 });
    expect(hom.kind).toBe('homothetie');
    expect(hom.ratio).toBeCloseTo(-2, 12);
    expect(hom.center!.re).toBeCloseTo(1, 12);
    expect(hom.center!.im).toBeCloseTo(2, 12);

    const sim = classifyAffineTransform({ re: 1, im: 1 }, { re: 0, im: 2 });
    expect(sim.kind).toBe('similitude-directe');
    expect(sim.ratio).toBeCloseTo(Math.SQRT2, 12);
    expect(sim.angleDeg).toBeCloseTo(45, 12);
  });

  it('préserve les distances par translation/rotation et multiplie les distances par |k| par homothétie', () => {
    const p1: Complex = { re: 1, im: 2 };
    const p2: Complex = { re: 4, im: -2 };
    const d0 = complexAbs(complexSub(p2, p1));

    const t1 = applyTranslation(p1, { re: -3, im: 5 });
    const t2 = applyTranslation(p2, { re: -3, im: 5 });
    expect(complexAbs(complexSub(t2, t1))).toBeCloseTo(d0, 12);

    const r1 = applyRotation(p1, { re: -1, im: 1 }, 1.23);
    const r2 = applyRotation(p2, { re: -1, im: 1 }, 1.23);
    expect(complexAbs(complexSub(r2, r1))).toBeCloseTo(d0, 12);

    const h1 = applyHomothety(p1, { re: 0, im: 0 }, -2.5);
    const h2 = applyHomothety(p2, { re: 0, im: 0 }, -2.5);
    expect(complexAbs(complexSub(h2, h1))).toBeCloseTo(2.5 * d0, 12);
  });
});

describe('planComplexe — racines de l’unité et géométrie', () => {
  it('vérifie les propriétés de U_n (module 1, somme nulle pour n >= 2, côté 2sin(π/n))', () => {
    const hex = computeRootsOfUnity(6);
    expect(hex.roots).toHaveLength(6);
    expect(hex.sideLength).toBeCloseTo(1, 12);
    expect(hex.perimeter).toBeCloseTo(6, 12);
    expect(hex.area).toBeCloseTo((3 * Math.sqrt(3)) / 2, 12);

    let sumRe = 0;
    let sumIm = 0;
    for (const r of hex.roots) {
      expect(complexAbs(r)).toBeCloseTo(1, 12);
      sumRe += r.re;
      sumIm += r.im;
    }
    expect(sumRe).toBeCloseTo(0, 12);
    expect(sumIm).toBeCloseTo(0, 12);

    // Cas limites n = 1 et n = 2
    expect(computeRootsOfUnity(1).area).toBe(0);
    expect(computeRootsOfUnity(2).sideLength).toBeCloseTo(2, 12);
  });

  it('vérifie l’exercice Q2 Maths 09 : alignement (A,B,C) et non-orthogonalité (AB,AD)', () => {
    const A: Complex = { re: 1, im: 1 };
    const B: Complex = { re: 3, im: 2 };
    const C: Complex = { re: 5, im: 3 };
    const D: Complex = { re: 2, im: 4 };

    const relABC = analyzePointRelation(A, B, C);
    expect(relABC.isCollinear).toBe(true);
    expect(relABC.isPerpendicular).toBe(false);
    expect(relABC.quotient!.re).toBeCloseTo(2, 12);

    const relABD = analyzePointRelation(A, B, D);
    expect(relABD.isCollinear).toBe(false);
    expect(relABD.isPerpendicular).toBe(false);
    expect(relABD.angleDeg).toBeCloseTo(45, 10);

    // Orthogonalité exacte : A(0), B(1), E(i)
    const relOrtho = analyzePointRelation({ re: 0, im: 0 }, { re: 1, im: 0 }, { re: 0, im: 1 });
    expect(relOrtho.isPerpendicular).toBe(true);
    expect(relOrtho.angleDeg).toBeCloseTo(90, 10);
  });

  it('échantillonne un cercle fermé et rejette les entrées invalides', () => {
    const circle = sampleComplexCircle({ re: 1, im: -2 }, 3, 60);
    expect(circle).toHaveLength(60);
    expect(circle[0].re).toBeCloseTo(circle[59].re, 12);
    expect(circle[0].im).toBeCloseTo(circle[59].im, 12);
    for (const pt of circle) {
      expect(complexAbs(complexSub(pt, { re: 1, im: -2 }))).toBeCloseTo(3, 12);
    }

    expect(() => classifyAffineTransform({ re: 0, im: 0 }, { re: 1, im: 0 })).toThrow(RangeError);
    expect(() => complexDiv({ re: 1, im: 0 }, { re: 0, im: 0 })).toThrow(RangeError);
    expect(() => computeRootsOfUnity(0)).toThrow(RangeError);
    expect(() => sampleComplexCircle({ re: 0, im: 0 }, -1)).toThrow(RangeError);
  });
});
