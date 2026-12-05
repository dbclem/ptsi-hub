import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { SUBJECTS } from './site-meta'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.resolve(currentDir, '..')
const simsDir = path.join(docsDir, 'public', 'sims')
const subjectsFile = path.join(currentDir, 'subjects.mts')

const ALLOWED_SUBJECTS = new Set<string>(SUBJECTS.map((s) => s.id))
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/
const SIM_FILE_RE = /^[a-z0-9][a-z0-9._-]{0,63}\.html$/

function humanizeSlug(slug: string): string {
  return slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ')
}

function parseMarkdownFile(
  raw: string,
  fallbackSlug: string
): { title: string; order: number; theme?: string; themeOrder?: number; body: string } {
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!fmMatch) {
    const h1 = raw.match(/^#\s+(.+)$/m)
    return {
      title: h1 ? h1[1].trim() : humanizeSlug(fallbackSlug),
      order: 999,
      body: raw.trim()
    }
  }

  const fm = fmMatch[1]
  const body = raw.slice(fmMatch[0].length).trim()
  const titleMatch = fm.match(/^title:\s*(.+)$/m)
  const orderMatch = fm.match(/^order:\s*(\d+)/m)
  const themeMatch = fm.match(/^theme:\s*(.+)$/m)
  const themeOrderMatch = fm.match(/^themeOrder:\s*(\d+)/m)

  const title = titleMatch
    ? titleMatch[1].trim().replace(/^['"]|['"]$/g, '')
    : (body.match(/^#\s+(.+)$/m)?.[1]?.trim() || humanizeSlug(fallbackSlug))

  const theme = themeMatch ? themeMatch[1].trim().replace(/^['"]|['"]$/g, '') : undefined

  return {
    title,
    order: orderMatch ? Number.parseInt(orderMatch[1], 10) : 999,
    ...(theme ? { theme } : {}),
    ...(themeOrderMatch ? { themeOrder: Number.parseInt(themeOrderMatch[1], 10) } : {}),
    body
  }
}

function validateSimHtmlSecurity(html: string): string | null {
  if (/\beval\s*\(/.test(html)) {
    return 'Appel interdit à eval() détecté dans le simulateur.'
  }
  if (/\bnew\s+Function\b/.test(html)) {
    return 'Appel interdit à new Function détecté dans le simulateur.'
  }
  return null
}

function triggerVitePressSidebarRefresh() {
  setTimeout(() => {
    try {
      const now = new Date()
      fs.utimesSync(subjectsFile, now, now)
    } catch {
      // Ignorer si indisponible
    }
  }, 80)
}

function readJsonBody(req: import('node:http').IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    req.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > 5 * 1024 * 1024) {
        reject(new Error('Contenu trop volumineux (max 5 Mo).'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8')
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {})
      } catch {
        reject(new Error('Requête JSON invalide.'))
      }
    })
    req.on('error', reject)
  })
}

/**
 * Middleware actif UNIQUEMENT en serveur de développement local (`vitepress dev`).
 * Totalement absent du build statique de production (`vitepress build`).
 * Permet à /admin en local de lire/écrire/supprimer directement dans docs/
 * et de synchroniser instantanément le menu latéral et les pages matières.
 */
export function localAdminSyncPlugin(): Plugin {
  return {
    name: 'ptsi-local-admin-sync',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__ptsi_local_admin', async (req, res) => {
        const sendJson = (status: number, payload: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(JSON.stringify(payload))
        }

        try {
          const url = new URL(req.url || '/', 'http://localhost')

          if (req.method === 'GET') {
            const subject = url.searchParams.get('subject') || ''
            if (!ALLOWED_SUBJECTS.has(subject)) {
              sendJson(400, { error: 'Matière non autorisée.' })
              return
            }

            const subjectDir = path.resolve(docsDir, subject)
            if (!fs.existsSync(subjectDir)) {
              sendJson(200, { chapters: [] })
              return
            }

            const files = fs
              .readdirSync(subjectDir)
              .filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'index.md')

            const chapters = files.map((name) => {
              const fullPath = path.join(subjectDir, name)
              const stat = fs.statSync(fullPath)
              const raw = fs.readFileSync(fullPath, 'utf-8')
              const slug = name.replace(/\.md$/, '')
              const parsed = parseMarkdownFile(raw, slug)

              return {
                name,
                path: `docs/${subject}/${name}`,
                sha: `local-${slug}-${Math.round(stat.mtimeMs)}`,
                slug,
                title: parsed.title,
                order: parsed.order,
                theme: parsed.theme || '',
                themeOrder: parsed.themeOrder ?? 999,
                body: parsed.body
              }
            })

            chapters.sort((a, b) => {
              if (a.themeOrder !== b.themeOrder) return a.themeOrder - b.themeOrder
              if (a.theme !== b.theme) return a.theme.localeCompare(b.theme, 'fr')
              if (a.order !== b.order) return a.order - b.order
              return a.title.localeCompare(b.title, 'fr')
            })

            sendJson(200, { chapters })
            return
          }

          if (req.method === 'POST') {
            const body = await readJsonBody(req)
            const action = String(body.action || '')
            const subject = String(body.subject || '')
            const slug = String(body.slug || '')

            if (!ALLOWED_SUBJECTS.has(subject)) {
              sendJson(400, { error: 'Matière non autorisée.' })
              return
            }

            if (!SLUG_RE.test(slug) || slug.toLowerCase() === 'index') {
              sendJson(400, { error: 'Identifiant de chapitre invalide.' })
              return
            }

            const subjectDir = path.resolve(docsDir, subject)
            const targetMdPath = path.resolve(subjectDir, `${slug}.md`)
            if (!targetMdPath.startsWith(subjectDir + path.sep)) {
              sendJson(400, { error: 'Chemin de fichier refusé.' })
              return
            }

            if (action === 'upsert') {
              const markdown = String(body.markdown || '')
              if (!markdown.trim()) {
                sendJson(400, { error: 'Contenu Markdown vide.' })
                return
              }

              const simFilename = String(body.simFilename || '').trim()
              const simHtml = String(body.simHtml || '')

              if (simHtml.trim()) {
                if (!SIM_FILE_RE.test(simFilename)) {
                  sendJson(400, { error: 'Nom du fichier simulateur invalide.' })
                  return
                }
                const secErr = validateSimHtmlSecurity(simHtml)
                if (secErr) {
                  sendJson(400, { error: secErr })
                  return
                }
                fs.mkdirSync(simsDir, { recursive: true })
                const targetSimPath = path.resolve(simsDir, simFilename)
                if (!targetSimPath.startsWith(simsDir + path.sep)) {
                  sendJson(400, { error: 'Chemin de simulateur refusé.' })
                  return
                }
                fs.writeFileSync(targetSimPath, simHtml, 'utf-8')
              }

              fs.mkdirSync(subjectDir, { recursive: true })
              fs.writeFileSync(targetMdPath, markdown, 'utf-8')

              sendJson(200, { ok: true, path: `docs/${subject}/${slug}.md` })
              triggerVitePressSidebarRefresh()
              return
            }

            if (action === 'delete') {
              if (fs.existsSync(targetMdPath)) {
                fs.unlinkSync(targetMdPath)
              }
              sendJson(200, { ok: true })
              triggerVitePressSidebarRefresh()
              return
            }

            sendJson(400, { error: 'Action locale inconnue.' })
            return
          }

          sendJson(405, { error: 'Méthode HTTP non autorisée.' })
        } catch (err) {
          sendJson(500, { error: (err as Error).message || 'Erreur interne du serveur local.' })
        }
      })
    }
  }
}
