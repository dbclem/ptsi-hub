<script setup>
import { withBase } from 'vitepress'
</script>

<div class="atelier-banner">
  <div class="atelier-tag">CPGE · PTSI</div>
  <h1>PTSI-Hub</h1>
  <p>
    Espace de révision en accès libre regroupant fiches synthétiques, points méthodes
    et visualisations interactives, organisés par matière et par chapitre.
  </p>
</div>

## Accès rapide aux matières

<div class="atelier-grid">
  <a :href="withBase('/maths/')" class="atelier-card">
    <span class="atelier-card-code">01 · MAT</span>
    <span class="atelier-card-title">Maths</span>
  </a>
  <a :href="withBase('/physique/')" class="atelier-card">
    <span class="atelier-card-code">02 · PHY</span>
    <span class="atelier-card-title">Physique</span>
  </a>
  <a :href="withBase('/si/')" class="atelier-card">
    <span class="atelier-card-code">03 · SII</span>
    <span class="atelier-card-title">SII</span>
  </a>
  <a :href="withBase('/info/')" class="atelier-card">
    <span class="atelier-card-code">04 · INF</span>
    <span class="atelier-card-title">Info</span>
  </a>
  <a :href="withBase('/francais-philo/')" class="atelier-card">
    <span class="atelier-card-code">05 · FRP</span>
    <span class="atelier-card-title">Français-Philo</span>
  </a>
</div>

## Repères de navigation

- **À gauche :** la barre latérale liste toutes les matières ; clique sur une matière pour déplier ses chapitres.
- **Dans chaque chapitre :** cours, points méthodes et visualisations sont intégrés directement au fil des notions.
- **Navigation rapide :** retour matière en haut de page, chapitres précédent/suivant en bas, bouton **Haut** en bas à droite et recherche (`Ctrl + K`).
