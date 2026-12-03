<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { GITHUB_CONFIG, SUBJECTS, type SubjectDefinition } from '../../site-meta'

type AdminTab = 'editor' | 'chapters' | 'reviews' | 'settings'

interface RemoteChapterFile {
  name: string
  path: string
  sha: string
  slug: string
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
const ALLOWED_SUBJECTS = new Set<string>(SUBJECTS.map((s) => s.id))

declare const __PTSI_TEST_MODE__: boolean
const isTestMode = typeof __PTSI_TEST_MODE__ !== 'undefined' && __PTSI_TEST_MODE__
const defaultBranch = isTestMode ? 'dev' : (GITHUB_CONFIG.branch as string)

const activeTab = ref<AdminTab>('editor')
const connecting = ref(false)
const busy = ref(false)
const statusMessage = ref('')
const statusKind = ref<'info' | 'success' | 'error'>('info')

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
  content: '',
  simFilename: '',
  simHtml: '',
  publishMode: 'direct' as 'direct' | 'pr'
})

const selectedManageSubject = ref<SubjectDefinition['id']>('physique')
const remoteChapters = ref<RemoteChapterFile[]>([])
const loadingChapters = ref(false)
const pendingDeletePath = ref('')

const openPrs = ref<PullRequestItem[]>([])
const loadingPrs = ref(false)

const repoFullName = computed(() =>
  auth.owner && auth.repo ? `${auth.owner}/${auth.repo}` : ''
)

const actionsUrl = computed(() =>
  repoFullName.value ? `https://github.com/${repoFullName.value}/actions` : ''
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

function setStatus(message: string, kind: 'info' | 'success' | 'error' = 'info') {
  statusMessage.value = message
  statusKind.value = kind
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
        token: auth.token.trim()
      })
    )
  } catch {
    // Stockage local indisponible
  }
}

function clearSession() {
  auth.connected = false
  auth.token = ''
  auth.username = ''
  auth.isAdmin = false
  auth.canPush = false
  remoteChapters.value = []
  openPrs.value = []
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignorer
  }
  setStatus('Session déconnectée et jeton effacé de cet appareil.', 'info')
}

async function githubApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${auth.token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  })

  if (!response.ok) {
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

async function connect() {
  const owner = auth.owner.trim()
  const repo = auth.repo.trim()
  const token = auth.token.trim()
  if (!owner || !repo || !token) {
    setStatus('Renseigne le propriétaire GitHub, le nom du dépôt et ton jeton d’accès.', 'error')
    return
  }

  connecting.value = true
  setStatus('Vérification de la connexion GitHub…', 'info')

  try {
    const [user, repoInfo] = await Promise.all([
      githubApi<{ login: string }>('/user'),
      githubApi<{ default_branch: string; permissions?: { admin?: boolean; push?: boolean } }>(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
      )
    ])

    auth.owner = owner
    auth.repo = repo
    auth.branch = auth.branch.trim() || repoInfo.default_branch || 'main'
    auth.username = user.login
    auth.isAdmin = Boolean(repoInfo.permissions?.admin)
    auth.canPush = Boolean(repoInfo.permissions?.admin || repoInfo.permissions?.push)
    auth.connected = true
    editor.publishMode = auth.isAdmin ? 'direct' : 'pr'
    saveSession()

    setStatus(
      `Connecté en tant que @${auth.username} (${auth.isAdmin ? 'Administrateur' : 'Sous-admin / Contributeur'}).`,
      'success'
    )
    await Promise.all([loadChapters(), loadPullRequests()])
  } catch (err) {
    auth.connected = false
    setStatus(`Connexion impossible : ${(err as Error).message}`, 'error')
  } finally {
    connecting.value = false
  }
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
  }

  if (!editor.slug.trim()) {
    editor.slug = fileBaseSlug || slugify(editor.title)
  }

  editor.content = parsed.body
  setStatus(`Fichier « ${file.name} » importé dans l’éditeur.`, 'info')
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
  setStatus(`Simulateur « ${file.name} » chargé.`, 'info')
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
  setStatus(`Bloc iframe sécurisé inséré pour /sims/${editor.simFilename}.`, 'success')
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
    setStatus('Connecte-toi d’abord avec ton jeton GitHub.', 'error')
    return
  }

  if (!ALLOWED_SUBJECTS.has(editor.subject)) {
    setStatus('Matière non autorisée.', 'error')
    return
  }

  const title = editor.title.trim()
  const slug = slugify(editor.slug || title)
  if (!title || !slug) {
    setStatus('Indique un titre et un identifiant de chapitre valides.', 'error')
    return
  }

  if (!editor.content.trim()) {
    setStatus('Le contenu Markdown du chapitre est vide.', 'error')
    return
  }

  if (simSecurityIssues.value.length > 0) {
    setStatus(`Simulateur bloqué pour raison de sécurité : ${simSecurityIssues.value.join(' ')}`, 'error')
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
  const useDirect = auth.isAdmin && editor.publishMode === 'direct'

  try {
    if (useDirect) {
      setStatus('Publication directe sur la branche principale…', 'info')
      await upsertFileOnBranch(mdPath, finalMd, `docs(${editor.subject}): ${title}`, auth.branch)
      if (simPath) {
        await upsertFileOnBranch(simPath, editor.simHtml, `feat(sims): ${editor.simFilename}`, auth.branch)
      }
      setStatus(
        `Chapitre « ${title} » publié ! Le site se met à jour automatiquement en ~1 minute.`,
        'success'
      )
      await loadChapters()
    } else {
      setStatus('Création d’une proposition pour validation administrateur…', 'info')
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
        `Proposition #${pr.number} envoyée pour validation administrateur !`,
        'success'
      )
      await loadPullRequests()
    }
  } catch (err) {
    setStatus(`Échec de l’opération : ${(err as Error).message}`, 'error')
  } finally {
    busy.value = false
  }
}

async function loadChapters() {
  if (!auth.connected) return
  loadingChapters.value = true
  pendingDeletePath.value = ''

  try {
    const items = await githubApi<Array<{ name: string; path: string; sha: string; type: string }>>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/docs/${selectedManageSubject.value}?ref=${encodeURIComponent(auth.branch)}`
    )
    remoteChapters.value = items
      .filter((item) => item.type === 'file' && item.name.endsWith('.md') && item.name.toLowerCase() !== 'index.md')
      .map((item) => ({
        name: item.name,
        path: item.path,
        sha: item.sha,
        slug: item.name.replace(/\.md$/, '')
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  } catch (err) {
    remoteChapters.value = []
    setStatus(`Impossible de lister les chapitres : ${(err as Error).message}`, 'error')
  } finally {
    loadingChapters.value = false
  }
}

async function editRemoteChapter(file: RemoteChapterFile) {
  busy.value = true
  try {
    const data = await githubApi<{ content: string }>(
      `/repos/${encodeURIComponent(auth.owner)}/${encodeURIComponent(auth.repo)}/contents/${file.path}?ref=${encodeURIComponent(auth.branch)}`
    )
    const decoded = decodeUtf8Base64(data.content)
    const parsed = parseMarkdownInput(decoded)

    editor.subject = selectedManageSubject.value
    editor.title = parsed.title || file.slug
    editor.slug = file.slug
    editor.slugTouched = true
    editor.order = parsed.order || 1
    editor.content = parsed.body
    editor.simFilename = ''
    editor.simHtml = ''

    activeTab.value = 'editor'
    setStatus(`Chapitre « ${editor.title} » chargé dans l’éditeur.`, 'info')
  } catch (err) {
    setStatus(`Erreur de chargement : ${(err as Error).message}`, 'error')
  } finally {
    busy.value = false
  }
}

async function confirmDeleteChapter(file: RemoteChapterFile) {
  if (!auth.isAdmin) {
    setStatus('Seul l’administrateur principal peut supprimer un chapitre.', 'error')
    return
  }

  busy.value = true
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
    setStatus(`Chapitre « ${file.slug} » supprimé. Le site se met à jour en ~1 minute.`, 'success')
    await loadChapters()
  } catch (err) {
    setStatus(`Suppression impossible : ${(err as Error).message}`, 'error')
  } finally {
    busy.value = false
  }
}

async function loadPullRequests() {
  if (!auth.connected) return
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
    setStatus(`Proposition #${pr.number} validée et publiée ! Mise en ligne dans ~1 minute.`, 'success')
    await Promise.all([loadPullRequests(), loadChapters()])
  } catch (err) {
    setStatus(`Validation impossible : ${(err as Error).message}`, 'error')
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
    setStatus(`Proposition #${pr.number} refusée et fermée.`, 'info')
    await loadPullRequests()
  } catch (err) {
    setStatus(`Action impossible : ${(err as Error).message}`, 'error')
  } finally {
    busy.value = false
  }
}

function resetEditor() {
  editor.title = ''
  editor.slug = ''
  editor.slugTouched = false
  editor.order = 1
  editor.content = ''
  editor.simFilename = ''
  editor.simHtml = ''
  setStatus('Éditeur réinitialisé.', 'info')
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw) as Partial<typeof auth>
      if (saved.owner) auth.owner = saved.owner
      if (saved.repo) auth.repo = saved.repo
      // En mode test, force la branche dev par sécurité pour ne jamais toucher main par erreur
      auth.branch = isTestMode ? 'dev' : (saved.branch || defaultBranch)
      if (saved.token) {
        auth.token = saved.token
        void connect()
      }
    }
  } catch {
    // Session locale absente ou invalide
  }
})
</script>

<template>
  <div class="admin-shell">
    <div class="atelier-banner admin-header">
      <div class="atelier-tag">Administration · PTSI-Hub</div>
      <h1>Espace de publication</h1>
      <p>
        Ajoute, modifie ou valide des chapitres et simulateurs directement depuis ton navigateur ou ton téléphone,
        sans manipuler de dossiers.
      </p>
    </div>

    <div v-if="statusMessage" class="admin-alert" :data-kind="statusKind" role="status">
      <span>{{ statusMessage }}</span>
      <a
        v-if="statusKind === 'success' && actionsUrl"
        :href="actionsUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="admin-inline-link"
      >
        Suivre le déploiement →
      </a>
    </div>

    <!-- Écran de connexion -->
    <section v-if="!auth.connected" class="admin-card">
      <h2>Connexion administrateur / sous-admin</h2>
      <p class="admin-muted">
        Ton jeton d’accès GitHub reste enregistré uniquement sur cet appareil et n’est jamais partagé.
      </p>

      <form class="admin-form" @submit.prevent="connect">
        <div class="admin-row-2">
          <label class="admin-field">
            <span>Propriétaire GitHub</span>
            <input v-model="auth.owner" type="text" placeholder="ex. ton-pseudo" autocomplete="username" required />
          </label>
          <label class="admin-field">
            <span>Nom du dépôt</span>
            <input v-model="auth.repo" type="text" placeholder="ex. ptsi-hub" required />
          </label>
        </div>

        <div class="admin-row-2">
          <label class="admin-field">
            <span>Branche principale</span>
            <input v-model="auth.branch" type="text" placeholder="main" />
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
      </form>
    </section>

    <!-- Interface connectée -->
    <template v-else>
      <div class="admin-session-bar">
        <div class="admin-session-info">
          <span class="admin-pill" :data-admin="auth.isAdmin">
            {{ auth.isAdmin ? 'Administrateur' : 'Sous-admin' }}
          </span>
          <span><strong>@{{ auth.username }}</strong> · {{ repoFullName }} ({{ auth.branch }})</span>
        </div>
        <button type="button" class="admin-btn subtle" @click="clearSession">Déconnexion</button>
      </div>

      <div class="admin-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'editor' }"
          @click="activeTab = 'editor'"
        >
          + Publier un chapitre
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'chapters' }"
          @click="activeTab = 'chapters'; loadChapters()"
        >
          Chapitres existants
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'reviews' }"
          @click="activeTab = 'reviews'; loadPullRequests()"
        >
          Validations ({{ openPrs.length }})
        </button>
        <button
          type="button"
          role="tab"
          class="admin-tab"
          :class="{ active: activeTab === 'settings' }"
          @click="activeTab = 'settings'"
        >
          Infos & accès
        </button>
      </div>

      <!-- Onglet 1 : Éditeur / Publication -->
      <section v-if="activeTab === 'editor'" class="admin-card">
        <div class="admin-card-head">
          <h2>Ajouter ou modifier un chapitre</h2>
          <button type="button" class="admin-btn subtle" @click="resetEditor">Nouveau brouillon</button>
        </div>

        <div class="admin-form">
          <div class="admin-row-3">
            <label class="admin-field">
              <span>Matière</span>
              <select v-model="editor.subject">
                <option v-for="subject in SUBJECTS" :key="subject.id" :value="subject.id">
                  {{ subject.label }}
                </option>
              </select>
            </label>

            <label class="admin-field">
              <span>Titre du chapitre</span>
              <input
                v-model="editor.title"
                type="text"
                placeholder="ex. Oscillateur harmonique"
                @input="onTitleInput"
              />
            </label>

            <label class="admin-field">
              <span>Ordre dans la matière</span>
              <input v-model.number="editor.order" type="number" min="1" max="999" />
            </label>
          </div>

          <div class="admin-row-2">
            <label class="admin-field">
              <span>Identifiant URL (automatique)</span>
              <input
                v-model="editor.slug"
                type="text"
                placeholder="ex. oscillateur-harmonique"
                @input="onSlugInput"
              />
            </label>

            <div class="admin-field">
              <span>Importer un fichier Markdown (.md)</span>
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

            <div class="admin-row-2">
              <label class="admin-field">
                <span>Nom du fichier dans /sims/</span>
                <input v-model="editor.simFilename" type="text" placeholder="ex. oscillateur.html" />
              </label>
              <div class="admin-field admin-align-end">
                <button
                  type="button"
                  class="admin-btn subtle"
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

          <div v-if="auth.isAdmin" class="admin-mode-row">
            <label class="admin-radio">
              <input v-model="editor.publishMode" type="radio" value="direct" />
              <span>Publier directement en ligne (~1 min)</span>
            </label>
            <label class="admin-radio">
              <input v-model="editor.publishMode" type="radio" value="pr" />
              <span>Créer une proposition à valider</span>
            </label>
          </div>

          <div class="admin-actions">
            <button
              type="button"
              class="admin-btn primary"
              :disabled="busy || simSecurityIssues.length > 0"
              @click="publishChapter"
            >
              {{
                busy
                  ? 'Envoi en cours…'
                  : auth.isAdmin && editor.publishMode === 'direct'
                    ? 'Publier le chapitre'
                    : 'Envoyer pour validation admin'
              }}
            </button>
          </div>
        </div>
      </section>

      <!-- Onglet 2 : Chapitres existants -->
      <section v-if="activeTab === 'chapters'" class="admin-card">
        <div class="admin-card-head">
          <h2>Chapitres existants</h2>
          <div class="admin-inline-controls">
            <select v-model="selectedManageSubject" @change="loadChapters">
              <option v-for="subject in SUBJECTS" :key="subject.id" :value="subject.id">
                {{ subject.label }}
              </option>
            </select>
            <button type="button" class="admin-btn subtle" :disabled="loadingChapters" @click="loadChapters">
              Actualiser
            </button>
          </div>
        </div>

        <p v-if="loadingChapters" class="admin-muted">Chargement des chapitres…</p>
        <p v-else-if="remoteChapters.length === 0" class="admin-muted">
          Aucun chapitre trouvé dans cette matière.
        </p>

        <div v-else class="admin-list">
          <div v-for="file in remoteChapters" :key="file.path" class="admin-list-row">
            <div>
              <strong>{{ file.slug }}</strong>
              <div class="admin-mono">{{ file.path }}</div>
            </div>
            <div class="admin-row-actions">
              <button type="button" class="admin-btn subtle" :disabled="busy" @click="editRemoteChapter(file)">
                Modifier
              </button>
              <template v-if="auth.isAdmin">
                <button
                  v-if="pendingDeletePath !== file.path"
                  type="button"
                  class="admin-btn danger-outline"
                  :disabled="busy"
                  @click="pendingDeletePath = file.path"
                >
                  Supprimer
                </button>
                <button
                  v-else
                  type="button"
                  class="admin-btn danger"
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

      <!-- Onglet 3 : Validations en attente -->
      <section v-if="activeTab === 'reviews'" class="admin-card">
        <div class="admin-card-head">
          <h2>Propositions en attente de validation</h2>
          <button type="button" class="admin-btn subtle" :disabled="loadingPrs" @click="loadPullRequests">
            Actualiser
          </button>
        </div>

        <p v-if="loadingPrs" class="admin-muted">Chargement des propositions…</p>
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
              <button type="button" class="admin-btn primary" :disabled="busy" @click="approveAndMergePr(pr)">
                Valider & Publier
              </button>
              <button type="button" class="admin-btn danger-outline" :disabled="busy" @click="closePr(pr)">
                Refuser
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Onglet 4 : Infos & accès -->
      <section v-if="activeTab === 'settings'" class="admin-card">
        <h2>Configuration & sécurité</h2>
        <ul class="admin-info-list">
          <li><strong>Dépôt connecté :</strong> {{ repoFullName }} (branche <code>{{ auth.branch }}</code>)</li>
          <li><strong>Compte :</strong> @{{ auth.username }}</li>
          <li><strong>Rôle détecté :</strong> {{ auth.isAdmin ? 'Administrateur principal' : 'Sous-admin (propositions soumises à validation)' }}</li>
          <li><strong>Déploiement :</strong> automatique via GitHub Actions (~1 minute après publication).</li>
        </ul>
        <div class="admin-actions">
          <a
            v-if="actionsUrl"
            :href="actionsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="admin-btn subtle"
          >
            Ouvrir GitHub Actions
          </a>
          <button type="button" class="admin-btn danger-outline" @click="clearSession">
            Effacer mon jeton et me déconnecter
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
