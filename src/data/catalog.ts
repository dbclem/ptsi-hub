import {
  loadCatalog,
  type Catalog,
  type Chapter,
  type ChapterResources,
  type Subject,
  type SubjectCategory,
} from '../catalog';
import { parseMarkdownCourse } from './markdownCourseParser';

const rawMarkdownFiles = import.meta.glob('../../content/cours/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const LOADED_MARKDOWN_COURSE_COUNT = Object.keys(rawMarkdownFiles).length;

interface SubjectMeta {
  slug: string;
  name: string;
  category: SubjectCategory;
  description: string;
}

const SUBJECT_REGISTRY: ReadonlyArray<SubjectMeta> = [
  {
    slug: 'maths',
    name: 'Maths',
    category: 'Principale',
    description: 'Logique, analyse, algèbre, géométrie et calcul matriciel du programme PTSI.',
  },
  {
    slug: 'physique',
    name: 'Physique',
    category: 'Principale',
    description: 'Outils mathématiques, électrocinétique, mécanique, chimie et optique PTSI.',
  },
  {
    slug: 'si',
    name: 'SI',
    category: 'Principale',
    description:
      'Sciences de l’Ingénieur : SysML, chaîne d’énergie et d’information, SLCI, conception et cinématique.',
  },
  {
    slug: 'informatique',
    name: 'Informatique',
    category: 'Annexe',
    description: 'Algorithmique, structures de données et méthodes numériques en Python.',
  },
  {
    slug: 'anglais',
    name: 'Anglais',
    category: 'Annexe',
    description: 'Vocabulaire académique, connecteurs logiques et expression écrite PTSI.',
  },
  {
    slug: 'francais',
    name: 'Français-Philosophie',
    category: 'Annexe',
    description: 'Citations, références et notions clés du thème de l’année.',
  },
  {
    slug: 'culture-generale',
    name: 'Culture générale',
    category: 'Annexe',
    description: 'Repères transversaux et notations scientifiques usuelles en PTSI.',
  },
];

interface CuratedSupplement {
  slugOverride?: string;
  updatedAt?: string;
  keywords?: string[];
  resources?: Omit<ChapterResources, 'cours'>;
}

/**
 * Préserve l'ensemble des ressources V1 existantes (fiches, proofs of method,
 * paquets Anki, PDF téléchargeables, espace 3D `cinematique-3d` et slugs stables)
 * en les fusionnant avec les cours Markdown complets correspondants.
 */
const CURATED_SUPPLEMENTS: Readonly<Record<string, CuratedSupplement>> = {
  'maths/10-suites-numeriques': {
    slugOverride: 'suites-numeriques',
    updatedAt: '2026-10-14',
    keywords: [
      'convergence',
      'limite monotone',
      'suites récurrentes',
      'gendarmes',
      'adjacentes',
    ],
    resources: {
      fiche: {
        sections: [
          {
            id: 'fiche-criteres',
            title: 'Critères essentiels de convergence',
            level: 2,
            content:
              'Encadrement (gendarmes), monotonie bornée, suites adjacentes $(u_n)$ croissante et $(v_n)$ décroissante avec $\\lim(v_n - u_n) = 0$.',
          },
        ],
      },
      proofsOfMethod: {
        sections: [
          {
            id: 'methode-monotonie',
            title: 'Étudier une suite récurrente $u_{n+1} = f(u_n)$',
            level: 2,
            content:
              '1. Déterminer un intervalle stable $I$ tel que $f(I) \\subset I$. 2. Étudier la monotonie via le signe de $f(x) - x$ ou la monotonie de $f$. 3. Identifier les limites possibles parmi les points fixes $f(\\ell) = \\ell$.',
          },
        ],
      },
      ankiUrl: './downloads/maths-suites-numeriques.apkg',
      pdfUrl: './downloads/maths-suites-numeriques.pdf',
    },
  },
  'maths/03-calculs-dans-c': {
    slugOverride: 'nombres-complexes',
    updatedAt: '2026-09-28',
    keywords: ['module', 'argument', 'Euler', 'Moivre', 'racines de l’unité'],
    resources: {
      fiche: {
        sections: [
          {
            id: 'fiche-formules-euler',
            title: 'Formules d’Euler et de Moivre',
            level: 2,
            content:
              '$$\\cos\\theta = \\frac{e^{i\\theta}+e^{-i\\theta}}{2}, \\quad \\sin\\theta = \\frac{e^{i\\theta}-e^{-i\\theta}}{2i}.$$',
          },
        ],
      },
    },
  },
  'physique/mecanique-01-cinematique-du-point': {
    slugOverride: 'cinematique-du-point',
    updatedAt: '2026-10-18',
    keywords: [
      'trajectoire hélicoïdale',
      'vitesse',
      'accélération',
      'coordonnées cylindriques',
      'base mobile',
    ],
    resources: {
      fiche: {
        sections: [
          {
            id: 'fiche-bases',
            title: 'Bases cartésienne, cylindrique et sphérique',
            level: 2,
            content:
              'En coordonnées cylindriques $(r, \\theta, z)$ : $\\vec{v} = \\dot{r}\\vec{u}_r + r\\dot{\\theta}\\vec{u}_\\theta + \\dot{z}\\vec{u}_z$.',
          },
        ],
      },
      proofsOfMethod: {
        sections: [
          {
            id: 'methode-derivation-base-mobile',
            title: 'Dériver un vecteur en base mobile',
            level: 2,
            content:
              'Toujours exprimer la dérivée temporelle des vecteurs de base ($\\frac{\\mathrm{d}\\vec{u}_r}{\\mathrm{d}t} = \\dot{\\theta}\\vec{u}_\\theta$) avant de projeter $\\vec{v}$ et $\\vec{a}$.',
          },
        ],
      },
      interactiveId: 'cinematique-3d',
      ankiUrl: './downloads/physique-cinematique-du-point.apkg',
      pdfUrl: './downloads/physique-cinematique-du-point.pdf',
    },
  },
  'physique/electricite-01-lois-et-circuits': {
    slugOverride: 'circuits-lineaires-premier-ordre',
    updatedAt: '2026-10-05',
    keywords: ['circuit RC', 'condensateur', 'constante de temps', 'régime transitoire'],
    resources: {
      pdfUrl: './downloads/physique-circuits-premier-ordre.pdf',
    },
  },
  'si/04c-transformee-de-laplace': {
    slugOverride: 'slci-laplace',
    updatedAt: '2026-10-12',
    keywords: [
      'fonction de transfert',
      'schéma-blocs',
      'formule de Black',
      'asservissement',
      'Laplace',
    ],
    resources: {
      fiche: {
        sections: [
          {
            id: 'fiche-transformees',
            title: 'Transformées de Laplace usuelles',
            level: 2,
            content:
              'Échelon unitaire : $\\mathcal{L}\\{u(t)\\} = \\frac{1}{p}$ ; rampe : $\\frac{1}{p^2}$ ; exponentielle $e^{-at}$ : $\\frac{1}{p+a}$.',
          },
        ],
      },
      proofsOfMethod: {
        sections: [
          {
            id: 'methode-schema-blocs',
            title: 'Réduire un schéma-blocs',
            level: 2,
            content:
              'Identifier la chaîne directe $G(p)$ et la chaîne de retour $H(p)$, puis appliquer la formule de Black : $T(p) = \\frac{G(p)}{1 + G(p)H(p)}$.',
          },
        ],
      },
      ankiUrl: './downloads/si-slci-laplace.apkg',
    },
  },
  'si/06c-torseurs-cinematiques': {
    slugOverride: 'torseurs-cinematiques',
    updatedAt: '2026-09-22',
    keywords: ['Varignon', 'solide indéformable', 'champ des vitesses', 'rotation'],
  },
};

const STANDALONE_V1_CHAPTERS: Readonly<Record<string, Chapter[]>> = {
  maths: [
    {
      slug: 'calcul-algebrique',
      title: 'Rappels de calcul algébrique',
      keywords: ['binôme de Newton', 'sommes usuelles', 'factorisation'],
      updatedAt: '2026-09-10',
      resources: {
        fiche: {
          sections: [
            {
              id: 'sommes-usuelles',
              title: 'Sommes usuelles et binôme de Newton',
              level: 2,
              content:
                '$$\\sum_{k=0}^{n} \\binom{n}{k} a^k b^{n-k} = (a+b)^n, \\quad \\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}.$$',
            },
          ],
        },
      },
    },
  ],
  informatique: [
    {
      slug: 'complexite-algorithmique',
      title: 'Complexité algorithmique',
      keywords: ['Grand O', 'asymptotique', 'tri par insertion', 'tri fusion', 'Python'],
      updatedAt: '2026-10-08',
      resources: {
        cours: {
          sections: [
            {
              id: 'ordres-grandeur',
              title: 'Notations asymptotiques et coûts usuels',
              level: 2,
              content:
                'On compare le nombre d’opérations élémentaires en fonction de la taille $n$ de l’entrée : $O(1)$, $O(\\log n)$, $O(n)$, $O(n\\log n)$, $O(n^2)$.',
            },
          ],
        },
        fiche: {
          sections: [
            {
              id: 'fiche-tris',
              title: 'Complexités des algorithmes de tri',
              level: 2,
              content:
                'Tri par insertion : $O(n^2)$ au pire cas, $O(n)$ si déjà trié ; tri fusion : $O(n\\log n)$ dans tous les cas.',
            },
          ],
        },
        pdfUrl: './downloads/info-complexite-algorithmique.pdf',
      },
    },
  ],
};

function mergeKeywords(
  curated: readonly string[] | undefined,
  extracted: readonly string[] | undefined,
): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const list of [curated ?? [], extracted ?? []]) {
    for (const kw of list) {
      const trimmed = kw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase('fr');
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(trimmed);
      }
    }
  }
  return merged;
}

function buildRawCatalog(): Catalog {
  const chaptersBySubject = new Map<string, Chapter[]>();
  for (const subject of SUBJECT_REGISTRY) {
    chaptersBySubject.set(subject.slug, []);
  }

  const sortedPaths = Object.keys(rawMarkdownFiles).sort((a, b) => a.localeCompare(b));
  const DEFAULT_IMPORTED_DATE = '2026-11-15';

  for (const filePath of sortedPaths) {
    const normalizedPath = filePath.replace(/\\/g, '/');
    const match = normalizedPath.match(/content\/cours\/([^/]+)\/([^/]+)\.md$/);
    if (!match) continue;

    const [, subjectSlug, fileSlug] = match;
    const key = `${subjectSlug}/${fileSlug}`;
    const supplement = CURATED_SUPPLEMENTS[key];

    const parsed = parseMarkdownCourse({
      fileSlug,
      rawMarkdown: rawMarkdownFiles[filePath],
      slugOverride: supplement?.slugOverride,
      updatedAt: supplement?.updatedAt ?? DEFAULT_IMPORTED_DATE,
    });

    if (supplement?.resources) {
      parsed.resources = {
        ...parsed.resources,
        ...supplement.resources,
      };
    }

    const keywords = mergeKeywords(supplement?.keywords, parsed.keywords);
    if (keywords.length > 0) {
      parsed.keywords = keywords;
    }

    const bucket = chaptersBySubject.get(subjectSlug);
    if (bucket) {
      bucket.push(parsed);
    } else {
      chaptersBySubject.set(subjectSlug, [parsed]);
    }
  }

  for (const [subjectSlug, extras] of Object.entries(STANDALONE_V1_CHAPTERS)) {
    const bucket = chaptersBySubject.get(subjectSlug) ?? [];
    bucket.push(...extras);
    chaptersBySubject.set(subjectSlug, bucket);
  }

  const subjects: Subject[] = SUBJECT_REGISTRY.map((meta, subjectIndex) => {
    const orderedChapters = (chaptersBySubject.get(meta.slug) ?? []).map(
      (chapter, chapterIndex) => ({
        ...chapter,
        sortOrder: chapterIndex,
      }),
    );

    const themeOrder: string[] = [];
    const seenThemes = new Set<string>();
    for (const chapter of orderedChapters) {
      if (chapter.theme && !seenThemes.has(chapter.theme)) {
        seenThemes.add(chapter.theme);
        themeOrder.push(chapter.theme);
      }
    }

    const subject: Subject = {
      slug: meta.slug,
      name: meta.name,
      category: meta.category,
      description: meta.description,
      sortOrder: subjectIndex,
      chapters: orderedChapters,
    };
    if (themeOrder.length > 0) {
      subject.themeOrder = themeOrder;
    }
    return subject;
  });

  return { subjects };
}

export const rawCatalog: Catalog = buildRawCatalog();
export const catalog = loadCatalog(rawCatalog);
