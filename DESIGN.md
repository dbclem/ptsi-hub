# DESIGN.md — PTSI-Hub

> **Propriétaire exclusif** : `art-director` (`.agents/art-director.md`)  
> **Source amont** : `SPEC.md` (`VALIDE`)  
> **Statut** : `VALIDE`

---

## 1. Principes directeurs (Anti-design IA générique)

Règles non négociables applicables à l'ensemble de l'interface :

- **Interdiction absolue** des dégradés violets/bleus/cyans gratuits (fonds, boutons, titres).
- **Interdiction absolue** du glassmorphism abusif (`backdrop-filter: blur` décoratif sur des cartes empilées), des néons/glows gratuits et des ombres portées excessives (`box-shadow: none` par défaut).
- **Interdiction** des animations décoratives non fonctionnelles (seules les transitions d'état rapides `<= 150ms` sur couleur/bordure sont tolérées).
- **Exigence** : hiérarchie éditoriale sobre et académique (manuel scientifique contemporain), contrastes conformes WCAG AA minimum (`>= 4.5:1` pour le texte, `>= 3:1` pour les composants UI), densité maîtrisée et lisibilité optimale sur ordinateur et mobile.
- **Périmètre strict** : aucune mention d'établissement, aucune barre de recherche globale, aucun profil/compte, aucun indicateur de progression/planning et aucun contenu TD/DS/annales dans l'interface V1.

---

## 2. Palette sobre

| Rôle | Token | Valeur (HEX / HSL) | Usage autorisé |
| :--- | :--- | :--- | :--- |
| Surface principale | `--bg-primary` | `#F8F9FA` (`hsl(210, 17%, 98%)`) | Fond de page général |
| Surface secondaire | `--bg-surface` | `#FFFFFF` (`hsl(0, 0%, 100%)`) | Cartes, panneaux, barre de navigation, sommaire latéral |
| Surface tertiaire | `--bg-subtle` | `#F1F3F5` (`hsl(210, 16%, 95%)`) | Blocs de code, encarts pédagogiques, barre de contrôles 3D, survol discret |
| Bordure subtile | `--border-default` | `#D8DEE4` (`hsl(210, 18%, 87%)`) | Séparateurs, contours de cartes et panneaux (`1px solid`) |
| Bordure active / forte | `--border-strong` | `#76808A` (`hsl(210, 8%, 50%)`) | Contours d'inputs, boutons secondaires, état hover (contraste `>= 3.6:1` sur `#F8F9FA`) |
| Texte principal | `--text-primary` | `#1A1D21` (`hsl(214, 12%, 12%)`) | Titres, corps de cours (contraste `> 16:1` sur `#FFFFFF`) |
| Texte secondaire | `--text-muted` | `#525B65` (`hsl(212, 10%, 36%)`) | Métadonnées, dates, légendes (contraste `> 6.5:1` sur `#F8F9FA`) |
| Accent unique | `--accent` | `#1D3557` (`hsl(215, 50%, 23%)`) | Bleu encre académique : action primaire, lien actif, onglet actif, sliders (contraste `> 11.7:1` sur `#F8F9FA`) |
| Accent survol | `--accent-hover` | `#152842` (`hsl(215, 51%, 17%)`) | État hover/active de l'accent unique |
| Accent fond léger | `--accent-subtle` | `#EFF3F8` (`hsl(213, 41%, 95%)`) | Fond discret d'élément actif dans le sommaire et sur-titres de chapitre |
| Texte sur accent | `--text-on-accent` | `#FFFFFF` (`hsl(0, 0%, 100%)`) | Libellé des boutons primaires (contraste `> 12.3:1` sur `#1D3557`) |
| État succès | `--status-ok` | `#1E6B3A` (`hsl(142, 56%, 27%)`) | Validations, badges disponibles |
| Fond succès | `--status-ok-bg` | `#ECF7F0` (`hsl(142, 44%, 95%)`) | Fond discret d'état succès |
| État erreur | `--status-error` | `#B42318` (`hsl(4, 76%, 40%)`) | Erreurs, alertes |
| Fond erreur | `--status-error-bg` | `#FEF3F2` (`hsl(4, 86%, 97%)`) | Fond discret d'état erreur |
| Bandeau scène 3D | `--canvas-3d-header` | `#1B2028` (`hsl(217, 19%, 13%)`) | Bandeau titre supérieur du conteneur 3D (texte `#F8F9FA`, bordure basse `#2A313C`) |
| Fond scène 3D | `--canvas-3d-bg` | `#14171A` (`hsl(210, 13%, 9%)`) | Fond mat exclusif au canvas de visualisation 3D |

---

## 3. Typographie

- **Police titres principaux (`PTSI-Hub`, `H1`)** : `'Source Serif 4', Georgia, 'Times New Roman', serif`
- **Police interface / sous-titres (`H2`, `H3`) / corps de texte** : `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Police monospace (sur-titres de chapitre, code, valeurs numériques, coordonnées SI, badges)** : `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace` avec `font-variant-numeric: tabular-nums`
- **Formules mathématiques** : rendu typographique mathématique standard (KaTeX) héritant de `--text-primary`
- **Échelle typographique** :
  - `H1` (`Source Serif 4`) : `1.875rem` (`30px`) Desktop / `1.5rem` (`24px`) Mobile — graisse `600`, interligne `1.2`, `letter-spacing: -0.015em`
  - `H2` (`Inter`) : `1.375rem` (`22px`) Desktop / `1.25rem` (`20px`) Mobile — graisse `600`, interligne `1.3`, `letter-spacing: -0.01em`
  - `H3` (`Inter`) : `1.125rem` (`18px`) — graisse `600`, interligne `1.35`
  - `Body` (`Inter`) : `1rem` (`16px`) — graisse `400`, interligne `1.65`, largeur de ligne maximale `68ch` dans le corps de cours
  - `Small / Mono` : `0.875rem` (`14px`) pour les métadonnées (`400`/`500`, interligne `1.45`) ; `0.75rem`–`0.8125rem` (`12px`–`13px`) pour les sur-titres majuscules, badges et valeurs mono (`500`, interligne `1.4`)
- **Interlignages et graisses** : graisses limitées à `400` (corps), `500` (labels, liens de navigation, boutons) et `600` (titres et marque `PTSI-Hub`).

---

## 4. Grilles et espacements

- **Largeur maximale de conteneur** : `1200px` centré, marges horizontales `24px` (Desktop) et `16px` (Mobile).
- **Grilles** :
  - **Grille Matières (Accueil)** : 3 colonnes (`repeat(3, minmax(0, 1fr))`) sur Desktop (`>= 1024px`), 2 colonnes sur Tablette (`768px–1023px`), 1 colonne sur Mobile (`< 768px`), gouttière `16px`.
  - **Grille Vue Chapitre (Desktop `>= 1024px`)** : 2 colonnes `minmax(0, 1fr) 260px`, gouttière `32px` (colonne principale de lecture + sommaire latéral droit `position: sticky; top: 80px`).
  - **Grille Vue Chapitre (Mobile/Tablette `< 1024px`)** : 1 colonne `minmax(0, 1fr)` sans panneau latéral fixe.
- **Échelle d'espacement (base `4px`)** :
  - `--space-1`: `4px` | `--space-2`: `8px` | `--space-3`: `12px` | `--space-4`: `16px` | `--space-5`: `24px` | `--space-6`: `32px` | `--space-7`: `48px`
- **Rayons de bordure** :
  - `--radius-sm`: `4px` (sur-titres, badges de ressources, encarts pédagogiques, blocs code)
  - `--radius-md`: `6px` (boutons, cartes, panneaux, conteneur 3D)
- **Points de rupture (responsive)** :
  - Mobile : `< 768px`
  - Tablette : `768px` – `1023px`
  - Desktop : `>= 1024px`
- **Règle d'intégrité responsive** : aucun débordement horizontal global (`document.documentElement.scrollWidth <= window.innerWidth`) ; les équations ou tableaux larges défilent localement dans leur conteneur (`overflow-x: auto`).

---

## 5. Composants de référence

### 5.1 En-tête global & Fil d'Ariane
- Hauteur fixe `56px`, fond `--bg-surface`, bordure basse `1px solid var(--border-default)`.
- Contient à gauche le mot-symbole `PTSI-Hub` en `Source Serif 4` (graisse `600`, `--accent`), suivi d'un séparateur vertical fin (`1px`, hauteur `20px`, `--border-default`) et du fil d'Ariane (`Accueil / Matière / Chapitre`) en `--text-muted` (dernier segment en `--text-primary`, séparateur `/`).
- Aucune barre de recherche, aucune icône de compte ni mention d'établissement.
- Sur Mobile, troncature propre (`text-overflow: ellipsis`) sans passage sur plusieurs lignes.

### 5.2 Cartes Matières & Liste des derniers chapitres (Accueil)
- **En-tête d'accueil** : `H1` en `Source Serif 4` sobre et sous-titre concis en `--text-muted`.
- **Carte Matière (enrichie)** : fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `16px`. Affiche :
  1. En-tête de carte : nom de la matière (`H3`, lien vers la vue Matière), catégorie (`Principale` ou `Annexe`) et compteur de chapitres en `--text-muted`.
  2. Aperçu cliquable des 3 à 4 derniers chapitres de la matière (titre du chapitre en `--text-primary` + badges discrets des ressources disponibles), chaque ligne ouvrant directement le chapitre.
  3. Pied discret « Voir toute la matière » en `--accent` si la matière comporte davantage de chapitres.
  - Au survol de la carte : bordure `--border-strong`. Aucun pourcentage, barre d'avancement ni statut de progression.
- **Liste des derniers chapitres mis à jour** : conteneur `--bg-surface` bordé (`1px solid var(--border-default)`, rayon `--radius-md`) avec lignes séparées par `1px solid var(--border-default)`. Chaque ligne est entièrement cliquable (accès direct au chapitre) et affiche : titre du chapitre (`--text-primary`, graisse `500`), badge matière (mono, `--bg-subtle`), badges factuels des ressources disponibles et date `updatedAt` alignée à droite sur Desktop (sous le titre sur Mobile).

### 5.3 Arborescence Matière (`Matière > Thème optionnel > Chapitre`)
- En-tête de page avec `H1` en `Source Serif 4` (nom de la matière) et compteur de chapitres.
- Chapitres rattachés à un thème regroupés sous un titre de thème `H2` avec bordure basse `1px solid var(--border-default)` ; chapitres sans thème affichés directement en liste sans titre artificiel.
- Chaque ligne de chapitre ouvre directement le cours au clic et affiche uniquement les badges des ressources effectivement présentes (`Cours`, `Fiche`, `Proofs`, `3D`, `Anki`, `PDF`) en style mono discret (`--bg-subtle`, bordure `--border-default`, rayon `--radius-sm`).

### 5.4 Vue Chapitre — Lecture intégrée, onglets et composants éditoriaux
- **Barre de ressources** : onglets horizontaux alignés à gauche (`Cours`, `Fiche de révision`, `Proofs of method`, `Espace 3D`) n'affichant que les ressources déclarées pour le chapitre. Onglet actif : texte `--accent`, graisse `500`, bordure basse `2px solid var(--accent)`. Inactifs : `--text-muted`, hover `--text-primary`.
- **Zone de lecture** : carte `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `24px` (Desktop) / `16px` (Mobile).
  - **En-tête de chapitre** : sur-titre mono majuscule (`MATIÈRE • THÈME`) en `--accent` sur fond `--accent-subtle` (rayon `--radius-sm`, padding `2px 8px`), suivi du `H1` en `Source Serif 4` et de la date de mise à jour en `--text-muted`.
  - **Corps & formules** : paragraphes contraints à `max-width: 68ch`. Blocs de formules mathématiques centrés avec `padding: 12px 0` et `overflow-x: auto`.
- **Encarts pédagogiques (Callouts — Fiches & Proofs of method)** : fond `--bg-subtle`, bordure `1px solid var(--border-default)`, bordure gauche `3px solid var(--accent)`, rayon `--radius-sm`, padding `12px 16px`, titre interne en graisse `600` (`--text-primary`).
- **Tableaux éditoriaux (dans Cours / Fiches / Proofs)** : conteneur `overflow-x: auto`, bordure `1px solid var(--border-default)`, en-têtes fond `--bg-subtle` en graisse `600`, cellules avec padding `8px 12px` et séparateurs horizontaux `1px solid var(--border-default)`, valeurs numériques alignées à droite en `tabular-nums`.
- **États introuvable / erreur de route** : panneau centré `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `24px`, message factuel en `--text-primary` et bouton secondaire de retour vers l'accueil.

### 5.5 Sommaire latéral droit (Desktop `>= 1024px`) et adaptation Mobile (`< 1024px`)
- **Desktop** : carte unique latérale droite de `260px` (`position: sticky; top: 80px`), fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, padding `16px`. Structurée en 3 sections séparées par un filet horizontal `1px solid var(--border-default)` (toute section vide est masquée), avec titres de section en majuscules `12px` (`--text-muted`, `letter-spacing: 0.04em`) :
  1. *Sommaire du cours* (ancres `H2`/`H3`, élément actif en `--accent` sur fond `--accent-subtle` avec bordure gauche `2px solid var(--accent)`).
  2. *Ressources du chapitre* (accès direct aux onglets disponibles uniquement : `Cours`, `Fiche de révision`, `Proofs of method`, `Espace 3D`).
  3. *Téléchargements* (boutons pleine largeur `Anki (.apkg)` en style primaire et `Télécharger PDF` en style secondaire, affichés uniquement si renseignés).
- **Mobile (`< 1024px`)** : panneau latéral droit masqué. En tête de chapitre : barre de ressources scrollable horizontalement + ligne dédiée aux boutons de téléchargement (`Anki`, `PDF`) s'ils existent + bloc `<details>` replié par défaut pour le sommaire des sections du cours.

### 5.6 Boutons & Actions de téléchargement (`Anki`, `PDF`)
- **Primaire** (ex. téléchargement `Anki (.apkg)` / action principale) : fond `--accent`, texte `--text-on-accent`, bordure `1px solid transparent`, rayon `--radius-md`, padding `8px 14px`, hauteur minimale `40px` (`44px` sur Mobile), hover `--accent-hover`.
- **Secondaire** (ex. téléchargement `PDF` / réinitialisation 3D) : fond `--bg-surface`, texte `--text-primary`, bordure `1px solid var(--border-strong)`, rayon `--radius-md`, padding `8px 14px`, hauteur minimale `40px` (`44px` sur Mobile), hover `--bg-subtle`.
- **États** : `focus-visible` obligatoire (`outline: 2px solid var(--accent); outline-offset: 2px`), `disabled` (`opacity: 0.5; cursor: not-allowed`).

### 5.7 Conteneur d'espace visuel interactif / 3D
- Présentation cohérente entre l'intégration dans un chapitre et l'onglet dédié `Espace 3D` : cadre unifié fond `--bg-surface`, bordure `1px solid var(--border-default)`, rayon `--radius-md`, `overflow: hidden`.
- **Bandeau supérieur sombre** : fond `--canvas-3d-header` (`#1B2028`), texte `#F8F9FA`, bordure basse `1px solid #2A313C`, hauteur `40px`, padding `0 16px`, titre technique de la visualisation à gauche et action discrète à droite (ex. réinitialisation de vue).
- **Viewport 3D (canvas)** : fond `--canvas-3d-bg` (`#14171A`), ratio `16:10` sur Desktop (`min-height: 420px`), hauteur `300px` sur Mobile, `touch-action: none` restreint au canvas.
- **Légende technique (dans ou sous le viewport)** : codes couleur fonctionnels à fort contraste sur `#14171A` — Trajectoire `#79C0FF`, Vecteur position `#E6EDF3`, Vecteur vitesse `#3FB950`, Vecteur accélération `#F0883E` (strictement réservés aux tracés scientifiques 3D).
- **Barre de contrôles inférieure claire** : fond `--bg-subtle` (`#F1F3F5`), bordure haute `1px solid var(--border-default)`, padding `12px 16px`. Regroupe le bouton lecture/pause, les paramètres numériques (curseurs natifs `<input type="range">` avec `accent-color: var(--accent)`, champs numériques bordés `1px solid var(--border-strong)` fond `--bg-surface` et `focus-visible` `2px solid var(--accent)`), la réinitialisation de vue et le bloc des grandeurs calculées en police monospace `tabular-nums` avec unités SI aligné à droite sur Desktop (empilé en 1 colonne sur Mobile).
