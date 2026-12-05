<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

interface ChapterItem {
  text: string
  link: string
  slug: string
  order: number
  theme?: string
}

interface ThemeGroup {
  name: string
  order: number
  items: ChapterItem[]
}

const { frontmatter } = useData()

const themes = computed<ThemeGroup[]>(() => {
  const raw = frontmatter.value.themes
  return Array.isArray(raw) ? raw : []
})

const chapters = computed<ChapterItem[]>(() => {
  const raw = frontmatter.value.chapters
  return Array.isArray(raw) ? raw : []
})
</script>

<template>
  <div v-if="themes.length > 0" class="theme-groups">
    <section v-for="group in themes" :key="group.name" class="theme-group">
      <h3 class="theme-group-title">{{ group.name }}</h3>
      <div class="chapter-list">
        <a
          v-for="(chapter, idx) in group.items"
          :key="chapter.link"
          :href="withBase(chapter.link)"
          class="chapter-list-item"
        >
          <span class="chapter-list-num">{{ String(idx + 1).padStart(2, '0') }}</span>
          <span class="chapter-list-title">{{ chapter.text }}</span>
          <span class="chapter-list-arrow" aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  </div>

  <div v-else-if="chapters.length > 0" class="chapter-list">
    <a
      v-for="(chapter, idx) in chapters"
      :key="chapter.link"
      :href="withBase(chapter.link)"
      class="chapter-list-item"
    >
      <span class="chapter-list-num">{{ String(idx + 1).padStart(2, '0') }}</span>
      <span class="chapter-list-title">{{ chapter.text }}</span>
      <span class="chapter-list-arrow" aria-hidden="true">→</span>
    </a>
  </div>

  <p v-else class="chapter-list-empty">
    Aucun chapitre publié dans cette matière pour le moment.
  </p>
</template>
