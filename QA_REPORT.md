# QA_REPORT.md — Suivi Qualité PTSI-Hub

> **Propriétaire exclusif** : `qa-reviewer` (`.agents/qa-reviewer.md`)  
> **Verdict global MVP** : `PASS`

---

## 1. Validations de tickets

| Ticket ID | Agent implémentateur | Conformité `SPEC.md` | Conformité `DESIGN.md` | Verdict (`PASS` / `FAIL`) | Notes factuelles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T-001` | `art-director` | `OK` | `OK` | `PASS` | `DESIGN.md` est au statut `VALIDE`, zéro `_TBD_`, zéro dégradé/glassmorphism/glow, tous les écrans et composants MVP spécifiés. |
| `T-002` | `frontend-dev` | `OK` | `OK` | `PASS` | Socle Vite/React/TS statique (`0 €`), tokens CSS identiques à `DESIGN.md`, chargeur `Matière > Thème optionnel > Chapitre` validé par 5 tests unitaires, 7 fichiers statiques `.pdf`/`.apkg` présents dans `dist/downloads/`. |
| `T-003` | `frontend-dev` | `OK` | `OK` | `PASS` | Page d'accueil enrichie (grille matières `3/2/1` colonnes, cartes avec aperçu cliquable, derniers chapitres triés par `updatedAt` décroissant ouvrant directement la route chapitre), 4 tests routeur passés. |
| `T-004` | `frontend-dev` | `OK` | `OK` | `PASS` | Vue Matière avec groupement par thème et liste directe des chapitres sans thème, badges factuels des ressources présentes uniquement, ouverture directe du chapitre au clic, en-tête de tuile cliquable. |
| `T-005` | `frontend-dev` | `OK` | `OK` | `PASS` | Lecture native `Cours` / `Fiche de révision` / `Proofs of method`, rendu KaTeX inline et display (corps et titres), ouverture par défaut sur `Cours` ou 1ère ressource disponible, masquage des ressources absentes, téléchargements directs `.apkg`/`.pdf`. |
| `T-006` | `frontend-dev` | `OK` | `OK` | `PASS` | Sommaire latéral droit Desktop `260px` sticky à 3 sections stables (Sommaire du cours, Ressources du chapitre, Téléchargements), adaptation Mobile `< 1024px` avec `<details>` replié et zéro débordement horizontal. |
| `T-007` | `sim-engineer` | `OK` | `N/A` | `PASS` | Module `src/sim/cinematique3d.ts` pur (zéro dépendance DOM/UI), unités SI et domaines documentés, 6/6 tests numériques passés (invariants, différences finies `< 1e-7`, cas limites $R=0$, $\omega=0$, $v_z=0$). |
| `T-008` | `frontend-dev` | `OK` | `OK` | `PASS` | Composant `Kinematics3DViewer` conforme à `DESIGN.md` §5.7 (bandeau `#1B2028`, canvas `#14171A`, légende `#79C0FF`/`#E6EDF3`/`#3FB950`/`#F0883E`, contrôles `#F1F3F5`, unités SI `tabular-nums`), consomme `T-007` sans altérer sa logique, registre modulaire `interactiveRegistry.ts` testé (2/2). |
| `T-010` | `frontend-dev` | `OK` | `N/A` | `PASS` | Workflow `.github/workflows/ci.yml` valide (`npm ci`, `npm test`, `npm run build` sur `push: [dev]` et `pull_request: [main]`), `package-lock.json` présent. |
| `T-009` | `qa-reviewer` | `OK` | `OK` | `PASS` | Audit final MVP : 23/23 tests passés, build statique `dist/` sans erreur, zéro anti-pattern CSS (`linear-gradient`, `backdrop-filter`, `box-shadow`), zéro contenu hors-périmètre (`TD`, `DS`, `annales`, `login`, `search`, `planning`). |

---

## 2. Anomalies et bugs

| Bug ID | Ticket lié | Sévérité (`CRITIQUE` / `MAJEUR` / `MINEUR`) | Comportement observé | Comportement attendu | Statut (`OPEN` / `FIXED`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| — | — | — | Aucune anomalie ouverte. | — | — |
