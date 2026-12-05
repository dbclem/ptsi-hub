<script lang="ts">
import { reactive, ref } from 'vue'
import { GITHUB_CONFIG, SUBJECTS, type SubjectDefinition } from '../../site-meta'

type AdminTab = 'editor' | 'chapters' | 'settings'
type StatusScope = 'auth' | 'editor' | 'chapters' | 'settings'
type DeployState = 'idle' | 'running' | 'ready' | 'failed'

interface RemoteChapterFile {
  name: string
  path: string
  sha: string
  slug: string
  title: string
  order: number
  theme?: string
}

interface CachedChapterMeta {
  title: string
  order: number
  theme?: string
  ankiText?: string
  body: string
}

const STORAGE_KEY = 'ptsi-hub-admin-session'
const LOCAL_RELOAD_STATE_KEY = 'ptsi-hub-admin-local-state'
const GEM_PROMPT_STORAGE = 'ptsi-hub-gem-prompt'
const ALLOWED_SUBJECTS = new Set<string>(SUBJECTS.map((s) => s.id))

declare const __PTSI_TEST_MODE__: boolean
const isTestMode = typeof __PTSI_TEST_MODE__ !== 'undefined' && __PTSI_TEST_MODE__
const isLocalDevServer = import.meta.env.DEV
const defaultBranch = isTestMode ? 'dev' : (GITHUB_CONFIG.branch as string)

// État partagé en mémoire tant que l'onglet navigateur reste ouvert
const activeTab = ref<AdminTab>('editor')
const chapterMetaCache = new Map<string, CachedChapterMeta>()
let sessionBootstrapped = false

const auth = reactive({
  owner: GITHUB_CONFIG.owner as string,
  repo: GITHUB_CONFIG.repo as string,
  branch: defaultBranch,
  token: '',
  connected: false,
  username: '',
  isAdmin: false,
  canPush: false
})

const editor = reactive({
  subject: 'physique' as SubjectDefinition['id'],
  theme: '',
  title: '',
  slug: '',
  slugTouched: false,
  order: 1,
  orderTouched: false,
  editingPath: '',
  content: '',
  ankiText: '',
  simFilename: '',
  simHtml: ''
})

const selectedManageSubject = ref<SubjectDefinition['id']>('physique')
const remoteChapters = ref<RemoteChapterFile[]>([])
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { withBase } from 'vitepress'
import CoursePreview from './CoursePreview.vue'
import {
  GEMINI_GEM_PROMPT,
  formatAnkiCardsText,
  parseAnkiCardsText,
  parseGeminiBundle,
  triggerAnkiDownload,
  type ParsedGeminiBundle
} from '../anki-utils'

const connecting = ref(false)
const restoringSession = ref(false)
const busy = ref(false)

const statusMessage = ref('')
const statusKind = ref<'info' | 'success' | 'error'>('info')
const statusScope = ref<StatusScope>('editor')
const showDeployTracker = ref(false)
const deployState = ref<DeployState>('idle')
const deployElapsedSec = ref(0)

const contentView = ref<'preview' | 'split' | 'edit'>('preview')
const showAnkiEditor = ref(false)
const showManualPaste = ref(false)
const manualPasteText = ref('')
const isDraggingFiles = ref(false)
const copiedGemPrompt = ref(false)
const gemPromptText = ref(GEMINI_GEM_PROMPT)
const editorTextareaRef = ref<HTMLTextAreaElement | null>(null)

const loadingChapters = ref(false)
const pendingDeletePath = ref('')

let deployPollTimer: ReturnType<typeof setInterval> | null = null

function stopDeployPolling() {
  if (deployPollTimer !== null) {
    clearInterval(deployPollTimer)
    deployPollTimer = null
  }
}

function hydrateSavedSessionSync(): 'connected' | 'needs-verify' | 'none' {
  if (auth.connected) return 'connected'
  if (typeof window === 'undefined') return 'none'

  try {
    const savedPrompt = localStorage.getItem(GEM_PROMPT_STORAGE)
    if (savedPrompt && savedPrompt.trim()) {
      gemPromptText.value = savedPrompt
    }

    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<typeof auth>
      if (saved.owner) auth.owner = saved.owner
      if (saved.repo) auth.repo = saved.repo
      auth.branch = isTestMode ? 'dev' : (saved.branch || defaultBranch)

      if (saved.token) {
        auth.token = saved.token
        if (saved.username) {
          auth.username = saved.username
          auth.isAdmin = Boolean(saved.isAdmin)
          auth.canPush = Boolean(saved.canPush ?? saved.isAdmin)
          auth.connected = true
          return 'connected'
        }
        if (!isLocalDevServer) {
          return 'needs-verify'
        }
      }
    }
  } catch {
    // Stockage local indisponible
  }

  if (isLocalDevServer) {
    auth.username = auth.username || 'local-dev'
    auth.branch = 'dev'
    auth.isAdmin = true
    auth.canPush = true
    auth.connected = true
    return 'connected'
  }

  return 'none'
}

function restorePostReloadLocalState() {
  if (typeof window === 'undefined') return
  try {
    const raw = sessionStorage.getItem(LOCAL_RELOAD_STATE_KEY)
    if (!raw) return
    sessionStorage.removeItem(LOCAL_RELOAD_STATE_KEY)
    const parsed = JSON.parse(raw) as {
      tab?: AdminTab
      subject?: SubjectDefinition['id']
      message?: string
      scope?: StatusScope
    }
    if (parsed.tab) activeTab.value = parsed.tab
    if (parsed.subject && ALLOWED_SUBJECTS.has(parsed.subject)) {
      selectedManageSubject.value = parsed.subject
      editor.subject = parsed.subject
    }
    if (parsed.message) {
      statusMessage.value = parsed.message
      statusKind.value = 'success'
      statusScope.value = parsed.scope || activeTab.value
    }
  } catch {
    // Ignorer
  }
}

function savePostReloadLocalState(payload: {
  tab: AdminTab
  subject: SubjectDefinition['id']
  message: string
  scope: StatusScope
}) {
  try {
    sessionStorage.setItem(LOCAL_RELOAD_STATE_KEY, JSON.stringify(payload))
  } catch {
    // Ignorer
  }
}

const initialSessionState = hydrateSavedSessionSync()
if (initialSessionState === 'needs-verify') {
  restoringSession.value = true
}
restorePostReloadLocalState()

const repoFullName = computed(() =>
  auth.owner && auth.repo ? `${auth.owner}/${auth.repo}` : ''
)

const actionsUrl = computed(() =>
  repoFullName.value ? `https://github.com/${repoFullName.value}/actions` : ''
)

const hasEditorDraft = computed(() =>
  Boolean(
    editor.editingPath ||
      editor.title.trim() ||
      editor.content.trim() ||
      editor.ankiText.trim() ||
      editor.simHtml.trim()
  )
)

const selectedSubjectLabel = computed(
  () => SUBJECTS.find((s) => s.id === selectedManageSubject.value)?.label || selectedManageSubject.value
)

const editorAnkiCards = computed(() => parseAnkiCardsText(editor.ankiText))

const simSecurityIssues = computed(() => {
  if (!editor.simHtml.trim()) return []
  const issues: string[] = []
  if (/\beval\s*\(/.test(editor.simHtml)) {
    issues.push('Appel interdit à eval() détecté.')
  }
  if (/\bnew\s+Function\b/.test(editor.simHtml)) {
    issues.push('Appel interdit à new Function détecté.')
  }
  return issues
})

const simSecurityWarnings = computed(() => {
  if (!editor.simHtml.trim()) return []
  const warnings: string[] = []
  if (/\.innerHTML\b/.test(editor.simHtml)) {
    warnings.push('Ce fichier HTML utilise innerHTML (isolé dans un iframe sandbox="allow-scripts").')
  }
  return warnings
})

function setStatus(
  message: string,
  kind: 'info' | 'success' | 'error' = 'info',
  scope: StatusScope = activeTab.value,
  withDeploy = false
) {
  statusMessage.value = message
  statusKind.value = kind
  statusScope.value = scope
  showDeployTracker.value = withDeploy
  if (!withDeploy) {
    stopDeployPolling()
    deployState.value = 'idle'
  }
}

function clearStatus() {
  statusMessage.value = ''
  showDeployTracker.value = false
  stopDeployPolling()
  deployState.value = 'idle'
}

function saveGemPrompt() {
  try {
    localStorage.setItem(GEM_PROMPT_STORAGE, gemPromptText.value)
  } catch {
    // Ignorer
  }
}

function resetGemPrompt() {
  gemPromptText.value = GEMINI_GEM_PROMPT
  saveGemPrompt()
  setStatus('Prompt Gem réinitialisé par défaut.', 'info', 'settings')
}

async function copyGemPrompt() {
  try {
    await navigator.clipboard.writeText(gemPromptText.value.trim() || GEMINI_GEM_PROMPT)
    copiedGemPrompt.value = true
    setTimeout(() => {
      copiedGemPrompt.value = false
    }, 2200)
  } catch {
    setStatus('Copie automatique refusée — ouvre « Profil & Gem » pour copier le prompt.', 'info')
  }
}

async function importFromClipboard() {
  try {
    const clip = await navigator.clipboard.readText()
    if (!clip || !clip.trim()) {
      showManualPaste.value = true
      setStatus('Presse-papiers vide — copie d’abord la réponse de ton Gem Gemini Pro.', 'info', 'editor')
      return
    }
    importRawGeminiText(clip)
  } catch {
    showManualPaste.value = true
    setStatus('Autorise le presse-papiers ou colle ta réponse dans la zone ci-dessous.', 'info', 'editor')
  }
}

function importRawGeminiText(raw: string) {
  const cleaned = raw.trim()
  if (!cleaned) {
    setStatus('Colle d’abord la réponse de Gemini Pro.', 'error', 'editor')
    return
  }

  const bundle = parseGeminiBundle(cleaned)
  if (!bundle.courseMarkdown && !bundle.ankiCards.length) {
    // Fallback : Markdown simple sans balises === COURS ===
    const parsed = parseMarkdownInput(cleaned)
    applyGeminiBundle({
      title: parsed.title,
      theme: parsed.theme,
      order: parsed.order,
      courseMarkdown: parsed.body,
      ankiCards: parsed.ankiText ? parseAnkiCardsText(parsed.ankiText) : []
    })
  } else {
    applyGeminiBundle(bundle)
  }

  manualPasteText.value = ''
  showManualPaste.value = false
}

function applyGeminiBundle(bundle: ParsedGeminiBundle) {
  if (bundle.subject && ALLOWED_SUBJECTS.has(bundle.subject)) {
    editor.subject = bundle.subject as SubjectDefinition['id']
  }
  if (bundle.theme !== undefined) {
    editor.theme = bundle.theme
  }
  if (bundle.title) {
    editor.title = bundle.title
    if (!editor.editingPath) {
      editor.slug = slugify(bundle.title)
      editor.slugTouched = false
    }
  }
  if (bundle.order) {
    editor.order = bundle.order
    editor.orderTouched = true
  }
  if (bundle.courseMarkdown && bundle.courseMarkdown.trim()) {
    editor.content = bundle.courseMarkdown
  }
  if (bundle.ankiCards.length > 0) {
    editor.ankiText = formatAnkiCardsText(bundle.ankiCards)
  }
  if (bundle.simHtml && bundle.simHtml.trim()) {
    editor.simHtml = bundle.simHtml
    const simBase = slugify((bundle.simFilename || editor.slug || editor.title || 'simulateur').replace(/\.html?$/i, ''))
    editor.simFilename = `${simBase || 'simulateur'}.html`
    if (!/<iframe\b/i.test(editor.content)) {
      insertSimIframeIntoMarkdown()
    }
  }

  activeTab.value = 'editor'
  contentView.value = 'preview'
  showAnkiEditor.value = false
  setStatus(
    `Cours importé (${bundle.ankiCards.length} carte${bundle.ankiCards.length > 1 ? 's' : ''} Anki). Vérifie l’aperçu puis clique sur Publier !`,
    'success',
    'editor',
    false
  )
}

function exportEditorAnki() {
  if (editorAnkiCards.value.length === 0) return
  const subjectLabel = SUBJECTS.find((s) => s.id === editor.subject)?.label || editor.subject
  const title = editor.title.trim() || 'Chapitre'
  triggerAnkiDownload(editorAnkiCards.value, `PTSI-Hub::${subjectLabel}::${title}`, editor.slug || title)
}

function applyToolbarFormat(
  kind: 'h2' | 'h3' | 'bold' | 'italic' | 'list' | 'table' | 'math' | 'mathBlock' | 'tip' | 'warning'
) {
  const el = editorTextareaRef.value
  const text = editor.content
  const start = el ? el.selectionStart : text.length
  const end = el ? el.selectionEnd : text.length
  const selected = text.slice(start, end)

  let replacement = ''
  let cursorOffset = 0

  switch (kind) {
    case 'h2':
      replacement = `\n## ${selected || 'Titre de section'}\n`
      cursorOffset = replacement.length
      break
    case 'h3':
      replacement = `\n### ${selected || 'Sous-titre'}\n`
      cursorOffset = replacement.length
      break
    case 'bold':
      replacement = `**${selected || 'texte en gras'}**`
      cursorOffset = selected ? replacement.length : 2
      break
    case 'italic':
      replacement = `*${selected || 'texte en italique'}*`
      cursorOffset = selected ? replacement.length : 1
      break
    case 'list':
      replacement = selected
        ? selected
            .split('\n')
            .map((l) => (l.trim() ? `- ${l}` : l))
            .join('\n')
        : '\n- Point 1\n- Point 2\n'
      cursorOffset = replacement.length
      break
    case 'table':
      replacement =
        '\n| Grandeur | Formule | Unité |\n| --- | --- | --- |\n| Exemple | $x = y$ | SI |\n'
      cursorOffset = replacement.length
      break
    case 'math':
      replacement = `$${selected || '\\omega_0 = \\sqrt{k/m}'}$`
      cursorOffset = selected ? replacement.length : 1
      break
    case 'mathBlock':
      replacement = `\n$$\n${selected || 'E = mc^2'}\n$$\n`
      cursorOffset = replacement.length
      break
    case 'tip':
      replacement = `\n::: tip Point méthode\n${selected || 'Explique ici la démarche clé en exercice.'}\n:::\n`
      cursorOffset = replacement.length
      break
    case 'warning':
      replacement = `\n::: warning Piège classique\n${selected || 'Signale ici l’erreur fréquente en DS.'}\n:::\n`
      cursorOffset = replacement.length
      break
  }

  editor.content = text.slice(0, start) + replacement + text.slice(end)
  requestAnimationFrame(() => {
    if (!el) return
    el.focus()
    const pos = start + cursorOffset
    el.setSelectionRange(pos, pos)
  })
}

function reloadSiteWithFreshData() {
  const url = new URL(window.location.href)
  url.searchParams.set('sync', Date.now().toString(36))
  window.location.replace(url.toString())
}

function startDeployPolling() {
  stopDeployPolling()
  if (isLocalDevServer || auth.branch !== 'main' || !auth.owner || !auth.repo) {
    deployState.value = 'idle'
    return
  }

  deployState.value = 'running'
  deployElapsedSec.value = 0
  const startedAt = Date.now()

  deployPollTimer = setInterval(async () => {
    deployElapsedSec.value = Math.round((Date.now() - startedAt) / 1000)
    if (deployElapsedSec.value < 4) return
    if (deployElapsedSec.value > 180) {
      stopDeployPolling()
      return
    }

    try {
      const data = await githubApi<{
        workflow_runs?: Array<{ status: string; conclusion: string | null; created_at: string }>
      }>(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/actions/workflows/deploy.yml/runs?per_page=1`
      )
      const latest = data.workflow_runs?.[0]
      if (!latest) return

      const runCreatedMs = Date.parse(latest.created_at)
      if (Number.isFinite(runCreatedMs) && runCreatedMs < startedAt - 30000) return

      if (latest.status === 'completed') {
        stopDeployPolling()
        deployState.value = latest.conclusion === 'success' ? 'ready' : 'failed'
      } else {
        deployState.value = 'running'
      }
    } catch {
      // Silencieux
    }
  }, 5000)
}

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

function humanizeSlug(slug: string): string {
  return slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ')
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

function decodeUtf8Base64(b64: string): string {
  const clean = b64.replace(/\s+/g, '')
  const binary = atob(clean)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

function parseMarkdownInput(raw: string): {
  title?: string
  theme?: string
  order?: number
  ankiText?: string
  body: string
} {
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!fmMatch) {
    const h1 = raw.match(/^#\s+(.+)$/m)
    return {
      title: h1 ? h1[1].trim() : undefined,
      body: raw.trim()
    }
  }

  const fm = fmMatch[1]
  const body = raw.slice(fmMatch[0].length).trim()
  const titleMatch = fm.match(/^title:\s*(.+)$/m)
  const themeMatch = fm.match(/^theme:\s*(.+)$/m)
  const orderMatch = fm.match(/^order:\s*(\d+)/m)

  const ankiCards: Array<{ q: string; a: string }> = []
  const ankiBlock = fm.match(/^anki:\s*\r?\n([\s\S]*)$/m)
  if (ankiBlock) {
    const pairRe = /-\s+q:\s*(.+)\r?\n\s+a:\s*(.+)/g
    for (const m of ankiBlock[1].matchAll(pairRe)) {
      try {
        const q = JSON.parse(m[1].trim())
        const a = JSON.parse(m[2].trim())
        if (typeof q === 'string' && typeof a === 'string') {
          ankiCards.push({ q, a })
        }
      } catch {
        const q = m[1].trim().replace(/^['"]|['"]$/g, '')
        const a = m[2].trim().replace(/^['"]|['"]$/g, '')
        if (q && a) ankiCards.push({ q, a })
      }
    }
  }

  return {
    title: titleMatch ? titleMatch[1].trim().replace(/^['"]|['"]$/g, '') : undefined,
    theme: themeMatch ? themeMatch[1].trim().replace(/^['"]|['"]$/g, '') : undefined,
    order: orderMatch ? Number.parseInt(orderMatch[1], 10) : undefined,
    ankiText: ankiCards.length > 0 ? formatAnkiCardsText(ankiCards) : '',
    body
  }
}

function buildFinalMarkdown(): string {
  const safeTitle = JSON.stringify(editor.title.trim())
  const safeOrder = Number.isFinite(editor.order) && editor.order > 0 ? Math.floor(editor.order) : 1
  const parsed = parseMarkdownInput(editor.content)
  const body = parsed.body.startsWith('#') || parsed.body.startsWith('<script')
    ? parsed.body
    : `# ${editor.title.trim()}\n\n${parsed.body}`

  const fmLines = [`title: ${safeTitle}`]
  if (editor.theme.trim()) {
    fmLines.push(`theme: ${JSON.stringify(editor.theme.trim())}`)
  }
  fmLines.push(`order: ${safeOrder}`)

  const cards = parseAnkiCardsText(editor.ankiText)
  if (cards.length > 0) {
    fmLines.push('anki:')
    for (const card of cards) {
      fmLines.push(`  - q: ${JSON.stringify(card.q)}`)
      fmLines.push(`    a: ${JSON.stringify(card.a)}`)
    }
  }

  return `---\n${fmLines.join('\n')}\n---\n\n${body}\n`
}

function saveSession() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        owner: auth.owner.trim(),
        repo: auth.repo.trim(),
        branch: auth.branch.trim() || 'main',
        token: auth.token.trim(),
        username: auth.username,
        isAdmin: auth.isAdmin,
        canPush: auth.canPush
      })
    )
  } catch {
    // Stockage local indisponible
  }
}

function clearSession(reason = 'Session déconnectée et jeton effacé de cet appareil.', kind: 'info' | 'error' = 'info') {
  stopDeployPolling()
  auth.token = ''
  sessionBootstrapped = false
  restoringSession.value = false

  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignorer
  }

  if (isLocalDevServer) {
    auth.username = 'local-dev'
    auth.isAdmin = true
    auth.canPush = true
    auth.connected = true
    setStatus('Jeton GitHub effacé. En mode dev local, l’édition directe du dossier docs/ reste active.', 'info', 'settings')
    return
  }

  auth.connected = false
  auth.username = ''
  auth.isAdmin = false
  auth.canPush = false
  remoteChapters.value = []
  activeTab.value = 'editor'
  setStatus(reason, kind, 'auth')
}

async function localAdminApi<T>(queryOrInit: string | Record<string, unknown>): Promise<T> {
  const endpoint = withBase('/__ptsi_local_admin')
  const response = typeof queryOrInit === 'string'
    ? await fetch(`${endpoint}${queryOrInit}`, { cache: 'no-store' })
    : await fetch(endpoint, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryOrInit)
      })

  const data = (await response.json()) as T & { error?: string }
  if (!response.ok) {
    throw new Error(data.error || `Erreur locale HTTP ${response.status}`)
  }
  return data
}

async function githubApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(options.body ? { 'Content-Type': 'application/json' } : {})
  }
  if (auth.token.trim()) {
    headers.Authorization = `Bearer ${auth.token.trim()}`
  }

  const response = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    cache: 'no-store',
    headers: {
      ...headers,
      ...((options.headers as Record<string, string>) || {})
    }
  })

  if (!response.ok) {
    if (response.status === 401 && auth.connected && !isLocalDevServer) {
      clearSession('Ton jeton d’accès GitHub a expiré ou a été révoqué. Reconnecte-toi.', 'error')
      throw new Error('Jeton GitHub expiré ou invalide')
    }
    let detail = `Erreur HTTP ${response.status}`
    try {
      const errJson = (await response.json()) as { message?: string }
      if (errJson.message) detail = errJson.message
    } catch {
      // Réponse non JSON
    }
    throw new Error(detail)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

async function suggestNextOrderForSubject(subjectId: SubjectDefinition['id']) {
  if (!auth.connected || editor.editingPath || editor.orderTouched) return

  if (isLocalDevServer) {
    try {
      const res = await localAdminApi<{ chapters: RemoteChapterFile[] }>(
        `?subject=${encodeURIComponent(subjectId)}`
      )
      if (!editor.editingPath && !editor.orderTouched) {
        editor.order = res.chapters.length + 1
      }
    } catch {
      // Ignorer
    }
    return
  }

  try {
    const items = await githubApi<Array<{ name: string; type: string }>>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/docs/${subjectId}?ref=${encodeURIComponent(auth.branch)}`
    )
    const count = items.filter(
      (item) => item.type === 'file' && item.name.endsWith('.md') && item.name.toLowerCase() !== 'index.md'
    ).length
    if (!editor.editingPath && !editor.orderTouched) {
      editor.order = count + 1
    }
  } catch {
    // Ignorer
  }
}

watch(
  () => editor.subject,
  (newSubject) => {
    void suggestNextOrderForSubject(newSubject)
  }
)

async function connect() {
  const owner = auth.owner.trim()
  const repo = auth.repo.trim()
  const token = auth.token.trim()
  if (!owner || !repo || !token) {
    setStatus('Renseigne le propriétaire GitHub, le nom du dépôt et ton jeton d’accès.', 'error', 'auth')
    return
  }

  connecting.value = true
  setStatus('Vérification de la connexion GitHub…', 'info', 'auth')

  try {
    const [user, repoInfo] = await Promise.all([
      githubApi<{ login: string }>('/user'),
      githubApi<{ default_branch: string; permissions?: { admin?: boolean; push?: boolean } }>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      )
    ])

    auth.owner = owner
    auth.repo = repo
    auth.branch = isTestMode ? 'dev' : (auth.branch.trim() || repoInfo.default_branch || 'main')
    auth.username = user.login
    auth.isAdmin = Boolean(repoInfo.permissions?.admin)
    auth.canPush = Boolean(repoInfo.permissions?.admin || repoInfo.permissions?.push)
    auth.connected = true
    sessionBootstrapped = true
    saveSession()
    clearStatus()

    await Promise.all([
      loadChapters(),
      suggestNextOrderForSubject(editor.subject)
    ])
  } catch (err) {
    if (!isLocalDevServer) {
      auth.connected = false
    }
    setStatus(`Connexion impossible : ${(err as Error).message}`, 'error', 'auth')
  } finally {
    connecting.value = false
    restoringSession.value = false
  }
}

function switchTab(tab: AdminTab) {
  activeTab.value = tab
  if (tab === 'chapters') {
    void loadChapters()
  }
}

function selectManageSubject(subjectId: SubjectDefinition['id']) {
  if (selectedManageSubject.value === subjectId && remoteChapters.value.length > 0) return
  selectedManageSubject.value = subjectId
  void loadChapters()
}

function onTitleInput() {
  if (!editor.slugTouched) {
    editor.slug = slugify(editor.title)
  }
}

function onOrderInput() {
  editor.orderTouched = true
}

function isAnkiOnlyText(raw: string): boolean {
  const t = raw.trim()
  if (/^#separator:/im.test(t) || /^#deck:/im.test(t)) return true
  if (/^===\s*(METADATA|COURS|ANKI)\s*===/im.test(t)) return false
  if (/^#{1,3}\s+/m.test(t)) return false
  const cards = parseAnkiCardsText(t)
  return cards.length >= 2
}

async function importDroppedFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList)
  if (files.length === 0) return

  // Traiter d'abord les fichiers de cours (.md/.txt), puis Anki (.csv), puis les vues 3D (.html)
  // afin qu'un .md importé en même temps qu'un .html n'écrase jamais l'<iframe> inséré.
  const priority = (file: File) => {
    const lower = file.name.toLowerCase()
    if (lower.endsWith('.md')) return 0
    if (lower.endsWith('.txt')) return 1
    if (lower.endsWith('.csv')) return 2
    if (lower.endsWith('.html') || lower.endsWith('.htm')) return 3
    return 4
  }
  const orderedFiles = [...files].sort((a, b) => priority(a) - priority(b))

  const importedLabels: string[] = []

  for (const file of orderedFiles) {
    const lower = file.name.toLowerCase()
    const text = await file.text()

    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const cleanBase = slugify(file.name.replace(/\.html?$/i, '')) || editor.slug || 'vue-3d'
      editor.simFilename = `${cleanBase}.html`
      editor.simHtml = text
      if (!editor.title.trim()) {
        const titleMatch = text.match(/<title[^>]*>([^<]+)<\/title>/i)
        editor.title = titleMatch ? titleMatch[1].trim() : humanizeSlug(cleanBase)
        if (!editor.slugTouched) editor.slug = slugify(editor.title)
      }
      if (!/<iframe\b/i.test(editor.content)) {
        insertSimIframeIntoMarkdown()
      } else {
        // Met à jour la source du simulateur si un <iframe> était déjà présent
        editor.content = editor.content.replace(
          /withBase\(['"]\/sims\/[^'"]+['"]\)/,
          `withBase('/sims/${editor.simFilename}')`
        )
      }
      importedLabels.push(`vue 3D « ${file.name} »`)
    } else if (lower.endsWith('.csv') || (lower.endsWith('.txt') && isAnkiOnlyText(text))) {
      const cards = parseAnkiCardsText(text)
      if (cards.length > 0) {
        editor.ankiText = formatAnkiCardsText(cards)
        importedLabels.push(`${cards.length} carte(s) Anki (« ${file.name} »)`)
      } else {
        importRawGeminiText(text)
        importedLabels.push(`« ${file.name} »`)
      }
    } else if (lower.endsWith('.md') || lower.endsWith('.txt')) {
      if (/^===\s*(METADATA|MÉTADONNÉES|COURS|ANKI|SIMULATEUR)\s*===/im.test(text)) {
        importRawGeminiText(text)
      } else {
        const parsed = parseMarkdownInput(text)
        const fileBaseSlug = slugify(file.name.replace(/\.(?:md|txt)$/i, ''))
        if (parsed.title && !editor.title.trim()) {
          editor.title = parsed.title
        } else if (!editor.title.trim()) {
          editor.title = humanizeSlug(fileBaseSlug)
        }
        if (parsed.theme) editor.theme = parsed.theme
        if (parsed.order) {
          editor.order = parsed.order
          editor.orderTouched = true
        }
        if (parsed.ankiText) editor.ankiText = parsed.ankiText
        if (!editor.slug.trim()) {
          editor.slug = fileBaseSlug || slugify(editor.title)
        }
        editor.content = parsed.body
      }
      importedLabels.push(`cours « ${file.name} »`)
    }
  }

  if (importedLabels.length > 0) {
    contentView.value = 'preview'
    setStatus(`Importé : ${importedLabels.join(' + ')}. Vérifie l’aperçu puis clique sur Publier !`, 'success', 'editor', false)
  } else {
    setStatus('Format non reconnu. Formats acceptés : .md (cours) et .html (vue 3D).', 'error', 'editor')
  }
}

async function handleUniversalFileInput(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files && input.files.length > 0) {
    await importDroppedFiles(input.files)
  }
  input.value = ''
}

function onDropFiles(event: DragEvent) {
  isDraggingFiles.value = false
  if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
    void importDroppedFiles(event.dataTransfer.files)
  }
}

async function handleMarkdownFileImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const text = await file.text()
  const parsed = parseMarkdownInput(text)
  const fileBaseSlug = slugify(file.name.replace(/\.md$/i, ''))

  if (parsed.title && !editor.title.trim()) {
    editor.title = parsed.title
  } else if (!editor.title.trim()) {
    editor.title = file.name.replace(/\.md$/i, '')
  }
  if (parsed.theme) editor.theme = parsed.theme
  if (parsed.order) {
    editor.order = parsed.order
    editor.orderTouched = true
  }
  if (parsed.ankiText) editor.ankiText = parsed.ankiText
  if (!editor.slug.trim()) {
    editor.slug = fileBaseSlug || slugify(editor.title)
  }

  editor.content = parsed.body
  contentView.value = 'preview'
  setStatus(`Fichier « ${file.name} » importé.`, 'info', 'editor')
  input.value = ''
}

async function handleSimFileImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const text = await file.text()
  const cleanBase = slugify(file.name.replace(/\.html?$/i, '')) || editor.slug || 'simulateur'
  editor.simFilename = `${cleanBase}.html`
  editor.simHtml = text
  setStatus(`Simulateur « ${file.name} » chargé.`, 'info', 'editor')
  input.value = ''
}

function insertSimIframeIntoMarkdown() {
  const simName = slugify(editor.simFilename.replace(/\.html?$/i, '')) || editor.slug || 'simulateur'
  editor.simFilename = `${simName}.html`

  const scriptOpen = '<' + 'script setup>'
  const scriptClose = '</' + 'script>'
  const scriptImport = `${scriptOpen}\nimport { withBase } from 'vitepress'\n${scriptClose}\n\n`
  const hasWithBase = /import\s*\{[^}]*withBase[^}]*\}\s*from\s*['"]vitepress['"]/.test(editor.content)

  const titleLabel = (editor.title.trim() || 'Simulateur interactif').replace(/"/g, '&quot;')
  const iframeSnippet = [
    '',
    '## Visualisation interactive',
    '',
    '<iframe',
    `  :src="withBase('/sims/${editor.simFilename}')"`,
    `  title="${titleLabel}"`,
    '  sandbox="allow-scripts"',
    '  loading="lazy"',
    '  class="sim-frame"',
    '></iframe>',
    ''
  ].join('\n')

  editor.content = (hasWithBase ? '' : scriptImport) + (editor.content.trimEnd() ? editor.content.trimEnd() + '\n' : '') + iframeSnippet
}

async function getExistingFileSha(filePath: string, branch: string): Promise<string | undefined> {
  try {
    const res = await githubApi<{ sha: string }>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${filePath}?ref=${encodeURIComponent(branch)}`
    )
    return res.sha
  } catch {
    return undefined
  }
}

async function upsertFileOnBranch(filePath: string, content: string, message: string, branch: string) {
  const sha = await getExistingFileSha(filePath, branch)
  await githubApi(
    `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${filePath}`,
    {
      method: 'PUT',
      body: JSON.stringify({
        message,
        content: encodeUtf8Base64(content),
        branch,
        ...(sha ? { sha } : {})
      })
    }
  )
}

async function commitFilesAtomically(
  files: Array<{ path: string; content: string }>,
  message: string,
  branch: string
) {
  const repoPath = `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}`

  // 1. Dernier commit de la branche
  const refData = await githubApi<{ object: { sha: string } }>(
    `${repoPath}/git/ref/heads/${encodeURIComponent(branch)}`
  )
  const latestCommitSha = refData.object.sha

  // 2. Arbre Git du dernier commit
  const commitData = await githubApi<{ tree: { sha: string } }>(
    `${repoPath}/git/commits/${latestCommitSha}`
  )

  // 3. Nouvel arbre contenant tous les fichiers (cours + vue 3D) en une seule fois
  const newTree = await githubApi<{ sha: string }>(`${repoPath}/git/trees`, {
    method: 'POST',
    body: JSON.stringify({
      base_tree: commitData.tree.sha,
      tree: files.map((file) => ({
        path: file.path,
        mode: '100644',
        type: 'blob',
        content: file.content
      }))
    })
  })

  // 4. Commit unique regroupant tous les fichiers
  const newCommit = await githubApi<{ sha: string }>(`${repoPath}/git/commits`, {
    method: 'POST',
    body: JSON.stringify({
      message,
      tree: newTree.sha,
      parents: [latestCommitSha]
    })
  })

  // 5. Avance la branche sur ce commit unique
  await githubApi(`${repoPath}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      sha: newCommit.sha
    })
  })
}

async function publishChapter() {
  if (!auth.connected) {
    setStatus('Connecte-toi d’abord avec ton jeton GitHub.', 'error', 'editor')
    return
  }
  if (!ALLOWED_SUBJECTS.has(editor.subject)) {
    setStatus('Matière non autorisée.', 'error', 'editor')
    return
  }

  const title = editor.title.trim()
  const slug = slugify(editor.slug || title)
  if (!title || !slug) {
    setStatus('Indique un titre de chapitre valide.', 'error', 'editor')
    return
  }
  if (!editor.content.trim()) {
    setStatus('Le contenu du chapitre est vide.', 'error', 'editor')
    return
  }
  if (simSecurityIssues.value.length > 0) {
    setStatus(`Simulateur bloqué : ${simSecurityIssues.value.join(' ')}`, 'error', 'editor')
    return
  }

  const mdPath = `docs/${editor.subject}/${slug}.md`
  const finalMd = buildFinalMarkdown()

  let simPath = ''
  if (editor.simHtml.trim()) {
    const simSlug = slugify(editor.simFilename.replace(/\.html?$/i, '')) || slug
    editor.simFilename = `${simSlug}.html`
    simPath = `docs/public/sims/${editor.simFilename}`
  }

  busy.value = true

  if (isLocalDevServer) {
    try {
      const successMsg = `Chapitre « ${title} » publié en local ! Menu latéral et matière synchronisés.`
      savePostReloadLocalState({
        tab: 'editor',
        subject: editor.subject,
        message: successMsg,
        scope: 'editor'
      })

      await localAdminApi({
        action: 'upsert',
        subject: editor.subject,
        slug,
        markdown: finalMd,
        simFilename: editor.simFilename,
        simHtml: editor.simHtml
      })

      selectedManageSubject.value = editor.subject
      editor.editingPath = mdPath
      editor.slug = slug
      editor.slugTouched = true
      setStatus(successMsg, 'success', 'editor', false)
      await loadChapters()
    } catch (err) {
      sessionStorage.removeItem(LOCAL_RELOAD_STATE_KEY)
      setStatus(`Échec de l’écriture locale : ${(err as Error).message}`, 'error', 'editor')
    } finally {
      busy.value = false
    }
    return
  }

  if (!auth.canPush) {
    busy.value = false
    setStatus('Ton jeton GitHub n’a pas les droits d’écriture (Contents: Read and write) sur ce dépôt.', 'error', 'editor')
    return
  }

  try {
    setStatus(`Envoi de « ${title} » vers GitHub (${auth.branch})…`, 'info', 'editor')

    if (simPath) {
      await commitFilesAtomically(
        [
          { path: mdPath, content: finalMd },
          { path: simPath, content: editor.simHtml }
        ],
        `docs(${editor.subject}): ${title} (+ vue 3D)`,
        auth.branch
      )
    } else {
      await upsertFileOnBranch(mdPath, finalMd, `docs(${editor.subject}): ${title}`, auth.branch)
    }

    selectedManageSubject.value = editor.subject
    editor.editingPath = mdPath
    editor.slug = slug
    editor.slugTouched = true

    setStatus(
      simPath
        ? `Chapitre « ${title} » et sa vue 3D publiés en 1 commit sur GitHub (${auth.branch}) !`
        : `Chapitre « ${title} » publié sur GitHub (${auth.branch}) !`,
      'success',
      'editor',
      true
    )
    startDeployPolling()
    void loadChapters()
  } catch (err) {
    setStatus(`Échec de l’opération : ${(err as Error).message}`, 'error', 'editor')
  } finally {
    busy.value = false
  }
}

async function fetchChapterMeta(item: { name: string; path: string; sha: string }): Promise<CachedChapterMeta> {
  const cached = chapterMetaCache.get(item.sha)
  if (cached) return cached

  const slug = item.name.replace(/\.md$/, '')
  try {
    const data = await githubApi<{ content: string }>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${item.path}?ref=${encodeURIComponent(auth.branch)}`
    )
    const decoded = decodeUtf8Base64(data.content)
    const parsed = parseMarkdownInput(decoded)
    const meta: CachedChapterMeta = {
      title: parsed.title || humanizeSlug(slug),
      order: parsed.order ?? 999,
      theme: parsed.theme || '',
      ankiText: parsed.ankiText || '',
      body: parsed.body
    }
    chapterMetaCache.set(item.sha, meta)
    return meta
  } catch {
    return {
      title: humanizeSlug(slug),
      order: 999,
      body: ''
    }
  }
}

async function loadChapters() {
  if (!auth.connected) return
  loadingChapters.value = true
  pendingDeletePath.value = ''

  if (isLocalDevServer) {
    try {
      const data = await localAdminApi<{
        chapters: Array<RemoteChapterFile & { body: string }>
      }>(`?subject=${encodeURIComponent(selectedManageSubject.value)}`)

      for (const ch of data.chapters) {
        chapterMetaCache.set(ch.sha, {
          title: ch.title,
          order: ch.order,
          theme: ch.theme || '',
          body: ch.body
        })
      }

      remoteChapters.value = data.chapters.map(({ body: _b, ...rest }) => rest)
    } catch (err) {
      remoteChapters.value = []
      setStatus(`Impossible de lire les chapitres locaux : ${(err as Error).message}`, 'error', 'chapters')
    } finally {
      loadingChapters.value = false
    }
    return
  }

  try {
    const items = await githubApi<Array<{ name: string; path: string; sha: string; type: string }>>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/docs/${selectedManageSubject.value}?ref=${encodeURIComponent(auth.branch)}`
    )
    const mdItems = items.filter(
      (item) => item.type === 'file' && item.name.endsWith('.md') && item.name.toLowerCase() !== 'index.md'
    )

    const enriched = await Promise.all(
      mdItems.map(async (item) => {
        const slug = item.name.replace(/\.md$/, '')
        const meta = await fetchChapterMeta(item)
        return {
          name: item.name,
          path: item.path,
          sha: item.sha,
          slug,
          title: meta.title,
          order: meta.order,
          theme: meta.theme || ''
        }
      })
    )

    enriched.sort((a, b) => {
      if ((a.theme || '') !== (b.theme || '')) return (a.theme || '').localeCompare(b.theme || '', 'fr')
      if (a.order !== b.order) return a.order - b.order
      return a.title.localeCompare(b.title, 'fr')
    })

    remoteChapters.value = enriched
  } catch (err) {
    remoteChapters.value = []
    setStatus(`Impossible de lister les chapitres : ${(err as Error).message}`, 'error', 'chapters')
  } finally {
    loadingChapters.value = false
  }
}

async function editRemoteChapter(file: RemoteChapterFile) {
  busy.value = true
  try {
    const cached = chapterMetaCache.get(file.sha)
    let body = cached?.body
    let title = file.title
    let theme = file.theme || cached?.theme || ''
    let order = file.order === 999 ? 1 : file.order
    let ankiText = cached?.ankiText || ''

    if (body === undefined && !isLocalDevServer) {
      const data = await githubApi<{ content: string }>(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${file.path}?ref=${encodeURIComponent(auth.branch)}`
      )
      const decoded = decodeUtf8Base64(data.content)
      const parsed = parseMarkdownInput(decoded)
      title = parsed.title || file.title
      theme = parsed.theme || ''
      order = parsed.order || 1
      ankiText = parsed.ankiText || ''
      body = parsed.body
    }

    editor.subject = selectedManageSubject.value
    editor.theme = theme
    editor.title = title
    editor.slug = file.slug
    editor.slugTouched = true
    editor.order = order
    editor.orderTouched = true
    editor.editingPath = file.path
    editor.content = body || ''
    editor.ankiText = ankiText
    editor.simFilename = ''
    editor.simHtml = ''

    clearStatus()
    contentView.value = 'preview'
    activeTab.value = 'editor'
  } catch (err) {
    setStatus(`Erreur de chargement : ${(err as Error).message}`, 'error', 'chapters')
  } finally {
    busy.value = false
  }
}

async function confirmDeleteChapter(file: RemoteChapterFile) {
  if (!auth.canPush) {
    setStatus('Ton jeton GitHub n’a pas les droits de suppression sur ce dépôt.', 'error', 'chapters')
    return
  }

  busy.value = true

  if (isLocalDevServer) {
    try {
      const msg = `Chapitre « ${file.title} » supprimé ! Menu latéral et matière mis à jour.`
      savePostReloadLocalState({
        tab: 'chapters',
        subject: selectedManageSubject.value,
        message: msg,
        scope: 'chapters'
      })

      await localAdminApi({
        action: 'delete',
        subject: selectedManageSubject.value,
        slug: file.slug
      })

      pendingDeletePath.value = ''
      if (editor.editingPath === file.path) {
        resetEditor(true)
      }
      setStatus(msg, 'success', 'chapters', false)
      await loadChapters()
    } catch (err) {
      sessionStorage.removeItem(LOCAL_RELOAD_STATE_KEY)
      setStatus(`Suppression locale impossible : ${(err as Error).message}`, 'error', 'chapters')
    } finally {
      busy.value = false
    }
    return
  }

  try {
    await githubApi(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${file.path}`,
      {
        method: 'DELETE',
        body: JSON.stringify({
          message: `docs(${selectedManageSubject.value}): suppression ${file.slug}`,
          sha: file.sha,
          branch: auth.branch
        })
      }
    )
    pendingDeletePath.value = ''
    if (editor.editingPath === file.path) {
      resetEditor(true)
    }
    setStatus(`Chapitre « ${file.title} » supprimé sur GitHub.`, 'success', 'chapters', true)
    startDeployPolling()
    await loadChapters()
  } catch (err) {
    setStatus(`Suppression impossible : ${(err as Error).message}`, 'error', 'chapters')
  } finally {
    busy.value = false
  }
}

function resetEditor(silent = false) {
  editor.theme = ''
  editor.title = ''
  editor.slug = ''
  editor.slugTouched = false
  editor.orderTouched = false
  editor.editingPath = ''
  editor.content = ''
  editor.ankiText = ''
  editor.simFilename = ''
  editor.simHtml = ''
  void suggestNextOrderForSubject(editor.subject)
  if (!silent) {
    clearStatus()
  }
}

onMounted(() => {
  if (initialSessionState === 'needs-verify') {
    void connect()
    return
  }

  if (auth.connected && !sessionBootstrapped) {
    sessionBootstrapped = true
    void Promise.all([
      loadChapters(),
      suggestNextOrderForSubject(editor.subject)
    ])
  }
})

onUnmounted(() => {
  stopDeployPolling()
})
</script>

<template>
  <div class="admin-shell">
    <!-- Barre supérieure compacte -->
    <header class="admin-topbar">
      <div class="admin-topbar-title">
        <span class="admin-kicker">
          PTSI-Hub · {{ isLocalDevServer ? 'Mode local instantané (dev)' : 'En ligne' }}
        </span>
        <h1>Administration</h1>
      </div>

      <button
        v-if="auth.connected"
        type="button"
        class="admin-profile-chip"
        :class="{ active: activeTab === 'settings' }"
        title="Profil, prompt Gem et déconnexion"
        @click="switchTab('settings')"
      >
        <span class="admin-profile-dot" :data-admin="auth.isAdmin" aria-hidden="true" />
        <span class="admin-profile-name">@{{ auth.username }}</span>
        <span class="admin-profile-role">{{ isLocalDevServer ? 'Local (dev)' : 'En ligne' }}</span>
      </button>
    </header>

    <!-- Restauration silencieuse -->
    <section v-if="restoringSession" class="admin-card">
      <p class="admin-muted" style="margin: 0">Ouverture de ta session enregistrée…</p>
    </section>

    <!-- Écran de connexion -->
    <section v-else-if="!auth.connected" class="admin-card">
      <h2>Connexion à l’espace d’administration</h2>
      <p class="admin-muted">
        Ton jeton d’accès GitHub reste enregistré uniquement sur cet appareil et n’est jamais partagé.
      </p>

      <form class="admin-form" @submit.prevent="connect">
        <div class="admin-row-2">
          <label class="admin-field">
            <span>Propriétaire GitHub</span>
            <input v-model="auth.owner" type="text" placeholder="ex. dbclem" autocomplete="username" required />
          </label>
          <label class="admin-field">
            <span>Nom du dépôt</span>
            <input v-model="auth.repo" type="text" placeholder="ex. ptsi-hub" required />
          </label>
        </div>

        <div class="admin-row-2">
          <label class="admin-field">
            <span>Branche cible</span>
            <input v-model="auth.branch" type="text" placeholder="main" :readonly="isTestMode" />
          </label>
          <label class="admin-field">
            <span>Jeton d’accès GitHub (Fine-grained Token)</span>
            <input
              v-model="auth.token"
              type="password"
              placeholder="github_pat_..."
              autocomplete="current-password"
              required
            />
          </label>
        </div>

        <div class="admin-actions">
          <button type="submit" class="admin-btn primary" :disabled="connecting">
            {{ connecting ? 'Connexion…' : 'Se connecter' }}
          </button>
        </div>

        <div v-if="statusMessage && statusScope === 'auth'" class="admin-alert" :data-kind="statusKind" role="status">
          <span>{{ statusMessage }}</span>
        </div>
      </form>
    </section>

    <!-- Interface connectée : 3 onglets nets -->
    <template v-else>
      <nav class="admin-tabs" role="tablist" aria-label="Sections d'administration">
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'editor' }"
          :aria-selected="activeTab === 'editor'"
          @click="switchTab('editor')"
        >
          {{ editor.editingPath ? 'Modifier le chapitre' : '+ Ajouter cours / 3D' }}
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'chapters' }"
          :aria-selected="activeTab === 'chapters'"
          @click="switchTab('chapters')"
        >
          Chapitres existants
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'settings' }"
          :aria-selected="activeTab === 'settings'"
          @click="switchTab('settings')"
        >
          Profil &amp; Gem
        </button>
      </nav>

      <!-- Onglet 1 : Import express 1 clic depuis Gemini Pro → Aperçu → Publication -->
      <section v-if="activeTab === 'editor'" class="admin-card">
        <div class="admin-card-head">
          <div>
            <h2>{{ editor.editingPath ? 'Modifier un chapitre' : 'Ajouter un cours et/ou une vue 3D' }}</h2>
            <p v-if="editor.editingPath" class="admin-edit-indicator">
              Fichier : <code>{{ editor.editingPath }}</code>
            </p>
          </div>
          <button
            v-if="hasEditorDraft"
            type="button"
            class="admin-btn subtle small"
            @click="resetEditor()"
          >
            {{ editor.editingPath ? 'Quitter la modification' : 'Nouveau / Vider' }}
          </button>
        </div>

        <div class="admin-form">
          <!-- Zone Glisser-Déposer principale (.md + .html) -->
          <div
            v-if="!editor.editingPath"
            class="admin-dropzone"
            :class="{ dragging: isDraggingFiles }"
            @dragover.prevent="isDraggingFiles = true"
            @dragleave.prevent="isDraggingFiles = false"
            @drop.prevent="onDropFiles"
          >
            <div class="admin-dropzone-text">
              <strong>Glisse-dépose ton cours (.md) et/ou ta vue 3D (.html) ici</strong>
              <span>Tu peux déposer les deux en même temps, ou un seul fichier.</span>
            </div>

            <div class="admin-express-main">
              <label class="admin-btn primary admin-express-btn" style="cursor: pointer">
                <input
                  type="file"
                  multiple
                  accept=".md,.txt,.csv,.html,.htm,text/markdown,text/plain,text/html"
                  style="display: none"
                  @change="handleUniversalFileInput"
                />
                <span>Choisir des fichiers (.md / .html)</span>
              </label>
              <button
                type="button"
                class="admin-btn subtle small"
                @click="importFromClipboard"
              >
                Coller depuis Gemini
              </button>
              <button
                type="button"
                class="admin-btn subtle small"
                @click="showManualPaste = !showManualPaste"
              >
                {{ showManualPaste ? 'Fermer la zone' : 'Coller manuellement' }}
              </button>
            </div>
          </div>

          <!-- Indicateur clair lorsqu'une vue 3D HTML est attachée -->
          <div v-if="editor.simHtml.trim()" class="admin-alert" data-kind="info" role="status">
            <div class="admin-alert-body">
              <strong>Vue 3D prête : <code>/sims/{{ editor.simFilename || 'vue-3d.html' }}</code></strong>
              <span v-for="warn in simSecurityWarnings" :key="warn" class="admin-deploy-note">{{ warn }}</span>
            </div>
            <button
              type="button"
              class="admin-btn danger-outline small"
              @click="editor.simHtml = ''; editor.simFilename = ''"
            >
              Retirer la 3D
            </button>
          </div>

          <!-- Zone collage manuel (uniquement si ouverte) -->
          <div v-if="showManualPaste && !editor.editingPath" class="admin-subcard">
            <label class="admin-field">
              <span>Colle ici la réponse de ton Gem Gemini Pro</span>
              <textarea
                v-model="manualPasteText"
                rows="6"
                placeholder="Colle ici le bloc === METADATA === / === COURS === / === ANKI ===…"
              />
            </label>
            <div class="admin-actions">
              <button
                type="button"
                class="admin-btn primary small"
                :disabled="!manualPasteText.trim()"
                @click="importRawGeminiText(manualPasteText)"
              >
                Importer &amp; prévisualiser ↓
              </button>
            </div>
          </div>

          <!-- Métadonnées compactes (auto-remplies par Gemini Pro) -->
          <div class="admin-row-meta">
            <label class="admin-field">
              <span>Matière</span>
              <select v-model="editor.subject" :disabled="Boolean(editor.editingPath)">
                <option v-for="subject in SUBJECTS" :key="subject.id" :value="subject.id">
                  {{ subject.label }}
                </option>
              </select>
            </label>

            <label class="admin-field">
              <span>N° du chapitre <small class="admin-hint">(position)</small></span>
              <input
                v-model.number="editor.order"
                type="number"
                min="1"
                max="999"
                @input="onOrderInput"
              />
            </label>
          </div>

          <div class="admin-row-2">
            <label class="admin-field">
              <span>Thème <small class="admin-hint">(optionnel)</small></span>
              <input v-model="editor.theme" type="text" placeholder="ex. Thème 1 — Électricité" />
            </label>

            <label class="admin-field">
              <span>Titre du chapitre</span>
              <input
                v-model="editor.title"
                type="text"
                placeholder="ex. Oscillations libres RLC"
                @input="onTitleInput"
              />
            </label>
          </div>

          <!-- Contenu du cours : Aperçu / Côte à côte / Texte + barre d'outils Docs -->
          <div class="admin-subcard">
            <div class="admin-card-head">
              <h3>Aperçu &amp; retouche du cours</h3>
              <div class="admin-view-switch" role="group" aria-label="Affichage du cours">
                <button
                  type="button"
                  class="admin-view-btn"
                  :class="{ active: contentView === 'preview' }"
                  @click="contentView = 'preview'"
                >
                  Aperçu
                </button>
                <button
                  type="button"
                  class="admin-view-btn"
                  :class="{ active: contentView === 'split' }"
                  @click="contentView = 'split'"
                >
                  Côte à côte
                </button>
                <button
                  type="button"
                  class="admin-view-btn"
                  :class="{ active: contentView === 'edit' }"
                  @click="contentView = 'edit'"
                >
                  Texte
                </button>
              </div>
            </div>

            <div v-if="contentView !== 'preview'" class="admin-toolbar" role="toolbar" aria-label="Mise en forme">
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('h2')">H2</button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('h3')">H3</button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('bold')"><strong>G</strong></button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('italic')"><em>I</em></button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('list')">• Liste</button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('table')">Tableau</button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('math')">∑ Formule</button>
              <button type="button" class="admin-tool-btn" @click="applyToolbarFormat('mathBlock')">∑∑ Bloc</button>
              <button type="button" class="admin-tool-btn accent" @click="applyToolbarFormat('tip')">Point méthode</button>
              <button type="button" class="admin-tool-btn warn" @click="applyToolbarFormat('warning')">Piège</button>
            </div>

            <div :class="{ 'admin-split-editor': contentView === 'split' }">
              <textarea
                v-if="contentView !== 'preview'"
                ref="editorTextareaRef"
                v-model="editor.content"
                class="admin-editor-textarea"
                rows="14"
                placeholder="Clique sur « Coller depuis Gemini Pro » ci-dessus ou rédige ton cours ici…"
              />

              <CoursePreview
                v-if="contentView !== 'edit'"
                :markdown="editor.content"
                :title="editor.title"
                :theme="editor.theme"
                :sim-html="editor.simHtml"
              />
            </div>
          </div>

          <!-- Cartes Anki (replié si vide) -->
          <details class="admin-details" :open="editorAnkiCards.length > 0">
            <summary>Cartes Anki ({{ editorAnkiCards.length }} · optionnel)</summary>
            <div class="admin-details-body">
              <div class="admin-row-actions">
                <button
                  v-if="editorAnkiCards.length > 0"
                  type="button"
                  class="admin-btn primary small"
                  @click="exportEditorAnki"
                >
                  Exporter pour Anki (.txt)
                </button>
                <button
                  type="button"
                  class="admin-btn subtle small"
                  @click="showAnkiEditor = !showAnkiEditor"
                >
                  {{ showAnkiEditor ? 'Voir l’aperçu' : 'Modifier les cartes' }}
                </button>
              </div>

              <template v-if="!showAnkiEditor">
                <p v-if="editorAnkiCards.length === 0" class="admin-muted" style="margin: 0">
                  Aucune carte Anki attachée.
                </p>
                <div v-else class="admin-anki-preview-list">
                  <div v-for="(card, ci) in editorAnkiCards.slice(0, 4)" :key="ci" class="admin-anki-preview-item">
                    <div><strong>Recto :</strong> {{ card.q }}</div>
                    <div class="admin-anki-verso"><strong>Verso :</strong> {{ card.a }}</div>
                  </div>
                  <p v-if="editorAnkiCards.length > 4" class="admin-hint" style="margin: 2px 0 0">
                    + {{ editorAnkiCards.length - 4 }} autres cartes prêtes pour l’export Anki.
                  </p>
                </div>
              </template>

              <label v-else class="admin-field">
                <span>Format <code>Q: ...</code> / <code>R: ...</code></span>
                <textarea
                  v-model="editor.ankiText"
                  rows="6"
                  placeholder="Q: Pulsation propre d'un circuit LC ?&#10;R: $\omega_0 = \frac{1}{\sqrt{LC}}$"
                />
              </label>
            </div>
          </details>

          <!-- Simulateur HTML autonome (replié) -->
          <details class="admin-details">
            <summary>Ajouter un simulateur HTML autonome (optionnel)</summary>
            <div class="admin-details-body">
              <div class="admin-row-2 admin-row-bottom-aligned">
                <label class="admin-field">
                  <span>Nom du fichier dans /sims/</span>
                  <input v-model="editor.simFilename" type="text" placeholder="ex. oscillateur.html" />
                </label>
                <div class="admin-row-actions">
                  <label class="admin-file-btn small">
                    <input type="file" accept=".html,text/html" @change="handleSimFileImport" />
                    <span>Importer .html</span>
                  </label>
                  <button
                    type="button"
                    class="admin-btn subtle small"
                    :disabled="!editor.simFilename && !editor.slug"
                    @click="insertSimIframeIntoMarkdown"
                  >
                    Insérer dans le cours
                  </button>
                </div>
              </div>
              <label class="admin-field">
                <span>Code HTML autonome</span>
                <textarea v-model="editor.simHtml" rows="4" placeholder="Code HTML autonome…" />
              </label>
            </div>
          </details>

          <!-- Pied de publication + suivi du déploiement tout en bas -->
          <div class="admin-publish-footer">
            <div v-if="simSecurityIssues.length > 0" class="admin-alert" data-kind="error" role="status">
              <div class="admin-alert-body">
                <strong>Publication bloquée par la sécurité du simulateur :</strong>
                <span v-for="issue in simSecurityIssues" :key="issue" class="admin-deploy-note">• {{ issue }}</span>
              </div>
              <button
                type="button"
                class="admin-btn danger-outline small"
                @click="editor.simHtml = ''; editor.simFilename = ''"
              >
                Retirer le simulateur
              </button>
            </div>

            <div class="admin-actions">
              <button
                type="button"
                class="admin-btn primary admin-publish-btn"
                :disabled="busy || simSecurityIssues.length > 0"
                @click="publishChapter"
              >
                {{
                  busy
                    ? 'Publication en cours…'
                    : isLocalDevServer
                      ? editor.editingPath
                        ? 'Enregistrer en local (instantané)'
                        : 'Publier en local (instantané)'
                      : editor.editingPath
                        ? 'Enregistrer les modifications'
                        : 'Publier sur le site'
                }}
              </button>
            </div>

            <div
              v-if="statusMessage && statusScope === 'editor'"
              class="admin-alert"
              :data-kind="statusKind"
              role="status"
            >
              <div class="admin-alert-body">
                <strong>{{ statusMessage }}</strong>
                <p v-if="showDeployTracker && deployState === 'running'" class="admin-deploy-note">
                  Mise en ligne GitHub Pages en cours ({{ deployElapsedSec }}s)… (~45 s avant apparition sur le site).
                </p>
                <p v-else-if="showDeployTracker && deployState === 'ready'" class="admin-deploy-note">
                  Déploiement terminé ! Actualise la page pour voir le nouveau chapitre dans le menu.
                </p>
                <p v-else-if="showDeployTracker && deployState === 'failed'" class="admin-deploy-note">
                  Le build GitHub Actions a rencontré un problème — vérifie le détail sur GitHub.
                </p>
              </div>
              <div class="admin-row-actions">
                <button
                  v-if="showDeployTracker && deployState === 'ready'"
                  type="button"
                  class="admin-btn primary small"
                  @click="reloadSiteWithFreshData"
                >
                  Actualiser le site maintenant
                </button>
                <a
                  v-if="showDeployTracker && actionsUrl"
                  :href="actionsUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="admin-btn subtle small"
                >
                  GitHub Actions →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Onglet 2 : Chapitres existants -->
      <section v-if="activeTab === 'chapters'" class="admin-card">
        <div class="admin-card-head">
          <h2>Chapitres existants · {{ selectedSubjectLabel }}</h2>
          <button type="button" class="admin-btn subtle small" :disabled="loadingChapters" @click="loadChapters">
            {{ loadingChapters ? 'Actualisation…' : 'Actualiser' }}
          </button>
        </div>

        <div class="admin-subject-pills" role="group" aria-label="Choisir une matière">
          <button
            v-for="subject in SUBJECTS"
            :key="subject.id"
            type="button"
            class="admin-subject-pill"
            :class="{ active: selectedManageSubject === subject.id }"
            @click="selectManageSubject(subject.id)"
          >
            {{ subject.label }}
          </button>
        </div>

        <div
          v-if="statusMessage && statusScope === 'chapters'"
          class="admin-alert admin-alert-spaced"
          :data-kind="statusKind"
          role="status"
        >
          <div class="admin-alert-body">
            <strong>{{ statusMessage }}</strong>
            <p v-if="showDeployTracker && deployState === 'running'" class="admin-deploy-note">
              Mise à jour en ligne en cours ({{ deployElapsedSec }}s)…
            </p>
            <p v-else-if="showDeployTracker && deployState === 'ready'" class="admin-deploy-note">
              Déploiement terminé ! Actualise la page pour rafraîchir le menu.
            </p>
          </div>
          <div class="admin-row-actions">
            <button
              v-if="showDeployTracker && deployState === 'ready'"
              type="button"
              class="admin-btn primary small"
              @click="reloadSiteWithFreshData"
            >
              Actualiser le site maintenant
            </button>
            <a
              v-if="showDeployTracker && actionsUrl"
              :href="actionsUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="admin-btn subtle small"
            >
              GitHub Actions →
            </a>
          </div>
        </div>

        <p v-if="loadingChapters" class="admin-muted">Chargement des chapitres…</p>
        <p v-else-if="remoteChapters.length === 0" class="admin-muted">
          Aucun chapitre publié dans cette matière pour le moment.
        </p>

        <div v-else class="admin-list">
          <div v-for="(file, idx) in remoteChapters" :key="file.path" class="admin-list-row">
            <div class="admin-chapter-main">
              <span class="admin-chapter-num">
                Chap. {{ String(file.order === 999 ? idx + 1 : file.order).padStart(2, '0') }}
              </span>
              <div class="admin-chapter-texts">
                <strong>{{ file.title }}</strong>
                <div class="admin-mono">
                  <template v-if="file.theme">{{ file.theme }} · </template>{{ file.name }}
                </div>
              </div>
            </div>
            <div class="admin-row-actions">
              <button type="button" class="admin-btn subtle small" :disabled="busy" @click="editRemoteChapter(file)">
                Modifier
              </button>
              <template v-if="auth.canPush">
                <button
                  v-if="pendingDeletePath !== file.path"
                  type="button"
                  class="admin-btn danger-outline small"
                  :disabled="busy"
                  @click="pendingDeletePath = file.path"
                >
                  Supprimer
                </button>
                <button
                  v-else
                  type="button"
                  class="admin-btn danger small"
                  :disabled="busy"
                  @click="confirmDeleteChapter(file)"
                >
                  Confirmer ?
                </button>
              </template>
            </div>
          </div>
        </div>
      </section>

      <!-- Onglet 3 : Profil & Prompt pour ton Gem Gemini Pro -->
      <section v-if="activeTab === 'settings'" class="admin-card">
        <h2>Profil &amp; Gem Gemini Pro</h2>

        <div
          v-if="statusMessage && statusScope === 'settings'"
          class="admin-alert admin-alert-spaced"
          :data-kind="statusKind"
          role="status"
        >
          <span>{{ statusMessage }}</span>
        </div>

        <div class="admin-profile-card">
          <div class="admin-profile-grid">
            <div class="admin-profile-item">
              <span class="admin-profile-label">Mode actif</span>
              <strong>
                {{ isLocalDevServer ? 'Développement local (synchro directe docs/)' : 'Production GitHub Pages' }}
              </strong>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Compte</span>
              <strong>@{{ auth.username }}</strong>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Accès dépôt</span>
              <span class="admin-pill" :data-admin="auth.canPush">
                {{ auth.canPush ? 'Publication directe activée' : 'Lecture seule' }}
              </span>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Dépôt &amp; branche</span>
              <span><strong>{{ repoFullName }}</strong> (<code>{{ auth.branch }}</code>)</span>
            </div>
          </div>
        </div>

        <!-- Prompt prêt à copier pour le Gem dans l'appli Gemini Pro -->
        <div class="admin-subcard" style="margin-bottom: 14px">
          <div class="admin-card-head">
            <h3>Prompt de ton Gem « PTSI-Hub » (Google AI Pro)</h3>
            <div class="admin-row-actions">
              <button type="button" class="admin-btn primary small" @click="copyGemPrompt">
                {{ copiedGemPrompt ? 'Copié !' : 'Copier le prompt' }}
              </button>
              <button type="button" class="admin-btn subtle small" @click="resetGemPrompt">
                Réinitialiser
              </button>
            </div>
          </div>
          <p class="admin-muted" style="margin: 0">
            Crée un <strong>Gem</strong> dans ton appli <strong>Gemini Pro</strong> avec ces instructions (tu peux les personnaliser ci-dessous).
            Ensuite, à chaque cours généré, clique <strong>Copier</strong> dans Gemini puis <strong>« Coller depuis Gemini Pro (1 clic) »</strong> ici !
          </p>
          <textarea
            v-model="gemPromptText"
            class="admin-editor-textarea"
            rows="10"
            @change="saveGemPrompt"
          />
        </div>

        <div class="admin-actions admin-profile-actions">
          <a
            v-if="actionsUrl"
            :href="actionsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="admin-btn subtle"
          >
            Historique des déploiements (GitHub Actions) →
          </a>
          <button
            v-if="auth.token || !isLocalDevServer"
            type="button"
            class="admin-btn danger-outline"
            @click="clearSession()"
          >
            Se déconnecter de cet appareil
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
