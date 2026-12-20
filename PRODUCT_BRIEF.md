# PRODUCT_BRIEF.md — Fiche Produit PTSI-Hub

> **Propriétaire exclusif** : `brainstorming` (`.agents/brainstorming.md`)  
> **Destinataire de passation** : `ceo-product` (`.agents/ceo-product.md`)  
> **Statut** : `VALIDE`

---

## 1. Problème réel

- **Constats** : les ressources d'étude produites en parallèle (cours, paquets Anki, fiches de révision, *proofs of method*, espaces visuels interactifs / 3D intégrés en code, etc.) sont dispersées sans point d'ancrage unique.
- **Objectif produit** : centraliser de manière optimale et extensible l'ensemble des ressources hétérogènes **autour de chaque cours/chapitre**, afin de tout regrouper et retrouver au même endroit.
- **Exclusion explicite** : aucun TD ni évaluation de professeurs n'est publié sur le site (respect des droits d'auteur sur leurs exercices).

---

## 2. Utilisateur & contexte d'usage

- **Modèle d'usage** : **auteur unique** (création, structuration et maintenance des contenus par le créateur) avec **consultation partagée en lecture seule** pour d'autres élèves (priorité forte dès la V1, évolutif ultérieurement).
- **Supports** : accessible et utilisable sur **ordinateur** et sur **mobile**, avec une présentation adaptée/différenciée selon l'écran (sans forcer un affichage identique sur mobile) à partir d'un catalogue unique de contenus.

---

## 3. Fonctionnalités clés retenues

- **Arborescence hiérarchique modulable** : navigation **Matière > Thème (optionnel) > Chapitre** centralisant toutes les ressources rattachées à un chapitre, avec possibilité d'ajouter librement matières, thèmes, chapitres et types de ressources.
- **Lecture directe intégrée sur le site** : cours, fiches de révision, *proofs of method* et espaces visuels interactifs (y compris visualisations 3D intégrées en code) consultables directement en pages web, sans dépendre d'une visionneuse PDF comme mode principal.
- **Téléchargements complémentaires** :
  - Téléchargement direct des **paquets Anki** rattachés à chaque chapitre.
  - Option de **téléchargement en PDF** du cours.
- **Alimentation itérative** : un chapitre peut être créé et enrichi dans n'importe quel ordre (ex. cours seul puis Anki/PDF/espace 3D, ou espace 3D seul puis cours ensuite).

---

## 4. Parcours utilisateur principal

1. **Page d'accueil enrichie** : affiche la liste des matières **et** les derniers chapitres publiés/mis à jour pour un accès direct en un clic.
2. **Navigation par matière** : accès à l'arborescence des thèmes/chapitres de la matière choisie.
3. **Ouverture directe du cours** : cliquer sur un chapitre ouvre **immédiatement le cours** (pas de page sommaire intermédiaire obligatoire).
4. **Navigation intra-chapitre (Desktop)** : panneau/sommaire latéral à droite permettant de sauter directement aux sections du cours et aux ressources associées (fiche, *proofs of method*, espace visuel interactif, téléchargements Anki/PDF).
5. **Expérience mobile adaptée** : parcours simplifié et allégé à partir du même catalogue (priorité à la lecture et aux téléchargements, sans imposer les blocs latéraux ni forcer l'affichage complexe de la version ordinateur).

---

## 5. Contraintes & limites

- **Budget** : **0 € (100 % gratuit)** pour l'hébergement et tout service éventuel associé.
- **Matières** :
  - **Principales** : Maths, Physique, SI (Sciences de l'Ingénieur).
  - **Annexes / extensibles** : Informatique, Français, Anglais, et toute nouvelle matière ajoutable librement.
- **Maintenance minimale** : l'ajout et la modification d'un chapitre, d'une matière ou d'une ressource doivent rester simples, rapides et incrémentaux pendant l'année de prépa.
- **Limites identifiées** :
  - Aucune publication de contenus tiers soumis à droits (TD/évaluations de professeurs).
  - Les espaces visuels interactifs / 3D étant du code intégré au site, leur création reste distincte d'un simple ajout de texte ou de fichier.
  - Risque de divergence entre cours web intégré et PDF téléchargeable à garder sous contrôle.

---

## 6. Vision V1 vs V2

- **V1 (indispensable — Piste A)** :
  - Accueil enrichi (matières + derniers chapitres publiés/mis à jour).
  - Arborescence modulable **Matières > Thèmes > Chapitres** (Maths, Physique, SI par défaut + extensibilité vers annexes).
  - Ouverture directe d'un chapitre avec lecture intégrée sur le site (`Cours`, `Fiche de révision`, `Proofs of method`), téléchargements (`Anki`, `PDF`) et intégration d'au moins un espace visuel interactif / 3D en code.
  - Sommaire latéral droit sur ordinateur + expérience mobile adaptée/allégée à partir d'un catalogue unique.
  - Alimentation itérative et simple côté auteur via fichiers structurés dans le dépôt (zéro authentification ni back-office web en V1).
- **V2 (reporté)** :
  - Interface d'édition/administration protégée directement depuis le site (ajout/modification de matières, thèmes, chapitres, textes et fichiers avec authentification auteur).
  - Recherche globale transversale et vues filtrées par type de ressource (ex. tous les paquets Anki, tous les espaces interactifs).
  - Ouverture éventuelle à plusieurs auteurs / contributions partagées.
