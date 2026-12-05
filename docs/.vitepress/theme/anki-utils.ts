export interface AnkiCard {
  q: string
  a: string
}

export interface ParsedGeminiBundle {
  subject?: string
  theme?: string
  title?: string
  order?: number
  courseMarkdown: string
  ankiCards: AnkiCard[]
  simFilename?: string
  simHtml?: string
}

export const GEMINI_GEM_PROMPT = `## Règles pour l'Export PTSI-Hub + Anki (à ajouter à la fin de ton Gem)

Quand je te demande de ficher un cours pour PTSI-Hub (avec ou sans cartes Anki), produis UNE SEULE réponse structurée EXACTEMENT avec ces 3 balises (sans texte de politesse autour) :

=== METADATA ===
matiere: maths | physique | si | info | francais-philo
theme: Nom court du thème (ex. Thème 1 — Électricité)
titre: Titre clair du chapitre
ordre: 1

=== COURS ===
- Fiche PTSI complète, rigoureuse, synthétique et directe (pas de blabla) en Markdown + LaTeX.
- Titres ## pour les parties et ### pour les sous-parties, tableaux Markdown compacts.
- Formules mathématiques : UNIQUEMENT $...$ en ligne et $$...$$ sur leurs propres lignes.
- Encadrés au fil du cours :
  ::: tip Point méthode
  Démarche clé en exercice / DS.
  :::
  et
  ::: warning Piège classique
  Erreur fréquente en DS / colle.
  :::
- Aucun chevron < ou > hors formules LaTeX, aucun code HTML.

=== ANKI ===
Applique strictement mes règles Anki (définitions, théorèmes, hypothèses exactes, formes générales, méthodes, vocabulaire technique ; pas d'exemples sauf demande ; preuves synthétiques en 2-3 étapes charnières pour les théorèmes majeurs ; carte énoncé immédiatement avant sa preuve ; recto de preuve autonome rappelant l'énoncé).
Format : une ligne par carte sous la forme \`Recto ; Verso\` (séparateur point-virgule, MathJax \\(...\\) et \\[...\\], \\lt et \\gt au lieu de < et >).

=== RÈGLE PAGES HTML INTERACTIVES ===
Si je te demande un fichier .html interactif à importer sur PTSI-Hub : rends-le 100 % autonome (zéro CDN externe si possible) et n'utilise JAMAIS eval(), new Function ni .innerHTML (utilise uniquement textContent, createElement / replaceChildren, Canvas 2D ou SVG DOM).`

/**
 * Convertit les formules $...$ et $$...$$ en syntaxe MathJax native d'Anki \(...\) et \[...\],
 * et remplace < / > à l'intérieur des formules par \lt / \gt pour éviter tout conflit HTML.
 */
export function toAnkiMathJax(text: string): string {
  const sanitizeMath = (inner: string) =>
    inner
      .trim()
      .replace(/</g, '\\lt ')
      .replace(/>/g, '\\gt ')

  // Blocs $$...$$ -> \[...\]
  let out = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) => `\\[${sanitizeMath(inner)}\\]`)
  // Inline $...$ -> \(...\)
  out = out.replace(/\$([^$\n]+?)\$/g, (_m, inner: string) => `\\(${sanitizeMath(inner)}\\)`)
  // Sécurise aussi les \(...\) et \[...\] déjà présents
  out = out.replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner: string) => `\\(${sanitizeMath(inner)}\\)`)
  out = out.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner: string) => `\\[${sanitizeMath(inner)}\\]`)
  return out
}

function escapeFieldForAnkiSemicolon(text: string): string {
  const htmlSafe = toAnkiMathJax(text.trim())
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>')

  // En format CSV/Anki séparateur ";", on entoure de guillemets si le champ contient ; ou "
  if (htmlSafe.includes(';') || htmlSafe.includes('"')) {
    return `"${htmlSafe.replace(/"/g, '""')}"`
  }
  return htmlSafe
}

/**
 * Génère un fichier texte .txt prêt à importer dans Anki (séparateur ';', #html:true, #deck:...).
 * Sans #columns explicite, Anki mappe automatiquement colonne 1 -> Recto et colonne 2 -> Verso.
 */
export function buildAnkiExportText(cards: AnkiCard[], deckName: string): string {
  const cleanDeck = deckName.replace(/[\r\n\t;]+/g, ' ').trim() || 'PTSI-Hub'
  const lines = [
    '#separator:semicolon',
    '#html:true',
    `#deck:${cleanDeck}`
  ]

  for (const card of cards) {
    const front = escapeFieldForAnkiSemicolon(card.q)
    const back = escapeFieldForAnkiSemicolon(card.a)
    if (front && back) {
      lines.push(`${front};${back}`)
    }
  }

  return lines.join('\n') + '\n'
}

export function triggerAnkiDownload(cards: AnkiCard[], deckName: string, filenameBase: string) {
  if (!cards.length) return
  const content = buildAnkiExportText(cards, deckName)
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeName = filenameBase
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'cartes-anki'
  link.href = url
  link.download = `${safeName}-anki.txt`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Parse un bloc texte Q: ... / R: ... (accepte aussi Question:/Réponse: ou tableau | Q | R |).
 */
export function parseAnkiCardsText(raw: string): AnkiCard[] {
  const cards: AnkiCard[] = []
  const trimmed = raw.trim()
  if (!trimmed) return cards

  // 1. Format Q: ... / R: ...
  const lines = trimmed.split(/\r?\n/)
  let currentQ: string[] = []
  let currentA: string[] = []
  let mode: 'none' | 'q' | 'a' = 'none'

  const flush = () => {
    const q = currentQ.join('\n').trim()
    const a = currentA.join('\n').trim()
    if (q && a) {
      cards.push({ q, a })
    }
    currentQ = []
    currentA = []
  }

  for (const line of lines) {
    const qMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:Q|Question|Recto)\s*[:：]\s*(?:\*\*)?(.*)$/i)
    const aMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:R|A|Réponse|Reponse|Verso)\s*[:：]\s*(?:\*\*)?(.*)$/i)

    if (qMatch) {
      if (mode === 'a') flush()
      mode = 'q'
      currentQ = [qMatch[1].trim()]
    } else if (aMatch) {
      mode = 'a'
      currentA = [aMatch[1].trim()]
    } else if (mode === 'q' && line.trim()) {
      currentQ.push(line.trim())
    } else if (mode === 'a' && line.trim()) {
      currentA.push(line.trim())
    }
  }
  if (mode === 'a') flush()

  if (cards.length > 0) return cards

  // 2. Format Anki séparateur ";" (Recto ; Verso) ou tabulation, utilisé par le Gem PTSI
  for (const line of lines) {
    const cleanLine = line.trim()
    if (!cleanLine || cleanLine.startsWith('#') || cleanLine.startsWith('```')) continue
    if (cleanLine.startsWith('|')) continue

    const sepIdx = cleanLine.indexOf('\t') !== -1 ? cleanLine.indexOf('\t') : cleanLine.indexOf(';')
    if (sepIdx > 0) {
      const stripHtml = (s: string) =>
        s
          .trim()
          .replace(/^"|"$/g, '')
          .replace(/""/g, '"')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<\/?(?:b|strong|i|em|p|div)>/gi, '')
          .trim()

      const q = stripHtml(cleanLine.slice(0, sepIdx))
      const a = stripHtml(cleanLine.slice(sepIdx + 1))
      if (q && a) {
        cards.push({ q, a })
      }
    }
  }

  if (cards.length > 0) return cards

  // 3. Fallback tableau Markdown | Question | Réponse |
  for (const line of lines) {
    if (!line.trim().startsWith('|')) continue
    const parts = line
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean)
    if (parts.length < 2) continue
    if (/^[-:]+$/.test(parts[0]) || /^question|recto$/i.test(parts[0])) continue
    cards.push({ q: parts[0], a: parts[1] })
  }

  return cards
}

export function formatAnkiCardsText(cards: AnkiCard[]): string {
  return cards.map((c) => `Q: ${c.q}\nR: ${c.a}`).join('\n\n')
}

function normalizeSubjectId(raw: string): string | undefined {
  const s = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  if (s.includes('math')) return 'maths'
  if (s.includes('phys') || s.includes('chim')) return 'physique'
  if (s === 'si' || s === 'sii' || s.includes('industr') || s.includes('sciences de l')) return 'si'
  if (s.includes('info')) return 'info'
  if (s.includes('fran') || s.includes('philo')) return 'francais-philo'
  return undefined
}

/**
 * Parse une réponse complète issue de Gemini (format === METADATA / COURS / ANKI / SIMULATEUR ===).
 */
export function parseGeminiBundle(raw: string): ParsedGeminiBundle {
  const text = raw.trim()
  const sectionRe = /^===\s*(METADATA|MÉTADONNÉES|COURS|ANKI|SIMULATEUR)\s*===\s*$/gim
  const matches = Array.from(text.matchAll(sectionRe))

  if (matches.length === 0) {
    return {
      courseMarkdown: text,
      ankiCards: []
    }
  }

  const sections: Record<string, string> = {}
  for (let i = 0; i < matches.length; i++) {
    const key = matches[i][1].toUpperCase().replace('MÉTADONNÉES', 'METADATA')
    const start = (matches[i].index ?? 0) + matches[i][0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length
    sections[key] = text.slice(start, end).trim()
  }

  const result: ParsedGeminiBundle = {
    courseMarkdown: '',
    ankiCards: []
  }

  if (sections.METADATA) {
    const meta = sections.METADATA
    const matMatch = meta.match(/^mati[eè]re\s*:\s*(.+)$/im)
    const themeMatch = meta.match(/^th[eè]me\s*:\s*(.+)$/im)
    const titreMatch = meta.match(/^titre\s*:\s*(.+)$/im)
    const ordreMatch = meta.match(/^ordre\s*:\s*(\d+)/im)
    const simMatch = meta.match(/^simulateur\s*:\s*(.+)$/im)

    if (matMatch) result.subject = normalizeSubjectId(matMatch[1])
    if (themeMatch) result.theme = themeMatch[1].trim().replace(/^['"]|['"]$/g, '')
    if (titreMatch) result.title = titreMatch[1].trim().replace(/^['"]|['"]$/g, '')
    if (ordreMatch) result.order = Number.parseInt(ordreMatch[1], 10)
    if (simMatch) result.simFilename = simMatch[1].trim()
  }

  if (sections.COURS) {
    // Retire d'éventuelles balises ```markdown ... ``` autour du cours
    result.courseMarkdown = sections.COURS
      .replace(/^```(?:markdown|md)?\r?\n/i, '')
      .replace(/\r?\n```\s*$/, '')
      .trim()
  }

  if (sections.ANKI) {
    result.ankiCards = parseAnkiCardsText(sections.ANKI)
  }

  if (sections.SIMULATEUR) {
    result.simHtml = sections.SIMULATEUR
      .replace(/^```(?:html)?\r?\n/i, '')
      .replace(/\r?\n```\s*$/, '')
      .trim()
  }

  // Filet de sécurité : si Gemini a quand même mis un document HTML complet dans === COURS ===,
  // on l'extrait automatiquement vers simHtml pour éviter qu'il s'affiche en code brut !
  if (!result.simHtml && result.courseMarkdown) {
    const htmlFenceRe = /```html\r?\n([\s\S]*?(?:<!DOCTYPE html|<html)[\s\S]*?)```/i
    const match = result.courseMarkdown.match(htmlFenceRe)
    if (match) {
      result.simHtml = match[1].trim()
      result.courseMarkdown = result.courseMarkdown.replace(htmlFenceRe, '').replace(/\n{3,}/g, '\n\n').trim()
    }
  }

  // Normalise d'éventuels \(...\) et \[...\] oubliés par Gemini dans le cours en $...$ / $$...$$
  if (result.courseMarkdown) {
    result.courseMarkdown = result.courseMarkdown
      .replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner: string) => `\n$$\n${inner.trim()}\n$$\n`)
      .replace(/\\\((.+?)\\\)/g, (_m, inner: string) => `$${inner.trim()}$`)
  }

  return result
}
