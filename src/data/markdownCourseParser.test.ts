import { describe, expect, it } from 'vitest';
import { filterCatalogResources, searchCatalog } from '../catalog';
import { catalog, LOADED_MARKDOWN_COURSE_COUNT } from './catalog';
import { normalizeThemeName, parseMarkdownCourse } from './markdownCourseParser';

describe('markdownCourseParser & intégration des cours Markdown', () => {
  it('charge dynamiquement les fichiers Markdown de content/cours/ dans le catalogue validé', () => {
    expect(LOADED_MARKDOWN_COURSE_COUNT).toBeGreaterThanOrEqual(4);

    const subjectSlugs = catalog.subjects.map((s) => s.slug);
    expect(subjectSlugs).toContain('maths');
    expect(subjectSlugs).toContain('physique');
    expect(subjectSlugs).toContain('si');
    expect(subjectSlugs).toContain('informatique');

    const totalChapters = catalog.subjects.reduce((acc, s) => acc + s.chapters.length, 0);
    // Cours Markdown chargés + 2 chapitres V1 autonomes (calcul-algebrique & complexite-algorithmique)
    expect(totalChapters).toBe(LOADED_MARKDOWN_COURSE_COUNT + 2);
  });

  it('préserve toutes les ressources V1 existantes (cinematique-3d, fiches, proofs, Anki, PDF)', () => {
    const cine = catalog.getChapter('physique', 'cinematique-du-point')?.chapter;
    expect(cine?.resources.interactiveId).toBe('cinematique-3d');
    expect(cine?.resources.ankiUrl).toBe('./downloads/physique-cinematique-du-point.apkg');
    expect(cine?.resources.pdfUrl).toBe('./downloads/physique-cinematique-du-point.pdf');
    expect(cine?.resources.fiche?.sections.length).toBeGreaterThan(0);
    expect(cine?.resources.proofsOfMethod?.sections.length).toBeGreaterThan(0);
    expect(cine?.resources.cours?.sections.length).toBeGreaterThan(3);

    const suites = catalog.getChapter('maths', 'suites-numeriques')?.chapter;
    expect(suites?.resources.ankiUrl).toBe('./downloads/maths-suites-numeriques.apkg');
    expect(suites?.resources.pdfUrl).toBe('./downloads/maths-suites-numeriques.pdf');
    expect(suites?.resources.cours?.sections.length).toBeGreaterThan(2);

    const laplace = catalog.getChapter('si', 'slci-laplace')?.chapter;
    expect(laplace?.resources.ankiUrl).toBe('./downloads/si-slci-laplace.apkg');
    expect(laplace?.resources.proofsOfMethod?.sections.length).toBeGreaterThan(0);
    expect(laplace?.resources.cours?.sections.length).toBeGreaterThan(2);
  });

  it('rend les cours d’exemple trouvables via la recherche globale et les vues filtrées', () => {
    expect(
      searchCatalog(catalog, 'suites numeriques').chapters.some(
        (c) => c.chapterSlug === 'suites-numeriques',
      ),
    ).toBe(true);
    expect(
      searchCatalog(catalog, 'laplace').chapters.some(
        (c) => c.chapterSlug === 'slci-laplace',
      ),
    ).toBe(true);
    expect(
      filterCatalogResources(catalog, { resourceType: 'interactiveId' }).map(
        (e) => e.chapter.slug,
      ),
    ).toEqual(['cinematique-du-point']);
  });

  it('normalise les thèmes et génère des ancres de sections uniques', () => {
    expect(normalizeThemeName('Chimie — Structure des entités chimiques')).toBe('Chimie');
    expect(normalizeThemeName('Thème 4 — Optique')).toBe('Optique');

    const parsed = parseMarkdownCourse({
      fileSlug: 'demo',
      updatedAt: '2026-11-15',
      rawMarkdown: [
        '# Chapitre 01 — Test',
        '> **Thème** : Analyse — Limites',
        '---',
        '## 1. Résumé',
        'Texte principal.',
        '## 2. Définitions',
        '### 2.1 Cas',
        'Premier cas.',
        '### 2.1 Cas',
        'Second cas.',
      ].join('\n'),
    });

    expect(parsed.theme).toBe('Analyse');
    const ids = parsed.resources.cours!.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('préserve les marqueurs :::interactive{id="..."} dans le contenu des sections', () => {
    const parsed = parseMarkdownCourse({
      fileSlug: 'demo-interactive',
      updatedAt: '2026-12-24',
      rawMarkdown: [
        '# Chapitre — Simulation',
        '> **Thème** : Mécanique',
        '---',
        '## 1. Visualisation directe',
        ':::interactive{id="cinematique-3d"}',
        '---',
        '## 2. Avec texte',
        'Observez le vecteur vitesse :',
        '',
        ':::interactive{id="inexistant"}',
      ].join('\n'),
    });

    const sections = parsed.resources.cours!.sections;
    expect(sections).toHaveLength(2);
    expect(sections[0].content).toBe(':::interactive{id="cinematique-3d"}');
    expect(sections[1].content).toContain(':::interactive{id="inexistant"}');
  });
});
