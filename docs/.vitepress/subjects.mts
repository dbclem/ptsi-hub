import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SUBJECTS, type SubjectDefinition } from './site-meta'

export interface ChapterItem {
  text: string
  link: string
  slug: string
  order: number
  theme?: string
  themeOrder?: number
}

export interface ThemeGroup {
  name: string
  order: number
  items: ChapterItem[]
}

export interface DiscoveredSubject extends SubjectDefinition {
  items: ChapterItem[]
  themes: ThemeGroup[]
}

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.resolve(currentDir, '..')

function parseChapterMeta(
  content: string,
  fallbackSlug: string
): { title: string; order: number; theme?: string; themeOrder?: number } {
  let title = ''
  let order = 999
  let theme: string | undefined
  let themeOrder: number | undefined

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
    const themeMatch = fm.match(/^theme:\s*(.+)$/m)
    if (themeMatch) {
      const cleaned = themeMatch[1].trim().replace(/^['"]|['"]$/g, '')
      if (cleaned) theme = cleaned
    }
    const themeOrderMatch = fm.match(/^themeOrder:\s*(\d+)/m)
    if (themeOrderMatch) {
      themeOrder = Number.parseInt(themeOrderMatch[1], 10)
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

  return { title, order, theme, themeOrder }
}

/**
 * Scanne docs/<matiere>/*.md pour synchroniser automatiquement la sidebar,
 * les pages d'index matières (groupées par thèmes si définis) et les liens Précédent / Suivant.
 */
export function discoverSubjects(): DiscoveredSubject[] {
  return SUBJECTS.map((subject) => {
    const subjectDir = path.join(docsDir, subject.id)
    if (!fs.existsSync(subjectDir)) {
      return { ...subject, items: [], themes: [] }
    }

    const files = fs
      .readdirSync(subjectDir)
      .filter((file) => file.endsWith('.md') && file.toLowerCase() !== 'index.md')

    const rawItems: ChapterItem[] = files.map((file) => {
      const slug = file.replace(/\.md$/, '')
      const fullPath = path.join(subjectDir, file)
      const content = fs.readFileSync(fullPath, 'utf-8')
      const { title, order, theme, themeOrder } = parseChapterMeta(content, slug)

      return {
        text: title,
        link: `/${subject.id}/${slug}`,
        slug,
        order,
        ...(theme ? { theme } : {}),
        ...(themeOrder !== undefined ? { themeOrder } : {})
      }
    })

    const hasThemes = rawItems.some((item) => Boolean(item.theme))

    if (!hasThemes) {
      rawItems.sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order
        return a.text.localeCompare(b.text, 'fr')
      })
      return {
        ...subject,
        items: rawItems,
        themes: []
      }
    }

    // Regroupement par thème trié par themeOrder puis ordre alphabétique
    const groupMap = new Map<string, ThemeGroup>()
    for (const item of rawItems) {
      const groupName = item.theme || 'Autres chapitres'
      const existing = groupMap.get(groupName)
      const gOrder = item.themeOrder ?? (item.theme ? 500 : 999)
      if (!existing) {
        groupMap.set(groupName, {
          name: groupName,
          order: gOrder,
          items: [item]
        })
      } else {
        existing.order = Math.min(existing.order, gOrder)
        existing.items.push(item)
      }
    }

    const themes = Array.from(groupMap.values()).sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order
      return a.name.localeCompare(b.name, 'fr')
    })

    for (const group of themes) {
      group.items.sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order
        return a.text.localeCompare(b.text, 'fr')
      })
    }

    // Liste plate dans l'ordre exact des thèmes pour Chapitre précédent / suivant
    const orderedItems = themes.flatMap((g) => g.items)

    return {
      ...subject,
      items: orderedItems,
      themes
    }
  })
}
