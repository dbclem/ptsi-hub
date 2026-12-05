<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { triggerAnkiDownload, type AnkiCard } from '../anki-utils'

const { frontmatter, page } = useData()

const cards = computed<AnkiCard[]>(() => {
  const raw = frontmatter.value.anki
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item): item is { q: string; a: string } =>
      Boolean(item && typeof item.q === 'string' && typeof item.a === 'string')
    )
    .map((item) => ({ q: item.q.trim(), a: item.a.trim() }))
    .filter((item) => item.q && item.a)
})

const studyOpen = ref(false)
const currentIdx = ref(0)
const revealed = ref(false)
const exported = ref(false)

watch(
  () => page.value.relativePath,
  () => {
    studyOpen.value = false
    currentIdx.value = 0
    revealed.value = false
    exported.value = false
  }
)

const currentCard = computed(() => cards.value[currentIdx.value] || null)

const deckName = computed(() => {
  const subject = typeof frontmatter.value.subjectName === 'string' ? frontmatter.value.subjectName : 'Cours'
  const title = typeof frontmatter.value.title === 'string' ? frontmatter.value.title : page.value.title || 'Chapitre'
  return `PTSI-Hub::${subject}::${title}`
})

function exportForAnki() {
  const slug = page.value.relativePath.replace(/\.md$/, '').replace(/\//g, '-')
  triggerAnkiDownload(cards.value, deckName.value, slug)
  exported.value = true
  setTimeout(() => {
    exported.value = false
  }, 2600)
}

function nextCard() {
  if (cards.value.length === 0) return
  currentIdx.value = (currentIdx.value + 1) % cards.value.length
  revealed.value = false
}

function prevCard() {
  if (cards.value.length === 0) return
  currentIdx.value = (currentIdx.value - 1 + cards.value.length) % cards.value.length
  revealed.value = false
}
</script>

<template>
  <section v-if="cards.length > 0" class="anki-box" aria-label="Cartes de révision Anki">
    <div class="anki-box-head">
      <div class="anki-box-title">
        <span class="anki-badge">Anki</span>
        <div>
          <strong>{{ cards.length }} carte{{ cards.length > 1 ? 's' : '' }} de révision</strong>
          <div class="anki-sub">Format prêt à importer dans Anki (MathJax inclus)</div>
        </div>
      </div>

      <div class="anki-box-actions">
        <button type="button" class="anki-btn subtle" @click="studyOpen = !studyOpen">
          {{ studyOpen ? 'Fermer la révision' : 'Réviser ici' }}
        </button>
        <button type="button" class="anki-btn primary" @click="exportForAnki">
          {{ exported ? 'Fichier téléchargé !' : 'Exporter pour Anki (.txt)' }}
        </button>
      </div>
    </div>

    <div v-if="studyOpen && currentCard" class="anki-study">
      <div class="anki-study-meta">
        <span>Carte {{ currentIdx + 1 }} / {{ cards.length }}</span>
        <span class="anki-hint">Clique sur la carte pour voir la réponse</span>
      </div>

      <button
        type="button"
        class="anki-flashcard"
        :class="{ revealed }"
        @click="revealed = !revealed"
      >
        <span class="anki-card-label">{{ revealed ? 'Réponse' : 'Question' }}</span>
        <span class="anki-card-text">{{ revealed ? currentCard.a : currentCard.q }}</span>
      </button>

      <div class="anki-study-nav">
        <button type="button" class="anki-btn subtle" @click="prevCard">← Précédente</button>
        <button type="button" class="anki-btn subtle" @click="revealed = !revealed">
          {{ revealed ? 'Voir la question' : 'Révéler la réponse' }}
        </button>
        <button type="button" class="anki-btn subtle" @click="nextCard">Suivante →</button>
      </div>
    </div>
  </section>
</template>
