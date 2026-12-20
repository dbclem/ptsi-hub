# BRAINSTORM.md — Journal de réflexion PTSI-Hub

> **Propriétaire exclusif** : `brainstorming` (`.agents/brainstorming.md`)  
> **Statut** : `VALIDE`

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
