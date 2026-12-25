import { describe, expect, it } from 'vitest';
import { renderKatexSafe } from '../../components/MathContent';
import {
  buildMergedChapterResources,
  createEmptySection,
  extractEditableTextResources,
  moveSection,
  removeSection,
  updateSection,
} from './sectionHelpers';

describe('sectionHelpers & rendu KaTeX en prévisualisation', () => {
  it('ajoute, édite, réorganise et supprime des sections de façon déterministe', () => {
    const s1 = createEmptySection([]);
    const list1 = updateSection([s1], 0, {
      title: 'Définitions et limites',
      content: 'Soit $(u_n)$ une suite réelle.',
    });
    expect(list1[0].id).toBe('definitions-et-limites');

    const s2 = createEmptySection(list1);
    const list2 = updateSection([...list1, s2], 1, {
      title: 'Théorème monotone',
      level: 3,
      content: '$$\\lim_{n \\to +\\infty} u_n = \\ell$$',
    });

    const reordered = moveSection(list2, 1, -1);
    expect(reordered.map((s) => s.title)).toEqual([
      'Théorème monotone',
      'Définitions et limites',
    ]);

    const afterDelete = removeSection(reordered, 0);
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].title).toBe('Définitions et limites');
  });

  it('fusionne les contenus textuels sans altérer les ressources fichiers/3D et rejette les sections invalides', () => {
    const base = {
      ankiUrl: './downloads/test.apkg',
      interactiveId: 'cinematique-3d',
    };
    const editable = extractEditableTextResources(base);
    editable.cours = [
      { id: 'intro', title: 'Introduction', level: 2, content: 'Formule $E = mc^2$.' },
    ];
    editable.proofsOfMethod = [
      { id: 'methode-1', title: 'Méthode 1', level: 2, content: 'Étape 1.' },
    ];

    const merged = buildMergedChapterResources(base, editable);
    expect(merged.ok).toBe(true);
    if (merged.ok) {
      expect(merged.resources.ankiUrl).toBe('./downloads/test.apkg');
      expect(merged.resources.interactiveId).toBe('cinematique-3d');
      expect(merged.resources.cours?.sections).toHaveLength(1);
      expect(merged.resources.fiche).toBeUndefined();
      expect(merged.resources.proofsOfMethod?.sections).toHaveLength(1);
    }

    editable.fiche = [{ id: 'dup', title: '', level: 2, content: 'Contenu' }];
    expect(buildMergedChapterResources(base, editable).ok).toBe(false);
  });

  it('rend KaTeX correctement et signale une erreur localisée sans exception sur LaTeX invalide', () => {
    const valid = renderKatexSafe('\\frac{1}{2} + \\int_0^1 x\\,dx', true, true);
    expect(valid.ok).toBe(true);
    expect(valid.html).toContain('katex');

    const invalid = renderKatexSafe('\\frac{1}{', true, true);
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toBeDefined();
  });
});
