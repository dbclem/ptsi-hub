import { describe, expect, it } from 'vitest';
import { getInteractiveComponent, listInteractiveIds } from './interactiveRegistry';
import { Kinematics3DViewer } from './Kinematics3DViewer';

describe('interactiveRegistry', () => {
  it('résout le composant enregistré pour cinematique-3d', () => {
    expect(listInteractiveIds()).toContain('cinematique-3d');
    expect(getInteractiveComponent('cinematique-3d')).toBe(Kinematics3DViewer);
  });

  it('retourne undefined pour un identifiant inconnu', () => {
    expect(getInteractiveComponent('module-inexistant')).toBeUndefined();
  });
});
