import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  getInteractiveComponent,
  getInteractiveModule,
  listInteractiveIds,
  listInteractiveModules,
  listInteractiveOptions,
} from './interactiveRegistry';
import { Kinematics3DViewer } from './Kinematics3DViewer';

const EXPECTED_IDS = [
  'cinematique-3d',
  'plan-complexe',
  'plan-complexe-transformations',
  'oscillateur-harmonique',
  'oscillateur-harmonique-phase',
  'oscillateur-amorti',
  'slci-premier-ordre',
  'slci-second-ordre',
  'bode-slci',
  'optique-snell',
  'optique-lentille',
  'optique-doublet',
  'vsepr-3d',
  'liaisons-mecaniques-3d',
] as const;

describe('interactiveRegistry', () => {
  it('enregistre cinematique-3d et l’ensemble des panneaux interactifs V2', () => {
    const ids = listInteractiveIds();
    for (const id of EXPECTED_IDS) {
      expect(ids).toContain(id);
      const mod = getInteractiveModule(id);
      expect(mod).toBeDefined();
      expect(mod?.id).toBe(id);
      expect(mod?.selfFramed).toBe(true);
      expect(getInteractiveComponent(id)).toBe(mod?.component);
    }

    expect(getInteractiveComponent('cinematique-3d')).toBe(Kinematics3DViewer);
    expect(listInteractiveModules().length).toBeGreaterThanOrEqual(EXPECTED_IDS.length);
    expect(listInteractiveOptions().length).toBe(listInteractiveModules().length);
  });

  it('rend sans erreur en SSR chaque module enregistré dans un cadre InteractivePanel', () => {
    for (const mod of listInteractiveModules()) {
      const html = renderToStaticMarkup(createElement(mod.component, { inline: true }));
      expect(html).toContain('role="region"');
      expect(html).toContain('interactive-panel');
      expect(html).toContain(
        mod.theme === 'dark' ? 'interactive-panel--dark' : 'interactive-panel--light',
      );
      expect(html).toContain('Réinitialiser');
    }
  });

  it('retourne undefined pour un identifiant inconnu', () => {
    expect(getInteractiveComponent('module-inexistant')).toBeUndefined();
    expect(getInteractiveModule('module-inexistant')).toBeUndefined();
  });
});
