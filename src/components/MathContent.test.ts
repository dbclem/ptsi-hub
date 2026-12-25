import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { catalog } from '../data/catalog';
import {
  MathContent,
  detectCalloutVariant,
  parseInlineNodes,
  parseInteractiveDirective,
  parseMarkdownBlocks,
  renderKatexSafe,
  tokenizeMathContent,
  type InlineNode,
  type MarkdownBlock,
} from './MathContent';

function collectInlinePlainTexts(nodes: InlineNode[]): string[] {
  const out: string[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      out.push(node.value);
    } else if (node.type === 'strong' || node.type === 'em') {
      out.push(...collectInlinePlainTexts(node.children));
    }
  }
  return out;
}

function collectParagraphTexts(blocks: MarkdownBlock[]): string[] {
  const texts: string[] = [];
  for (const block of blocks) {
    if (block.type === 'paragraph') {
      texts.push(block.text);
    } else if (block.type === 'blockquote' || block.type === 'details') {
      texts.push(...collectParagraphTexts(block.blocks));
    } else if (block.type === 'list') {
      for (const item of block.items) {
        texts.push(item.content, ...item.subItems);
        if (item.nestedBlocks) {
          texts.push(...collectParagraphTexts(item.nestedBlocks));
        }
      }
    }
  }
  return texts;
}

const rawCourseFiles = import.meta.glob('../../content/cours/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Collecte TOUTES les chaînes inline rendues : paragraphes, titres, listes, cellules de tableau,
// résumés <details> et contenu des encarts / blocs imbriqués.
function collectAllInlineSources(blocks: MarkdownBlock[]): string[] {
  const out: string[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case 'paragraph':
        out.push(block.text);
        break;
      case 'heading':
        out.push(block.text);
        break;
      case 'table':
        out.push(...block.headers, ...block.rows.flat());
        break;
      case 'blockquote':
        out.push(...collectAllInlineSources(block.blocks));
        break;
      case 'details':
        out.push(block.summary, ...collectAllInlineSources(block.blocks));
        break;
      case 'list':
        for (const item of block.items) {
          out.push(item.content, ...item.subItems);
          if (item.nestedBlocks) out.push(...collectAllInlineSources(item.nestedBlocks));
        }
        break;
      default:
        break;
    }
  }
  return out;
}

describe('rendu Markdown exhaustif sur tous les fichiers content/cours/', () => {
  const entries = Object.entries(rawCourseFiles)
    .map(([filePath, raw]): [string, string] => [
      filePath.replace(/\\/g, '/').replace(/^.*content\/cours\//, ''),
      raw,
    ])
    .sort((a, b) => a[0].localeCompare(b[0]));

  it('découvre automatiquement tous les fichiers .md de content/cours/ (sans nombre figé)', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)(
    '%s : aucune fuite de ** / balise HTML brute / $$ non fermé dans le texte rendu',
    (_name, raw) => {
      const blocks = parseMarkdownBlocks(raw);
      expect(blocks.length).toBeGreaterThan(0);

      const sources = collectAllInlineSources(blocks);
      for (const source of sources) {
        for (const line of source.split('\n')) {
          const plain = collectInlinePlainTexts(parseInlineNodes(line)).join('');
          expect(plain, `texte rendu: ${line}`).not.toContain('**');
          expect(plain, `texte rendu: ${line}`).not.toMatch(/<\/?(?:details|summary|b|ul|li)\b/i);
          expect(plain, `texte rendu: ${line}`).not.toContain('$$');
        }
      }
    },
  );
});

describe('tokenizeMathContent', () => {
  it('conserve le texte simple sans formule', () => {
    expect(tokenizeMathContent('Un paragraphe simple.')).toEqual([
      { type: 'text', value: 'Un paragraphe simple.' },
    ]);
  });

  it('découpe correctement les formules inline et display', () => {
    const input = 'Soit $u_n$ telle que $$\\lim_{n \\to +\\infty} u_n = \\ell.$$ Fin.';
    expect(tokenizeMathContent(input)).toEqual([
      { type: 'text', value: 'Soit ' },
      { type: 'inline-math', value: 'u_n' },
      { type: 'text', value: ' telle que ' },
      { type: 'display-math', value: '\\lim_{n \\to +\\infty} u_n = \\ell.' },
      { type: 'text', value: ' Fin.' },
    ]);
  });
});

describe('parseMarkdownBlocks', () => {
  it('analyse les tableaux Markdown avec alignements et barres verticales dans les formules', () => {
    const md = [
      '| Grandeur | Formule | Unité |',
      '| :--- | :---: | ---: |',
      '| Norme | $\\|\\vec{v}\\| = v$ | $\\mathrm{m\\cdot s^{-1}}$ |',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toEqual({
      type: 'table',
      headers: ['Grandeur', 'Formule', 'Unité'],
      alignments: ['left', 'center', 'right'],
      rows: [['Norme', '$\\|\\vec{v}\\| = v$', '$\\mathrm{m\\cdot s^{-1}}$']],
    });
  });

  it('analyse les encarts (>), listes ordonnées/non ordonnées, H4, code et blocs KaTeX multilignes', () => {
    const md = [
      '#### A. Rappel',
      '',
      '> **Définition — Limite**',
      '> Suite convergente :',
      '> $$',
      '> \\lim_{n \\to +\\infty} u_n = \\ell',
      '> $$',
      '',
      '1. Étape une',
      '   - Sous-point A',
      '2. Étape deux',
      '',
      '```python',
      'def f(x): return x * x',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'blockquote', 'list', 'code']);

    const quote = blocks[1];
    expect(quote.type === 'blockquote' && quote.blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'display-math',
    ]);

    const list = blocks[2];
    if (list.type === 'list') {
      expect(list.ordered).toBe(true);
      expect(list.items).toHaveLength(2);
      expect(list.items[0].subItems).toEqual(['Sous-point A']);
    }
  });

  it('analyse les blocs <details>/<summary>, $$\\begin{aligned}...\\end{aligned}$$ et listes HTML imbriquées', () => {
    const md = [
      '<details>',
      '<summary>Démonstration de linéarité</summary>',
      '',
      'Pour tout $(i, j)$ :',
      '$$\\begin{aligned}',
      'd_{i,j} &= c_{j,i} \\\\',
      '&= \\lambda a_{j,i}',
      '\\end{aligned}$$',
      'On conclut.',
      '</details>',
      '',
      '1. Question 1',
      '   <details>',
      '   <summary>Élément de réponse</summary>',
      '   <ul>',
      '   <li>Réponse en <b>gras</b> avec <code>bdd</code>.</li>',
      '   </ul>',
      '   </details>',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(['details', 'list']);

    const det = blocks[0];
    if (det.type === 'details') {
      expect(det.summary).toBe('Démonstration de linéarité');
      expect(det.blocks.map((b) => b.type)).toEqual(['paragraph', 'display-math', 'paragraph']);
    }

    const list = blocks[1];
    if (list.type === 'list') {
      expect(list.items[0].nestedBlocks?.[0].type).toBe('details');
      const nestedDet = list.items[0].nestedBlocks?.[0];
      if (nestedDet?.type === 'details') {
        expect(nestedDet.summary).toBe('Élément de réponse');
        expect(nestedDet.blocks[0].type).toBe('list');
      }
    }
  });

  it('gère le gras et l’italique englobant des formules KaTeX ou du code sans laisser d’étoiles brutes', () => {
    const nodes = parseInlineNodes('**Propriété — Produit dans $GL_n(\\mathbb{K})$** et *voir `bdd`*');
    expect(nodes[0].type).toBe('strong');
    if (nodes[0].type === 'strong') {
      expect(nodes[0].children).toEqual([
        { type: 'text', value: 'Propriété — Produit dans ' },
        { type: 'inline-math', value: 'GL_n(\\mathbb{K})' },
      ]);
    }
    expect(collectInlinePlainTexts(nodes).join('')).not.toContain('**');
    expect(collectInlinePlainTexts(nodes).join('')).not.toContain('*');
  });

  it('ne laisse aucune balise brute (<details>, <summary>, <b>, <ul>, <li>), ** ni $$ non fermé dans les 40 cours', () => {
    const rawTagLeakRe = /<\/?(?:details|summary|b|ul|li)\b/i;

    for (const subject of catalog.subjects) {
      for (const chapter of subject.chapters) {
        const sections = chapter.resources.cours?.sections ?? [];
        for (const section of sections) {
          const blocks = parseMarkdownBlocks(section.content);
          const texts = collectParagraphTexts(blocks);
          for (const text of texts) {
            expect(text, `${subject.slug}/${chapter.slug}#${section.id}`).not.toMatch(rawTagLeakRe);
            expect(text, `${subject.slug}/${chapter.slug}#${section.id}`).not.toContain(
              '$$\\begin{aligned}',
            );
            expect(text, `${subject.slug}/${chapter.slug}#${section.id}`).not.toContain(
              '\\end{aligned}$$',
            );
            for (const line of text.split('\n')) {
              const plain = collectInlinePlainTexts(parseInlineNodes(line)).join('');
              expect(plain, `${subject.slug}/${chapter.slug}#${section.id}`).not.toContain('**');
            }
          }
        }
      }
    }
  });

  it('transforme automatiquement les démonstrations écrites en dur en blocs <details> déroulables', () => {
    const md = [
      '> **Propriété** : pour tout $z$, $|z|^2 = z\\bar{z}$.',
      '',
      '**Démonstration :**',
      '1. Étape 1.',
      '2. Étape 2.',
      '',
      '*Démonstration (invariance)* : par calcul direct :',
      '$$a = b$$',
      'D’où le résultat.',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(['blockquote', 'details', 'details']);
    if (blocks[1].type === 'details') {
      expect(blocks[1].summary).toBe('Démonstration');
      expect(blocks[1].blocks[0].type).toBe('list');
    }
    if (blocks[2].type === 'details') {
      expect(blocks[2].summary).toBe('Démonstration (invariance)');
      expect(blocks[2].blocks.map((b) => b.type)).toEqual([
        'paragraph',
        'display-math',
        'paragraph',
      ]);
    }

    // Vérifie concrètement sur un cours chargé (cinematique-du-point)
    const cine = catalog.getChapter('physique', 'cinematique-du-point')?.chapter;
    const allCineBlocks = (cine?.resources.cours?.sections ?? []).flatMap((s) =>
      parseMarkdownBlocks(s.content),
    );
    expect(allCineBlocks.filter((b) => b.type === 'details').length).toBeGreaterThanOrEqual(1);
  });

  it('rend 100 % des formules KaTeX des 40 cours sans aucune erreur de syntaxe (zéro rouge)', () => {
    const checkInline = (nodes: InlineNode[], ctx: string) => {
      for (const node of nodes) {
        if (node.type === 'inline-math' || node.type === 'display-math') {
          const res = renderKatexSafe(node.value, node.type === 'display-math', true);
          expect(res.ok, `${ctx}: ${node.value} -> ${res.error ?? ''}`).toBe(true);
        } else if (node.type === 'strong' || node.type === 'em') {
          checkInline(node.children, ctx);
        }
      }
    };

    const checkBlocks = (blocks: MarkdownBlock[], ctx: string) => {
      for (const block of blocks) {
        if (block.type === 'display-math') {
          const res = renderKatexSafe(block.expression, true, true);
          expect(res.ok, `${ctx}: ${block.expression} -> ${res.error ?? ''}`).toBe(true);
        } else if (block.type === 'paragraph' || block.type === 'heading') {
          for (const line of block.text.split('\n')) {
            checkInline(parseInlineNodes(line), ctx);
          }
        } else if (block.type === 'blockquote' || block.type === 'details') {
          if (block.type === 'details') {
            checkInline(parseInlineNodes(block.summary), ctx);
          }
          checkBlocks(block.blocks, ctx);
        } else if (block.type === 'table') {
          for (const h of block.headers) checkInline(parseInlineNodes(h), ctx);
          for (const row of block.rows) {
            for (const cell of row) checkInline(parseInlineNodes(cell), ctx);
          }
        } else if (block.type === 'list') {
          for (const item of block.items) {
            for (const line of item.content.split('\n')) {
              checkInline(parseInlineNodes(line), ctx);
            }
            for (const sub of item.subItems) checkInline(parseInlineNodes(sub), ctx);
            if (item.nestedBlocks) checkBlocks(item.nestedBlocks, ctx);
          }
        }
      }
    };

    for (const subject of catalog.subjects) {
      for (const chapter of subject.chapters) {
        checkInline(parseInlineNodes(chapter.title), `${subject.slug}/${chapter.slug}#title`);
        for (const key of ['cours', 'fiche', 'proofsOfMethod'] as const) {
          const sections = chapter.resources[key]?.sections ?? [];
          for (const section of sections) {
            const ctx = `${subject.slug}/${chapter.slug}#${key}/${section.id}`;
            checkInline(parseInlineNodes(section.title), ctx);
            checkBlocks(parseMarkdownBlocks(section.content), ctx);
          }
        }
      }
    }
  });

  it('détecte les variantes sémantiques des encarts (défaut, méthode/remarque, attention/piège)', () => {
    expect(
      detectCalloutVariant(parseMarkdownBlocks('**Définition — Limite** : suite convergente.')),
    ).toBe('default');
    expect(
      detectCalloutVariant(parseMarkdownBlocks('**Méthode** : dériver puis étudier le signe.')),
    ).toBe('method');
    expect(
      detectCalloutVariant(parseMarkdownBlocks('*Remarque expérimentale* : incertitude type.')),
    ).toBe('method');
    expect(
      detectCalloutVariant(parseMarkdownBlocks('**Attention — Piège classique** : division par 0.')),
    ).toBe('warning');
    expect(
      detectCalloutVariant(parseMarkdownBlocks('**Piège** : oublier les conditions initiales.')),
    ).toBe('warning');
  });

  it('analyse et rend le marqueur inline :::interactive{id="cinematique-3d"} dans InteractivePanel et un repli propre pour un ID inconnu', () => {
    expect(parseInteractiveDirective(':::interactive{id="cinematique-3d"}')).toBe(
      'cinematique-3d',
    );
    expect(parseInteractiveDirective("  :::interactive{ id = 'inexistant' }  ")).toBe(
      'inexistant',
    );
    expect(parseInteractiveDirective('Texte :::interactive{id="cinematique-3d"}')).toBeNull();

    const md = [
      'Avant la simulation.',
      ':::interactive{id="cinematique-3d"}',
      'Entre deux.',
      ':::interactive{id="inexistant"}',
      '```md',
      ':::interactive{id="ignore-dans-code"}',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'interactive',
      'paragraph',
      'interactive',
      'code',
    ]);
    expect(blocks[1]).toEqual({ type: 'interactive', id: 'cinematique-3d' });
    expect(blocks[3]).toEqual({ type: 'interactive', id: 'inexistant' });

    const knownHtml = renderToStaticMarkup(
      createElement(MathContent, { content: ':::interactive{id="cinematique-3d"}' }),
    );
    expect(knownHtml).toContain('interactive-panel');
    expect(knownHtml).toContain('interactive-panel--inline');
    expect(knownHtml).toContain('role="region"');
    expect(knownHtml).toContain('Cinématique 3D');

    const unknownHtml = renderToStaticMarkup(
      createElement(MathContent, { content: ':::interactive{id="inexistant"}' }),
    );
    expect(unknownHtml).toContain('interactive-fallback');
    expect(unknownHtml).toContain('Module interactif indisponible : ');
    expect(unknownHtml).toContain('<code class="mono">inexistant</code>.');
  });

  it('replie automatiquement les preuves et démonstrations inline ou mélangées dans une liste en <details>', () => {
    const md = [
      '- **Unicité** : la limite est unique. *Preuve (finie)* : si $l_1 \\neq l_2$, absurde.',
      '- **Angles** : $\\arg(z_B - z_A)$ (*preuve* : affixe du vecteur).',
      '- **Démonstration (Black)** : $\\varepsilon = E - M$.',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(['list', 'details']);

    if (blocks[0].type === 'list') {
      expect(blocks[0].items).toHaveLength(2);
      expect(blocks[0].items[0].content).toBe('**Unicité** : la limite est unique.');
      expect(blocks[0].items[0].nestedBlocks?.[0]).toEqual({
        type: 'details',
        summary: 'Preuve (finie)',
        blocks: [{ type: 'paragraph', text: 'si $l_1 \\neq l_2$, absurde.' }],
      });
      expect(blocks[0].items[1].nestedBlocks?.[0]).toEqual({
        type: 'details',
        summary: 'Preuve',
        blocks: [{ type: 'paragraph', text: 'affixe du vecteur' }],
      });
    }

    if (blocks[1].type === 'details') {
      expect(blocks[1].summary).toBe('Démonstration (Black)');
      expect(blocks[1].blocks).toEqual([{ type: 'paragraph', text: '$\\varepsilon = E - M$.' }]);
    }

    const html = renderToStaticMarkup(createElement(MathContent, { content: md }));
    expect(html.match(/<details\b/g)?.length).toBe(3);
  });
});
