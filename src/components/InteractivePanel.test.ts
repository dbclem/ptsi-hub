import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InteractiveFallback, InteractivePanel } from './InteractivePanel';

describe('InteractivePanel', () => {
  it('rend la variante claire 2D inline avec badge, légende, readouts SI, contrôles et bouton Réinitialiser', () => {
    const html = renderToStaticMarkup(
      createElement(InteractivePanel, {
        title: 'Réponse indicielle — 2nd ordre',
        theme: 'light',
        badge: 'MODÉLISATION',
        onReset: () => undefined,
        legend: [
          { label: 'Sortie s(t)', color: '#1D3557' },
          { label: 'Asymptote', color: '#9A3B1B', dashed: true },
        ],
        readouts: [
          { label: 'ω₀', value: '10,0', unit: 'rad/s' },
          { label: 'ζ', value: '0,35' },
        ],
        controls: createElement('div', { className: 'interactive-panel__control-grid' }, 'Curseurs'),
        children: createElement('svg', { 'aria-label': 'Courbe 2D' }),
      }),
    );

    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Réponse indicielle — 2nd ordre"');
    expect(html).toContain('interactive-panel--light');
    expect(html).toContain('interactive-panel--inline');
    expect(html).toContain('MODÉLISATION');
    expect(html).toContain('Réinitialiser');
    expect(html).toContain('Sortie s(t)');
    expect(html).toContain('interactive-panel__swatch--dashed');
    expect(html).toContain('ω₀ =');
    expect(html).toContain('10,0 rad/s');
    expect(html).toContain('ζ =');
    expect(html).toContain('0,35');
    expect(html).toContain('Curseurs');
  });

  it('rend la variante sombre 3D standalone sans marge verticale', () => {
    const html = renderToStaticMarkup(
      createElement(InteractivePanel, {
        title: 'Cinématique 3D',
        theme: 'dark',
        inline: false,
        onReset: () => undefined,
        children: createElement('canvas', { className: 'interactive-panel__canvas-3d' }),
      }),
    );

    expect(html).toContain('interactive-panel--dark');
    expect(html).toContain('interactive-panel--standalone');
    expect(html).toContain('SIMULATION 3D');
    expect(html).toContain('Réinitialiser la vue');
  });
});

describe('InteractiveFallback', () => {
  it('affiche un encart de repli sobre pour un identifiant inconnu', () => {
    const html = renderToStaticMarkup(
      createElement(InteractiveFallback, { id: 'inexistant' }),
    );

    expect(html).toContain('interactive-fallback');
    expect(html).toContain('role="status"');
    expect(html).toContain('Module interactif indisponible : ');
    expect(html).toContain('<code class="mono">inexistant</code>.');
  });
});
