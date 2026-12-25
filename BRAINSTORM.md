# BRAINSTORM.md — Journal de réflexion PTSI-Hub

> **Propriétaire exclusif** : `brainstorming` (`.agents/brainstorming.md`)  
> **Statut** : `VALIDE` (V1 `VALIDE`, V2 `VALIDE`)

---

## 1. Problème

- **Problème central** : dispersion et fragmentation des ressources d'étude produites séparément (cours, paquets Anki, fiches de révision, *proofs of method*, espaces visuels interactifs intégrés en code, etc.) sans point d'ancrage unique.
- **Objectif** : centraliser de manière optimale l'ensemble des ressources hétérogènes **autour de chaque cours** (catalogue extensible, liste de types non exhaustive) pour tout y ranger et tout retrouver au même endroit.
- **Périmètre exclu** : pas de publication de TD ni d'évaluations de professeurs (respect des droits d'auteur sur les exercices).
- **Risques identifiés** :
  - Dérive « fourre-tout » si la hiérarchie et le rattachement par cours ne sont pas strictement structurés.
  - Complexité hétérogène entre fichiers statiques/liens (fiches, Anki) et composants interactifs en code.

---

## 2. Usage

- **Modèle retenu** : auteur unique (publication et maintenance par le créateur uniquement), consultation partagée en lecture seule pour d'autres élèves (évolutif ultérieurement, priorité forte dès la V1).
- **Appareils cibles** : compatibilité complète ordinateur et mobile (expérience pleinement utilisable sur les deux supports).
- **Conformité / Contenus** : exclusion des TD et évaluations de professeurs afin de respecter leurs droits sur leurs exercices dans un contexte de consultation partagée.

---

## 3. Fonctionnalités

- **Navigation principale** : arborescence hiérarchique **Matière > Chapitre (Cours)** centralisant toutes les ressources rattachées à chaque chapitre (catalogue extensible).
- **Lecture intégrée native** : cours, fiches de révision, *proofs of method* et espaces visuels interactifs consultables directement en pages web sur le site (pas de lecture principale via PDF).
- **Téléchargements complémentaires** :
  - Téléchargement direct des **paquets Anki** associés à chaque cours.
  - Option de **téléchargement d'un PDF** correspondant au cours.
- **Écarté comme priorité cœur** : visionneuse PDF comme mode principal de lecture ; recherche globale et vues filtrées transversales non prioritaires devant l'arborescence.

---

## 4. Parcours

- **Page d'accueil (Piste C retenue)** : liste des matières + mise en avant des derniers chapitres publiés/mis à jour pour un accès direct.
- **Accès direct au cours** : cliquer sur un chapitre ouvre **directement le contenu du cours** (sans écran sommaire intermédiaire).
- **Navigation intra-chapitre** : sur ordinateur, présence d'un sommaire latéral (à droite) renvoyant directement aux sections et ressources rattachées au chapitre (détails visuels réservés à la phase design).
- **Différenciation Desktop / Mobile** : un seul catalogue de contenus, mais un affichage et un parcours adaptés sur mobile (sans forcer tous les blocs latéraux ou éléments complexes de la version ordinateur).

---

## 5. Contraintes

- **Budget & hébergement** : **0 € (100 % gratuit)** pour l'hébergement et tout service éventuel de stockage/base de données.
- **Ajout itératif et modulaire** :
  - Possibilité d'alimenter un chapitre de façon incrémentale et dans n'importe quel ordre (ex. cours puis Anki/PDF/espace 3D, ou espace 3D seul puis cours ensuite).
  - Structure entièrement modulable : ajout libre de **matières**, **thèmes**, **chapitres** et **ressources**.
  - Souhait fort de pouvoir ajouter et modifier les contenus le plus simplement possible, si possible **directement depuis le site** (à arbitrer en V1 vs V2 compte tenu du besoin de protection de l'accès auteur).
- **Matières** :
  - **Principales** : Maths, Physique, SI (Sciences de l'Ingénieur).
  - **Annexes / extensibles** : Informatique, Français, Anglais, plus toute nouvelle matière ajoutée par la suite.
- **Contenus interactifs** : inclut des espaces visuels interactifs pouvant aller jusqu'à des visualisations **3D** intégrées en code.

---

## 6. Arbitrages actés

| Étape | Décision tranchée | Option écartée / Risque identifié |
| :--- | :--- | :--- |
| `1. Problème réel` | Centralisation optimale de toutes les ressources hétérogènes (cours, Anki, fiches, *proofs of method*, espaces visuels interactifs en code) rattachées par cours. | Planning/suivi pur écarté comme problème n°1. TD et évaluations de professeurs écartés (droits d'auteur). Risque : effet fourre-tout. |
| `2. Utilisateur & contexte` | Auteur unique + consultation partagée en lecture seule (priorité forte) ; compatibilité complète ordinateur et mobile ; exclusion des TD/évaluations tiers. | Modèle strictement mono-utilisateur et Desktop-only écartés. Risque : complexité ergonomique des espaces visuels interactifs sur petit écran mobile. |
| `3. Fonctionnalités clés` | Arborescence Matière > Chapitre ; lecture directe intégrée sur le site (cours, fiches, *proofs of method*, espaces interactifs) ; téléchargement des paquets Anki et option de téléchargement PDF du cours. | Lecture principale via PDF écartée. Risque : double maintenance si le PDF téléchargeable diverge du cours web intégré. |
| `4. Parcours utilisateur` | Accueil enrichi (matières + derniers ajouts) ; clic sur un chapitre = ouverture directe du cours ; sommaire latéral à droite sur ordinateur pour accéder aux sections/ressources ; affichage adapté/allégé sur mobile à partir d'un catalogue unique. | Écran sommaire intermédiaire obligatoire écarté. Risque : surcharger l'accès mobile ou dupliquer la maintenance si les deux versions divergent trop. |
| `5. Contraintes & limites` | Budget 0 € (100 % gratuit) ; structure modulable (matières, thèmes, chapitres, ressources ajoutables itérativement dans n'importe quel ordre) ; matières principales Maths/Physique/SI (+ annexes extensibles) ; souhait d'édition simple, idéalement depuis le site ; espaces interactifs incluant potentiellement de la 3D. | Hébergement payant écarté. Risque : complexité d'une édition web sécurisée (authentification auteur + stockage gratuit) combinée à des modules 3D en code. |
| `6. Vision V1 vs V2` | **Piste A retenue** — V1 : hub de consultation partagée, arborescence modulable (Matières > Thèmes > Chapitres), lecture directe intégrée (cours, fiches, *proofs of method*), téléchargements Anki & PDF, sommaire latéral Desktop + vue mobile adaptée, intégration des espaces visuels interactifs/3D en code, ajout itératif par fichiers structurés côté auteur. V2 : espace auteur protégé d'édition depuis le site, recherche globale/filtres, multi-auteurs éventuel. | Édition depuis le site dès la V1 (Pistes B/C) écartée pour livrer rapidement une V1 exploitable sans complexité d'authentification/BDD. Risque : coexistence permanente de deux flux entre contenus/fichiers et modules 3D en code. |

---

## Cadrage V2

### V2 — 1. Problème réel (acté)

- **Décision tranchée** : combinaison **Piste A + Piste B** :
  - **Piste A (côté auteur)** : fluidifier l'alimentation et la maintenance des contenus en permettant d'ajouter/modifier matières, thèmes, chapitres, textes et fichiers directement depuis le site (accès protégé).
  - **Piste B (côté lecteur)** : accélérer l'accès aux ressources dans un catalogue qui grandit via une recherche globale transversale et des vues filtrées par type de ressource.
- **Écarté** : **Piste C** (ouverture multi-auteurs / contributions externes) écartée du cœur V2.
- **Risque identifié** : cumul de deux chantiers distincts (administration protégée + recherche/filtres) à cadrer strictement pour rester livrable sous contrainte `0 €`, sachant que les modules interactifs 3D restent gérés en code.

### V2 — 2. Utilisateur & contexte d'usage (acté)

- **Décision tranchée** :
  - **Modèle auteur unique** confirmé pour la V2 (un seul accès éditeur protégé ; consultation partagée lecture seule ouverte aux élèves). Le **multi-auteurs** est officiellement reporté en **V3**.
  - **Supports (Piste 3 adaptée)** :
    - **Consultation, recherche globale et vues filtrées** : pleinement utilisables sur **Desktop et Mobile**.
    - **Édition / administration** : complète et poussée sur **Desktop** ; sur **Mobile**, possibilité d'**ajouter** des éléments (matières, thèmes, chapitres, cours, ressources) et de faire des **modifications allégées** (interface simplifiée par rapport à l'ordinateur).
- **Risque identifié** : maintenir une expérience mobile d'ajout/édition simple sans dupliquer la logique ni surcharger l'écran tactile.

### V2 — 3. Fonctionnalités clés (acté)

- **Décision tranchée (Piste 3)** :
  - **Édition protégée (auteur unique)** :
    - Gestion complète (création, modification, suppression) des matières, thèmes et chapitres (dont mots-clés de recherche).
    - Édition des contenus textuels (`Cours`, `Fiche de révision`, `Proofs of method`) avec **prévisualisation en direct** (dont formules mathématiques) sur Desktop ; ajout et édition allégée sur Mobile.
    - Ajout, remplacement et suppression des fichiers téléchargeables (`.apkg`, `.pdf`) ; rattachement/détachement d'un espace interactif 3D existant.
    - Statut **Brouillon / Publié** : un chapitre en brouillon reste invisible en consultation publique jusqu'à publication.
  - **Recherche & vues filtrées (consultation publique)** :
    - Recherche globale sur **titres** (matières, thèmes, chapitres, sections) et **mots-clés** (pas de recherche plein texte dans le corps des cours).
    - Vues filtrées transversales par **type de ressource** (`Anki`, `PDF`, `Fiche de révision`, `Proofs of method`, `Espace 3D`) combinables avec un filtre par **matière**.

### V2 — 4. Parcours utilisateur (acté)

- **Décision tranchée** :
  - **Parcours Auteur (`Piste A2`)** : accès discret (route `/admin` ou lien discret en pied de page, invisible comme bouton principal pour les élèves) ; toute la gestion (arborescence, brouillons/publiés, édition, fichiers) se fait exclusivement dans l'espace `/admin`, sans raccourci contextuel « Modifier » sur les pages publiques.
  - **Parcours Lecteur (`L1` ou `L2` à tester)** : accès à la recherche et aux vues filtrées accessible depuis n'importe quelle page (`L3` accueil-uniquement écartée) ; le choix d'ergonomie entre `L1` (champ en en-tête + page « Ressources » dédiée) et `L2` (palette modale combinée) reste ouvert à l'essai lors de la conception/validation.

### V2 — 5. Contraintes & limites (acté)

- **Décision tranchée (`Piste C2`)** :
  - **Budget strictement 0 € (100 % gratuit)** maintenu.
  - **Publication quasi instantanée via hébergement + base de données/stockage gratuits (`Piste C2`)** : structure, textes et fichiers (`.apkg`, `.pdf`) gérés dans les limites des quotas gratuits (option de lien externe reportée si un besoin ultérieur apparaît).
  - **Sécurité & conformité** : un seul compte auteur pour `/admin`, aucune création de compte publique (consultation 100 % libre sans compte), exclusion stricte des TD et évaluations de professeurs, espaces 3D toujours développés en code (rattachables/détachables depuis `/admin`).
- **Risque identifié** : quotas gratuits (espace de stockage fichiers, requêtes, éventuelle mise en veille) à surveiller en usage réel.

### V2 — 6. Vision V2 vs V3 (acté)

- **Décision tranchée (`Piste V2-A`)** :
  - **Jalon 2.1 (Lecteur — Recherche & Vues filtrées)** : recherche globale sur titres (matières, thèmes, chapitres, sections) et mots-clés + vues filtrées transversales par type de ressource et par matière, accessible depuis n'importe quelle page (ergonomie `L1` ou `L2` testable).
  - **Jalon 2.2 (Auteur — `/admin` protégé & BDD/stockage gratuits)** : passage vers un stockage/BDD gratuits à publication quasi instantanée (`Piste C2`), authentification auteur unique (sans création de compte publique), tableau de bord `/admin` discret (`Piste A2`), CRUD matières/thèmes/chapitres/mots-clés, édition textes avec prévisualisation en direct (formules mathématiques) sur Desktop + ajout et édition allégée sur Mobile, statut `Brouillon / Publié`, gestion des fichiers `.apkg`/`.pdf`, rattachement d'espaces 3D existants, et adaptation du branchement de la recherche/filtres sur la source dynamique.
  - **Reporté en V3** : multi-auteurs / contributions partagées, recherche plein texte dans le corps des cours, liens externes pour fichiers très lourds (si quotas `C2` atteints), raccourci contextuel d'édition sur les pages publiques.

### Arbitrages actés — V2

| Étape | Décision tranchée | Option écartée / Risque identifié |
| :--- | :--- | :--- |
| `V2 — 1. Problème réel` | Combinaison **Piste A + Piste B** : édition protégée depuis le site + recherche globale et vues filtrées par type de ressource. | Piste C (multi-auteurs) écartée de la V2. Risque : cumul de deux chantiers à séquencer proprement sous budget `0 €`. |
| `V2 — 2. Utilisateur & contexte` | **Auteur unique** (multi-auteurs en V3) ; consultation/recherche Desktop & Mobile ; édition complète sur Desktop + ajout et édition allégée sur Mobile (**Piste 3 adaptée**). | Édition complète sur Mobile et édition strictement Desktop-only écartées. Risque : surcharger l'interface mobile si l'édition n'y reste pas allégée. |
| `V2 — 3. Fonctionnalités clés` | **Piste 3** : CRUD complet, statut `Brouillon / Publié`, prévisualisation en direct (dont formules mathématiques) sur Desktop, upload `.apkg`/`.pdf`, rattachement d'espaces 3D existants ; recherche sur **titres et mots-clés** + vues filtrées par type et matière. | Recherche plein texte dans le corps des cours et publication sans brouillon écartées. |
| `V2 — 4. Parcours utilisateur` | Auteur : **Piste A2** (accès discret `/admin`, toute la gestion dans `/admin`, zéro raccourci sur pages publiques). Lecteur : accès permanent depuis toute page, **`L1` ou `L2` à tester**. | `L3` (accueil uniquement) et `A1` (bouton Modifier contextuel) écartés. |
| `V2 — 5. Contraintes & limites` | **Piste C2** : budget strictement `0 €`, hébergement + BDD/stockage gratuits à publication quasi instantanée, zéro création de compte publique, zéro TD/évaluations, espaces 3D en code. | `C1` (publication asynchrone) et `C3` (lien externe) écartés pour le moment. Risque : quotas gratuits et mise en veille éventuelle à évaluer à l'usage. |
| `V2 — 6. Vision V2 vs V3` | **Piste V2-A** : Jalon 2.1 (Recherche & Vues filtrées) puis Jalon 2.2 (`/admin` protégé & BDD gratuite `C2`). V3 : multi-auteurs, recherche plein texte, liens externes gros fichiers, édition contextuelle. | `V2-B` (Admin d'abord) et `V2-C` (bloc unique) écartés. Risque : légère adaptation du branchement de la recherche lors du passage à la BDD en Jalon 2.2. |
