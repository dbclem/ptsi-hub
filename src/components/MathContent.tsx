import type { ReactNode } from 'react';
import katex from 'katex';
import { InteractiveFallback, InteractivePanel } from './InteractivePanel';
import { getInteractiveModule } from './interactiveRegistry';

export type MathToken =
  | { type: 'text'; value: string }
  | { type: 'inline-math'; value: string }
  | { type: 'display-math'; value: string };

const MATH_TOKEN_RE = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

export function tokenizeMathContent(input: string): MathToken[] {
  const tokens: MathToken[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(MATH_TOKEN_RE)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, matchIndex) });
    }
    if (match[1] !== undefined) {
      tokens.push({ type: 'display-math', value: match[1].trim() });
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'inline-math', value: match[2].trim() });
    }
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}

export interface RenderedMathFragment {
  ok: boolean;
  html: string;
  error?: string;
}

export function normalizeLatexExpression(expression: string): string {
  let normalized = expression
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&le;/g, '\\le')
    .replace(/&ge;/g, '\\ge');

  // Corrige les commandes \cdot placées par erreur dans \text{...} (ex. \text{ rad\cdot s^{-1}})
  normalized = normalized.replace(
    /\\text\{([^{}]*)\\cdot\s*([a-zA-Z]+)\^\{([^{}]+)\}\}/g,
    '\\text{$1}\\cdot\\text{$2}^{$3}',
  );
  let prev: string;
  do {
    prev = normalized;
    normalized = normalized.replace(
      /\\text\{([^{}]*)\\cdot\s*([^{}]*)\}/g,
      '\\text{$1}\\cdot\\text{$2}',
    );
  } while (normalized !== prev);

  return normalized;
}

export function renderKatexSafe(
  expression: string,
  displayMode: boolean,
  strictErrorReporting = false,
): RenderedMathFragment {
  const normalized = normalizeLatexExpression(expression);
  if (!strictErrorReporting) {
    return {
      ok: true,
      html: katex.renderToString(normalized, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
      }),
    };
  }
  try {
    return {
      ok: true,
      html: katex.renderToString(normalized, {
        displayMode,
        throwOnError: true,
        strict: 'ignore',
      }),
    };
  } catch (err) {
    return {
      ok: false,
      html: '',
      error: err instanceof Error ? err.message : 'Erreur de syntaxe LaTeX',
    };
  }
}

export type TableAlignment = 'left' | 'center' | 'right';

export interface ListItemNode {
  content: string;
  subItems: string[];
  nestedBlocks?: MarkdownBlock[];
}

export type MarkdownBlock =
  | { type: 'hr' }
  | { type: 'heading'; level: 4 | 5; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'display-math'; expression: string }
  | { type: 'blockquote'; blocks: MarkdownBlock[] }
  | { type: 'details'; summary: string; blocks: MarkdownBlock[] }
  | { type: 'table'; headers: string[]; alignments: TableAlignment[]; rows: string[][] }
  | { type: 'list'; ordered: boolean; items: ListItemNode[] }
  | { type: 'interactive'; id: string }
  | { type: 'paragraph'; text: string };

const HR_RE = /^\s*(?:---+|___+|\*\*\*+)\s*$/;
const H4_RE = /^(#{4,5})\s+(.+)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const UL_ITEM_RE = /^[-*]\s+(.*)$/;
const OL_ITEM_RE = /^\d+\.\s+(.*)$/;
const NESTED_ITEM_RE = /^(?:\s{2,}|\t)(?:[-*]|\d+\.)\s+(.*)$/;
const DETAILS_OPEN_RE = /^<details(?:\s[^>]*)?>$/i;
const DETAILS_CLOSE_RE = /^<\/details>$/i;
const SUMMARY_INLINE_RE = /^<summary>([\s\S]*?)<\/summary>$/i;
const INTERACTIVE_DIRECTIVE_RE =
  /^:::interactive\{\s*id\s*=\s*(?:"([^"]+)"|'([^']+)')\s*\}\s*$/;

export function parseInteractiveDirective(line: string): string | null {
  const match = line.trim().match(INTERACTIVE_DIRECTIVE_RE);
  if (!match) return null;
  const id = (match[1] ?? match[2] ?? '').trim();
  return id.length > 0 ? id : null;
}

function dedentLines(lines: string[]): string[] {
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  if (nonEmpty.length === 0) return lines;
  const minIndent = Math.min(
    ...nonEmpty.map((l) => {
      const m = l.match(/^(\s*)/);
      return m ? m[1].length : 0;
    }),
  );
  if (minIndent === 0) return lines;
  return lines.map((l) => (l.length >= minIndent ? l.slice(minIndent) : l.trimStart()));
}

function normalizeSafeHtml(raw: string): string {
  // Normalise les balises HTML éditoriales simples utilisées dans les cours Markdown
  // sans altérer les blocs de code ni les formules mathématiques.
  const segments = raw.split(/(```[\s\S]*?```)/g);
  return segments
    .map((segment, idx) => {
      if (idx % 2 === 1) {
        return segment;
      }
      return segment
        .replace(/^(\s*)<details(?:\s[^>]*)?>\s*(<summary>[\s\S]*?<\/summary>)/gim, '$1<details>\n$1$2')
        .replace(/^(\s*)(<summary>[\s\S]*?<\/summary>)\s*(\S)/gim, '$1$2\n$1$3')
        .replace(/([^\n\s])\s*<\/details>/gi, '$1\n</details>')
        .replace(/<code>([\s\S]*?)<\/code>/gi, '`$1`')
        .replace(/<b>([\s\S]*?)<\/b>/gi, '**$1**')
        .replace(/<strong>([\s\S]*?)<\/strong>/gi, '**$1**')
        .replace(/<i>([\s\S]*?)<\/i>/gi, '*$1*')
        .replace(/<em>([\s\S]*?)<\/em>/gi, '*$1*')
        .replace(/^\s*<\/?ul>\s*$/gim, '')
        .replace(/^\s*<li>([\s\S]*?)(?:<\/li>)?\s*$/gim, '- $1')
        .replace(/<\/li>/gi, '');
    })
    .join('\n');
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let inCode = false;
  let inMath = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '\\' && i + 1 < trimmed.length) {
      current += ch + trimmed[i + 1];
      i += 1;
      continue;
    }
    if (ch === '`' && !inMath) {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '$' && !inCode) {
      inMath = !inMath;
      current += ch;
      continue;
    }
    if (ch === '|' && !inCode && !inMath) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(sepLine: string): TableAlignment[] {
  return splitTableRow(sepLine).map((cell) => {
    const trimmed = cell.trim();
    const left = trimmed.startsWith(':');
    const right = trimmed.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index];
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('```')) return true;
  if (parseInteractiveDirective(trimmed) !== null) return true;
  if (trimmed.startsWith('$$')) return true;
  if (DETAILS_OPEN_RE.test(trimmed)) return true;
  if (HR_RE.test(trimmed)) return true;
  if (H4_RE.test(trimmed)) return true;
  if (trimmed.startsWith('>')) return true;
  if (UL_ITEM_RE.test(line) || OL_ITEM_RE.test(line)) return true;
  if (
    trimmed.includes('|') &&
    index + 1 < lines.length &&
    TABLE_SEP_RE.test(lines[index + 1])
  ) {
    return true;
  }
  return false;
}

function consumeDetailsBlock(
  lines: string[],
  startIndex: number,
): { block: Extract<MarkdownBlock, { type: 'details' }>; nextIndex: number } {
  const innerLines: string[] = [];
  let i = startIndex + 1;
  let depth = 1;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (DETAILS_OPEN_RE.test(trimmed)) {
      depth += 1;
    } else if (DETAILS_CLOSE_RE.test(trimmed)) {
      depth -= 1;
      if (depth === 0) {
        i += 1;
        break;
      }
    }
    innerLines.push(lines[i]);
    i += 1;
  }

  const dedented = dedentLines(innerLines);
  let summary = 'Afficher le détail';
  const bodyLines: string[] = [];
  let summaryFound = false;

  for (const l of dedented) {
    const t = l.trim();
    if (!summaryFound) {
      const m = t.match(SUMMARY_INLINE_RE);
      if (m) {
        summary = m[1].trim() || summary;
        summaryFound = true;
        continue;
      }
    }
    bodyLines.push(l);
  }

  return {
    block: {
      type: 'details',
      summary,
      blocks: parseMarkdownBlocksInternal(bodyLines.join('\n')),
    },
    nextIndex: i,
  };
}

function parseMarkdownBlocksInternal(normalizedContent: string): MarkdownBlock[] {
  const lines = normalizedContent.replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Inline interactive module directive: :::interactive{id="..."}
    const interactiveId = parseInteractiveDirective(trimmed);
    if (interactiveId !== null) {
      blocks.push({ type: 'interactive', id: interactiveId });
      i += 1;
      continue;
    }

    // Collapsible <details> block
    if (DETAILS_OPEN_RE.test(trimmed)) {
      const { block, nextIndex } = consumeDetailsBlock(lines, i);
      blocks.push(block);
      i = nextIndex;
      continue;
    }

    // Display math: single-line $$...$$ OR multiline $$ / $$\begin{aligned} ... \end{aligned}$$
    if (trimmed.startsWith('$$')) {
      const afterOpening = trimmed.slice(2);
      const inlineCloseIndex = afterOpening.indexOf('$$');
      if (inlineCloseIndex >= 0) {
        const expression = afterOpening.slice(0, inlineCloseIndex).trim();
        if (expression) {
          blocks.push({ type: 'display-math', expression });
        }
        const trailing = afterOpening.slice(inlineCloseIndex + 2).trim();
        if (trailing) {
          blocks.push({ type: 'paragraph', text: trailing });
        }
        i += 1;
        continue;
      }

      const exprLines: string[] = [];
      if (afterOpening.trim()) {
        exprLines.push(afterOpening.trim());
      }
      i += 1;
      while (i < lines.length) {
        const cur = lines[i];
        const closePos = cur.indexOf('$$');
        if (closePos >= 0) {
          const beforeClose = cur.slice(0, closePos).trim();
          if (beforeClose) {
            exprLines.push(beforeClose);
          }
          const trailing = cur.slice(closePos + 2).trim();
          i += 1;
          blocks.push({ type: 'display-math', expression: exprLines.join('\n').trim() });
          if (trailing) {
            blocks.push({ type: 'paragraph', text: trailing });
          }
          break;
        }
        exprLines.push(cur);
        i += 1;
      }
      if (i >= lines.length && exprLines.length > 0 && blocks[blocks.length - 1]?.type !== 'display-math') {
        blocks.push({ type: 'display-math', expression: exprLines.join('\n').trim() });
      }
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // H4 / H5 headings
    const headingMatch = trimmed.match(H4_RE);
    if (headingMatch) {
      const level = headingMatch[1].length >= 5 ? 5 : 4;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        blocks: parseMarkdownBlocksInternal(quoteLines.join('\n')),
      });
      continue;
    }

    // Pipe table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[i + 1]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && !HR_RE.test(lines[i])) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed) break;
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Lists (unordered / ordered)
    const ulMatch = line.match(UL_ITEM_RE);
    const olMatch = line.match(OL_ITEM_RE);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const itemRe = ordered ? OL_ITEM_RE : UL_ITEM_RE;
      const items: ListItemNode[] = [];

      while (i < lines.length) {
        const currentLine = lines[i];
        const currentTrimmed = currentLine.trim();
        const m = currentLine.match(itemRe);
        if (m) {
          items.push({ content: m[1].trim(), subItems: [] });
          i += 1;
          continue;
        }
        // Nested <details> block inside a list item (e.g. verification answers)
        if (
          items.length > 0 &&
          /^(?:\s{2,}|\t)<details(?:\s[^>]*)?>$/i.test(currentLine)
        ) {
          const { block, nextIndex } = consumeDetailsBlock(lines, i);
          const last = items[items.length - 1];
          last.nestedBlocks = [...(last.nestedBlocks ?? []), block];
          i = nextIndex;
          continue;
        }
        // Indented multiline $$ display math inside a list item
        if (items.length > 0 && /^(?:\s{2,}|\t)\$\$/.test(currentLine)) {
          const mathLines: string[] = [currentTrimmed];
          i += 1;
          if (!currentTrimmed.slice(2).includes('$$')) {
            while (i < lines.length) {
              mathLines.push(lines[i].trim());
              const hasClose = lines[i].includes('$$');
              i += 1;
              if (hasClose) break;
            }
          }
          const nestedMathBlocks = parseMarkdownBlocksInternal(mathLines.join('\n'));
          const last = items[items.length - 1];
          last.nestedBlocks = [...(last.nestedBlocks ?? []), ...nestedMathBlocks];
          continue;
        }
        const nested = currentLine.match(NESTED_ITEM_RE);
        if (nested && items.length > 0) {
          items[items.length - 1].subItems.push(nested[1].trim());
          i += 1;
          continue;
        }
        if (/^(?:\s{2,}|\t)\S/.test(currentLine) && items.length > 0) {
          const cont = currentTrimmed;
          const last = items[items.length - 1];
          if (last.subItems.length > 0) {
            last.subItems[last.subItems.length - 1] += ` ${cont}`;
          } else {
            last.content += `\n${cont}`;
          }
          i += 1;
          continue;
        }
        if (!currentTrimmed) {
          if (
            i + 1 < lines.length &&
            (itemRe.test(lines[i + 1]) ||
              /^(?:\s{2,}|\t)<details(?:\s[^>]*)?>$/i.test(lines[i + 1]))
          ) {
            i += 1;
            continue;
          }
          break;
        }
        break;
      }

      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length && !isBlockStart(lines, i)) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n').trim() });
  }

  return blocks;
}

const DEMO_PREFIX_RE =
  /^\*{1,2}((?:D[ée]monstration|Preuve)s?(?:[^*\n]{0,80}?))\*{1,2}\s*(?:[:.]\s*)?([\s\S]*)$/i;
const PAREN_INLINE_DEMO_RE =
  /\s*\(\s*\*{1,2}((?:D[ée]monstration|Preuve)s?(?:\s*\([^)\n]{1,40}\))?)\*{1,2}\s*:\s*([\s\S]+?)\)\s*\.?\s*$/i;
const INLINE_DEMO_RE =
  /\s+\*{1,2}((?:D[ée]monstration|Preuve)s?(?:\s*\([^)\n]{1,60}\))?)\*{1,2}\s*:\s*([\s\S]+)$/i;
const DEMO_CONCLUDING_RE =
  /^(?:D['’]o[ùu](?:\s|$)|Donc(?:\s|,|$)|On en d[ée]duit\b|Par cons[ée]quent(?:\s|,|$)|Ainsi(?:\s|,|$)|Ce qui\b|CQFD\b|Finalement(?:\s|,|$)|On obtient\b)/i;

function formatDemoSummary(raw: string): string {
  const cleaned = raw.replace(/[:.\s]+$/, '').trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function matchDemoPrefix(text: string): { summary: string; rest: string } | null {
  const trimmed = text.trim();
  const match = trimmed.match(DEMO_PREFIX_RE);
  if (!match) return null;
  const summary = formatDemoSummary(match[1]);
  if (!summary) return null;
  return { summary, rest: match[2].trim() };
}

function splitInlineDemo(
  text: string,
): { before: string; summary: string; rest: string } | null {
  if (matchDemoPrefix(text)) return null;

  const parenMatch = text.match(PAREN_INLINE_DEMO_RE);
  if (parenMatch && parenMatch.index !== undefined && parenMatch.index > 0) {
    const before = text.slice(0, parenMatch.index).replace(/\s*:\s*$/, '').trim();
    const summary = formatDemoSummary(parenMatch[1]);
    const rest = parenMatch[2].trim();
    if (before && summary && rest) {
      return { before, summary, rest };
    }
  }

  const inlineMatch = text.match(INLINE_DEMO_RE);
  if (inlineMatch && inlineMatch.index !== undefined && inlineMatch.index > 0) {
    const before = text.slice(0, inlineMatch.index).replace(/\s*:\s*$/, '').trim();
    const summary = formatDemoSummary(inlineMatch[1]);
    const rest = inlineMatch[2].trim();
    if (before && summary && rest) {
      return { before, summary, rest };
    }
  }

  return null;
}

function splitParagraphAtDemo(text: string): { before: string; demo: string } | null {
  const lines = text.split('\n');
  for (let idx = 1; idx < lines.length; idx += 1) {
    if (matchDemoPrefix(lines[idx])) {
      return {
        before: lines.slice(0, idx).join('\n').trim(),
        demo: lines.slice(idx).join('\n').trim(),
      };
    }
  }
  return null;
}

function collapseDemonstrations(
  blocks: MarkdownBlock[],
  insideDetails = false,
): MarkdownBlock[] {
  if (insideDetails) {
    return blocks;
  }

  // Pré-passe : scinde les paragraphes contenant une démonstration (sur ligne suivante ou en fin de ligne)
  const expanded: MarkdownBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'paragraph') {
      const split = splitParagraphAtDemo(block.text);
      if (split && split.before) {
        expanded.push({ type: 'paragraph', text: split.before });
        expanded.push({ type: 'paragraph', text: split.demo });
        continue;
      }
      const inlineSplit = splitInlineDemo(block.text);
      if (inlineSplit) {
        expanded.push({ type: 'paragraph', text: inlineSplit.before });
        expanded.push({
          type: 'paragraph',
          text: `**${inlineSplit.summary}** : ${inlineSplit.rest}`,
        });
        continue;
      }
    }
    expanded.push(block);
  }

  const out: MarkdownBlock[] = [];
  let i = 0;

  while (i < expanded.length) {
    const block = expanded[i];

    if (block.type === 'blockquote') {
      out.push({
        type: 'blockquote',
        blocks: collapseDemonstrations(block.blocks, false),
      });
      i += 1;
      continue;
    }

    if (block.type === 'details') {
      out.push(block);
      i += 1;
      continue;
    }

    if (block.type === 'list') {
      const nextItems: ListItemNode[] = block.items.map((item) => {
        let content = item.content;
        const keptSubItems: string[] = [];
        const nestedBlocks: MarkdownBlock[] = [...(item.nestedBlocks ?? [])];

        // Cas 1 : démonstration dans une ligne de continuation de l'item
        const split = splitParagraphAtDemo(content);
        if (split && split.before) {
          const demoMatch = matchDemoPrefix(split.demo);
          if (demoMatch) {
            content = split.before;
            const inner: MarkdownBlock[] = [];
            if (demoMatch.rest) {
              inner.push({ type: 'paragraph', text: demoMatch.rest });
            }
            // Absorbe les display-math imbriqués qui suivent directement
            while (nestedBlocks.length > 0 && nestedBlocks[0].type === 'display-math') {
              inner.push(nestedBlocks.shift()!);
            }
            if (inner.length > 0) {
              nestedBlocks.unshift({
                type: 'details',
                summary: demoMatch.summary,
                blocks: inner,
              });
            }
          }
        } else {
          // Cas 1b : démonstration/preuve en fin de ligne dans l'item (ex. "... *Preuve* : ..." ou "(*preuve* : ...)")
          const inlineSplit = splitInlineDemo(content);
          if (inlineSplit) {
            content = inlineSplit.before;
            const inner: MarkdownBlock[] = [{ type: 'paragraph', text: inlineSplit.rest }];
            while (nestedBlocks.length > 0 && nestedBlocks[0].type === 'display-math') {
              inner.push(nestedBlocks.shift()!);
            }
            nestedBlocks.unshift({
              type: 'details',
              summary: inlineSplit.summary,
              blocks: inner,
            });
          }
        }

        // Cas 2 : sous-item de liste qui est une démonstration (ex. - *Démonstration (...)* : ...)
        for (const sub of item.subItems) {
          const subDemo = matchDemoPrefix(sub);
          if (subDemo && subDemo.rest) {
            nestedBlocks.push({
              type: 'details',
              summary: subDemo.summary,
              blocks: [{ type: 'paragraph', text: subDemo.rest }],
            });
          } else {
            keptSubItems.push(sub);
          }
        }

        return {
          content,
          subItems: keptSubItems,
          nestedBlocks: nestedBlocks.length > 0 ? nestedBlocks : undefined,
        };
      });

      // Cas 3 : tout item de liste non ordonnée dont le texte entier est une démonstration
      // (même mélangé avec des items normaux) est converti en bloc <details> repliable.
      if (!block.ordered && nextItems.some((it) => matchDemoPrefix(it.content) !== null)) {
        let buffer: ListItemNode[] = [];
        const flushBuffer = () => {
          if (buffer.length > 0) {
            out.push({ type: 'list', ordered: false, items: buffer });
            buffer = [];
          }
        };
        for (const it of nextItems) {
          const demo = matchDemoPrefix(it.content);
          if (demo) {
            flushBuffer();
            const inner: MarkdownBlock[] = [];
            if (demo.rest) inner.push({ type: 'paragraph', text: demo.rest });
            if (it.nestedBlocks) inner.push(...it.nestedBlocks);
            out.push({
              type: 'details',
              summary: demo.summary,
              blocks: inner.length > 0 ? inner : [{ type: 'paragraph', text: it.content }],
            });
          } else {
            buffer.push(it);
          }
        }
        flushBuffer();
      } else {
        out.push({
          type: 'list',
          ordered: block.ordered,
          items: nextItems,
        });
      }
      i += 1;
      continue;
    }

    if (block.type === 'paragraph') {
      const demo = matchDemoPrefix(block.text);
      if (demo) {
        const innerBlocks: MarkdownBlock[] = [];
        if (demo.rest) {
          innerBlocks.push({ type: 'paragraph', text: demo.rest });
        }

        let j = i + 1;
        // Si l'en-tête était seul (ex. **Démonstration :** ou *Démonstration.*),
        // absorber le bloc qui constitue le corps de la preuve
        if (innerBlocks.length === 0 && j < expanded.length) {
          const nextBlock = expanded[j];
          if (
            nextBlock.type === 'list' ||
            nextBlock.type === 'table' ||
            nextBlock.type === 'display-math' ||
            nextBlock.type === 'paragraph'
          ) {
            innerBlocks.push(nextBlock);
            j += 1;
          }
        }

        // Absorbe les équations display-math (ou tableaux introduits par ':') qui suivent immédiatement
        let absorbedMath = innerBlocks.some((b) => b.type === 'display-math');
        while (j < expanded.length) {
          const candidate = expanded[j];
          if (candidate.type === 'display-math') {
            innerBlocks.push(candidate);
            absorbedMath = true;
            j += 1;
            continue;
          }
          if (
            candidate.type === 'table' &&
            demo.rest.endsWith(':') &&
            innerBlocks.length === 1
          ) {
            innerBlocks.push(candidate);
            j += 1;
            continue;
          }
          if (
            absorbedMath &&
            candidate.type === 'paragraph' &&
            DEMO_CONCLUDING_RE.test(candidate.text.trim()) &&
            !matchDemoPrefix(candidate.text)
          ) {
            innerBlocks.push(candidate);
            absorbedMath = false;
            j += 1;
            continue;
          }
          break;
        }

        if (innerBlocks.length > 0) {
          out.push({
            type: 'details',
            summary: demo.summary,
            blocks: innerBlocks,
          });
          i = j;
          continue;
        }
      }
    }

    out.push(block);
    i += 1;
  }

  return out;
}

export function parseMarkdownBlocks(rawContent: string): MarkdownBlock[] {
  return collapseDemonstrations(parseMarkdownBlocksInternal(normalizeSafeHtml(rawContent)));
}

export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'inline-math'; value: string }
  | { type: 'display-math'; value: string }
  | { type: 'br' }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] };

function findClosingDollar(text: string, start: number): number {
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '\\' && i + 1 < text.length) {
      i += 1;
      continue;
    }
    if (text[i] === '\n') {
      return -1;
    }
    if (text[i] === '$') {
      return i;
    }
  }
  return -1;
}

function findClosingDelimiter(text: string, start: number, delimiter: '**' | '*'): number {
  let i = start;
  while (i < text.length) {
    // Sauter les spans protégés ($$...$$, $...$, `...`)
    if (text.startsWith('$$', i)) {
      const end = text.indexOf('$$', i + 2);
      if (end >= 0) {
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '$') {
      const end = findClosingDollar(text, i + 1);
      if (end >= 0) {
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end >= 0) {
        i = end + 1;
        continue;
      }
    }
    if (delimiter === '**') {
      if (text.startsWith('**', i)) {
        return i;
      }
    } else {
      if (text.startsWith('**', i)) {
        // Ne pas confondre ** avec une fermeture d'italique * si un bloc ** s'ouvre
        const closeBold = findClosingDelimiter(text, i + 2, '**');
        if (closeBold >= 0) {
          i = closeBold + 2;
          continue;
        }
      }
      if (text[i] === '*' && text[i - 1] !== ' ' && text[i + 1] !== '*') {
        return i;
      }
    }
    i += 1;
  }
  return -1;
}

export function parseInlineNodes(line: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf.length > 0) {
      nodes.push({ type: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < line.length) {
    // 1. Display math $$...$$
    if (line.startsWith('$$', i)) {
      const end = line.indexOf('$$', i + 2);
      if (end > i + 2) {
        flushText();
        nodes.push({ type: 'display-math', value: line.slice(i + 2, end).trim() });
        i = end + 2;
        continue;
      }
    }

    // 2. Inline math $...$
    if (line[i] === '$' && line[i + 1] !== '$') {
      const end = findClosingDollar(line, i + 1);
      if (end > i + 1) {
        flushText();
        nodes.push({ type: 'inline-math', value: line.slice(i + 1, end).trim() });
        i = end + 1;
        continue;
      }
    }

    // 3. Inline code `...`
    if (line[i] === '`') {
      const end = line.indexOf('`', i + 1);
      if (end > i + 1) {
        flushText();
        nodes.push({ type: 'code', value: line.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // 4. <br> / <br/> / <br />
    if (line[i] === '<') {
      const brMatch = line.slice(i).match(/^<br\s*\/?>/i);
      if (brMatch) {
        flushText();
        nodes.push({ type: 'br' });
        i += brMatch[0].length;
        continue;
      }
    }

    // 5. Gras **...** (pouvant contenir $...$, `...`, *...*)
    if (line.startsWith('**', i)) {
      const end = findClosingDelimiter(line, i + 2, '**');
      if (end > i + 2) {
        flushText();
        nodes.push({
          type: 'strong',
          children: parseInlineNodes(line.slice(i + 2, end)),
        });
        i = end + 2;
        continue;
      }
    }

    // 6. Italique *...* (pouvant contenir $...$, `...`)
    if (line[i] === '*' && line[i + 1] !== '*' && line[i + 1] !== ' ' && i + 1 < line.length) {
      const end = findClosingDelimiter(line, i + 1, '*');
      if (end > i + 1) {
        flushText();
        nodes.push({
          type: 'em',
          children: parseInlineNodes(line.slice(i + 1, end)),
        });
        i = end + 1;
        continue;
      }
    }

    textBuf += line[i];
    i += 1;
  }

  flushText();
  return nodes;
}

function renderInlineNodes(
  nodes: InlineNode[],
  reportErrors: boolean,
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case 'text':
        return <span key={key}>{node.value}</span>;
      case 'br':
        return <br key={key} />;
      case 'code':
        return (
          <code key={key} className="reading-inline-code">
            {node.value}
          </code>
        );
      case 'strong':
        return (
          <strong key={key} className="reading-strong">
            {renderInlineNodes(node.children, reportErrors, key)}
          </strong>
        );
      case 'em':
        return <em key={key}>{renderInlineNodes(node.children, reportErrors, key)}</em>;
      case 'inline-math': {
        const rendered = renderKatexSafe(node.value, false, reportErrors);
        if (!rendered.ok) {
          return (
            <span key={key} className="math-error" title={rendered.error}>
              [Erreur LaTeX : {node.value}]
            </span>
          );
        }
        return (
          <span
            key={key}
            className="math-inline"
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        );
      }
      case 'display-math': {
        const rendered = renderKatexSafe(node.value, true, reportErrors);
        if (!rendered.ok) {
          return (
            <div key={key} className="math-error math-error--block" role="alert">
              Erreur KaTeX : {rendered.error}
            </div>
          );
        }
        return (
          <div
            key={key}
            className="math-display"
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        );
      }
    }
  });
}

function renderRichInlineLine(
  line: string,
  reportErrors: boolean,
  keyPrefix: string,
): ReactNode[] {
  return renderInlineNodes(parseInlineNodes(line), reportErrors, keyPrefix);
}

function renderMultilineInline(
  text: string,
  reportErrors: boolean,
  keyPrefix: string,
): ReactNode {
  const lines = text.split('\n');
  if (lines.length === 1) {
    return renderRichInlineLine(lines[0], reportErrors, keyPrefix);
  }
  return lines.map((line, index) => (
    <span key={`${keyPrefix}-l-${index}`}>
      {index > 0 && <br />}
      {renderRichInlineLine(line, reportErrors, `${keyPrefix}-l-${index}`)}
    </span>
  ));
}

export function MathInlineText({
  text,
  reportErrors = false,
}: {
  text: string;
  reportErrors?: boolean;
}) {
  return <>{renderRichInlineLine(text, reportErrors, 'inline')}</>;
}

export type CalloutVariant = 'default' | 'method' | 'warning';

const WARNING_CALLOUT_RE =
  /^(?:attention|pi[èe]ge|erreur|vigilance|danger|alerte|avertissement|proof\b)/i;
const METHOD_CALLOUT_RE =
  /^(?:m[ée]thode|remarque|astuce|conseil|protocole|note\s+exp[ée]rimentale)/i;

export function detectCalloutVariant(blocks: MarkdownBlock[]): CalloutVariant {
  const first = blocks[0];
  if (!first) return 'default';
  const raw =
    first.type === 'paragraph' || first.type === 'heading' ? first.text : '';
  const cleaned = raw
    .trim()
    .replace(/^[*_`—–:\-\s]+/, '')
    .trim();
  if (!cleaned) return 'default';
  if (WARNING_CALLOUT_RE.test(cleaned)) return 'warning';
  if (METHOD_CALLOUT_RE.test(cleaned)) return 'method';
  return 'default';
}

function renderBlocks(
  blocks: MarkdownBlock[],
  reportErrors: boolean,
  keyPrefix: string,
): ReactNode {
  return blocks.map((block, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (block.type) {
      case 'hr':
        return <hr key={key} className="reading-hr" />;

      case 'heading':
        return block.level === 5 ? (
          <h5 key={key} className="reading-h5">
            {renderRichInlineLine(block.text, reportErrors, key)}
          </h5>
        ) : (
          <h4 key={key} className="reading-h4">
            {renderRichInlineLine(block.text, reportErrors, key)}
          </h4>
        );

      case 'code':
        return (
          <pre key={key} className="reading-code-block">
            <code>{block.code}</code>
          </pre>
        );

      case 'display-math': {
        const rendered = renderKatexSafe(block.expression, true, reportErrors);
        if (!rendered.ok) {
          return (
            <div key={key} className="math-error math-error--block" role="alert">
              Erreur KaTeX : {rendered.error}
            </div>
          );
        }
        return (
          <div
            key={key}
            className="math-display"
            dangerouslySetInnerHTML={{ __html: rendered.html }}
          />
        );
      }

      case 'blockquote': {
        const variant = detectCalloutVariant(block.blocks);
        const variantClass =
          variant === 'warning'
            ? ' callout--warning'
            : variant === 'method'
              ? ' callout--method'
              : '';
        return (
          <blockquote key={key} className={`callout${variantClass} reading-blockquote`}>
            {renderBlocks(block.blocks, reportErrors, `${key}-q`)}
          </blockquote>
        );
      }

      case 'details':
        return (
          <details key={key} className="reading-details">
            <summary className="reading-details__summary">
              {renderRichInlineLine(block.summary, reportErrors, `${key}-sum`)}
            </summary>
            <div className="reading-details__body">
              {renderBlocks(block.blocks, reportErrors, `${key}-det`)}
            </div>
          </details>
        );

      case 'table':
        return (
          <div key={key} className="editorial-table-wrap">
            <table className="editorial-table">
              <thead>
                <tr>
                  {block.headers.map((header, colIdx) => {
                    const align = block.alignments[colIdx] ?? 'left';
                    const alignClass =
                      align === 'center'
                        ? 'align-center'
                        : align === 'right'
                          ? 'align-right'
                          : undefined;
                    return (
                      <th key={`${key}-th-${colIdx}`} className={alignClass}>
                        {renderRichInlineLine(header, reportErrors, `${key}-th-${colIdx}`)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIdx) => (
                  <tr key={`${key}-tr-${rowIdx}`}>
                    {block.headers.map((_, colIdx) => {
                      const align = block.alignments[colIdx] ?? 'left';
                      const alignClass =
                        align === 'center'
                          ? 'align-center'
                          : align === 'right'
                            ? 'align-right'
                            : undefined;
                      const cellText = row[colIdx] ?? '';
                      return (
                        <td key={`${key}-td-${rowIdx}-${colIdx}`} className={alignClass}>
                          {renderRichInlineLine(
                            cellText,
                            reportErrors,
                            `${key}-td-${rowIdx}-${colIdx}`,
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'list': {
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag key={key} className="reading-list">
            {block.items.map((item, itemIdx) => (
              <li key={`${key}-li-${itemIdx}`} className="reading-list__item">
                {renderMultilineInline(item.content, reportErrors, `${key}-li-${itemIdx}`)}
                {item.subItems.length > 0 && (
                  <ul className="reading-list reading-list--nested">
                    {item.subItems.map((sub, subIdx) => (
                      <li key={`${key}-sub-${itemIdx}-${subIdx}`} className="reading-list__item">
                        {renderRichInlineLine(
                          sub,
                          reportErrors,
                          `${key}-sub-${itemIdx}-${subIdx}`,
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {item.nestedBlocks && item.nestedBlocks.length > 0 && (
                  <div className="reading-list__nested-blocks">
                    {renderBlocks(
                      item.nestedBlocks,
                      reportErrors,
                      `${key}-nb-${itemIdx}`,
                    )}
                  </div>
                )}
              </li>
            ))}
          </ListTag>
        );
      }

      case 'interactive': {
        const mod = getInteractiveModule(block.id);
        if (!mod) {
          return <InteractiveFallback key={key} id={block.id} inline />;
        }
        const Component = mod.component;
        if (mod.selfFramed) {
          return <Component key={key} inline />;
        }
        return (
          <InteractivePanel
            key={key}
            title={mod.label}
            theme={mod.theme}
            badge={mod.badge}
            inline
          >
            <Component inline />
          </InteractivePanel>
        );
      }

      case 'paragraph': {
        const hasDisplayMath = /\$\$[\s\S]+?\$\$/.test(block.text);
        if (hasDisplayMath) {
          return (
            <div key={key} className="reading-block">
              {renderMultilineInline(block.text, reportErrors, key)}
            </div>
          );
        }
        return (
          <p key={key} className="reading-paragraph">
            {renderMultilineInline(block.text, reportErrors, key)}
          </p>
        );
      }
    }
  });
}

interface MathContentProps {
  content: string;
  reportErrors?: boolean;
}

export function MathContent({ content, reportErrors = false }: MathContentProps) {
  const blocks = parseMarkdownBlocks(content);
  return <div className="math-content">{renderBlocks(blocks, reportErrors, 'md')}</div>;
}
