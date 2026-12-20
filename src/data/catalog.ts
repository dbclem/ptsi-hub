import { loadCatalog, type Catalog } from '../catalog';

export const rawCatalog: Catalog = {
  subjects: [
    {
      slug: 'maths',
      name: 'Maths',
      category: 'Principale',
      description: 'Analyse, algèbre linéaire, géométrie et probabilités du programme PTSI.',
      chapters: [
        {
          slug: 'suites-numeriques',
          title: 'Suites numériques',
          theme: 'Analyse',
          updatedAt: '2026-10-14',
          resources: {
            cours: {
              sections: [
                {
                  id: 'definitions-convergence',
                  title: 'Définitions et convergence',
                  level: 2,
                  content:
                    'Une suite réelle $(u_n)_{n \\in \\mathbb{N}}$ converge vers $\\ell \\in \\mathbb{R}$ si pour tout $\\varepsilon > 0$, il existe $N \\in \\mathbb{N}$ tel que pour tout $n \\ge N$, $|u_n - \\ell| \\le \\varepsilon$.',
                },
                {
                  id: 'theoreme-limite-monotone',
                  title: 'Théorème de la limite monotone',
                  level: 2,
                  content:
                    'Toute suite croissante et majorée converge vers sa borne supérieure : $$\\lim_{n \\to +\\infty} u_n = \\sup_{n \\in \\mathbb{N}} u_n.$$',
                },
                {
                  id: 'suites-recurrentes',
                  title: 'Suites récurrentes linéaires',
                  level: 3,
                  content:
                    'Pour une récurrence d’ordre 2 à coefficients constants $u_{n+2} = a u_{n+1} + b u_n$, on résout l’équation caractéristique $r^2 - a r - b = 0$.',
                },
              ],
            },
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
        {
          slug: 'nombres-complexes',
          title: 'Nombres complexes',
          theme: 'Algèbre',
          updatedAt: '2026-09-28',
          resources: {
            cours: {
              sections: [
                {
                  id: 'forme-trigonometrique',
                  title: 'Formes algébrique et exponentielle',
                  level: 2,
                  content:
                    'Tout nombre complexe non nul $z$ s’écrit $z = r e^{i\\theta}$ avec $r = |z| > 0$ et $\\theta \\equiv \\arg(z) \\pmod{2\\pi}$.',
                },
                {
                  id: 'racines-n-iemes',
                  title: 'Racines n-ièmes de l’unité',
                  level: 2,
                  content:
                    'Les solutions de $z^n = 1$ sont les $n$ nombres $\\omega_k = e^{i \\frac{2k\\pi}{n}}$ pour $k \\in \\{0, \\dots, n-1\\}$.',
                },
              ],
            },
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
        {
          slug: 'calcul-algebrique',
          title: 'Rappels de calcul algébrique',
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
    },
    {
      slug: 'physique',
      name: 'Physique',
      category: 'Principale',
      description: 'Mécanique, électrocinétique, optique et thermodynamique PTSI.',
      chapters: [
        {
          slug: 'cinematique-du-point',
          title: 'Cinématique du point matériel',
          theme: 'Mécanique',
          updatedAt: '2026-10-18',
          resources: {
            cours: {
              sections: [
                {
                  id: 'referentiel-position',
                  title: 'Référentiel et vecteur position',
                  level: 2,
                  content:
                    'Dans un repère cartésien $(O, \\vec{u}_x, \\vec{u}_y, \\vec{u}_z)$, la position du point $M$ à l’instant $t$ est donnée par $\\overrightarrow{OM}(t) = x(t)\\vec{u}_x + y(t)\\vec{u}_y + z(t)\\vec{u}_z$ en mètres ($\\text{m}$).',
                },
                {
                  id: 'vitesse-acceleration',
                  title: 'Vecteurs vitesse et accélération',
                  level: 2,
                  content:
                    'La vitesse instantanée vaut $\\vec{v}(t) = \\frac{\\mathrm{d}\\overrightarrow{OM}}{\\mathrm{d}t}$ ($\\text{m}\\cdot\\text{s}^{-1}$) et l’accélération vaut $\\vec{a}(t) = \\frac{\\mathrm{d}\\vec{v}}{\\mathrm{d}t}$ ($\\text{m}\\cdot\\text{s}^{-2}$).',
                },
                {
                  id: 'mouvement-helicoidal',
                  title: 'Exemple : trajectoire hélicoïdale 3D',
                  level: 3,
                  content:
                    'Pour un mouvement hélicoïdal de rayon $R$, pulsation $\\omega$ et pas axial $v_z$, la norme de la vitesse est constante : $\\|\\vec{v}\\| = \\sqrt{(R\\omega)^2 + v_z^2}$.',
                },
              ],
            },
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
        {
          slug: 'circuits-lineaires-premier-ordre',
          title: 'Circuits linéaires du premier ordre',
          theme: 'Électrocinétique',
          updatedAt: '2026-10-05',
          resources: {
            cours: {
              sections: [
                {
                  id: 'equation-differentielle-rc',
                  title: 'Réponse indicielle d’un circuit RC',
                  level: 2,
                  content:
                    'La tension aux bornes du condensateur vérifie $\\tau \\frac{\\mathrm{d}u_C}{\\mathrm{d}t} + u_C = E$ avec la constante de temps $\\tau = RC$.',
                },
              ],
            },
            pdfUrl: './downloads/physique-circuits-premier-ordre.pdf',
          },
        },
      ],
    },
    {
      slug: 'si',
      name: 'SI',
      category: 'Principale',
      description: 'Sciences de l’Ingénieur : asservissements, cinématique et statique des solides.',
      chapters: [
        {
          slug: 'slci-laplace',
          title: 'SLCI et transformée de Laplace',
          theme: 'Systèmes asservis',
          updatedAt: '2026-10-12',
          resources: {
            cours: {
              sections: [
                {
                  id: 'fonction-transfert',
                  title: 'Fonction de transfert harmonique et symbolique',
                  level: 2,
                  content:
                    'Sous conditions initiales nulles, la fonction de transfert d’un SLCI s’écrit $H(p) = \\frac{S(p)}{E(p)}$.',
                },
              ],
            },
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
        {
          slug: 'torseurs-cinematiques',
          title: 'Torseurs cinématiques',
          updatedAt: '2026-09-22',
          resources: {
            cours: {
              sections: [
                {
                  id: 'champ-vitesses-solide',
                  title: 'Relation de Varignon pour un solide indéformable',
                  level: 2,
                  content:
                    'Pour deux points $A$ et $B$ d’un même solide $S$ en mouvement par rapport au repère $R$ : $\\vec{V}(B \\in S/R) = \\vec{V}(A \\in S/R) + \\overrightarrow{BA} \\wedge \\vec{\\Omega}(S/R)$.',
                },
              ],
            },
          },
        },
      ],
    },
    {
      slug: 'informatique',
      name: 'Informatique',
      category: 'Annexe',
      description: 'Algorithmique, structures de données et méthodes numériques en Python.',
      chapters: [
        {
          slug: 'complexite-algorithmique',
          title: 'Complexité algorithmique',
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
    },
  ],
};

export const catalog = loadCatalog(rawCatalog);
