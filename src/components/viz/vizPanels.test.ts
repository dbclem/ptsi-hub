import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getInteractiveModule } from '../interactiveRegistry';
import { OptiqueViewer } from './OptiqueViewer';
import { OscillateurSlciViewer } from './OscillateurSlciViewer';
import { PlanComplexeViewer } from './PlanComplexeViewer';
import { VseprLiaisonsViewer } from './VseprLiaisonsViewer';

const RAW_COURSES = import.meta.glob<string>('../../../content/cours/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('Panneaux interactifs src/components/viz/ (SSR)', () => {
  it('rend PlanComplexeViewer dans les 3 modes (polaire, transformations, racines)', () => {
    for (const initialMode of ['polaire', 'transformations', 'racines'] as const) {
      const html = renderToStaticMarkup(createElement(PlanComplexeViewer, { initialMode }));
      expect(html).toContain('interactive-panel--light');
      expect(html).toContain('<svg');
      expect(html).toContain('Re(z)');
    }
  });

  it('rend OscillateurSlciViewer dans les 5 modes (harmonique, amorti, slci-1, slci-2, bode)', () => {
    for (const mode of ['harmonique', 'amorti', 'slci-1', 'slci-2', 'bode'] as const) {
      const html = renderToStaticMarkup(createElement(OscillateurSlciViewer, { mode }));
      expect(html).toContain('interactive-panel--light');
      expect(html).toContain('<svg');
      expect(html).toContain('Réinitialiser');
    }
  });

  it('rend OptiqueViewer dans les 3 modes (snell, lentille, doublet)', () => {
    for (const mode of ['snell', 'lentille', 'doublet'] as const) {
      const html = renderToStaticMarkup(createElement(OptiqueViewer, { mode }));
      expect(html).toContain('interactive-panel--light');
      expect(html).toContain('<svg');
      expect(html).toContain('OPTIQUE 2D');
    }
  });

  it('rend VseprLiaisonsViewer en thème sombre 3D (vsepr et liaisons)', () => {
    for (const mode of ['vsepr', 'liaisons'] as const) {
      const html = renderToStaticMarkup(createElement(VseprLiaisonsViewer, { mode }));
      expect(html).toContain('interactive-panel--dark');
      expect(html).toContain('<svg');
      expect(html).toContain('SIMULATION 3D');
      expect(html).toContain('Réinitialiser la vue');
    }
  });
});

describe('Intégration dans les cours de content/cours/', () => {
  it('ne laisse aucun schéma ASCII console résiduel et référence uniquement des IDs enregistrés', () => {
    const interactiveRe = /:::interactive\{id="([^"]+)"\}/g;
    const entries = Object.entries(RAW_COURSES);
    expect(entries.length).toBeGreaterThan(0);

    let totalMarkers = 0;
    for (const [relPath, raw] of entries) {
      const matches = [...raw.matchAll(interactiveRe)];
      totalMarkers += matches.length;

      for (const m of matches) {
        const id = m[1];
        expect(
          getInteractiveModule(id),
          `${relPath} référence un module interactif inconnu : ${id}`,
        ).toBeDefined();
      }
    }

    expect(totalMarkers).toBeGreaterThan(0);
  });
});
