import type { ComponentType } from 'react';
import { createElement } from 'react';
import type { InteractivePanelTheme } from './InteractivePanel';
import { Kinematics3DViewer } from './Kinematics3DViewer';
import { OptiqueViewer } from './viz/OptiqueViewer';
import { OscillateurSlciViewer } from './viz/OscillateurSlciViewer';
import { PlanComplexeViewer } from './viz/PlanComplexeViewer';
import { VseprLiaisonsViewer } from './viz/VseprLiaisonsViewer';

/**
 * Registre modulaire associant chaque `interactiveId` du catalogue ou d'un marqueur
 * Markdown `:::interactive{id="..."}` à son composant de visualisation interactif.
 *
 * Pour ajouter un nouveau panneau interactif :
 * 1. Implémenter le module de calcul pur dans `src/sim/`
 * 2. Créer le composant d'affichage dans `src/components/viz/` (enveloppé dans `InteractivePanel`)
 * 3. Enregistrer son identifiant ci-dessous pour qu'il soit utilisable dans `content/cours/` et `#/admin`
 */
export interface InteractiveModuleProps {
  inline?: boolean;
}

export interface InteractiveModuleOption {
  id: string;
  label: string;
}

export interface InteractiveModuleEntry extends InteractiveModuleOption {
  theme: InteractivePanelTheme;
  badge?: string;
  component: ComponentType<InteractiveModuleProps>;
  /** True si le composant rend lui-même son cadre `InteractivePanel`. */
  selfFramed?: boolean;
}

function PlanComplexePolaire(props: InteractiveModuleProps) {
  return createElement(PlanComplexeViewer, { ...props, initialMode: 'polaire' });
}

function PlanComplexeTransformations(props: InteractiveModuleProps) {
  return createElement(PlanComplexeViewer, { ...props, initialMode: 'transformations' });
}

function OscillateurHarmonique(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, {
    ...props,
    mode: 'harmonique',
    initialSubView: 'temporel',
  });
}

function OscillateurHarmoniquePhase(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, {
    ...props,
    mode: 'harmonique',
    initialSubView: 'phase',
  });
}

function OscillateurAmorti(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, { ...props, mode: 'amorti' });
}

function SlciPremierOrdre(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, { ...props, mode: 'slci-1' });
}

function SlciSecondOrdre(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, { ...props, mode: 'slci-2' });
}

function BodeSlci(props: InteractiveModuleProps) {
  return createElement(OscillateurSlciViewer, { ...props, mode: 'bode' });
}

function OptiqueSnell(props: InteractiveModuleProps) {
  return createElement(OptiqueViewer, { ...props, mode: 'snell' });
}

function OptiqueLentille(props: InteractiveModuleProps) {
  return createElement(OptiqueViewer, { ...props, mode: 'lentille' });
}

function OptiqueDoublet(props: InteractiveModuleProps) {
  return createElement(OptiqueViewer, { ...props, mode: 'doublet' });
}

function Vsepr3D(props: InteractiveModuleProps) {
  return createElement(VseprLiaisonsViewer, { ...props, mode: 'vsepr' });
}

function LiaisonsMecaniques3D(props: InteractiveModuleProps) {
  return createElement(VseprLiaisonsViewer, { ...props, mode: 'liaisons' });
}

const INTERACTIVE_MODULES: Readonly<Record<string, InteractiveModuleEntry>> = {
  'cinematique-3d': {
    id: 'cinematique-3d',
    label: 'Cinématique 3D — trajectoire hélicoïdale',
    theme: 'dark',
    badge: 'SIMULATION 3D',
    component: Kinematics3DViewer,
    selfFramed: true,
  },
  'plan-complexe': {
    id: 'plan-complexe',
    label: 'Plan complexe — module, argument et racines n-ièmes',
    theme: 'light',
    badge: 'GÉOMÉTRIE 2D',
    component: PlanComplexePolaire,
    selfFramed: true,
  },
  'plan-complexe-transformations': {
    id: 'plan-complexe-transformations',
    label: 'Plan complexe — transformations affines z\' = az + b',
    theme: 'light',
    badge: 'GÉOMÉTRIE 2D',
    component: PlanComplexeTransformations,
    selfFramed: true,
  },
  'oscillateur-harmonique': {
    id: 'oscillateur-harmonique',
    label: 'Oscillateur harmonique — réponse temporelle et phase',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: OscillateurHarmonique,
    selfFramed: true,
  },
  'oscillateur-harmonique-phase': {
    id: 'oscillateur-harmonique-phase',
    label: 'Oscillateur harmonique — portrait de phase (x, v)',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: OscillateurHarmoniquePhase,
    selfFramed: true,
  },
  'oscillateur-amorti': {
    id: 'oscillateur-amorti',
    label: 'Oscillateur amorti & RLC — régimes transitoires',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: OscillateurAmorti,
    selfFramed: true,
  },
  'slci-premier-ordre': {
    id: 'slci-premier-ordre',
    label: 'SLCI — réponse indicielle 1er ordre',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: SlciPremierOrdre,
    selfFramed: true,
  },
  'slci-second-ordre': {
    id: 'slci-second-ordre',
    label: 'SLCI — réponse indicielle 2nd ordre',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: SlciSecondOrdre,
    selfFramed: true,
  },
  'bode-slci': {
    id: 'bode-slci',
    label: 'SLCI — diagramme de Bode (1er et 2nd ordre)',
    theme: 'light',
    badge: 'SIMULATION 2D',
    component: BodeSlci,
    selfFramed: true,
  },
  'optique-snell': {
    id: 'optique-snell',
    label: 'Optique — dioptre plan (Snell-Descartes & réflexion totale)',
    theme: 'light',
    badge: 'OPTIQUE 2D',
    component: OptiqueSnell,
    selfFramed: true,
  },
  'optique-lentille': {
    id: 'optique-lentille',
    label: 'Optique — lentille mince et 3 rayons particuliers',
    theme: 'light',
    badge: 'OPTIQUE 2D',
    component: OptiqueLentille,
    selfFramed: true,
  },
  'optique-doublet': {
    id: 'optique-doublet',
    label: 'Optique — doublet de lentilles et lunette afocale',
    theme: 'light',
    badge: 'OPTIQUE 2D',
    component: OptiqueDoublet,
    selfFramed: true,
  },
  'vsepr-3d': {
    id: 'vsepr-3d',
    label: 'Chimie 3D — géométrie moléculaire VSEPR et polarité',
    theme: 'dark',
    badge: 'SIMULATION 3D',
    component: Vsepr3D,
    selfFramed: true,
  },
  'liaisons-mecaniques-3d': {
    id: 'liaisons-mecaniques-3d',
    label: 'SI 3D — liaisons mécaniques NF EN ISO 3952 et DDL',
    theme: 'dark',
    badge: 'SIMULATION 3D',
    component: LiaisonsMecaniques3D,
    selfFramed: true,
  },
};

export function getInteractiveModule(
  interactiveId: string,
): InteractiveModuleEntry | undefined {
  return INTERACTIVE_MODULES[interactiveId];
}

export function getInteractiveComponent(
  interactiveId: string,
): ComponentType<InteractiveModuleProps> | undefined {
  return INTERACTIVE_MODULES[interactiveId]?.component;
}

export function listInteractiveIds(): string[] {
  return Object.keys(INTERACTIVE_MODULES);
}

export function listInteractiveModules(): InteractiveModuleEntry[] {
  return Object.values(INTERACTIVE_MODULES);
}

export function listInteractiveOptions(): InteractiveModuleOption[] {
  return listInteractiveModules().map(({ id, label }) => ({ id, label }));
}
