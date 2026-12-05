<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  markdown: string
  title?: string
  theme?: string
  simHtml?: string
}>()

interface InlineToken {
  type: 'text' | 'strong' | 'em' | 'code' | 'math'
  value: string
}

type PreviewBlock =
  | { type: 'h1' | 'h2' | 'h3'; tokens: InlineToken[] }
  | { type: 'p'; tokens: InlineToken[] }
  | { type: 'math'; content: string }
  | { type: 'code'; content: string }
  | { type: 'sim' }
  | { type: 'list'; items: InlineToken[][] }
  | { type: 'callout'; kind: 'tip' | 'warning' | 'info'; title: string; blocks: PreviewBlock[] }
  | { type: 'table'; headers: InlineToken[][]; rows: InlineToken[][][] }

function prettifyLatex(tex: string): string {
  return tex
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
    .replace(/\\mathbb\{R\}/g, 'ℝ')
    .replace(/\\mathbb\{C\}/g, 'ℂ')
    .replace(/\\mathbb\{N\}/g, 'ℕ')
    .replace(/\\mathbb\{Z\}/g, 'ℤ')
    .replace(/\\mathbb\{Q\}/g, 'ℚ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\Omega/g, 'Ω')
    .replace(/\\theta/g, 'θ')
    .replace(/\\varphi|\\phi/g, 'φ')
    .replace(/\\pi/g, 'π')
    .replace(/\\xi/g, 'ξ')
    .replace(/\\tau/g, 'τ')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\varepsilon|\\epsilon/g, 'ε')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\gamma/g, 'γ')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\infty/g, '∞')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\pm/g, '±')
    .replace(/\\le|\\leq/g, '≤')
    .replace(/\\ge|\\geq/g, '≥')
    .replace(/\\neq/g, '≠')
    .replace(/\\approx/g, '≈')
    .replace(/\\to|\\rightarrow/g, '→')
    .replace(/\\Rightarrow/g, '⇒')
    .replace(/\\Leftrightarrow/g, '⇔')
    .replace(/\\forall/g, '∀')
    .replace(/\\exists/g, '∃')
    .replace(/\\in\b/g, '∈')
    .replace(/\\sum/g, '∑')
    .replace(/\\int/g, '∫')
    .replace(/\\vec\{([^{}]+)\}/g, '$1⃗')
    .replace(/\\overline\{([^{}]+)\}/g, '$1̄')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^{}]+)\}/g, '$1')
    .replace(/\\left|\\right/g, '')
    .replace(/\\,|\\;|\\!/g, ' ')
    .trim()
}

function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  const re = /(\$[^$\n]+\$|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) })
    }
    const raw = match[0]
    if (raw.startsWith('$') && raw.endsWith('$')) {
      tokens.push({ type: 'math', value: prettifyLatex(raw.slice(1, -1)) })
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'strong', value: raw.slice(2, -2) })
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) })
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ type: 'em', value: raw.slice(1, -1) })
    }
    lastIndex = re.lastIndex
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) })
  }
  return tokens
}

function parseBlocks(raw: string): PreviewBlock[] {
  // Retire frontmatter ou <script setup> éventuel
  const cleaned = raw
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .replace(/<script\s+setup>[\s\S]*?<\/script>\s*/gi, '')
    .trim()

  if (!cleaned) return []

  const lines = cleaned.split(/\r?\n/)
  const blocks: PreviewBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // Encadré ::: tip / warning / info
    const calloutMatch = trimmed.match(/^:::\s*(tip|warning|info|danger)(?:\s+(.*))?$/i)
    if (calloutMatch) {
      const rawKind = calloutMatch[1].toLowerCase()
      const kind: 'tip' | 'warning' | 'info' =
        rawKind === 'warning' || rawKind === 'danger' ? 'warning' : rawKind === 'info' ? 'info' : 'tip'
      const title =
        calloutMatch[2]?.trim() ||
        (kind === 'warning' ? 'Attention' : kind === 'info' ? 'Remarque' : 'Point méthode')
      const innerLines: string[] = []
      i++
      while (i < lines.length && lines[i].trim() !== ':::') {
        innerLines.push(lines[i])
        i++
      }
      i++
      blocks.push({
        type: 'callout',
        kind,
        title,
        blocks: parseBlocks(innerLines.join('\n'))
      })
      continue
    }

    // Bloc math $$...$$
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        blocks.push({ type: 'math', content: prettifyLatex(trimmed.slice(2, -2)) })
        i++
        continue
      }
      const mathLines: string[] = [trimmed.slice(2)]
      i++
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        mathLines.push(lines[i])
        i++
      }
      if (i < lines.length) {
        mathLines.push(lines[i].trim().slice(0, -2))
        i++
      }
      blocks.push({ type: 'math', content: prettifyLatex(mathLines.join('\n')) })
      continue
    }

    // Balise <iframe ...></iframe> -> rendu interactif en direct
    if (/^<iframe\b/i.test(trimmed)) {
      while (i < lines.length && !/<\/iframe>/i.test(lines[i])) {
        i++
      }
      i++
      blocks.push({ type: 'sim' })
      continue
    }

    // Bloc code ```
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      i++
      blocks.push({ type: 'code', content: codeLines.join('\n') })
      continue
    }

    // Titres
    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', tokens: tokenizeInline(trimmed.slice(4)) })
      i++
      continue
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', tokens: tokenizeInline(trimmed.slice(3)) })
      i++
      continue
    }
    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', tokens: tokenizeInline(trimmed.slice(2)) })
      i++
      continue
    }

    // Tableau Markdown
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const splitRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => tokenizeInline(cell.trim()))

      const headers = splitRow(trimmed)
      i += 2
      const rows: InlineToken[][][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitRow(lines[i]))
        i++
      }
      blocks.push({ type: 'table', headers, rows })
      continue
    }

    // Liste à puces ou numérotée
    if (/^(?:[-*+]|\d+\.)\s+/.test(trimmed)) {
      const items: InlineToken[][] = []
      while (i < lines.length && /^(?:[-*+]|\d+\.)\s+/.test(lines[i].trim())) {
        items.push(tokenizeInline(lines[i].trim().replace(/^(?:[-*+]|\d+\.)\s+/, '')))
        i++
      }
      blocks.push({ type: 'list', items })
      continue
    }

    // Paragraphe classique
    const paraLines: string[] = [trimmed]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(?:#{1,3}\s|:::|\$\$|```|\||[-*+]\s|\d+\.\s)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim())
      i++
    }
    blocks.push({ type: 'p', tokens: tokenizeInline(paraLines.join(' ')) })
  }

  return blocks
}

const blocks = computed(() => parseBlocks(props.markdown))
const hasSimBlockInMarkdown = computed(() => blocks.value.some((b) => b.type === 'sim'))
</script>

<template>
  <div class="course-preview">
    <div v-if="theme" class="course-preview-theme">{{ theme }}</div>
    <h1 v-if="title && blocks[0]?.type !== 'h1'" class="course-preview-h1">{{ title }}</h1>

    <p v-if="blocks.length === 0 && !(simHtml && simHtml.trim())" class="admin-muted" style="margin: 0">
      Aucun contenu à prévisualiser pour le moment.
    </p>

    <template v-for="(block, idx) in blocks" :key="idx">
      <h1 v-if="block.type === 'h1'" class="course-preview-h1">
        <template v-for="(t, ti) in block.tokens" :key="ti">
          <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
          <em v-else-if="t.type === 'em'">{{ t.value }}</em>
          <code v-else-if="t.type === 'code'">{{ t.value }}</code>
          <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
          <template v-else>{{ t.value }}</template>
        </template>
      </h1>

      <h2 v-else-if="block.type === 'h2'" class="course-preview-h2">
        <template v-for="(t, ti) in block.tokens" :key="ti">
          <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
          <em v-else-if="t.type === 'em'">{{ t.value }}</em>
          <code v-else-if="t.type === 'code'">{{ t.value }}</code>
          <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
          <template v-else>{{ t.value }}</template>
        </template>
      </h2>

      <h3 v-else-if="block.type === 'h3'" class="course-preview-h3">
        <template v-for="(t, ti) in block.tokens" :key="ti">
          <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
          <em v-else-if="t.type === 'em'">{{ t.value }}</em>
          <code v-else-if="t.type === 'code'">{{ t.value }}</code>
          <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
          <template v-else>{{ t.value }}</template>
        </template>
      </h3>

      <p v-else-if="block.type === 'p'" class="course-preview-p">
        <template v-for="(t, ti) in block.tokens" :key="ti">
          <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
          <em v-else-if="t.type === 'em'">{{ t.value }}</em>
          <code v-else-if="t.type === 'code'">{{ t.value }}</code>
          <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
          <template v-else>{{ t.value }}</template>
        </template>
      </p>

      <div v-else-if="block.type === 'math'" class="course-preview-math-block">
        {{ block.content }}
      </div>

      <pre v-else-if="block.type === 'code'" class="course-preview-code"><code>{{ block.content }}</code></pre>

      <div v-else-if="block.type === 'sim'" class="course-preview-sim-wrap">
        <iframe
          v-if="simHtml && simHtml.trim()"
          :srcdoc="simHtml"
          title="Aperçu interactif du simulateur"
          sandbox="allow-scripts"
          class="course-preview-sim"
        />
        <div v-else class="sim-placeholder">
          Bloc simulateur intégré (le rendu s'affichera dès que le code HTML est présent).
        </div>
      </div>

      <ul v-else-if="block.type === 'list'" class="course-preview-list">
        <li v-for="(item, li) in block.items" :key="li">
          <template v-for="(t, ti) in item" :key="ti">
            <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
            <em v-else-if="t.type === 'em'">{{ t.value }}</em>
            <code v-else-if="t.type === 'code'">{{ t.value }}</code>
            <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
            <template v-else>{{ t.value }}</template>
          </template>
        </li>
      </ul>

      <div v-else-if="block.type === 'callout'" class="course-preview-callout" :data-kind="block.kind">
        <div class="course-preview-callout-title">{{ block.title }}</div>
        <template v-for="(sub, si) in block.blocks" :key="si">
          <p v-if="sub.type === 'p'" class="course-preview-p">
            <template v-for="(t, ti) in sub.tokens" :key="ti">
              <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
              <em v-else-if="t.type === 'em'">{{ t.value }}</em>
              <code v-else-if="t.type === 'code'">{{ t.value }}</code>
              <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
              <template v-else>{{ t.value }}</template>
            </template>
          </p>
          <div v-else-if="sub.type === 'math'" class="course-preview-math-block">
            {{ sub.content }}
          </div>
          <ul v-else-if="sub.type === 'list'" class="course-preview-list">
            <li v-for="(item, li) in sub.items" :key="li">
              <template v-for="(t, ti) in item" :key="ti">
                <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
                <em v-else-if="t.type === 'em'">{{ t.value }}</em>
                <code v-else-if="t.type === 'code'">{{ t.value }}</code>
                <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
                <template v-else>{{ t.value }}</template>
              </template>
            </li>
          </ul>
        </template>
      </div>

      <table v-else-if="block.type === 'table'" class="course-preview-table">
        <thead>
          <tr>
            <th v-for="(cell, ci) in block.headers" :key="ci">
              <template v-for="(t, ti) in cell" :key="ti">
                <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
                <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
                <template v-else>{{ t.value }}</template>
              </template>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, ri) in block.rows" :key="ri">
            <td v-for="(cell, ci) in row" :key="ci">
              <template v-for="(t, ti) in cell" :key="ti">
                <strong v-if="t.type === 'strong'">{{ t.value }}</strong>
                <em v-else-if="t.type === 'em'">{{ t.value }}</em>
                <code v-else-if="t.type === 'code'">{{ t.value }}</code>
                <span v-else-if="t.type === 'math'" class="course-preview-math-inline">{{ t.value }}</span>
                <template v-else>{{ t.value }}</template>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </template>

    <div v-if="simHtml && simHtml.trim() && !hasSimBlockInMarkdown" class="course-preview-sim-wrap">
      <div class="course-preview-theme" style="margin-top: 12px">Aperçu interactif du simulateur</div>
      <iframe
        :srcdoc="simHtml"
        title="Aperçu interactif du simulateur"
        sandbox="allow-scripts"
        class="course-preview-sim"
      />
    </div>
  </div>
</template>
