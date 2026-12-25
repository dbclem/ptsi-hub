import type { Chapter, ContentSection } from '../catalog';

export interface ParsedCourseInput {
  fileSlug: string;
  rawMarkdown: string;
  slugOverride?: string;
  updatedAt: string;
}

const BOILERPLATE_SECTION_RE =
  /^(?:l['’]essentiel|d[ée]finitions? et (?:th[ée]or[èe]mes|principes)|m[ée]thodes? et pi[èe]ges|visualisations?|questions? de v[ée]rification|pi[èe]ges? classiques|astuces? mn[ée]motechniques)/i;

function slugifyId(input: string): string {
  return input
    .replace(/\$[^$]+\$/g, '')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[æÆ]/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeThemeName(rawTheme: string | undefined): string | undefined {
  if (!rawTheme) return undefined;
  let cleaned = rawTheme.trim();
  cleaned = cleaned.replace(/^Th[èe]me\s+\d+(?:-\d+)?\s*[—–-]\s*/i, '');
  const dashIndex = cleaned.indexOf(' — ');
  if (dashIndex > 0) {
    cleaned = cleaned.slice(0, dashIndex).trim();
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function stripTitlePrefix(title: string): string {
  return title
    .replace(/^(?:SII\s*[—–-]\s*)?(?:Chapitre|Cours|Th[èe]me|Outils)\s+[\w., -]*?[—–:]\s*/i, '')
    .trim();
}

function stripSectionNumber(heading: string): string {
  return heading.replace(/^\d+(?:\.\d+)*\.?\s+/, '').trim();
}

function extractKeywords(
  title: string,
  theme: string | undefined,
  sections: readonly ContentSection[],
): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];

  const pushKeyword = (raw: string) => {
    const cleaned = raw
      .replace(/\$[^$]+\$/g, '')
      .replace(/[*`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length < 3 || cleaned.length > 52) return;
    const key = cleaned.toLocaleLowerCase('fr');
    if (!seen.has(key)) {
      seen.add(key);
      keywords.push(cleaned);
    }
  };

  const coreTitle = stripTitlePrefix(title);
  if (coreTitle) pushKeyword(coreTitle);
  if (theme) pushKeyword(theme);

  for (const section of sections) {
    const stripped = stripSectionNumber(section.title);
    if (!stripped || BOILERPLATE_SECTION_RE.test(stripped)) continue;
    pushKeyword(stripped);
    if (keywords.length >= 10) break;
  }

  return keywords;
}

function trimSectionSeparators(lines: string[]): string {
  let start = 0;
  let end = lines.length;
  while (start < end && (!lines[start].trim() || /^---+$/.test(lines[start].trim()))) {
    start += 1;
  }
  while (end > start && (!lines[end - 1].trim() || /^---+$/.test(lines[end - 1].trim()))) {
    end -= 1;
  }
  return lines.slice(start, end).join('\n').trim();
}

export function parseMarkdownCourse(input: ParsedCourseInput): Chapter {
  const lines = input.rawMarkdown.replace(/\r\n?/g, '\n').split('\n');

  let title = input.fileSlug;
  let rawTheme: string | undefined;
  let bodyStartIndex = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('# ') && title === input.fileSlug) {
      title = trimmed.slice(2).trim();
      bodyStartIndex = i + 1;
      continue;
    }
    if (bodyStartIndex > 0 && i <= bodyStartIndex + 8) {
      if (trimmed.startsWith('>')) {
        const themeMatch = trimmed.match(/^\>\s*\*\*Th[èe]me\*\*\s*:\s*(.+)$/i);
        if (themeMatch) {
          rawTheme = themeMatch[1].trim();
        }
        bodyStartIndex = i + 1;
        continue;
      }
      if (trimmed === '' || /^---+$/.test(trimmed)) {
        bodyStartIndex = i + 1;
        continue;
      }
      break;
    }
  }

  interface RawSection {
    title: string;
    level: 2 | 3;
    lines: string[];
  }

  const rawSections: RawSection[] = [];
  let inCodeBlock = false;
  let current: RawSection | null = null;

  for (let i = bodyStartIndex; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      if (current) current.lines.push(line);
      continue;
    }

    if (!inCodeBlock) {
      const h2Match = line.match(/^##\s+(.+)$/);
      const h3Match = line.match(/^###\s+(.+)$/);
      if (h2Match || h3Match) {
        if (current) {
          rawSections.push(current);
        }
        current = {
          title: (h2Match ? h2Match[1] : h3Match![1]).trim(),
          level: h2Match ? 2 : 3,
          lines: [],
        };
        continue;
      }
    }

    if (!current) {
      if (trimmed && !/^---+$/.test(trimmed)) {
        current = { title: 'Présentation', level: 2, lines: [line] };
      }
    } else {
      current.lines.push(line);
    }
  }

  if (current) {
    rawSections.push(current);
  }

  const seenIds = new Set<string>();
  const sections: ContentSection[] = [];

  for (let i = 0; i < rawSections.length; i += 1) {
    const rawSec = rawSections[i];
    const body = trimSectionSeparators(rawSec.lines);
    const nextSec = rawSections[i + 1];

    // Si une section H2 sert de conteneur direct à des sous-sections H3 sans prose intermédiaire,
    // on conserve la section dans le plan avec un séparateur sobre '---'.
    const content = body || (rawSec.level === 2 && nextSec?.level === 3 ? '---' : '');
    if (!content) {
      continue;
    }

    const baseId = slugifyId(rawSec.title) || `section-${sections.length + 1}`;
    let id = baseId;
    let counter = 2;
    while (seenIds.has(id)) {
      id = `${baseId}-${counter}`;
      counter += 1;
    }
    seenIds.add(id);

    sections.push({
      id,
      title: rawSec.title,
      level: rawSec.level,
      content,
    });
  }

  const theme = normalizeThemeName(rawTheme);
  const keywords = extractKeywords(title, theme, sections);

  const chapter: Chapter = {
    slug: input.slugOverride ?? input.fileSlug,
    title,
    status: 'published',
    updatedAt: input.updatedAt,
    resources: {
      cours: {
        sections:
          sections.length > 0
            ? sections
            : [{ id: 'contenu', title: 'Cours', level: 2, content: title }],
      },
    },
  };

  if (theme) {
    chapter.theme = theme;
  }
  if (keywords.length > 0) {
    chapter.keywords = keywords;
  }

  return chapter;
}
