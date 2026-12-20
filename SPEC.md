# SPEC.md — PTSI-Hub

> **Propriétaire exclusif** : `ceo-product` (`.agents/ceo-product.md`)  
> **Source amont** : `PRODUCT_BRIEF.md` (`VALIDE`)  
> **Statut** : `VALIDE`

---

## 1. Objectif

Centraliser en un point d'ancrage unique l'ensemble des ressources d'étude PTSI produites par un auteur unique (cours, fiches de révision, *proofs of method*, paquets Anki, PDF téléchargeables, espaces visuels interactifs 3D) autour de chaque chapitre, en consultation partagée lecture seule sur ordinateur et mobile, pour un budget d'hébergement strictement nul (`0 €`).

---

## 2. MVP strict

1. **Catalogue unique et alimentation itérative** :
   - Structure hiérarchique modulable `Matière > Thème (optionnel) > Chapitre`, pilotée par des fichiers structurés versionnés dans le dépôt (aucune base de données serveur ni back-office).
   - Matières principales préconfigurées : `Maths`, `Physique`, `SI` (Sciences de l'Ingénieur), avec extensibilité libre vers les matières annexes (`Informatique`, `Français`, `Anglais`, ou toute nouvelle matière ajoutée dans le catalogue).
   - Chaque chapitre peut être créé et enrichi dans n'importe quel ordre : toutes ses ressources (`cours`, `fiche`, `proofsOfMethod`, `interactiveId`, `ankiUrl`, `pdfUrl`) sont optionnelles et aucun bloc vide ni lien cassé ne doit apparaître si une ressource est absente.

2. **Page d'accueil enrichie** :
   - Affiche la liste des matières actives du catalogue.
   - Affiche les derniers chapitres publiés ou mis à jour (triés par date de mise à jour décroissante) permettant un accès direct en un clic.

3. **Navigation par matière** :
   - Affiche l'arborescence des thèmes (si présents) et chapitres d'une matière, avec indication factuelle des ressources rattachées à chaque chapitre.
   - Cliquer sur un chapitre ouvre immédiatement son contenu (aucune page sommaire intermédiaire obligatoire).

4. **Vue Chapitre — lecture intégrée et téléchargements** :
   - Lecture web native directe du `Cours` (incluant le rendu des formules mathématiques), de la `Fiche de révision` et des `Proofs of method` rattachés au chapitre.
   - Ouverture par défaut sur le `Cours` (ou, en son absence, sur la première ressource disponible du chapitre).
   - Boutons de téléchargement direct pour le paquet **Anki** (`.apkg`) et le **PDF** du cours lorsqu'ils sont déclarés pour le chapitre.

5. **Navigation intra-chapitre différenciée Desktop / Mobile** :
   - **Desktop** : sommaire latéral fixe à droite donnant accès direct aux sections du cours et aux ressources associées du chapitre (fiche, *proofs of method*, espace visuel interactif, téléchargements).
   - **Mobile** : expérience allégée et adaptée à partir du même catalogue (priorité à la lecture et aux téléchargements, sans panneau latéral fixe ni débordement horizontal).

6. **Espace visuel interactif 3D intégré (démonstrateur V1)** :
   - Au moins un espace visuel interactif 3D en code rattaché à un chapitre de démonstration (modèle de cinématique/géométrie 3D du point : trajectoire paramétrique, vecteurs position, vitesse et accélération en unités SI).
   - Séparation stricte entre le module de calcul mathématique/physique pur (testé numériquement) et son composant de rendu/interaction 3D intégré à l'interface.

7. **Hébergement statique à coût nul (`0 €`)** :
   - L'application produit un bundle web entièrement statique, déployable sur tout hébergeur statique gratuit, sans dépendance à un serveur backend ou service payant.

---

## 3. Hors-périmètre

- **Aucun TD ni évaluation de professeurs** (exclusion stricte liée aux droits d'auteur).
- **Aucune authentification, gestion de comptes ou interface d'édition/administration web** (reporté en V2).
- **Aucune recherche globale transversale ni vues filtrées globales par type de ressource** (reporté en V2).
- **Aucun mode multi-auteurs ou contribution externe** (reporté en V2).
- **Aucune visionneuse PDF intégrée comme mode principal de lecture** (le PDF reste uniquement un téléchargement complémentaire).
- **Aucune fonctionnalité de planning, calendrier, suivi de progression ou gestionnaire de tâches**.
- **Aucun service, stockage ou hébergement payant** (budget strictement limité à `0 €`).
