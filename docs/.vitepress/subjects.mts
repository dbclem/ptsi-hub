import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SUBJECTS, type SubjectDefinition } from './site-meta'

export interface ChapterItem {
  text: string
  link: string
  slug: string
  order: number
}

export interface DiscoveredSubject extends SubjectDefinition {
  items: ChapterItem[]
}

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.resolve(currentDir, '..')

function parseChapterMeta(content: string, fallbackSlug: string): { title: string; order: number } {
  let title = ''
  let order = 999

  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (fmMatch) {
    const fm = fmMatch[1]
    const titleMatch = fm.match(/^title:\s*(.+)$/m)
    if (titleMatch) {
      title = titleMatch[1].trim().replace(/^['"]|['"]$/g, '')
    }
    const orderMatch = fm.match(/^order:\s*(\d+)/m)
    if (orderMatch) {
      order = Number.parseInt(orderMatch[1], 10)
    }
  }

  if (!title) {
    const h1Match = content.match(/^#\s+(.+)$/m)
    if (h1Match) {
      title = h1Match[1].trim()
    }
  }

  if (!title) {
    title = fallbackSlug
      .split('-')
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
      .join(' ')
  }

  return { title, order }
}

/**
 * Scanne docs/<matiere>/*.md pour synchroniser automatiquement la sidebar,
 * les pages d'index matières et les liens Chapitre précédent / suivant.
 */
export function discoverSubjects(): DiscoveredSubject[] {
  return SUBJECTS.map((subject) => {
    const subjectDir = path.join(docsDir, subject.id)
    if (!fs.existsSync(subjectDir)) {
      return { ...subject, items: [] }
    }

    const files = fs
      .readdirSync(subjectDir)
      .filter((file) => file.endsWith('.md') && file.toLowerCase() !== 'index.md')

    const items: ChapterItem[] = files.map((file) => {
      const slug = file.replace(/\.md$/, '')
      const fullPath = path.join(subjectDir, file)
      const content = fs.readFileSync(fullPath, 'utf-8')
      const { title, order } = parseChapterMeta(content, slug)

      return {
        text: title,
        link: `/${subject.id}/${slug}`,
        slug,
        order
      }
    })

    items.sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order
      return a.text.localeCompare(b.text, 'fr')
    })

    return {
      ...subject,
      items
    }
  })
}
