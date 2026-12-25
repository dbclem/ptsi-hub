# SPEC.md — PTSI-Hub

> **Propriétaire exclusif** : `ceo-product` (`.agents/ceo-product.md`)  
> **Source amont** : `PRODUCT_BRIEF.md` (`VALIDE` — V1 et V2)  
> **Statut** : `VALIDE` (V1 `PASS`, V2 cadrée en `Piste V2-A`)

---

## 1. Objectif

Centraliser en un point d'ancrage unique l'ensemble des ressources d'étude PTSI produites par un **auteur unique** (cours, fiches de révision, *proofs of method*, paquets Anki, PDF téléchargeables, espaces visuels interactifs 3D) autour de chaque chapitre, en consultation partagée lecture seule sur ordinateur et mobile, pour un budget strictement nul (**`0 €`**).

La **V2** répond à deux besoins complémentaires en deux jalons séquencés (`Piste V2-A`) :
1. **Jalon 2.1 (Lecteur)** : accélérer l'accès aux ressources dans un catalogue croissant via une **recherche globale** (titres et mots-clés) et des **vues filtrées transversales** (type de ressource × matière), utilisables sur Desktop et Mobile.
2. **Jalon 2.2 (Auteur)** : fluidifier la création et la maintenance des contenus directement depuis un espace **`/admin` protégé** adossé à une base de données et un stockage gratuits (`Piste C2`, `0 €`) assurant une **publication quasi instantanée**.

---

## 2. Socle V1 acquis (non-régression obligatoire)

L'ensemble du périmètre V1 validé (`PASS` dans `QA_REPORT.md`) reste intégralement garanti en V2 :
1. **Arborescence modulable `Matière > Thème (optionnel) > Chapitre`** (matières principales `Maths`, `Physique`, `SI` + extensibilité libre vers les matières annexes) avec alimentation itérative : toutes les ressources d'un chapitre (`cours`, `fiche`, `proofsOfMethod`, `interactiveId`, `ankiUrl`, `pdfUrl`) sont optionnelles et aucune ressource absente n'affiche de bloc vide ni de lien cassé.
2. **Page d'accueil enrichie** : liste des matières actives et derniers chapitres publiés/mis à jour triés par `updatedAt` décroissant, ouvrant directement le chapitre au clic.
3. **Navigation par matière** : groupement par thèmes (et liste directe pour les chapitres sans thème), badges factuels des ressources présentes uniquement, ouverture immédiate du chapitre sans page sommaire intermédiaire.
4. **Vue Chapitre en lecture web native** : `Cours` (avec rendu mathématique KaTeX), `Fiche de révision`, `Proofs of method` (ouverture sur `Cours` ou première ressource disponible) et téléchargements directs `.apkg` (Anki) et `.pdf` (PDF).
5. **Navigation intra-chapitre différenciée Desktop / Mobile** : sommaire latéral droit fixe sur Desktop ; parcours allégé sans panneau latéral fixe ni débordement horizontal sur Mobile.
6. **Espace visuel interactif 3D en code** : séparation stricte entre calcul scientifique pur (`src/sim/`) et rendu UI (`interactiveRegistry`), fonctionnel sur Desktop et Mobile.
7. **Déploiement statique `0 €`** : l'application reste livrée sous forme d'un bundle frontend statique déployable gratuitement, sans coût d'infrastructure.

---

## 3. Périmètre V2 strict (`Piste V2-A`)

### 3.1 Jalon 2.1 — Recherche globale & Vues filtrées (Lecteur)

1. **Extension du modèle de catalogue** :
   - Ajout sur chaque chapitre d'une liste optionnelle de mots-clés de recherche (`keywords?: string[]`).
   - Ajout sur chaque chapitre d'un statut éditorial (`status?: 'draft' | 'published'`, valeur par défaut `'published'` pour rétrocompatibilité). Tout chapitre au statut `'draft'` est strictement exclu de toute vue publique (accueil, vue matière, vue chapitre, recherche globale, vues filtrées).
2. **Recherche globale (titres et mots-clés uniquement)** :
   - Recherche insensible à la casse et aux accents portant exclusivement sur :
     - les titres de **matières**,
     - les noms de **thèmes**,
     - les titres de **chapitres**,
     - les titres de **sections** (`Cours`, `Fiche de révision`, `Proofs of method`),
     - les **mots-clés** (`keywords`) des chapitres.
   - **Aucune recherche plein texte** dans le corps des paragraphes des cours, fiches ou *proofs of method*.
   - Chaque résultat affiche son contexte hiérarchique (`Matière`, `Thème` éventuel, `Chapitre` / `Section`) et redirige directement vers la cible (matière, chapitre ou section/onglet correspondant).
   - État vide explicite lorsqu'aucun résultat ne correspond.
3. **Vues filtrées transversales** :
   - Filtrage par **type de ressource** : `Anki`, `PDF`, `Fiche de révision`, `Proofs of method`, `Espace 3D`.
   - Combinable avec un filtre par **matière** (`Toutes` ou une matière spécifique du catalogue).
   - N'affiche que les chapitres publiés possédant effectivement la ressource filtrée, avec accès direct au chapitre / à la ressource (ou téléchargement direct pour `Anki` et `PDF`).
4. **Accès permanent Desktop & Mobile** :
   - La recherche globale et les vues filtrées sont accessibles depuis **n'importe quelle page** sur Desktop et sur Mobile (sans débordement horizontal).
   - L'ergonomie exacte entre `L1` (champ en en-tête + page « Ressources » dédiée) et `L2` (palette modale combinée) est arbitrée et spécifiée par `art-director` dans `DESIGN.md`.

### 3.2 Jalon 2.2 — Espace `/admin` protégé & BDD/Stockage gratuits (`Piste C2`, `0 €`)

1. **Persistance dynamique & stockage gratuits (`Piste C2`, budget strict `0 €`)** :
   - Stockage de la structure (`Matières`, `Thèmes`, `Chapitres`, `keywords`, `status`, contenus textuels, références fichiers et `interactiveId`), de l'authentification auteur unique et des fichiers téléchargeables (`.apkg`, `.pdf`) via un service BaaS sur offre gratuite (`0 €`, sans carte bancaire ni coût récurrent).
   - Publication quasi instantanée : toute création, modification ou publication dans `/admin` est visible en consultation publique sans rebuild ni redéploiement du frontend.
   - **Sécurité côté serveur** :
     - Aucun secret ni clé d'administration embarqué dans le bundle client (seules les variables publiques autorisées par le fournisseur sont exposées, documentées dans `.env.example`).
     - Contrôle d'accès effectif côté BDD/stockage (ex. politiques RLS) : en lecture anonyme, seuls les chapitres `published` et les matières publiques sont accessibles ; toute opération d'écriture (BDD et stockage) est refusée à tout utilisateur non authentifié comme l'auteur unique.
     - Création de compte publique (`sign-up`) strictement désactivée.
   - **Mode hors-ligne / CI** : lorsque les variables d'environnement du backend distant ne sont pas configurées, l'application bascule proprement sur le catalogue local statique de démonstration afin que `npm test` et `npm run build` passent sans dépendance réseau.
   - Les quotas gratuits applicables (base de données, stockage fichiers, limites de taille) sont documentés et respectés par des contrôles côté interface (validation de taille et d'extension avant upload).
2. **Accès discret & authentification auteur unique (`Piste A2`)** :
   - Accès à l'administration exclusivement via la route dédiée `#/admin` et un lien discret en pied de page ; **aucun bouton de connexion proéminent** dans l'en-tête public et **aucun raccourci contextuel d'édition** (« Modifier ») sur les pages publiques.
   - Écran de connexion dédié dans `#/admin` réservé à l'auteur unique, avec gestion explicite des erreurs d'authentification et action de déconnexion.
   - Consultation publique 100 % libre sans authentification.
3. **Gestion CRUD de l'arborescence et statut éditorial** :
   - Création, modification et suppression des **matières** (`name`, `slug`, `category` `Principale`/`Annexe`, `description`).
   - Création, renommage et suppression des **thèmes** au sein d'une matière (la suppression d'un thème conserve les chapitres existants sans thème afin d'éviter toute perte silencieuse).
   - Création, modification et suppression des **chapitres** (`title`, `slug`, `theme` optionnel, `keywords`, `updatedAt`, `status` `draft`/`published`).
   - Bascule rapide **`Brouillon` / `Publié`** et vue de gestion distinguant clairement les brouillons des chapitres publiés.
4. **Édition des contenus textuels (`Cours`, `Fiche de révision`, `Proofs of method`)** :
   - Ajout, modification, réorganisation et suppression des sections (`id`, `title`, `level` `2`/`3`, `content` avec formules LaTeX/KaTeX) pour chacune des trois ressources textuelles.
   - **Desktop** : interface complète avec **prévisualisation en direct** (incluant le rendu KaTeX des formules mathématiques).
   - **Mobile** : possibilité d'**ajouter** des éléments (matières, thèmes, chapitres, sections, ressources) et d'effectuer des **modifications allégées** (formulaire simple empilé, sans prévisualisation côte à côte imposée, zéro débordement horizontal).
5. **Gestion des fichiers téléchargeables et des espaces 3D** :
   - Upload, remplacement et suppression des fichiers **Anki** (`.apkg`) et **PDF** (`.pdf`) rattachés à un chapitre, avec validation stricte des extensions (`.apkg` / `.pdf`) et de la taille maximale admissible dans les quotas gratuits.
   - Rattachement ou détachement d'un espace visuel interactif 3D existant via sélection parmi les modules enregistrés dans `interactiveRegistry` (les espaces 3D restent développés en code).
6. **Raccordement complet de la consultation publique** :
   - L'Accueil, la vue Matière, la vue Chapitre, la **recherche globale** et les **vues filtrées** consomment le catalogue dynamique unifié, avec états de chargement et d'erreur explicites.
7. **Intégration du corpus de cours Markdown (`content/cours/`) & rendu éditorial complet** :
   - Intégration automatique dans le catalogue des 40 cours rédigés dans `content/cours/` (`Maths`, `Physique`, `SI`, `Anglais`, `Français`, `Culture générale`), avec extraction structurée du titre, de la matière, du thème, des sections (`H2`/`H3`) et des mots-clés de recherche, sans régression sur les ressources déjà rattachées (fiches, *proofs of method*, fichiers `.apkg`/`.pdf`, espace 3D `cinematique-3d`).
   - Prise en charge complète du rendu Markdown dans la vue Chapitre et la prévisualisation `/admin` : tableaux (`overflow-x: auto`), listes ordonnées/non ordonnées, encarts/citations (`>`), emphase (gras/italique), code inline, sous-titres (`H4`) et formules KaTeX inline (`$...$`) et blocs multilignes (`$$...$$`).

### 3.3 Jalon 2.3 — Finition V2 (Lisibilité, Ordre Supabase, Recherche Admin & Simulations Interactives)

1. **Identité visuelle enrichie, Accueil synthétisé et Vue Cours épurée** :
   - **Palette** : sortir du rendu trop monochrome en introduisant 2 à 3 couleurs d'accent sobres (conformes WCAG AA, sans dégradés IA, glassmorphism ni glow) pour mieux distinguer matières, catégories et repères visuels.
   - **Page d'accueil** : synthétiser la hiérarchie éditoriale (réduire le nombre de titres et la sensation de fouillis) tout en conservant la liste des matières et les derniers chapitres mis à jour.
   - **Vue Chapitre (Cours)** : épurer et aérer la lecture (respiration verticale entre titres, paragraphes, blocs KaTeX, tableaux et encarts ; réduction du bruit visuel) sur Desktop et Mobile.
2. **Ordre déterministe Matières → Thèmes → Chapitres (Supabase + local + `/admin`)** :
   - Garantie d'un tri ordonné et maîtrisé à chaque niveau hiérarchique (`sort_order` explicite sur `subjects`, `themes` et `chapters` en base Supabase, conservé à l'import local et modifiable dans `#/admin`), afin que l'affichage public respecte strictement l'ordre des matières, l'ordre des thèmes et l'ordre des chapitres.
3. **Recherche dédiée dans `#/admin`** :
   - Ajout d'une recherche dans l'espace d'administration reprenant la même logique que la recherche publique (titres de matières, thèmes, chapitres, sections + `keywords`, sans plein texte) mais incluant les **brouillons et les chapitres publiés**, permettant d'ouvrir directement la cible en édition sur Desktop et Mobile.
4. **Panneaux interactifs de simulations et modélisations intégrés aux cours** :
   - Cadre visuel unifié et sobre (`InteractivePanel`) intégrable directement dans le flux d'une section de cours (via un marqueur dédié dans le Markdown) en complément du rattachement chapitre.
   - Simulations et modélisations manipulables en temps réel (paramètres, unités SI, lecture en direct, reset), adossées à des modules de calcul purs testés (`src/sim/`) et remplaçant progressivement les schémas ASCII « console » des cours de `content/cours/`.
   - Prérequis d'organisation : création d'un agent dédié aux visualisations/simulations interactives dans `.agents/` et `AGENTS.md` pour assurer l'implémentation esthétique et maintenable des panneaux.

---

## 4. Hors-périmètre (V3 et exclusions permanentes)

- **Aucun TD ni évaluation de professeurs** (exclusion permanente liée aux droits d'auteur).
- **Aucun mode multi-auteurs, inscription publique ni gestion de rôles utilisateurs** (reporté en V3).
- **Aucune recherche plein texte** dans le corps des cours, fiches de révision et *proofs of method* (reporté en V3).
- **Aucune option de liens externes** pour héberger des fichiers très volumineux hors stockage gratuit `C2` (reporté en V3 si les quotas gratuits sont atteints).
- **Aucun raccourci contextuel d'édition** (« Modifier ») sur les pages publiques (reporté en V3).
- **Aucun éditeur no-code de scènes 3D** dans `/admin` (les modules interactifs 3D restent écrits et testés en code).
- **Aucune visionneuse PDF intégrée** comme mode principal de lecture (le PDF reste un téléchargement complémentaire).
- **Aucune fonctionnalité de planning, calendrier, suivi de progression ou gestionnaire de tâches**.
- **Aucun service, stockage ou hébergement payant** (budget strictement limité à `0 €`).
