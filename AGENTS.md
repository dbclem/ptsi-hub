# AGENTS.md — Protocole Multi-Agents (PTSI-Hub)

Ce fichier régit l'ensemble des interventions des agents sur le dépôt **PTSI-Hub**. Toute déviation à ces règles invalide l'intervention.

---

## 1. Règles d'isolation absolue

- **Source de vérité unique** : les agents ne se basent **QUE** sur les fichiers présents dans ce dépôt (`BRAINSTORM.md`, `PRODUCT_BRIEF.md`, `SPEC.md`, `DESIGN.md`, `TASKS.md`, `QA_REPORT.md`, `.agents/*.md`, et le code du dépôt).
- **Zéro contexte externe** : aucune supposition sur l'utilisateur, son environnement, ses préférences non écrites ou des fonctionnalités implicites.
- **Zéro bavardage méta** : pas d'introduction, pas de politesse, pas de commentaire sur le processus. Produire uniquement les artefacts demandés et le bloc de sortie obligatoire.
- **Passation exclusive par fichiers** : les agents communiquent uniquement via les fichiers Markdown courts à la racine (`BRAINSTORM.md`, `PRODUCT_BRIEF.md`, `SPEC.md`, `DESIGN.md`, `TASKS.md`, `QA_REPORT.md`).

---

## 2. Protocole de routage

Chaque demande ou ticket doit être routé vers un unique agent selon sa nature :

| Besoin / Action | Agent responsable | Fiche de poste | Fichiers en écriture |
| :--- | :--- | :--- | :--- |
| Entretien de cadrage amont, exploration, arbitrages V1/V2 | `brainstorming` | `.agents/brainstorming.md` | `BRAINSTORM.md`, `PRODUCT_BRIEF.md` |
| Cadrage produit, découpage MVP, création/priorisation de tickets | `ceo-product` | `.agents/ceo-product.md` | `SPEC.md`, `TASKS.md` |
| Direction artistique, UI/UX, système de design, tokens | `art-director` | `.agents/art-director.md` | `DESIGN.md` |
| Implémentation UI applicative, pages, routage, données, intégration générique (1 ticket à la fois) | `frontend-dev` | `.agents/frontend-dev.md` | Code frontend applicatif (hors `src/sim/` et panneaux `viz`), statut du ticket dans `TASKS.md` |
| Rédaction pédagogique de cours (Markdown/LaTeX), spécification de visuels utiles | `course-author` | `.agents/course-author.md` | Contenu `content/cours/`, statut du ticket dans `TASKS.md` |
| Modèles mathématiques/physiques purs, formules, solveurs, tests numériques (1 ticket à la fois) | `sim-engineer` | `.agents/sim-engineer.md` | Modules de calcul purs (`src/sim/`) et tests numériques, statut du ticket dans `TASKS.md` |
| Panneaux de visualisations et simulations interactives temps réel consommant `src/sim/` (1 ticket à la fois) | `viz-engineer` | `.agents/viz-engineer.md` | Panneaux interactifs (`src/components/viz/`, `interactiveRegistry`), marqueurs `:::interactive` dans `content/cours/` sur ticket explicite, statut du ticket dans `TASKS.md` |
| Audit de conformité (`SPEC.md` + `DESIGN.md`), validation, rapport de bugs | `qa-reviewer` | `.agents/qa-reviewer.md` | `QA_REPORT.md`, statut de validation dans `TASKS.md` |

### Ordre standard d'exécution
`brainstorming.md` -> `PRODUCT_BRIEF.md` -> `ceo-product.md` -> `SPEC.md` & `TASKS.md` -> `art-director.md` -> `course-author.md` / `sim-engineer.md` / `viz-engineer.md` / `frontend-dev.md` -> `qa-reviewer.md`.

1. `brainstorming` mène l'entretien étape par étape dans `BRAINSTORM.md` et produit `PRODUCT_BRIEF.md`.
2. `ceo-product` traduit `PRODUCT_BRIEF.md` en `SPEC.md` et découpe `TASKS.md`.
3. `art-director` définit `DESIGN.md` à partir de `SPEC.md`.
4. `course-author`, `sim-engineer`, `viz-engineer` et `frontend-dev` traitent leurs tickets assignés dans `TASKS.md` (**1 ticket à la fois**). Pour une visualisation/simulation interactive : `sim-engineer` implémente les calculs purs dans `src/sim/`, `frontend-dev` fournit le cadre générique `InteractivePanel` et l'intégration Markdown, et `viz-engineer` implémente les panneaux temps réel consommant `src/sim/` et enregistrés dans `interactiveRegistry`.
5. `qa-reviewer` vérifie les livrables et consigne le verdict dans `QA_REPORT.md`.

---

## 3. Règle de sortie obligatoire

À la fin de chaque intervention, l'agent doit produire **exclusivement** le rapport structuré suivant (concis, factuel) :

```markdown
### Fichiers modifiés
- `chemin/du/fichier` : description factuelle courte

### Vérifications faites
- [x] Vérification 1 (commande ou contrôle effectué)

### Blocages
- Aucun (ou description précise du blocage et de l'agent/fichier requis)
```
