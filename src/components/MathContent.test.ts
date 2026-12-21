import { describe, expect, it } from 'vitest';
import { tokenizeMathContent } from './MathContent';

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
