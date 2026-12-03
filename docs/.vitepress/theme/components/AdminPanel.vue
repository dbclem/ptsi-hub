<script lang="ts">
import { reactive, ref } from 'vue'
import { GITHUB_CONFIG, SUBJECTS, type SubjectDefinition } from '../../site-meta'

type AdminTab = 'editor' | 'chapters' | 'reviews' | 'settings'
type StatusScope = 'auth' | 'editor' | 'chapters' | 'reviews' | 'settings'
type DeployState = 'idle' | 'running' | 'ready' | 'failed'

interface RemoteChapterFile {
  name: string
  path: string
  sha: string
  slug: string
  title: string
  order: number
}

interface CachedChapterMeta {
  title: string
  order: number
  body: string
}

interface PullRequestItem {
  number: number
  title: string
  html_url: string
  created_at: string
  user: { login: string }
  head: { ref: string }
}

const STORAGE_KEY = 'ptsi-hub-admin-session'
const LOCAL_RELOAD_STATE_KEY = 'ptsi-hub-admin-local-state'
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
  title: '',
  slug: '',
  slugTouched: false,
  order: 1,
  orderTouched: false,
  editingPath: '',
  content: '',
  simFilename: '',
  simHtml: '',
  publishMode: 'direct' as 'direct' | 'pr'
})

const selectedManageSubject = ref<SubjectDefinition['id']>('physique')
const remoteChapters = ref<RemoteChapterFile[]>([])
const openPrs = ref<PullRequestItem[]>([])
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { withBase } from 'vitepress'

const connecting = ref(false)
const restoringSession = ref(false)
const busy = ref(false)

const statusMessage = ref('')
const statusKind = ref<'info' | 'success' | 'error'>('info')
const statusScope = ref<StatusScope>('editor')
const showDeployTracker = ref(false)
const deployState = ref<DeployState>('idle')
const deployElapsedSec = ref(0)

const loadingChapters = ref(false)
const pendingDeletePath = ref('')
const loadingPrs = ref(false)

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
          editor.publishMode = auth.isAdmin ? 'direct' : 'pr'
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

  // En serveur de dev local (npm run test:dev), accès direct immédiat aux fichiers locaux docs/
  if (isLocalDevServer) {
    auth.username = auth.username || 'local-dev'
    auth.branch = 'dev'
    auth.isAdmin = true
    auth.canPush = true
    auth.connected = true
    editor.publishMode = 'direct'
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
      editor.simHtml.trim() ||
      editor.simFilename.trim()
  )
)

const selectedSubjectLabel = computed(
  () => SUBJECTS.find((s) => s.id === selectedManageSubject.value)?.label || selectedManageSubject.value
)

const simSecurityIssues = computed(() => {
  if (!editor.simHtml.trim()) return []
  const issues: string[] = []
  if (/\beval\s*\(/.test(editor.simHtml)) {
    issues.push('Appel interdit à eval() détecté.')
  }
  if (/\bnew\s+Function\b/.test(editor.simHtml)) {
    issues.push('Appel interdit à new Function détecté.')
  }
  if (/\.innerHTML\b/.test(editor.simHtml)) {
    issues.push('Utilisation interdite de innerHTML détectée (utiliser textContent).')
  }
  return issues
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

    // Laisse 4 secondes à GitHub pour enregistrer le nouveau workflow run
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
      // S'assure qu'on regarde bien le déploiement déclenché récemment (tolérance d'horloge 30s)
      if (Number.isFinite(runCreatedMs) && runCreatedMs < startedAt - 30000) {
        return
      }

      if (latest.status === 'completed') {
        stopDeployPolling()
        deployState.value = latest.conclusion === 'success' ? 'ready' : 'failed'
      } else {
        deployState.value = 'running'
      }
    } catch {
      // Silencieux en cas d'erreur réseau ponctuelle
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

function parseMarkdownInput(raw: string): { title?: string; order?: number; body: string } {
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
  const orderMatch = fm.match(/^order:\s*(\d+)/m)

  return {
    title: titleMatch ? titleMatch[1].trim().replace(/^['"]|['"]$/g, '') : undefined,
    order: orderMatch ? Number.parseInt(orderMatch[1], 10) : undefined,
    body
  }
}

function buildFinalMarkdown(): string {
  const safeTitle = editor.title.trim().replace(/"/g, '\\"')
  const safeOrder = Number.isFinite(editor.order) && editor.order > 0 ? Math.floor(editor.order) : 1
  const parsed = parseMarkdownInput(editor.content)
  const body = parsed.body.startsWith('#') || parsed.body.startsWith('<script')
    ? parsed.body
    : `# ${editor.title.trim()}\n\n${parsed.body}`

  return `---\ntitle: "${safeTitle}"\norder: ${safeOrder}\n---\n\n${body}\n`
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
  openPrs.value = []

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
    // Garder la valeur courante en cas d'erreur réseau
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
    editor.publishMode = auth.isAdmin ? 'direct' : 'pr'
    saveSession()
    clearStatus()

    await Promise.all([
      loadChapters(),
      loadPullRequests(),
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
  } else if (tab === 'reviews' && auth.token) {
    void loadPullRequests()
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

function onSlugInput() {
  editor.slugTouched = true
  editor.slug = slugify(editor.slug)
}

function onOrderInput() {
  editor.orderTouched = true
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

  if (parsed.order) {
    editor.order = parsed.order
    editor.orderTouched = true
  }

  if (!editor.slug.trim()) {
    editor.slug = fileBaseSlug || slugify(editor.title)
  }

  editor.content = parsed.body
  setStatus(`Fichier « ${file.name} » importé dans l’éditeur.`, 'info', 'editor')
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

  editor.content = (hasWithBase ? '' : scriptImport) + editor.content.trimEnd() + '\n' + iframeSnippet
  setStatus(`Bloc iframe sécurisé inséré pour /sims/${editor.simFilename}.`, 'info', 'editor')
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
    setStatus('Le contenu Markdown du chapitre est vide.', 'error', 'editor')
    return
  }

  if (simSecurityIssues.value.length > 0) {
    setStatus(`Simulateur bloqué pour raison de sécurité : ${simSecurityIssues.value.join(' ')}`, 'error', 'editor')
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

  // Mode dev local : écriture directe sur le disque + rafraîchissement instantané du menu et de la matière
  if (isLocalDevServer) {
    try {
      const successMsg = `Chapitre « ${title} » enregistré en local ! Menu latéral et page matière synchronisés.`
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

  const useDirect = auth.isAdmin && editor.publishMode === 'direct'

  try {
    if (useDirect) {
      setStatus(`Envoi du chapitre « ${title} » vers GitHub (${auth.branch})…`, 'info', 'editor')
      await upsertFileOnBranch(mdPath, finalMd, `docs(${editor.subject}): ${title}`, auth.branch)
      if (simPath) {
        await upsertFileOnBranch(simPath, editor.simHtml, `feat(sims): ${editor.simFilename}`, auth.branch)
      }

      selectedManageSubject.value = editor.subject
      editor.editingPath = mdPath
      editor.slug = slug
      editor.slugTouched = true

      setStatus(
        `Chapitre « ${title} » publié sur GitHub (${auth.branch}) !`,
        'success',
        'editor',
        true
      )
      startDeployPolling()
      void loadChapters()
    } else {
      setStatus('Création d’une proposition pour validation administrateur…', 'info', 'editor')
      const baseRef = await githubApi<{ object: { sha: string } }>(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/git/ref/heads/${encodeURIComponent(auth.branch)}`
      )
      const branchName = `contrib/${editor.subject}-${slug}-${Date.now().toString(36)}`
      await githubApi(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/git/refs`,
        {
          method: 'POST',
          body: JSON.stringify({
            ref: `refs/heads/${branchName}`,
            sha: baseRef.object.sha
          })
        }
      )

      await upsertFileOnBranch(mdPath, finalMd, `docs(${editor.subject}): ${title}`, branchName)
      if (simPath) {
        await upsertFileOnBranch(simPath, editor.simHtml, `feat(sims): ${editor.simFilename}`, branchName)
      }

      const pr = await githubApi<{ number: number; html_url: string }>(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/pulls`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: `[${editor.subject}] ${title}`,
            head: branchName,
            base: auth.branch,
            body: `Proposition soumise depuis l’interface /admin de PTSI-Hub.\n\n- Fiche : \`${mdPath}\`${simPath ? `\n- Simulateur : \`${simPath}\`` : ''}`
          })
        }
      )

      setStatus(
        `Proposition #${pr.number} envoyée dans l’onglet Validations !`,
        'success',
        'editor',
        false
      )
      void loadPullRequests()
    }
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
          order: meta.order
        }
      })
    )

    enriched.sort((a, b) => {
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
    let body = chapterMetaCache.get(file.sha)?.body
    let title = file.title
    let order = file.order === 999 ? 1 : file.order

    if (body === undefined && !isLocalDevServer) {
      const data = await githubApi<{ content: string }>(
        `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${file.path}?ref=${encodeURIComponent(auth.branch)}`
      )
      const decoded = decodeUtf8Base64(data.content)
      const parsed = parseMarkdownInput(decoded)
      title = parsed.title || file.title
      order = parsed.order || 1
      body = parsed.body
    }

    editor.subject = selectedManageSubject.value
    editor.title = title
    editor.slug = file.slug
    editor.slugTouched = true
    editor.order = order
    editor.orderTouched = true
    editor.editingPath = file.path
    editor.content = body || ''
    editor.simFilename = ''
    editor.simHtml = ''

    clearStatus()
    activeTab.value = 'editor'
  } catch (err) {
    setStatus(`Erreur de chargement : ${(err as Error).message}`, 'error', 'chapters')
  } finally {
    busy.value = false
  }
}

async function confirmDeleteChapter(file: RemoteChapterFile) {
  if (!auth.isAdmin) {
    setStatus('Seul l’administrateur principal peut supprimer un chapitre.', 'error', 'chapters')
    return
  }

  busy.value = true

  if (isLocalDevServer) {
    try {
      const msg = `Chapitre « ${file.title} » supprimé ! Menu latéral et page matière mis à jour.`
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

async function loadPullRequests() {
  if (!auth.connected || !auth.token) return
  loadingPrs.value = true
  try {
    openPrs.value = await githubApi<PullRequestItem[]>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/pulls?state=open&base=${encodeURIComponent(auth.branch)}`
    )
  } catch {
    openPrs.value = []
  } finally {
    loadingPrs.value = false
  }
}

async function approveAndMergePr(pr: PullRequestItem) {
  if (!auth.isAdmin) return
  busy.value = true
  try {
    await githubApi(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/pulls/${pr.number}/merge`,
      {
        method: 'PUT',
        body: JSON.stringify({
          merge_method: 'squash',
          commit_title: `${pr.title} (#${pr.number})`
        })
      }
    )
    setStatus(`Proposition #${pr.number} validée et publiée !`, 'success', 'reviews', true)
    startDeployPolling()
    await Promise.all([loadPullRequests(), loadChapters()])
  } catch (err) {
    setStatus(`Validation impossible : ${(err as Error).message}`, 'error', 'reviews')
  } finally {
    busy.value = false
  }
}

async function closePr(pr: PullRequestItem) {
  if (!auth.isAdmin) return
  busy.value = true
  try {
    await githubApi(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/pulls/${pr.number}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ state: 'closed' })
      }
    )
    setStatus(`Proposition #${pr.number} refusée et fermée.`, 'info', 'reviews')
    await loadPullRequests()
  } catch (err) {
    setStatus(`Action impossible : ${(err as Error).message}`, 'error', 'reviews')
  } finally {
    busy.value = false
  }
}

function resetEditor(silent = false) {
  editor.title = ''
  editor.slug = ''
  editor.slugTouched = false
  editor.orderTouched = false
  editor.editingPath = ''
  editor.content = ''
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
      auth.token ? loadPullRequests() : Promise.resolve(),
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
        title="Voir mon profil et la déconnexion"
        @click="switchTab('settings')"
      >
        <span class="admin-profile-dot" :data-admin="auth.isAdmin" aria-hidden="true" />
        <span class="admin-profile-name">@{{ auth.username }}</span>
        <span class="admin-profile-role">{{ isLocalDevServer ? 'Local (dev)' : auth.isAdmin ? 'Admin' : 'Sous-admin' }}</span>
      </button>
    </header>

    <!-- Restauration silencieuse -->
    <section v-if="restoringSession" class="admin-card">
      <p class="admin-muted" style="margin: 0">Ouverture de ta session enregistrée…</p>
    </section>

    <!-- Écran de connexion (uniquement hors dev local si non connecté) -->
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

    <!-- Interface connectée structurée en 4 catégories claires -->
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
          {{ editor.editingPath ? 'Modifier le chapitre' : '+ Nouveau chapitre' }}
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
          :class="{ active: activeTab === 'reviews' }"
          :aria-selected="activeTab === 'reviews'"
          @click="switchTab('reviews')"
        >
          Validations
          <span v-if="openPrs.length > 0" class="admin-tab-badge">{{ openPrs.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'settings' }"
          :aria-selected="activeTab === 'settings'"
          @click="switchTab('settings')"
        >
          Profil &amp; accès
        </button>
      </nav>

      <!-- Catégorie 1 : Publier ou modifier un chapitre -->
      <section v-if="activeTab === 'editor'" class="admin-card">
        <div class="admin-card-head">
          <div>
            <h2>{{ editor.editingPath ? 'Modifier un chapitre existant' : 'Publier un nouveau chapitre' }}</h2>
            <p v-if="editor.editingPath" class="admin-edit-indicator">
              Fichier modifié : <code>{{ editor.editingPath }}</code>
            </p>
          </div>
          <button
            v-if="hasEditorDraft"
            type="button"
            class="admin-btn subtle"
            @click="resetEditor()"
          >
            {{ editor.editingPath ? 'Quitter la modification' : 'Vider les champs' }}
          </button>
        </div>

        <div class="admin-form">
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
              <span>Numéro du chapitre <small class="admin-hint">(position dans le menu)</small></span>
              <input
                v-model.number="editor.order"
                type="number"
                min="1"
                max="999"
                @input="onOrderInput"
              />
            </label>
          </div>

          <label class="admin-field">
            <span>Titre du chapitre</span>
            <input
              v-model="editor.title"
              type="text"
              placeholder="ex. Oscillateur harmonique"
              @input="onTitleInput"
            />
          </label>

          <div class="admin-row-2 admin-row-bottom-aligned">
            <label class="admin-field">
              <span>Identifiant dans l’URL <small class="admin-hint">(généré automatiquement)</small></span>
              <input
                v-model="editor.slug"
                type="text"
                placeholder="ex. oscillateur-harmonique"
                :readonly="Boolean(editor.editingPath)"
                @input="onSlugInput"
              />
            </label>

            <div class="admin-field">
              <span>Ou importer un fichier Markdown (.md)</span>
              <label class="admin-file-btn">
                <input type="file" accept=".md,text/markdown,text/plain" @change="handleMarkdownFileImport" />
                <span>Choisir un fichier .md</span>
              </label>
            </div>
          </div>

          <label class="admin-field">
            <span>Contenu du chapitre (Markdown + LaTeX)</span>
            <textarea
              v-model="editor.content"
              rows="12"
              placeholder="Colle ici le cours généré avec Gemini (titres ##, formules $...$, encadrés ::: tip Point méthode)…"
            />
          </label>

          <!-- Zone simulateur optionnelle -->
          <div class="admin-subcard">
            <div class="admin-card-head">
              <h3>Simulateur interactif (optionnel)</h3>
              <label class="admin-file-btn small">
                <input type="file" accept=".html,text/html" @change="handleSimFileImport" />
                <span>Importer un .html</span>
              </label>
            </div>

            <div class="admin-row-2 admin-row-bottom-aligned">
              <label class="admin-field">
                <span>Nom du fichier dans /sims/</span>
                <input v-model="editor.simFilename" type="text" placeholder="ex. oscillateur.html" />
              </label>
              <div class="admin-field">
                <button
                  type="button"
                  class="admin-btn subtle admin-full-btn"
                  :disabled="!editor.simFilename && !editor.slug"
                  @click="insertSimIframeIntoMarkdown"
                >
                  Insérer le bloc iframe dans le cours
                </button>
              </div>
            </div>

            <label class="admin-field">
              <span>Code HTML autonome du simulateur (laisser vide si aucun)</span>
              <textarea
                v-model="editor.simHtml"
                rows="5"
                placeholder="Colle ici le code HTML complet d’un simulateur autonome ou importe un fichier .html…"
              />
            </label>

            <ul v-if="simSecurityIssues.length > 0" class="admin-security-list">
              <li v-for="issue in simSecurityIssues" :key="issue">{{ issue }}</li>
            </ul>
          </div>

          <!-- Pied de publication + suivi du déploiement tout en bas -->
          <div class="admin-publish-footer">
            <div v-if="auth.isAdmin && !isLocalDevServer" class="admin-mode-row">
              <label class="admin-radio">
                <input v-model="editor.publishMode" type="radio" value="direct" />
                <span>Publier directement</span>
              </label>
              <label class="admin-radio">
                <input v-model="editor.publishMode" type="radio" value="pr" />
                <span>Envoyer dans Validations</span>
              </label>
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
                    ? 'Enregistrement…'
                    : isLocalDevServer
                      ? editor.editingPath
                        ? 'Enregistrer en local (instantané)'
                        : 'Publier le chapitre en local (instantané)'
                      : auth.isAdmin && editor.publishMode === 'direct'
                        ? editor.editingPath
                          ? 'Enregistrer les modifications'
                          : 'Publier le chapitre'
                        : 'Envoyer pour validation admin'
                }}
              </button>
            </div>

            <!-- Retour d'état & déploiement affichés ici, juste sous le bouton -->
            <div
              v-if="statusMessage && statusScope === 'editor'"
              class="admin-alert"
              :data-kind="statusKind"
              role="status"
            >
              <div class="admin-alert-body">
                <strong>{{ statusMessage }}</strong>
                <p v-if="showDeployTracker && deployState === 'running'" class="admin-deploy-note">
                  Reconstruction du site en cours sur GitHub ({{ deployElapsedSec }}s)… Le menu et la matière changeront dès la fin (~45 s).
                </p>
                <p v-else-if="showDeployTracker && deployState === 'ready'" class="admin-deploy-note">
                  Le déploiement est terminé ! Actualise la page pour synchroniser le menu latéral et les matières.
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

      <!-- Catégorie 2 : Chapitres existants -->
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
              Mise à jour du site en ligne en cours ({{ deployElapsedSec }}s)… Patiente la fin du build avant que le chapitre disparaisse du menu.
            </p>
            <p v-else-if="showDeployTracker && deployState === 'ready'" class="admin-deploy-note">
              Déploiement terminé ! Clique sur « Actualiser le site » pour mettre à jour le menu latéral et la page matière.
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
              <span class="admin-chapter-num" :title="`Ordre configuré : ${file.order === 999 ? 'auto' : file.order}`">
                Chap. {{ String(file.order === 999 ? idx + 1 : file.order).padStart(2, '0') }}
              </span>
              <div class="admin-chapter-texts">
                <strong>{{ file.title }}</strong>
                <div class="admin-mono">{{ file.name }}</div>
              </div>
            </div>
            <div class="admin-row-actions">
              <button type="button" class="admin-btn subtle small" :disabled="busy" @click="editRemoteChapter(file)">
                Modifier
              </button>
              <template v-if="auth.isAdmin">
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

      <!-- Catégorie 3 : Validations en attente -->
      <section v-if="activeTab === 'reviews'" class="admin-card">
        <div class="admin-card-head">
          <h2>Propositions en attente de validation</h2>
          <button
            v-if="auth.token"
            type="button"
            class="admin-btn subtle small"
            :disabled="loadingPrs"
            @click="loadPullRequests"
          >
            {{ loadingPrs ? 'Actualisation…' : 'Actualiser' }}
          </button>
        </div>

        <div
          v-if="statusMessage && statusScope === 'reviews'"
          class="admin-alert admin-alert-spaced"
          :data-kind="statusKind"
          role="status"
        >
          <div class="admin-alert-body">
            <strong>{{ statusMessage }}</strong>
            <p v-if="showDeployTracker && deployState === 'running'" class="admin-deploy-note">
              Déploiement en cours ({{ deployElapsedSec }}s)…
            </p>
            <p v-else-if="showDeployTracker && deployState === 'ready'" class="admin-deploy-note">
              Déploiement terminé ! Actualise la page pour voir le nouveau chapitre dans le menu.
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

        <p v-if="!auth.token" class="admin-muted">
          En mode développement local, les validations de sous-admins se gèrent sur le dépôt GitHub (ou renseigne ton jeton dans <em>Profil &amp; accès</em>).
        </p>
        <p v-else-if="loadingPrs" class="admin-muted">Chargement des propositions…</p>
        <p v-else-if="openPrs.length === 0" class="admin-muted">
          Aucune proposition en attente pour le moment.
        </p>

        <div v-else class="admin-list">
          <div v-for="pr in openPrs" :key="pr.number" class="admin-list-row">
            <div>
              <strong>#{{ pr.number }} · {{ pr.title }}</strong>
              <div class="admin-mono">
                Par @{{ pr.user.login }} · branche {{ pr.head.ref }}
              </div>
              <a :href="pr.html_url" target="_blank" rel="noopener noreferrer" class="admin-inline-link">
                Voir le détail sur GitHub →
              </a>
            </div>
            <div v-if="auth.isAdmin" class="admin-row-actions">
              <button type="button" class="admin-btn primary small" :disabled="busy" @click="approveAndMergePr(pr)">
                Valider &amp; Publier
              </button>
              <button type="button" class="admin-btn danger-outline small" :disabled="busy" @click="closePr(pr)">
                Refuser
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Catégorie 4 : Profil, accès & déconnexion regroupés -->
      <section v-if="activeTab === 'settings'" class="admin-card">
        <h2>Profil &amp; accès</h2>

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
                {{ isLocalDevServer ? 'Développement local (synchronisé en direct avec docs/)' : 'Production GitHub Pages' }}
              </strong>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Compte</span>
              <strong>@{{ auth.username }}</strong>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Rôle détecté</span>
              <span class="admin-pill" :data-admin="auth.isAdmin">
                {{ auth.isAdmin ? 'Administrateur principal' : 'Sous-admin (propositions soumises à validation)' }}
              </span>
            </div>
            <div class="admin-profile-item">
              <span class="admin-profile-label">Dépôt &amp; branche</span>
              <span><strong>{{ repoFullName }}</strong> (<code>{{ auth.branch }}</code>)</span>
            </div>
          </div>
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
