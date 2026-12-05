<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { useData, withBase } from 'vitepress'
import { GITHUB_CONFIG } from '../site-meta'

const { Layout } = DefaultTheme
const { isDark, frontmatter, page } = useData()

declare const __PTSI_TEST_MODE__: boolean
const isTestMode = typeof __PTSI_TEST_MODE__ !== 'undefined' && __PTSI_TEST_MODE__

const sidebarCollapsed = ref(false)
const showBackToTop = ref(false)

const subjectLink = computed(() =>
  typeof frontmatter.value.subjectLink === 'string' ? frontmatter.value.subjectLink : ''
)
const subjectName = computed(() =>
  typeof frontmatter.value.subjectName === 'string' ? frontmatter.value.subjectName : ''
)
const isChapter = computed(() => Boolean(frontmatter.value.isChapter))

const reportIssueUrl = computed(() => {
  if (!GITHUB_CONFIG.owner || !GITHUB_CONFIG.repo) return ''
  const title = encodeURIComponent(`[Erreur fiche] ${page.value.title || page.value.relativePath}`)
  const fiche = encodeURIComponent(page.value.relativePath)
  return `https://github.com/${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}/issues/new?template=erreur-fiche.yml&title=${title}&fiche=${fiche}`
})

function applySidebarState(collapsed: boolean) {
  document.documentElement.classList.toggle('sidebar-collapsed', collapsed)
}

function toggleDesktopSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value
  applySidebarState(sidebarCollapsed.value)
  try {
    sessionStorage.setItem('ptsi-hub-sidebar-collapsed', String(sidebarCollapsed.value))
  } catch {
    // Stockage indisponible (mode privé strict)
  }
}

function openMobileSidebar() {
  const nativeBtn = document.querySelector<HTMLButtonElement>('.VPLocalNav button.menu')
  nativeBtn?.click()
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function handleScroll() {
  showBackToTop.value = window.scrollY > 220
}

function broadcastTheme(dark: boolean) {
  const frames = document.querySelectorAll<HTMLIFrameElement>('iframe.sim-frame')
  frames.forEach((frame) => {
    frame.contentWindow?.postMessage({ type: 'vitepress-theme', dark }, '*')
  })
}

function handleMessage(event: MessageEvent) {
  if (!event.data || typeof event.data !== 'object') return

  if (event.data.type === 'sim-ready' && event.source) {
    ;(event.source as Window).postMessage(
      { type: 'vitepress-theme', dark: isDark.value },
      '*'
    )
    return
  }

  if (event.data.type === 'sim-resize' && typeof event.data.height === 'number') {
    const clamped = Math.max(260, Math.min(3000, Math.ceil(event.data.height)))
    const frames = document.querySelectorAll<HTMLIFrameElement>('iframe.sim-frame')
    frames.forEach((frame) => {
      if (frame.contentWindow === event.source) {
        frame.style.height = `${clamped}px`
      }
    })
  }
}

watch(isDark, (dark) => {
  broadcastTheme(dark)
})

watch(
  () => page.value.relativePath,
  () => {
    setTimeout(() => broadcastTheme(isDark.value), 120)
  }
)

onMounted(() => {
  document.documentElement.classList.toggle('is-test-mode', isTestMode)
  try {
    sidebarCollapsed.value = sessionStorage.getItem('ptsi-hub-sidebar-collapsed') === 'true'
  } catch {
    sidebarCollapsed.value = false
  }
  applySidebarState(sidebarCollapsed.value)
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('message', handleMessage)
  broadcastTheme(isDark.value)
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('message', handleMessage)
})
</script>

<template>
  <Layout>
    <template v-if="isTestMode" #layout-top>
      <div class="test-mode-banner" role="status">
        MODE TEST PRIVÉ · branche <code>dev</code> (local &amp; Wi-Fi uniquement — ne modifie pas le site public)
      </div>
    </template>

    <template #nav-bar-content-before>
      <button
        type="button"
        class="mobile-menu-btn"
        aria-label="Ouvrir le menu des matières"
        @click="openMobileSidebar"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
        <span>Matières</span>
      </button>

      <button
        type="button"
        class="sidebar-toggle-btn"
        :aria-expanded="!sidebarCollapsed"
        :aria-label="sidebarCollapsed ? 'Afficher la barre latérale' : 'Masquer la barre latérale'"
        :title="sidebarCollapsed ? 'Afficher la barre latérale' : 'Masquer la barre latérale'"
        @click="toggleDesktopSidebar"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
        </svg>
        <span>{{ sidebarCollapsed ? 'Matières' : 'Masquer' }}</span>
      </button>
    </template>

    <template #sidebar-nav-after>
      <div class="sidebar-admin-footer">
        <a :href="withBase('/admin')" class="sidebar-admin-link">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Espace Admin</span>
        </a>
      </div>
    </template>

    <template #doc-before>
      <div v-if="subjectLink && subjectName" class="chapter-back-bar">
        <a :href="withBase(subjectLink)" class="chapter-back-link">
          <span aria-hidden="true">←</span>
          <span>Retour à {{ subjectName }}</span>
        </a>
      </div>
    </template>

    <template #doc-footer-before>
      <AnkiExport />
      <div v-if="isChapter && reportIssueUrl" class="chapter-feedback-bar">
        <a
          :href="reportIssueUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="chapter-report-link"
        >
          Signaler une erreur sur cette fiche
        </a>
      </div>
    </template>

    <template #layout-bottom>
      <button
        type="button"
        class="back-to-top-btn"
        :class="{ visible: showBackToTop }"
        aria-label="Revenir en haut de la page"
        title="Revenir en haut de la page"
        @click="scrollToTop"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="18 15 12 9 6 15" />
        </svg>
        <span>Haut</span>
      </button>
    </template>
  </Layout>
</template>
