import type { ComponentType } from 'react';
import { Kinematics3DViewer } from './Kinematics3DViewer';

/**
 * Registre modulaire associant chaque `interactiveId` du catalogue
 * à son composant de visualisation interactif.
 *
 * Pour ajouter un nouvel espace 3D :
 * 1. Implémenter le module de calcul pur dans `src/sim/`
 * 2. Créer le composant d'affichage dans `src/components/`
 * 3. Enregistrer son identifiant ici et le référencer dans `src/data/catalog.ts`
 */
const INTERACTIVE_REGISTRY: Readonly<Record<string, ComponentType>> = {
  'cinematique-3d': Kinematics3DViewer,
};

export function getInteractiveComponent(interactiveId: string): ComponentType | undefined {
  return INTERACTIVE_REGISTRY[interactiveId];
}

export function listInteractiveIds(): string[] {
  return Object.keys(INTERACTIVE_REGISTRY);
}
