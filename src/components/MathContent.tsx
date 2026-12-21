import katex from 'katex';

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

function renderKatex(expression: string, displayMode: boolean): string {
  return katex.renderToString(expression, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
}

export function MathInlineText({ text }: { text: string }) {
  const tokens = tokenizeMathContent(text);
  return (
    <>
      {tokens.map((token, index) =>
        token.type === 'text' ? (
          <span key={index}>{token.value}</span>
        ) : (
          <span
            key={index}
            className="math-inline"
            dangerouslySetInnerHTML={{ __html: renderKatex(token.value, false) }}
          />
        ),
      )}
    </>
  );
}

interface MathContentProps {
  content: string;
}

export function MathContent({ content }: MathContentProps) {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="math-content">
      {paragraphs.map((paragraph, pIndex) => {
        const tokens = tokenizeMathContent(paragraph);
        const hasDisplayMath = tokens.some((t) => t.type === 'display-math');

        if (!hasDisplayMath) {
          return (
            <p key={pIndex} className="reading-paragraph">
              {tokens.map((token, tIndex) =>
                token.type === 'inline-math' ? (
                  <span
                    key={tIndex}
                    className="math-inline"
                    dangerouslySetInnerHTML={{ __html: renderKatex(token.value, false) }}
                  />
                ) : (
                  <span key={tIndex}>{token.value}</span>
                ),
              )}
            </p>
          );
        }

        return (
          <div key={pIndex} className="reading-block">
            {tokens.map((token, tIndex) => {
              if (token.type === 'display-math') {
                return (
                  <div
                    key={tIndex}
                    className="math-display"
                    dangerouslySetInnerHTML={{ __html: renderKatex(token.value, true) }}
                  />
                );
              }
              if (token.type === 'inline-math') {
                return (
                  <span
                    key={tIndex}
                    className="math-inline"
                    dangerouslySetInnerHTML={{ __html: renderKatex(token.value, false) }}
                  />
                );
              }
              return token.value.trim().length > 0 ? (
                <span key={tIndex} className="reading-inline-text">
                  {token.value}
                </span>
              ) : null;
            })}
          </div>
        );
      })}
    </div>
  );
}
