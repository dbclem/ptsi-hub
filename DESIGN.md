# DESIGN.md — PTSI-Hub

> **Propriétaire exclusif** : `art-director` (`.agents/art-director.md`)  
> **Source amont** : `SPEC.md` (`VALIDE` — V1 et V2 `Piste V2-A`)  
> **Statut** : `VALIDE` (Socle V1 + V2 Jalons 2.1, 2.2 et 2.3)

---

## 1. Principes directeurs (Anti-design IA générique)

Règles non négociables applicables à l'ensemble de l'interface (consultation publique et espace `/admin`) :

- **Interdiction absolue** des dégradés violets/bleus/cyans gratuits (fonds, boutons, titres, bannières).
- **Interdiction absolue** du glassmorphism abusif (`backdrop-filter: blur` décoratif sur cartes, panneaux ou modales), des néons/glows gratuits et des ombres portées excessives (`box-shadow: none` par défaut ; séparation assurée par bordures nettes `1px solid`).
- **Interdiction** des animations décoratives non fonctionnelles (seules les transitions d'état rapides `<= 150ms` sur couleur/bordure sont tolérées ; aucun shimmer lumineux sur les états de chargement).
- **Exigence** : hiérarchie éditoriale sobre et académique (manuel scientifique contemporain), contrastes conformes WCAG AA minimum (`>= 4.5:1` pour le texte, `>= 3:1` pour les composants UI et bordures de contrôles), densité maîtrisée et lisibilité optimale sur ordinateur et mobile.
- **Règle de sobriété des métadonnées & actions (anti-surcharge)** :
  - **Zéro nuage de mots-clés (`keywords`) ni de `slug` technique dans les listes** (publiques comme `#/admin`) : ces données d'indexation restent éditables dans le formulaire dédié mais ne s'affichent jamais en série de badges dans une liste.
  - **Métadonnées en texte plat prioritaire** : le contexte (`Matière · Thème · Date`) et le résumé de ressources s'affichent en texte discret `--text-muted` séparé par `·` plutôt qu'en accumulation de boîtes/pilules encadrées.
  - **Limitation stricte des boutons par ligne dans `#/admin`** : ne jamais aligner 4 à 6 gros boutons encadrés sur chaque ligne de liste. Le titre est directement cliquable pour éditer ; chaque ligne n'expose au maximum que 2 actions visibles discrètes (le reste étant regroupé dans un menu contextuel `···` ou dans l'écran d'édition).
- **Périmètre strict V2** :
  - **Inclus** : recherche globale (titres et mots-clés uniquement) et vues filtrées transversales (`Type de ressource` × `Matière`) réunies dans une palette modale combinée (`L2`) accessible depuis un déclencheur unique en en-tête ; espace d'administration auteur unique (`#/admin`) accessible exclusivement par URL directe ou lien discret en pied de page, doté de sa propre recherche interne (brouillons + publiés) et du réordonnancement explicite (`Matières → Thèmes → Chapitres`) ; palette académique enrichie à 3 accents sobres par pôle disciplinaire ; page d'accueil synthétisée ; vue Cours aérée ; cadre unifié `InteractivePanel` pour les simulations et modélisations 2D/3D intégrées aux cours.
  - **Exclusions permanentes** : aucune mention d'établissement, aucune page dédiée `#/ressources` ni bouton « Ressources » séparé dans l'en-tête, aucun bouton de connexion proéminent ni icône de compte dans l'en-tête public, aucune création de compte publique (`sign-up`), aucun raccourci contextuel d'édition (« Modifier ») sur les pages publiques, aucune recherche plein texte dans le corps des cours, aucun indicateur de progression/planning et aucun contenu TD/DS/annales.

---

## 2. Palette sobre (enrichie Jalon 2.3 — 3 accents académiques)

Pour rompre le rendu monochrome tout en préservant l'esthétique de manuel scientifique contemporain (zéro dégradé IA, zéro néon/glow), la palette s'appuie sur **3 couleurs d'accent académiques sobres** (complétées par un neutre ardoise pour les matières annexes), toutes conformes WCAG AA (`>= 4.5:1` en texte, `>= 3:1` en bordures/composants).

### 2.1 Surfaces, textes et états système

| Rôle | Token | Valeur (HEX / HSL) | Usage autorisé |
| :--- | :--- | :--- | :--- |
| Surface principale | `--bg-primary` | `#F8F9FA` (`hsl(210, 17%, 98%)`) | Fond de page général |
| Surface secondaire | `--bg-surface` | `#FFFFFF` (`hsl(0, 0%, 100%)`) | Cartes, panneaux, barre de navigation, sommaire latéral, dialogues |
| Surface tertiaire | `--bg-subtle` | `#F1F3F5` (`hsl(210, 16%, 95%)`) | Blocs de code, barre de contrôles interactifs, en-têtes de tableaux, survol discret |
| Bordure subtile | `--border-default` | `#D8DEE4` (`hsl(210, 18%, 87%)`) | Séparateurs, contours de cartes et panneaux (`1px solid`) |
| Bordure active / forte | `--border-strong` | `#76808A` (`hsl(210, 8%, 50%)`) | Contours d'inputs, boutons secondaires, panneaux déroulants, état hover (contraste `>= 3.6:1` sur `#F8F9FA`) |
| Texte principal | `--text-primary` | `#1A1D21` (`hsl(214, 12%, 12%)`) | Titres, corps de cours (contraste `> 16:1` sur `#FFFFFF`) |
| Texte secondaire | `--text-muted` | `#525B65` (`hsl(212, 10%, 36%)`) | Métadonnées, dates, légendes, pied de page discret (contraste `> 6.5:1` sur `#F8F9FA`) |
| Texte sur accent | `--text-on-accent` | `#FFFFFF` (`hsl(0, 0%, 100%)`) | Libellé des boutons primaires et destructifs (contraste `> 6.9:1` sur tous les accents) |
| État succès | `--status-ok` | `#1E6B3A` (`hsl(142, 56%, 27%)`) | Validations, badge `Publié`, confirmations d'enregistrement (contraste `> 5.9:1` sur `#ECF7F0`) |
| Fond succès | `--status-ok-bg` | `#ECF7F0` (`hsl(142, 44%, 95%)`) | Fond discret d'état succès et badge `Publié` |
| État avertissement / brouillon | `--status-warn` | `#8A4B08` (`hsl(31, 89%, 29%)`) | Badge `Brouillon`, avertissements de quota, repli module interactif (contraste `> 6.3:1` sur `#FEF7EC`) |
| Fond avertissement / brouillon | `--status-warn-bg` | `#FEF7EC` (`hsl(37, 90%, 96%)`) | Fond discret de badge `Brouillon` et d'avertissement |
| État erreur / destructif | `--status-error` | `#B42318` (`hsl(4, 76%, 40%)`) | Erreurs, alertes, bouton de confirmation de suppression (contraste `> 6.0:1` sur `#FEF3F2` et `#FFFFFF`) |
| Survol destructif | `--status-error-hover` | `#912018` (`hsl(4, 72%, 33%)`) | État hover/active des boutons destructifs (contraste `> 8.1:1` avec `#FFFFFF`) |
| Fond erreur | `--status-error-bg` | `#FEF3F2` (`hsl(4, 86%, 97%)`) | Fond discret d'état erreur et rejet de validation |
| Voile dialogue | `--overlay-backdrop` | `rgba(26, 29, 33, 0.45)` | Voile mat sans flou (`backdrop-filter: none`) réservé aux dialogues de confirmation destructifs |
| Bandeau scène 3D | `--canvas-3d-header` | `#1B2028` (`hsl(217, 19%, 13%)`) | Bandeau titre supérieur du conteneur 3D sombre (texte `#F8F9FA`, bordure basse `#2A313C`) |
| Fond scène 3D | `--canvas-3d-bg` | `#14171A` (`hsl(210, 13%, 9%)`) | Fond mat exclusif aux scènes 3D sombres |

### 2.2 Accents académiques sobres (pôles disciplinaires & repères éditoriaux)

| Famille | Tokens | Valeurs (HEX / HSL) | Contraste WCAG AA | Affectation stricte |
| :--- | :--- | :--- | :--- | :--- |
| **1. Bleu encre** *(Primaire)* | `--accent`<br>`--accent-hover`<br>`--accent-subtle`<br>`--accent-border` | `#1D3557` (`hsl(215, 50%, 23%)`)<br>`#152842` (`hsl(215, 51%, 17%)`)<br>`#EFF3F8` (`hsl(213, 41%, 95%)`)<br>`#C2D1E5` (`hsl(214, 41%, 83%)`) | `12.3:1` sur `#FFFFFF`<br>`11.0:1` sur `#EFF3F8` | Actions primaires globales (boutons, focus, filtres actifs), marque `PTSI-Hub`, pôle **Mathématiques** (`maths`), encarts définition/théorème par défaut. |
| **2. Sarcelle académique** *(Secondaire)* | `--accent-teal`<br>`--accent-teal-hover`<br>`--accent-teal-subtle`<br>`--accent-teal-border` | `#0F5C5C` (`hsl(180, 72%, 21%)`)<br>`#0A4545` (`hsl(180, 75%, 15%)`)<br>`#EEF6F6` (`hsl(180, 33%, 95%)`)<br>`#B7D6D6` (`hsl(180, 28%, 78%)`) | `7.7:1` sur `#FFFFFF`<br>`7.1:1` sur `#EEF6F6` | Pôle **Physique & Chimie** (`physique`), encarts méthode / remarque expérimentale, courbes secondaires 2D. |
| **3. Terre cuite** *(Tertiaire)* | `--accent-terracotta`<br>`--accent-terracotta-hover`<br>`--accent-terracotta-subtle`<br>`--accent-terracotta-border` | `#9A3B1B` (`hsl(15, 70%, 35%)`)<br>`#7C2E14` (`hsl(15, 72%, 28%)`)<br>`#FBF2EE` (`hsl(18, 62%, 96%)`)<br>`#E5C5B8` (`hsl(17, 45%, 81%)`) | `6.9:1` sur `#FFFFFF`<br>`6.3:1` sur `#FBF2EE` | Pôle **Sciences de l'Ingénieur** (`si`), encarts vigilance / pièges classiques (*Proofs of method*), courbes critiques / asymptotes 2D. |
| **Ardoise neutre** *(Annexes)* | `--accent-slate`<br>`--accent-slate-subtle`<br>`--accent-slate-border` | `#475569` (`hsl(215, 19%, 35%)`)<br>`#F1F5F9` (`hsl(210, 40%, 96%)`)<br>`#CBD5E1` (`hsl(214, 32%, 84%)`) | `7.5:1` sur `#FFFFFF`<br>`6.9:1` sur `#F1F5F9` | Matières annexes (`anglais`, `francais`, `culture-generale`, autres matières créées en `/admin`). |

**Règles de parcimonie des accents** :
- Les surfaces restent majoritairement neutres (`--bg-primary`, `--bg-surface`). Les accents ne servent **jamais** en grands aplats de fond de page ni en dégradés.
- Chaque matière expose une variable locale `--subject-accent` (avec `--subject-accent-subtle` et `--subject-accent-border`) utilisée exclusivement pour : le filet supérieur `3px` des cartes Matières, la pastille matière, le sur-titre de chapitre, le filet actif d'onglet/sommaire dans la vue Chapitre et le filet supérieur `3px` de `InteractivePanel`.
- Les boutons primaires globaux (`Enregistrer`, `Télécharger .apkg`, `Se connecter`, filtre actif) restent toujours en `--accent` (`#1D3557`) pour garantir la cohérence d'interaction sur tout le site.

---

## 3. Typographie

- **Police titres principaux (`PTSI-Hub`, `H1`)** : `'Source Serif 4', Georgia, 'Times New Roman', serif`
- **Police interface / sous-titres (`H2`, `H3`) / corps de texte** : `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Police monospace (sur-titres de chapitre, code, valeurs numériques, coordonnées SI, badges, slugs, éditeur Markdown/LaTeX)** : `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace` avec `font-variant-numeric: tabular-nums`
- **Formules mathématiques** : rendu typographique mathématique standard (KaTeX) héritant de `--text-primary`
- **Échelle typographique** :
  - `H1` (`Source Serif 4`) : `1.875rem` (`30px`) Desktop / `1.5rem` (`24px`) Mobile — graisse `600`, interligne `1.2`, `letter-spacing: -0.015em`
  - `H2` (`Inter`) : `1.375rem` (`22px`) Desktop / `1.25rem` (`20px`) Mobile — graisse `600`, interligne `1.3`, `letter-spacing: -0.01em`
  - `H3` (`Inter`) : `1.125rem` (`18px`) — graisse `600`, interligne `1.35`
  - `Body` (`Inter`) : `1rem` (`16px`) — graisse `400`, interligne `1.65`, largeur de ligne maximale `68ch` dans le corps de cours
  - `Small / Mono` : `0.875rem` (`14px`) pour les métadonnées (`400`/`500`, interligne `1.45`) ; `0.75rem`–`0.8125rem` (`12px`–`13px`) pour les sur-titres majuscules, badges, slugs, mots-clés et valeurs mono (`500`, interligne `1.4`)
  - `Éditeur source (textarea)` : `0.9375rem` (`15px`) en police monospace (`400`, interligne `1.55`) ; sur Mobile, taille minimale `16px` (`1rem`) sur tous les champs de saisie pour éviter le zoom automatique iOS/Safari.
- **Interlignages et graisses** : graisses limitées à `400` (corps), `500` (labels, liens de navigation, boutons, filtres) et `600` (titres et marque `PTSI-Hub`).

---

## 4. Grilles et espacements

- **Largeur maximale de conteneur** : `1200px` centré, marges horizontales `24px` (Desktop) et `16px` (Mobile).
- **Grilles** :
  - **Grille Matières (Accueil)** : 3 colonnes (`repeat(3, minmax(0, 1fr))`) sur Desktop (`>= 1024px`), 2 colonnes sur Tablette (`768px–1023px`), 1 colonne sur Mobile (`< 768px`), gouttière `16px`.
  - **Grille Vue Chapitre (Desktop `>= 1024px`)** : 2 colonnes `minmax(0, 1fr) 250px`, gouttière `36px` (colonne principale de lecture aérée + sommaire latéral droit `position: sticky; top: 80px`).
  - **Grille Vue Chapitre (Mobile/Tablette `< 1024px`)** : 1 colonne `minmax(0, 1fr)` sans panneau latéral fixe.
  - **Grille Éditeur `/admin` (Desktop `>= 1024px`)** : 2 colonnes `repeat(2, minmax(0, 1fr))`, gouttière `24px` (formulaire/sections à gauche + prévisualisation KaTeX en direct `sticky` à droite).
  - **Grille Éditeur `/admin` (Mobile/Tablette `< 1024px`)** : 1 colonne `minmax(0, 1fr)` empilée, sans split-view imposé.
- **Échelle d'espacement (base `4px`)** :
  - `--space-1`: `4px` | `--space-2`: `8px` | `--space-3`: `12px` | `--space-4`: `16px` | `--space-5`: `24px` | `--space-6`: `32px` | `--space-7`: `48px`
- **Rayons de bordure** :
  - `--radius-sm`: `4px` (sur-titres, badges de ressources, badges de statut, tags mots-clés, encarts pédagogiques, blocs code)
  - `--radius-md`: `6px` (boutons, champs de formulaire, cartes, panneaux, dialogues, conteneur 3D)
- **Points de rupture (responsive)** :
  - Mobile : `< 768px`
  - Tablette : `768px` – `1023px`
  - Desktop : `>= 1024px`
- **Règle d'intégrité responsive** : aucun débordement horizontal global (`document.documentElement.scrollWidth <= window.innerWidth`) sur aucune page publique ni dans `/admin` ; les équations, tableaux larges ou barres d'onglets défilent localement dans leur conteneur (`overflow-x: auto`).

---

## 5. Composants de référence (Socle V1 & communs)

### 5.1 En-tête global & Fil d'Ariane (actualisé V2 — `L2`)
- Hauteur fixe `56px`, fond `--bg-surface`, bordure basse `1px solid var(--border-default)`, position `sticky; top: 0; z-index: 30`.
- **Zone gauche (`min-width: 0; flex: 1`)** : mot-symbole `PTSI-Hub` en `Source Serif 4` (graisse `600`, `--accent`), suivi d'un séparateur vertical fin (`1px`, hauteur `20px`, `--border-default`) et du fil d'Ariane (`Accueil / Matière / Chapitre`) en `--text-muted` (dernier segment en `--text-primary`, séparateur `/`). Troncature propre (`text-overflow: ellipsis; white-space: nowrap; overflow: hidden`) sur Mobile et Tablette sans passage sur plusieurs lignes.
- **Zone droite (`flex-shrink: 0`)** — accès permanent unique V2 (`L2`, sans bouton « Ressources » séparé) :
  - **Desktop (`>= 1024px`)** : champ de recherche `<input type="search">` direct (`width: 260px`, s'élargissant en douceur à `320px` à l'ouverture en `150ms ease`, `height: 36px`, fond `--bg-primary`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, padding `0 36px 0 12px`), placeholder `Rechercher ou filtrer…`, indicateur clavier `/` à droite quand vide et bouton `×` (`Effacer`) quand non vide.
  - **Tablette (`768px–1023px`)** : même champ compact (`width: 200px`, `240px` ouvert).
  - **Mobile (`< 768px`)** : bouton compact `Rechercher` (`min-height: 44px; min-width: 44px; padding: 0 12px`, fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`) déployant le tiroir combiné directement sous l'en-tête (spécifié en §6.2).
- **Exclusions strictes dans l'en-tête public** : aucun bouton « Ressources » séparé, aucun bouton de connexion, aucune icône de compte/administration, aucune mention d'établissement.

### 5.2 Cartes Matières & Liste des derniers chapitres (Accueil synthétisé — Jalon 2.3)
- **Hiérarchie synthétisée (moins de titres, zéro bruit visuel)** :
  - **En-tête d'accueil compact** : un unique `H1` en `Source Serif 4` suivi d'une ligne de sous-titre concise en `--text-muted` (pas de bandeau héro surdimensionné, pas de compteurs redondants ni de sous-sections superflues). Espacement bas `24px`.
  - **Deux sections majeures uniquement**, séparées par `36px` (`--space-6` + `4px`), introduites chacune par un titre de section discret `H2` en majuscules mono `0.8125rem` (`letter-spacing: 0.05em`, `--text-muted`, `margin-bottom: 12px`) : `MATIÈRES` puis `DERNIÈRES MISES À JOUR`. Aucune multiplication de sous-titres de catégories (`Principales` / `Annexes`) au-dessus de la grille : la hiérarchie est portée naturellement par l'ordre des matières (`sort_order`) et leur filet d'accent couleur.
- **Carte Matière (épurée et identifiable au premier regard)** :
  - Fond `--bg-surface`, bordure `1px solid var(--border-default)`, **filet supérieur `3px solid var(--subject-accent)`** (Bleu encre `Maths`, Sarcelle `Physique`, Terre cuite `SI`, Ardoise `Annexes`), rayon `--radius-md`, padding `18px 16px 16px`, `display: flex; flex-direction: column; gap: 12px`.
  - **En-tête de carte (1 ligne)** : nom de la matière (`H3`, lien vers la vue Matière en `--text-primary`, hover `--subject-accent`) à gauche et compteur discret (`N chapitres`, mono `0.75rem`, `tabular-nums`, `--text-muted`) aligné à droite. Suppression du badge redondant `Principale`/`Annexe` sur la carte d'accueil.
  - **Aperçu synthétique (3 chapitres publiés maximum)** : liste sobre séparée par `1px solid var(--border-default)`, chaque ligne ouvrant directement le chapitre au clic et affichant uniquement le titre du chapitre sur 1 ligne (`font-size: 0.9375rem`, `--text-primary`, troncature `text-overflow: ellipsis`) sans accumulation de badges de ressources (les badges détaillés restent sur la vue Matière et dans la palette de recherche/filtres).
  - **Pied de carte** : lien discret `Tout voir →` en `--subject-accent` (`font-size: 0.8125rem`, graisse `500`, `margin-top: auto`).
  - Au survol de la carte : bordure `--border-strong`. Aucun pourcentage, barre d'avancement ni statut de progression.
- **Liste des derniers chapitres mis à jour** : conteneur `--bg-surface` bordé (`1px solid var(--border-default)`, rayon `--radius-md`) présentant les 5 à 6 derniers chapitres publiés séparés par `1px solid var(--border-default)`. Chaque ligne (`padding: 12px 16px`, `min-height: 48px`) est entièrement cliquable et affiche : pastille matière teintée (`--subject-accent` sur `--subject-accent-subtle`, bordure `--subject-accent-border`, mono `0.75rem`), titre du chapitre (`--text-primary`, graisse `500`), badges factuels discrets des ressources disponibles et date `updatedAt` alignée à droite en `tabular-nums` sur Desktop (empilée proprement sous le titre sur Mobile).

### 5.3 Arborescence Matière (`Matière > Thème optionnel > Chapitre`)
- En-tête de page avec `H1` en `Source Serif 4` (nom de la matière) et compteur de chapitres publiés.
- Chapitres rattachés à un thème regroupés sous un titre de thème `H2` avec bordure basse `1px solid var(--border-default)` ; chapitres sans thème affichés directement en liste sans titre artificiel.
- Chaque ligne de chapitre ouvre directement le cours au clic et affiche uniquement les badges des ressources effectivement présentes (`Cours`, `Fiche`, `Proofs`, `3D`, `Anki`, `PDF`) en style mono discret (`--bg-subtle`, bordure `--border-default`, rayon `--radius-sm`).

### 5.4 Vue Chapitre — Lecture épurée, aérée et composants éditoriaux (actualisé Jalon 2.3)
- **Barre de ressources** : onglets horizontaux alignés à gauche (`Cours`, `Fiche de révision`, `Proofs of method`, `Espace 3D`) espacés de `gap: 20px`, n'affichant que les ressources déclarées pour le chapitre. Onglet actif : texte `--subject-accent` (défaut `--accent`), graisse `500`, bordure basse `2px solid var(--subject-accent)`. Inactifs : `--text-muted`, hover `--text-primary`. Aucun fond coloré lourd autour des onglets.
- **Zone de lecture (aérée)** : carte `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding **`32px 40px`** (Desktop) / **`20px 16px`** (Mobile).
  - **En-tête de chapitre** : sur-titre mono majuscule (`MATIÈRE • THÈME`) en `--subject-accent` sur fond `--subject-accent-subtle` (bordure `1px solid var(--subject-accent-border)`, rayon `--radius-sm`, padding `3px 10px`), suivi du `H1` en `Source Serif 4` (`margin-top: 12px`) et de la date de mise à jour discrète en `--text-muted`. L'en-tête est séparé du corps du cours par `padding-bottom: 20px; margin-bottom: 28px; border-bottom: 1px solid var(--border-default)`.
  - **Rythme typographique du corps de cours** :
    - Paragraphes : `max-width: 66ch`, `line-height: 1.72`, `margin: 0 0 16px 0`, couleur `--text-primary`.
    - `H2` (sections principales) : `margin: 40px 0 16px 0` (`margin-top: 0` pour le premier `H2`), `padding-bottom: 8px`, bordure basse `1px solid var(--border-default)`, `scroll-margin-top: 76px`.
    - `H3` (sous-sections) : `margin: 28px 0 12px 0`, `scroll-margin-top: 76px`.
    - `H4` : `margin: 20px 0 8px 0`, `0.9375rem` (`15px`), graisse `600`, `--text-primary`.
    - Listes (`ul`, `ol`) : `margin: 12px 0 20px 0`, `padding-left: 24px`, `max-width: 66ch`, espacement entre éléments `8px` (`li + li { margin-top: 8px; }`).
    - Code inline (`code`) : police monospace `0.875em`, fond `--bg-subtle`, bordure `1px solid var(--border-default)`, rayon `3px`, `padding: 1px 5px`.
  - **Blocs de formules KaTeX (`$$...$$`)** : respiration verticale généreuse (`margin: 20px 0`), fond léger `--bg-primary`, bordure gauche `2px solid var(--subject-accent-border, var(--border-default))`, rayon `--radius-sm`, `padding: 16px 20px`, centrés et défilables localement (`overflow-x: auto; max-width: 100%`) sans jamais provoquer de débordement global sur Mobile.
- **Encarts pédagogiques (Citations `>`, Callouts — Cours, Fiches & Proofs of method)** : `margin: 20px 0`, `padding: 16px 20px`, rayon `--radius-sm`, bordure `1px solid var(--border-default)` :
  - Standard / Définition / Propriété : fond `--accent-subtle`, bordure gauche `3px solid var(--accent)`.
  - Méthode / Remarque expérimentale : fond `--accent-teal-subtle`, bordure gauche `3px solid var(--accent-teal)`.
  - Attention / Piège / *Proof of method* : fond `--accent-terracotta-subtle`, bordure gauche `3px solid var(--accent-terracotta)`.
  - Titre interne en graisse `600` (`--text-primary`), espacement interne propre sans surcharge.
- **Démonstrations repliables (`<details>`)** : `margin: 20px 0`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, `overflow: hidden`. `<summary>` : fond `--bg-subtle`, `padding: 10px 16px`, `font-weight: 500`, `font-size: 0.9375rem`, `--text-primary`, `cursor: pointer`. Contenu déplié : `padding: 16px 20px`, fond `--bg-surface`, bordure haute `1px solid var(--border-default)`.
- **Tableaux éditoriaux (dans Cours / Fiches / Proofs)** : `margin: 24px 0`, conteneur `overflow-x: auto`, bordure `1px solid var(--border-default)`, rayon `--radius-sm`, en-têtes fond `--bg-subtle` en graisse `600`, cellules aérées `padding: 10px 14px`, séparateurs horizontaux `1px solid var(--border-default)`, alternance discrète `tbody tr:nth-child(even)` sur `--bg-primary`, valeurs numériques alignées à droite en `tabular-nums`.
- **États introuvable / erreur de route** : panneau centré `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `24px`, message factuel en `--text-primary` et bouton secondaire de retour vers l'accueil. (Un chapitre `draft` accédé par URL directe en consultation publique affiche exactement cet état introuvable sans révéler son existence.)

### 5.5 Sommaire latéral droit (Desktop `>= 1024px`) et adaptation Mobile (`< 1024px`)
- **Desktop** : carte unique latérale droite de `250px` (`position: sticky; top: 80px`), fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `16px`. Structurée en 3 sections séparées par un filet horizontal `1px solid var(--border-default)` (toute section vide est masquée), avec titres de section en majuscules `12px` (`--text-muted`, `letter-spacing: 0.04em`) :
  1. *Sommaire du cours* (ancres `H2`/`H3`, espacement `4px`, élément actif en `--subject-accent` sur fond `--subject-accent-subtle` avec bordure gauche `2px solid var(--subject-accent)`).
  2. *Ressources du chapitre* (accès direct aux onglets disponibles uniquement : `Cours`, `Fiche de révision`, `Proofs of method`, `Espace 3D`).
  3. *Téléchargements* (boutons pleine largeur `Anki (.apkg)` en style primaire et `Télécharger PDF` en style secondaire, affichés uniquement si renseignés).
- **Mobile (`< 1024px`)** : panneau latéral droit masqué. En tête de chapitre : barre de ressources scrollable horizontalement + ligne dédiée aux boutons de téléchargement (`Anki`, `PDF`) s'ils existent + bloc `<details>` replié par défaut pour le sommaire des sections du cours.

### 5.6 Boutons, actions & contrôles de formulaire
- **Bouton Primaire** (téléchargement `Anki (.apkg)`, action principale, `Enregistrer`, `Se connecter`) : fond `--accent`, texte `--text-on-accent`, bordure `1px solid transparent`, rayon `--radius-md`, padding `8px 14px`, hauteur minimale `40px` (`44px` sur Mobile), hover `--accent-hover`.
- **Bouton Secondaire** (téléchargement `PDF`, réinitialisation, `Annuler`, actions neutres) : fond `--bg-surface`, texte `--text-primary`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, padding `8px 14px`, hauteur minimale `40px` (`44px` sur Mobile), hover `--bg-subtle`.
- **Bouton Destructif** (confirmation de suppression dans `/admin`) : fond `--status-error`, texte `--text-on-accent`, bordure `1px solid transparent`, rayon `--radius-md`, padding `8px 14px`, hauteur minimale `40px` (`44px` sur Mobile), hover `--status-error-hover`. Pour un déclencheur de suppression dans une ligne de tableau/liste, privilégier le style secondaire avec texte `--status-error` et bordure `--border-default` (hover fond `--status-error-bg`, bordure `--status-error`) avant confirmation.
- **Champs de formulaire (`input`, `select`, `textarea`)** : fond `--bg-surface`, texte `--text-primary`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, padding `8px 12px`, hauteur minimale `40px` (`44px` sur Mobile pour `input`/`select`), `placeholder` en `--text-muted`. Labels toujours visibles au-dessus du champ (`0.875rem`, graisse `500`, `--text-primary`). État erreur : bordure `1px solid var(--status-error)` + message d'erreur associé via `aria-describedby` en `--status-error`.
- **États globaux** : `focus-visible` obligatoire (`outline: 2px solid var(--accent); outline-offset: 2px`), `disabled` (`opacity: 0.5; cursor: not-allowed`).

### 5.7 Conteneur d'espace visuel interactif / 3D
- Présentation cohérente entre l'intégration dans un chapitre et l'onglet dédié `Espace 3D` : cadre unifié fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, `overflow: hidden`.
- **Bandeau supérieur sombre** : fond `--canvas-3d-header` (`#1B2028`), texte `#F8F9FA`, bordure basse `1px solid #2A313C`, hauteur `40px`, padding `0 16px`, titre technique de la visualisation à gauche et action discrète à droite (ex. réinitialisation de vue).
- **Viewport 3D (canvas)** : fond `--canvas-3d-bg` (`#14171A`), ratio `16:10` sur Desktop (`min-height: 420px`), hauteur `300px` sur Mobile, `touch-action: none` restreint au canvas.
- **Légende technique (dans ou sous le viewport)** : codes couleur fonctionnels à fort contraste sur `#14171A` — Trajectoire `#79C0FF`, Vecteur position `#E6EDF3`, Vecteur vitesse `#3FB950`, Vecteur accélération `#F0883E` (strictement réservés aux tracés scientifiques 3D).
- **Barre de contrôles inférieure claire** : fond `--bg-subtle` (`#F1F3F5`), bordure haute `1px solid var(--border-default)`, padding `12px 16px`. Regroupe le bouton lecture/pause, les paramètres numériques (curseurs natifs `<input type="range">` avec `accent-color: var(--accent)`, champs numériques bordés `1px solid var(--border-strong)` fond `--bg-surface` et `focus-visible` `2px solid var(--accent)`), la réinitialisation de vue et le bloc des grandeurs calculées en police monospace `tabular-nums` avec unités SI aligné à droite sur Desktop (empilé en 1 colonne sur Mobile).

---

## 6. Composants V2 — Jalon 2.1 (Palette modale combinée `L2` : Recherche & Filtres)

### 6.1 Arbitrage ergonomique : `L2` retenue (remplace `L1`)
- **Décision ferme** : l'ergonomie **`L2` (déclencheur unique en en-tête ouvrant une palette modale combinée réunissant recherche globale et filtres transversaux)** est retenue ; l'option `L1` (lien « Ressources » isolé en en-tête + page dédiée `#/ressources`) est supprimée.
- **Justification produit & UX** :
  1. *En-tête épuré* : une unique action de recherche/filtrage à droite de l'en-tête sans multiplier les entrées de navigation.
  2. *Zéro page artificielle* : l'exploration par type de ressource (`Anki`, `PDF`, `Fiche de révision`, `Proofs of method`, `Espace 3D`) × matière reste disponible depuis n'importe quelle page (Accueil, Matière, Chapitre) sans imposer de route dédiée séparée.
  3. *Continuité de lecture* : l'élève ouvre la palette, cherche ou filtre, télécharge un fichier ou saute à un chapitre, ou referme (`Échap`) en restant exactement à sa position dans son cours.

### 6.2 Panneau combiné ancré (Desktop, Tablette & Mobile)
- **Ancrage spatial et transition fluide** :
  - **Desktop / Tablette (`>= 768px`)** : panneau combiné directement **ancré sous le champ de recherche de l'en-tête, aligné à droite** (`position: absolute; top: calc(100% + 8px); right: 0; width: min(640px, calc(100vw - 32px)); max-height: min(76vh, 640px)`), sans voile sombre plein écran ni saut au centre de l'écran. Fond `--bg-surface`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, `box-shadow: none`, `z-index: 40`, layout flex colonne (`overflow: hidden`).
  - **Mobile (`< 768px`)** : tiroir plein écran **déployé depuis la bordure basse de l'en-tête** (`position: fixed; top: 56px; left: 0; right: 0; bottom: 0; z-index: 45`), fond `--bg-surface`, rayon `0`, `overflow: hidden`, zéro débordement horizontal (`scrollWidth <= innerWidth`).
  - **Transition fonctionnelle** : apparition fluide `150ms ease-out` (`opacity: 0 → 1` et `transform: translateY(-6px) → translateY(0)`), désactivée sous `@media (prefers-reduced-motion: reduce)`.
- **En-tête du panneau (fixe)** :
  - **Desktop / Tablette** : bandeau de périmètre (`min-height: 36px`, fond `--bg-subtle`, bordure basse `1px solid var(--border-default)`, `0.75rem`, `--text-muted`) affichant `Recherche sur titres et mots-clés · Filtres combinables`, le compteur factuel (`tabular-nums`) et un bouton discret `Fermer`.
  - **Mobile** : barre de saisie interne (`padding: 12px 16px`, bordure basse `1px solid var(--border-default)`) avec `<input type="search">` pleine largeur (`height: 44px`, `font-size: 1rem`, focus automatique), bouton `Effacer` si non vide et bouton secondaire `Fermer` (`min-height: 44px`), suivie du bandeau de périmètre.
- **Barre de filtres combinables intégrée (`Type de ressource` × `Matière`)** :
  - Zone dédiée directement sous la barre de saisie (`padding: 12px 16px`, fond `--bg-primary`, bordure basse `1px solid var(--border-default)`, `gap: 10px`).
  - **Type de ressource** (label `0.75rem` majuscule mono `--text-muted`) : boutons-filtres wrappés (`flex-wrap: wrap; gap: 6px`, `aria-pressed`) : `Tous`, `Anki`, `PDF`, `Fiche de révision`, `Proofs of method`, `Espace 3D`.
    - Inactif : fond `--bg-surface`, texte `--text-primary`, bordure `1px solid var(--border-default)`, rayon `--radius-sm`, padding `4px 10px`, `min-height: 36px` (`40px` Mobile), hover `--bg-subtle` + `--border-strong`.
    - Actif (`aria-pressed="true"`) : fond `--accent`, texte `--text-on-accent`, bordure `1px solid var(--accent)`.
  - **Matière** (label `0.75rem` majuscule mono `--text-muted`) :
    - **Desktop / Tablette (`>= 768px`)** : boutons-filtres wrappés (`Toutes` + matières du catalogue) ou ligne compacte.
    - **Mobile (`< 768px`)** : `<select>` natif pleine largeur (`height: 44px`, `font-size: 16px`).
  - Bouton compact `Réinitialiser` affiché lorsque la requête ou au moins un filtre est actif.
- **Zone de résultats défilable (`flex: 1; overflow-y: auto`)** :
  - **Mode Recherche (requête non vide, sans filtre actif)** : résultats groupés dans l'ordre `Matières`, `Thèmes`, `Chapitres`, `Sections` (en-têtes de groupe `0.75rem` majuscule mono `--bg-subtle`). Chaque ligne (`min-height: 44px`, padding `10px 16px`, séparateur `1px solid var(--border-default)`) affiche le titre en `--text-primary` (graisse `500`), badge de ressource (`Cours`/`Fiche`/`Proofs`) pour les sections, contexte hiérarchique (`Matière › Thème › Chapitre`) en `--text-muted` (`0.8125rem`), et tag mono discret (`--accent-subtle`, `--accent`) si apparié par mot-clé (`keywords`). Zéro recherche plein texte dans les paragraphes.
  - **Mode Filtré (au moins un filtre `Type de ressource` ou `Matière` actif, seul ou combiné avec une requête titres/mots-clés)** : liste des chapitres publiés correspondants affichant contexte mono (`MATIÈRE • THÈME`), titre cliquable, badges des ressources disponibles (badge filtré mis en avant en `--accent-subtle`/`--accent`), et actions directes contextuelles :
    - Filtre `Anki` : bouton primaire compact `Télécharger .apkg` + ouverture du chapitre.
    - Filtre `PDF` : bouton secondaire compact `Télécharger PDF` + ouverture du chapitre.
    - Filtre `Fiche de révision` / `Proofs of method` / `Espace 3D` : bouton secondaire ouvrant directement l'onglet correspondant (`Ouvrir la fiche`, `Ouvrir Proofs`, `Ouvrir l'espace 3D`).
    - Filtre `Matière` seul : ouverture directe du chapitre + téléchargements compacts si présents.
  - **État initial (sans requête ni filtre)** : affiche directement les chapitres publiés (triés par `updatedAt` décroissant) prêts à ouvrir ou filtrer en un clic.
  - **État actif / survol clavier** : fond `--accent-subtle`, bordure gauche `2px solid var(--accent)`.
  - **État vide explicite** : panneau centré (`padding: 32px 16px`), message factuel (`Aucun titre ni mot-clé ne correspond à « <requête> ».` ou `Aucun chapitre publié ne correspond à cette combinaison de filtres.`) et bouton secondaire `Réinitialiser`.
- **Accessibilité & clavier** :
  - Raccourcis globaux `/` ou `Ctrl+K` / `Cmd+K` (inactifs dans tout champ éditable) : ouvrent la palette et placent le focus sur le champ de recherche.
  - `ArrowDown` / `ArrowUp` : parcourt les résultats ; `Enter` : active le résultat sélectionné et ferme la palette.
  - `Escape` ou clic extérieur : ferme le panneau et restitue proprement le focus.
  - Attributs ARIA obligatoires : `aria-expanded`, `aria-controls`, `role="region"` / `role="dialog"` (Mobile), zone `aria-live="polite"` annonçant le nombre de résultats.

---

## 7. Composants V2 — Jalon 2.2 (Espace `/admin` protégé & consultation dynamique)

### 7.1 Pied de page discret & règles d'accès (`Piste A2`)
- **Structure** : présent en bas de chaque page publique (`margin-top: auto` via layout flex colonne pleine hauteur `min-height: 100vh`), bordure haute `1px solid var(--border-default)`, fond `--bg-primary`, padding `16px 0`.
- **Contenu (aligné dans le conteneur `max-width: 1200px`)** :
  - À gauche : mention sobre `PTSI-Hub` en `--text-muted` (`0.8125rem`).
  - À droite : lien discret `Administration` pointant vers `#/admin`, texte `--text-muted` (`0.8125rem`, graisse `400`, sans icône ni encadré), hover `--text-primary` avec soulignement, `focus-visible` `2px solid var(--accent)`.
- **Responsive Mobile** : maintien sur une seule ligne (`justify-content: space-between; gap: 12px`), zone cliquable du lien étendue verticalement (`padding: 8px 0`) pour le confort tactile.
- **Garantie d'isolation publique** : aucun bouton de connexion dans l'en-tête public et aucun bouton/lien contextuel d'édition (« Modifier ») sur l'Accueil, la vue Matière ou la vue Chapitre.

### 7.2 États de chargement et d'erreur (consultation publique dynamique)
- **Chargement du catalogue** : panneau sobre centré dans le conteneur principal (`--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `24px`, `role="status"` `aria-live="polite"`), texte factuel `Chargement du catalogue…` en `--text-muted`, éventuellement accompagné de 2 à 3 blocs rectangles mats statiques (`--bg-subtle`, bordure `--border-default`, **zéro animation shimmer/pulse/dégradé**).
- **Erreur réseau / backend** : panneau centré `--status-error-bg`, bordure `1px solid var(--border-default)`, bordure gauche `3px solid var(--status-error)`, rayon `--radius-md`, padding `20px 24px`, `role="alert"`, titre court `Impossible de charger le catalogue` (`--status-error`, graisse `600`), détail technique court en `--text-primary` et bouton secondaire `Réessayer`.

### 7.3 Écran de connexion auteur unique (`#/admin` non authentifié)
- **Mise en page** : centré dans le conteneur principal (`max-width: 420px; margin: 48px auto` sur Desktop ; `margin: 24px auto` sur Mobile).
- **Carte de connexion** : fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `24px`.
  - Sur-titre mono majuscule `ACCÈS AUTEUR` (`--accent`, `--accent-subtle`, rayon `--radius-sm`).
  - `H1` (`Source Serif 4`) : `Administration`.
  - Sous-titre factuel (`--text-muted`, `0.875rem`) : `Connectez-vous avec le compte auteur unique pour gérer le catalogue.`
  - Formulaire vertical (`gap: 16px`) :
    - Champ `Adresse e-mail` (`type="email"`, `autocomplete="username"`, obligatoire).
    - Champ `Mot de passe` (`type="password"`, `autocomplete="current-password"`, obligatoire).
    - Zone d'erreur conditionnelle (`role="alert"`, fond `--status-error-bg`, texte `--status-error`, bordure `1px solid var(--status-error)`, rayon `--radius-sm`, padding `10px 12px`, `0.875rem`).
    - Bouton primaire pleine largeur `Se connecter` (état en cours : `Connexion en cours…`, `disabled`).
  - Pied de carte séparé par filet `1px solid var(--border-default)` : lien secondaire sobre `← Retour à la consultation publique` (`#/`).
- **Cas mode local / non configuré** : si le backend distant n'est pas configuré dans l'environnement, afficher un panneau d'état clair (`--status-warn-bg`, texte `--status-warn`, bordure gauche `3px solid var(--status-warn)`) indiquant que le mode hors-ligne/démonstration est actif et que la configuration backend est requise pour l'authentification.
- **Exclusion absolue** : aucun lien « Créer un compte », « S'inscrire », ni bouton OAuth tiers.

### 7.4 Tableau de bord CRUD (`#/admin` authentifié)
- **En-tête d'administration** : barre `56px` (`--bg-surface`, bordure basse `1px solid var(--border-default)`), affiche à gauche `PTSI-Hub` + badge mono `ADMIN` (`--accent-subtle`, `--accent`), et à droite un lien discret `Voir le site` (`#/`) + bouton secondaire compact `Déconnexion`. Sur Mobile, libellés concis (`Site`, `Déconnexion`) sans retour à la ligne ni débordement.
- **Navigation interne `/admin`** : barre d'onglets horizontale sobre (`border-bottom: 1px solid var(--border-default)`, scrollable horizontalement sur Mobile si nécessaire) avec 3 vues :
  1. `Chapitres` (vue par défaut)
  2. `Matières`
  3. `Thèmes`
- **Bandeau de retour d'action** : affiché en haut de la zone de contenu lors d'une opération CRUD (`role="status"` en `--status-ok` sur `--status-ok-bg` pour succès ; `role="alert"` en `--status-error` sur `--status-error-bg` pour échec), muni d'un bouton `Fermer`.
- **Badges de statut éditorial** :
  - **`Publié`** : texte `--status-ok` (`#1E6B3A`), fond `--status-ok-bg` (`#ECF7F0`), bordure `1px solid #B7DFC5`, mono `0.75rem`, graisse `500`, rayon `--radius-sm`, padding `2px 8px`.
  - **`Brouillon`** : texte `--status-warn` (`#8A4B08`), fond `--status-warn-bg` (`#FEF7EC`), bordure `1px solid #E6C79C`, mono `0.75rem`, graisse `500`, rayon `--radius-sm`, padding `2px 8px`.
- **Vue `Chapitres` (liste épurée — Jalon 2.3)** :
  - **Barre d'outils** : sélecteur `Matière` (`Toutes` + matières), filtre segmenté `Statut` (`Tous`, `Publiés`, `Brouillons`), et bouton primaire `+ Nouveau chapitre` aligné à droite sur Desktop (pleine largeur au-dessus des filtres sur Mobile).
  - **Liste des chapitres (2 lignes max par entrée, zéro surcharge de badges)** : conteneur `--bg-surface` bordé (`1px solid var(--border-default)`, rayon `--radius-md`). Chaque ligne (`padding: 12px 16px`, séparateur `1px solid var(--border-default)`) se limite strictement à :
    1. **Ligne principale** : titre du chapitre (`--text-primary`, graisse `500`, **cliquable directement pour ouvrir l'éditeur**, hover `--accent`) + badge statut (`Publié` ou `Brouillon`).
    2. **Ligne secondaire sobre (texte plat `--text-muted`, `0.8125rem`)** : `Matière · Thème · Ressources (ex. Cours, Fiche) · AAAA-MM-JJ`. **Interdiction absolue** d'afficher le `slug` ou les pilules de `keywords` dans la liste des chapitres.
    3. **Actions de ligne allégées (alignées à droite sur Desktop, ligne compacte sur Mobile)** : **zéro rangée de 4–5 boutons encadrés**. Uniquement :
       - Boutons de réordonnancement compacts `↑` `↓` (affichés uniquement lorsqu'une matière est filtrée ou en mode tri, collés en groupe discret `border: 1px solid var(--border-default)`).
       - Action texte discrète de bascule rapide (`Publier` / `Dépublier`, sans bordure lourde) et bouton discret `···` ouvrant le menu d'actions secondaires (`Éditer`, `Supprimer`) — ou au maximum 2 contrôles visuellement légers par ligne (`Éditer` + menu `···` contenant `Publier/Dépublier` et `Supprimer`).
  - **Formulaire métadonnées chapitre (création ou en-tête de l'éditeur)** :
    - **Champs essentiels toujours visibles** (grille 2 colonnes Desktop / 1 colonne Mobile) : `Titre`, `Matière`, `Thème (optionnel)`, `Statut` (`Brouillon` / `Publié` en boutons radio accessibles).
    - **Champs techniques repliables (`<details>` « Métadonnées & indexation », replié par défaut à l'édition d'un chapitre existant)** : `Slug` (mono), `Date de mise à jour`, `Mots-clés` (simple champ texte séparé par virgules, **sans** nuage de badges étendu en dessous).
- **Vue `Matières` (épurée)** :
  - Bouton primaire `+ Nouvelle matière` + formulaire dépliable/panneau dédié (`Nom`, `Slug` mono, `Catégorie` `Principale`/`Annexe`, `Description`).
  - Liste des matières existantes limitée à l'essentiel : nom de la matière (avec pastille d'accent couleur, cliquable pour modifier) + ligne secondaire texte plat (`Catégorie · N thèmes · N chapitres` en `--text-muted`, **sans** afficher le `slug` ni un bloc de description long sur chaque ligne), flèches compactes `↑` `↓`, et actions discrètes (`Modifier`, `Supprimer` sans encadré destructif criard).
- **Vue `Thèmes` (épurée)** :
  - Sélecteur de matière parente + champ d'ajout rapide (`Nom du thème` + bouton primaire `Ajouter`).
  - Liste des thèmes de la matière sélectionnée : nom du thème + compteur discret (`N chapitres`), flèches compactes `↑` `↓`, renommage en place et action discrète `Supprimer`.
- **Dialogue de confirmation de suppression** :
  - Voile `--overlay-backdrop` (sans `backdrop-filter`), carte centrée `max-width: 440px`, fond `--bg-surface`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, padding `24px`, `role="alertdialog"`, `aria-modal="true"`.
  - Titre explicite (`Supprimer « <nom> » ?`), description factuelle des conséquences (ex. pour un thème : *« Les chapitres rattachés à ce thème seront conservés sans thème. »* ; pour un chapitre : *« Le chapitre et ses fichiers associés seront supprimés définitivement. »*).
  - Pied d'action : bouton secondaire `Annuler` (focus par défaut ou focus sécurisé) et bouton destructif `Confirmer la suppression`. Fermeture possible par `Échap`.

### 7.5 Éditeur des contenus textuels (`Cours`, `Fiche de révision`, `Proofs of method`)
- **Structure d'en-tête de l'éditeur de chapitre** : fil de retour `← Retour aux chapitres`, titre du chapitre en cours d'édition, badge `Brouillon`/`Publié`, bouton de bascule rapide de statut et bouton primaire `Enregistrer` (avec indicateur factuel `Modifications non enregistrées` en `--status-warn` si l'état local diffère du serveur).
- **Onglets de ressources textuelles** : barre horizontale sobre (`Cours`, `Fiche de révision`, `Proofs of method`), affichant entre parenthèses le nombre de sections de chaque ressource (`Cours (3)`, `Fiche de révision (0)`).
- **Mode Desktop (`>= 1024px`) — Split-view avec prévisualisation en direct KaTeX** :
  - Grille 2 colonnes `repeat(2, minmax(0, 1fr))`, gouttière `24px`.
  - **Colonne gauche (Édition)** :
    - Liste empilée (`gap: 16px`) des cartes de sections (`--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `16px`).
    - Chaque carte de section comprend :
      1. Barre supérieure : champ `Titre de section`, sélecteur de niveau (`H2` / `H3`), boutons compacts `Monter` (`↑`), `Descendre` (`↓`) et `Supprimer` (désactivés aux bornes).
      2. Identifiant d'ancre (`id`) affiché en mono discret (`0.75rem`, `--text-muted`), généré automatiquement et personnalisable si besoin.
      3. Champ `Contenu` (`textarea`, police monospace `0.9375rem`, `min-height: 160px`, `resize: vertical`) accompagné d'une mention d'aide courte (`Formules KaTeX : $...$ en ligne, $$...$$ en bloc`).
    - Bouton secondaire `+ Ajouter une section` en bas de la liste ; état vide sobre si la ressource n'a pas encore de section (`Aucune section pour cette ressource`).
  - **Colonne droite (Prévisualisation en direct)** :
    - Panneau `position: sticky; top: 80px; max-height: calc(100vh - 104px); overflow-y: auto`, fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`.
    - Bandeau d'en-tête interne `--bg-subtle` (`padding: 8px 16px`, bordure basse `1px solid var(--border-default)`, titre mono `0.75rem` majuscule `PRÉVISUALISATION EN DIRECT — KATEX`).
    - Corps reproduisant fidèlement les styles de lecture de §5.4 (`H2`/`H3`, paragraphes, encarts, tableaux, formules KaTeX inline et display). Toute erreur de syntaxe LaTeX est signalée localement en `--status-error` sur `--status-error-bg` sans interrompre la saisie ni le rendu des autres sections.
- **Mode Mobile & Tablette (`< 1024px`) — Ajout et édition allégée** :
  - **Zéro vue côte à côte** : mise en page strictement 1 colonne (`minmax(0, 1fr)`), marges `16px`, zéro débordement horizontal.
  - Basculeur simple en tête d'onglet (`Édition` / `Aperçu`) permettant de vérifier ponctuellement le rendu KaTeX sans diviser l'écran.
  - Cartes de sections simplifiées : champs empilés pleine largeur (`font-size: 16px`, `min-height: 44px` pour les inputs/boutons, `textarea` `min-height: 140px`), actions de réorganisation (`Monter`, `Descendre`, `Supprimer`) regroupées sur une ligne dédiée avec cibles tactiles `>= 44px`.
  - Possibilité complète d'ajouter matières, thèmes, chapitres, sections, fichiers et de basculer `Brouillon / Publié` directement depuis Mobile.

### 7.6 Contrôles fichiers téléchargeables (`.apkg`, `.pdf`) & sélecteur d'espace 3D
- Regroupés dans la section `Fichiers & Espace 3D` de l'éditeur de chapitre, présentés en grille 3 colonnes sur Desktop (`repeat(3, minmax(0, 1fr))`, gouttière `16px`) et 1 colonne empilée sur Mobile/Tablette.
- Chaque bloc est une carte `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `16px` :
  1. **Paquet Anki (`.apkg`)** :
     - Titre `H3` + statut actuel (`Aucun fichier` en `--text-muted`, ou nom du fichier en mono + taille `tabular-nums` + lien de test).
     - Contrôle natif d'upload (`<input type="file" accept=".apkg">`) habillé en bouton secondaire (`Téléverser .apkg` ou `Remplacer`) + bouton secondaire destructif `Supprimer` si un fichier existe.
     - Ligne de contrainte permanente en `--text-muted` (`0.8125rem`) indiquant l'extension autorisée (`.apkg`) et la limite de taille configurée (quotas gratuits `0 €`).
     - États explicites : chargement (`Téléversement…`, boutons désactivés), succès (`Fichier enregistré` en `--status-ok`), rejet de validation ou erreur réseau (`--status-error` sur `--status-error-bg`, `role="alert"`).
  2. **Cours PDF (`.pdf`)** :
     - Gabarit strictement symétrique au bloc Anki (`accept=".pdf"`), validation stricte de l'extension `.pdf` et de la taille maximale admissible, actions `Téléverser .pdf` / `Remplacer` / `Supprimer`, états chargement/succès/erreur identiques.
  3. **Espace visuel interactif 3D (`interactiveId`)** :
     - Titre `H3` + `<select>` natif pleine largeur (`Aucun espace 3D` + liste des modules déclarés dans `interactiveRegistry`, affichant `Libellé (identifiant-mono)`).
     - Note factuelle discrète en `--text-muted` (`0.8125rem`) : `Rattache un module 3D existant développé en code.`
- **Information quota gratuit (`0 €`)** : si le nombre de fichiers ou le volume stocké approche les limites gratuites documentées, afficher un bandeau sobre `--status-warn-bg` (bordure gauche `3px solid var(--status-warn)`, texte `--status-warn`) indiquant la limite applicable, sans jauge décorative superflue.

---

## 8. Composants V2 — Jalon 2.3 (Recherche `#/admin`, Réordonnancement & `InteractivePanel`)

### 8.1 Recherche dédiée dans `#/admin` (brouillons + publiés)
- **Positionnement** : champ de recherche permanent intégré en tête de la zone de contenu de `#/admin` (au-dessus des onglets `Chapitres` / `Matières` / `Thèmes` afin de retrouver immédiatement n'importe quel élément sans changer d'onglet).
  - **Desktop (`>= 1024px`)** : `width: 100%; max-width: 480px; height: 40px`, fond `--bg-surface`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, placeholder `Rechercher matière, thème, chapitre (publiés et brouillons)…`, indicateur clavier `/` à droite si vide et bouton `×` (`Effacer`) si non vide.
  - **Mobile (`< 768px`)** : pleine largeur `width: 100%; height: 44px; font-size: 1rem` (évite le zoom automatique iOS/Safari).
- **Périmètre moteur** : identique à la recherche publique (`src/catalog/search.ts`, insensible à la casse et aux accents sur titres de matières, thèmes, chapitres, sections + `keywords`, **zéro recherche plein texte** dans le corps des paragraphes), exécuté avec `includeDrafts: true`.
- **Panneau de résultats ancré** :
  - Ouvert dès que la requête est non vide, positionné directement sous le champ (`position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 35`), `max-height: min(60vh, 420px)`, `overflow-y: auto`, fond `--bg-surface`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, `box-shadow: none`, zéro `backdrop-filter`.
  - **En-tête de panneau** : bandeau `--bg-subtle` (`padding: 6px 12px`, `0.75rem`, `--text-muted`, bordure basse `1px solid var(--border-default)`) affichant `Publiés et brouillons · Titres et mots-clés` et le compteur (`tabular-nums`).
  - **Groupement** : `Matières`, `Thèmes`, `Chapitres`, `Sections` (en-têtes mono `0.75rem` majuscule `--bg-subtle`).
  - **Ligne de résultat** : `min-height: 44px`, `padding: 10px 14px`, séparateur `1px solid var(--border-default)`. Affiche :
    1. Titre de la cible (`--text-primary`, graisse `500`) et contexte hiérarchique (`Matière › Thème`) en `--text-muted` (`0.8125rem`).
    2. **Badge de statut obligatoire** pour tout chapitre ou section : `Publié` (`--status-ok` sur `--status-ok-bg`, bordure `#B7DFC5`) ou `Brouillon` (`--status-warn` sur `--status-warn-bg`, bordure `#E6C79C`).
    3. Tag mono discret (`--accent-subtle`, `--accent`) si apparié via `keywords`.
    4. **Action directe au clic / `Enter`** : ferme le panneau et ouvre immédiatement la cible en édition dans `#/admin` (formulaire de la matière, liste des thèmes de la matière parente, ou éditeur du chapitre positionné sur l'onglet de ressource concerné).
  - **État vide explicite** : panneau centré (`padding: 24px 16px`), message factuel `Aucun élément (publié ou brouillon) ne correspond à « <requête> ».` et bouton secondaire `Effacer`.
  - **Accessibilité clavier** : `/` (hors champ éditable) place le focus sur la recherche admin ; `ArrowDown` / `ArrowUp` parcourt les résultats (surbrillance `--accent-subtle` + bordure gauche `2px solid var(--accent)`) ; `Enter` ouvre en édition ; `Escape` ou clic extérieur referme le panneau.

### 8.2 Contrôles de réordonnancement explicite (`sort_order`) dans `#/admin`
- Pour garantir la maîtrise de l'ordre déterministe **Matières → Thèmes → Chapitres** (`T-030`) sans multiplier les boutons encombrants sur l'écran :
  - Dans `Matières` et `Thèmes`, et dans `Chapitres` (lorsqu'une matière est sélectionnée pour réordonner ses chapitres), les boutons `Monter` (`↑`) et `Descendre` (`↓`) forment un **contrôle jumelé compact** (deux demi-boutons accolés dans un seul cadre `border: 1px solid var(--border-default)`, rayon `--radius-sm`, `height: 32px` Desktop / `40px` Mobile, fond `--bg-surface`, hover `--bg-subtle`, `disabled` aux bornes avec `opacity: 0.35`).
  - Attributs `aria-label` explicites (`Monter <nom>`, `Descendre <nom>`).
  - Sur Mobile, intégrés proprement à la ligne d'actions sans provoquer de débordement horizontal.

### 8.3 Cadre unifié `InteractivePanel` (simulations et modélisations 2D/3D intégrées aux cours)
- **Usage** : enveloppe standardisée unique pour toute simulation ou modélisation interactive, qu'elle soit insérée directement dans le flux d'une section Markdown (`:::interactive{id="..."}`) ou affichée dans l'onglet dédié `Espace 3D` (unifie et étend §5.7).
- **Enveloppe générale** :
  - `margin: 24px 0` lorsqu'intégré dans le flux d'un cours (`margin: 0` dans un onglet dédié).
  - Fond `--bg-surface`, bordure `1px solid var(--border-default)`, filet supérieur `3px solid var(--subject-accent, var(--accent))`, rayon `--radius-md`, `overflow: hidden`, `box-shadow: none`, zéro `backdrop-filter`.
  - Attributs accessibles : `role="region"` et `aria-label` reprenant le titre de la simulation.
- **Bandeau supérieur (Header)** :
  - Hauteur minimale `42px`, `padding: 8px 16px`, `display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px`.
  - **Variante Scène claire (2D : courbes temporelles, Bode, optique géométrique, plan complexe, schémas vectoriels SVG/Canvas)** : fond `--bg-subtle`, bordure basse `1px solid var(--border-default)`, titre technique en `--text-primary` (`0.875rem`, graisse `600`), badge mono discret (`SIMULATION 2D` ou `MODÉLISATION`) en `--subject-accent` sur `--subject-accent-subtle`, bouton secondaire compact `Réinitialiser` à droite.
  - **Variante Scène sombre (3D : cinématique 3D, géométrie VSEPR 3D, liaisons mécaniques 3D)** : fond `--canvas-3d-header` (`#1B2028`), bordure basse `1px solid #2A313C`, titre technique en `#F8F9FA`, bouton discret `Réinitialiser la vue` (texte `#E6EDF3`, bordure `1px solid #3A4352`, hover `#252C37`).
- **Zone de visualisation (Viewport / Stage)** :
  - **Scène claire 2D** :
    - Fond `--bg-surface` (`#FFFFFF`), quadrillage fin `#E5E9EF`, axes `#525B65`, graduations et annotations en `JetBrains Mono` (`tabular-nums`, `11px`–`12px`, `--text-muted`).
    - Hauteur : `340px`–`420px` sur Desktop (ratio `16:9` ou `16:10`), `260px`–`300px` sur Mobile, `width: 100%; display: block`.
    - Palette scientifique 2D (contrastée sur `#FFFFFF`, sans néon) :
      - Grandeur / courbe principale : `#1D3557` (Bleu encre)
      - Grandeur secondaire / référence / rayon réfracté : `#0F5C5C` (Sarcelle)
      - Asymptote / résonance / limite / rayon critique : `#9A3B1B` (Terre cuite)
      - Courbe auxiliaire / enveloppe / normale : `#475569` (Ardoise, trait pointillé)
  - **Scène sombre 3D** :
    - Fond `--canvas-3d-bg` (`#14171A`), hauteur `min-height: 400px` Desktop / `300px` Mobile, `touch-action: none` strictement limité au canvas.
    - Palette scientifique 3D (haute visibilité sur `#14171A`) : `#79C0FF` (trajectoire/liaison), `#E6EDF3` (repère/position), `#3FB950` (vitesse/vecteur 1), `#F0883E` (accélération/vecteur 2).
- **Bandeau Légende & Grandeurs calculées (Readout)** :
  - Placé directement sous le viewport : fond `--bg-primary`, bordure haute `1px solid var(--border-default)`, `padding: 10px 16px`, `display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px`.
  - **Légende** : éléments courts (`pastille 10px × 3px` + libellé `0.8125rem` en `--text-primary`).
  - **Mesures temps réel** : valeurs en `JetBrains Mono` (`0.8125rem`, `tabular-nums`) avec **unités SI explicites** (ex. `ω₀ = 10,0 rad/s`, `ζ = 0,35`, `f' = 20,0 cm`), séparées proprement sans saut de largeur.
- **Barre de contrôles (Parameters)** :
  - Fond `--bg-subtle`, bordure haute `1px solid var(--border-default)`, `padding: 14px 16px`.
  - **Grille Desktop (`>= 768px`)** : `display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px 16px; align-items: end`.
  - **Grille Mobile (`< 768px`)** : `grid-template-columns: 1fr; gap: 12px`, zéro débordement horizontal (`scrollWidth <= innerWidth`).
  - Chaque paramètre affiche son libellé (`0.8125rem`, graisse `500`, `--text-primary`) à gauche et sa valeur numérique + unité SI (`tabular-nums`, `--text-muted`) à droite, au-dessus d'un curseur natif `<input type="range">` (`width: 100%; accent-color: var(--subject-accent, var(--accent))`) ou d'un sélecteur/bouton segmenté (hauteur tactile `>= 40px` Desktop, `44px` Mobile).
  - Respect de `@media (prefers-reduced-motion: reduce)` : toute simulation temporelle démarre en pause avec contrôle manuel `Lecture / Pause` explicite.
- **État de repli (Fallback — ID inconnu ou non enregistré)** :
  - Affiché sans crash lorsqu'un marqueur `:::interactive{id="..."}` référence un identifiant absent de `interactiveRegistry` : encart sobre `margin: 16px 0`, fond `--status-warn-bg`, bordure `1px solid var(--border-default)`, bordure gauche `3px solid var(--status-warn)`, rayon `--radius-md`, `padding: 12px 16px`, texte factuel `--status-warn` (`0.875rem`) : `Module interactif indisponible : <id>.`
