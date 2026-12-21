# TASKS.md — Backlog PTSI-Hub

> **Propriétaire principal** : `ceo-product` (`.agents/ceo-product.md`)  
> **Règle d'exécution** : les tickets sont atomiques. Un agent d'implémentation ne traite qu'**un seul ticket à la fois**.

---

## Légende des statuts

- `TODO` : prêt à être pris en charge
- `IN_PROGRESS` : en cours d'exécution par l'agent assigné
- `IN_REVIEW` : implémenté, en attente de validation par `qa-reviewer`
- `DONE` : validé par `qa-reviewer` dans `QA_REPORT.md`
- `BLOCKED` : bloqué (motif documenté)

---

## Backlog

| ID | Statut | Agent assigné | Description atomique | Critère d'acceptation |
| :--- | :--- | :--- | :--- | :--- |
| `T-001` | `DONE` | `art-director` | Compléter `DESIGN.md` pour l'ensemble du MVP (palette sobre WCAG AA, typographie interface/monospace, grille, espacements, rayons, breakpoints Desktop/Mobile, composants clés : accueil enrichi, arborescence matière, page chapitre avec sommaire latéral droit Desktop, vue mobile allégée, conteneur 3D, boutons téléchargement Anki/PDF). | `DESIGN.md` est au statut `VALIDE`, ne contient aucun `_TBD_`, respecte les règles anti-design IA générique (zéro dégradé violet/bleu/cyan, zéro glassmorphism/glow), et couvre tous les écrans et composants définis dans `SPEC.md`. |
| `T-002` | `DONE` | `frontend-dev` | Initialiser le socle applicatif web statique (`0 €`), intégrer les tokens CSS de `DESIGN.md`, implémenter le schéma et le chargeur de catalogue (`Matière > Thème optionnel > Chapitre` avec ressources optionnelles) et fournir un jeu de données de démonstration (Maths, Physique, SI + 1 matière annexe, chapitres partiels et complets, fichiers statiques exemples `.apkg` et `.pdf`). | Le build statique s'exécute sans erreur, les tokens CSS correspondent exactement à `DESIGN.md`, et le chargeur de catalogue accepte sans erreur un chapitre ne contenant qu'une seule ressource ou sans thème. |
| `T-003` | `DONE` | `frontend-dev` | Implémenter la page d'accueil enrichie affichant la liste des matières du catalogue et la section des derniers chapitres publiés/mis à jour triés par date décroissante. | La page d'accueil affiche toutes les matières du catalogue et les derniers chapitres triés par `updatedAt` décroissant ; un clic sur un chapitre ouvre directement sa route chapitre ; le rendu respecte `DESIGN.md` sur Desktop et Mobile. |
| `T-004` | `DONE` | `frontend-dev` | Implémenter la vue Matière affichant l'arborescence modulable (`Thèmes` optionnels et `Chapitres`) avec indication factuelle des ressources rattachées à chaque chapitre. | La vue Matière affiche correctement les chapitres groupés par thème ainsi que les chapitres sans thème, indique uniquement les ressources présentes, et ouvre directement le chapitre au clic sans écran sommaire intermédiaire. |
| `T-005` | `DONE` | `frontend-dev` | Implémenter la vue Chapitre en lecture web native (`Cours` avec rendu de formules mathématiques, `Fiche de révision`, `Proofs of method`) et les actions de téléchargement direct (`Anki`, `PDF`). | L'ouverture d'un chapitre affiche immédiatement le `Cours` (ou la première ressource disponible s'il est absent), masque toute ressource non renseignée sans bloc vide ni lien mort, rend correctement les formules mathématiques, et déclenche le téléchargement des fichiers `.apkg` et `.pdf` lorsqu'ils existent. |
| `T-006` | `DONE` | `frontend-dev` | Implémenter le sommaire latéral droit sur Desktop (ancres vers les sections du cours et accès aux ressources du chapitre) et la présentation mobile adaptée/allégée à partir du même catalogue. | Sur Desktop, le sommaire latéral droit est affiché et navigue vers chaque section/ressource du chapitre ; sur Mobile, le panneau latéral fixe est remplacé par la navigation allégée définie dans `DESIGN.md` avec zéro débordement horizontal (`scrollWidth <= innerWidth`). |
| `T-007` | `DONE` | `sim-engineer` | Implémenter le module de calcul pur et déterministe pour l'espace visuel interactif 3D de démonstration (trajectoire paramétrique 3D, vecteurs position, vitesse et accélération en unités SI) avec tests numériques unitaires. | Le module est pur (zéro dépendance DOM/UI), documenté (unités SI, domaines de validité, cas limites), expose une interface de données typée exploitable par le frontend, et 100 % des tests numériques unitaires passent en ligne de commande. |
| `T-008` | `DONE` | `frontend-dev` | Intégrer le composant de visualisation 3D interactif dans la vue Chapitre en consommant le module de calcul de `T-007` sur le chapitre de démonstration rattaché. | Le chapitre rattaché affiche l'espace visuel 3D interactif (contrôles de vue et paramètres) dans le conteneur défini par `DESIGN.md`, utilise le module `T-007` sans en modifier la logique mathématique, et reste utilisable sans casser la mise en page sur Mobile. |
| `T-009` | `DONE` | `qa-reviewer` | Réaliser l'audit final de conformité MVP (`SPEC.md` + `DESIGN.md`), vérifier le build statique, les tests numériques, les parcours Desktop/Mobile et l'absence de tout élément hors-périmètre dans `QA_REPORT.md`. | Les tickets `T-001` à `T-008` sont `DONE`, le build statique et les tests passent, zéro anomalie `CRITIQUE` ou `MAJEUR` n'est `OPEN` dans `QA_REPORT.md`, et le verdict MVP est `PASS`. |
| `T-010` | `DONE` | `frontend-dev` | Mettre en place le workflow CI GitHub Actions (`.github/workflows/ci.yml`) exécutant `npm ci`, `npm test` et `npm run build` sur les push vers `dev` et les Pull Requests vers `main`. | Le fichier `.github/workflows/ci.yml` est valide, déclenché sur `push` (`dev`) et `pull_request` (`main`), et les commandes `npm test` et `npm run build` passent sans erreur. |
