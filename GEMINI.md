# Constitution du projet — Fiches de cours & Simulateurs

Ce document définit les règles permanentes d'architecture, de méthodologie, de qualité et de sécurité pour toutes les sessions sur ce dépôt.

---

## 1. Vision globale & Architecture

- **Stack technique :** Site statique propulsé par **VitePress**, hébergé sur **GitHub Pages**, destiné à centraliser des fiches de cours (Markdown + LaTeX), des méthodes / exercices types et des simulateurs interactifs.
- **Structure stricte :**
  - `docs/<matiere>/` : fiches de cours en Markdown réparties dans les matières `maths`, `physique`, `si`, `info`, `francais-philo`.
  - `docs/public/sims/` : simulateurs HTML/CSS/JS autonomes, intégrés dans les fiches via `<iframe>`.
  - `docs/.vitepress/config.mts` : configuration centrale (navigation, menu latéral, recherche locale, rendu LaTeX).
- **Règle de synchronisation :** Toute création, renommage ou suppression d'une fiche doit immédiatement mettre à jour la sidebar dans `docs/.vitepress/config.mts`. Ne jamais laisser de lien mort.

---

## 2. Méthode de travail obligatoire (Raisonnement avant action)

1. **Planifier :** Avant toute modification non triviale, analyser les fichiers existants impactés et présenter un plan court (fichiers créés/modifiés, risques éventuels).
2. **Implémenter proprement :** Produire un code modulaire, lisible, commenté uniquement là où la logique est non évidente. Tout le contenu visible par l'utilisateur est rédigé en **français**.
3. **Tester systématiquement :** Avant de déclarer une tâche terminée, exécuter `npm run docs:build` pour vérifier l'absence d'erreur de build, de syntaxe Markdown/LaTeX ou de lien cassé. Ne jamais livrer un code non testé.

---

## 3. Standards de qualité, stabilité et sécurité

### Simulateurs (`docs/public/sims/*.html`)
- **Autonomie :** 100 % autonomes (pas de dépendances externes fragiles ni de CDN non fiables, sauf bibliothèques reconnues avec version figée si indispensable).
- **Sécurité :**
  - Aucune injection XSS : `innerHTML` interdit sur des entrées dynamiques (utiliser `textContent`).
  - Aucun recours à `eval()` ou équivalent (`new Function`, timers sur chaînes de caractères).
  - Attribut `sandbox="allow-scripts"` obligatoire sur chaque `<iframe>` d'intégration.
- **Robustesse & UX :**
  - Gérer tous les cas limites : division par zéro, valeurs hors bornes sur les sliders/champs numériques, redimensionnement de fenêtre (`resize`).
  - Interface responsive (mobile et desktop) et lisible en mode clair comme en mode sombre.

### Git & Sécurité
- Ne jamais committer de secrets, de clés API ou `node_modules`.
- Toujours demander confirmation explicite avant un `git push` ou une suppression de dossier.
