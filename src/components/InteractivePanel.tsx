import type { ReactNode } from 'react';

export type InteractivePanelTheme = 'light' | 'dark';

export interface InteractiveLegendItem {
  label: string;
  color: string;
  dashed?: boolean;
}

export interface InteractiveReadoutItem {
  label: string;
  value: string;
  unit?: string;
}

export interface InteractivePanelProps {
  title: string;
  theme?: InteractivePanelTheme;
  badge?: string;
  inline?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  headerActions?: ReactNode;
  children: ReactNode;
  legend?: ReadonlyArray<InteractiveLegendItem> | ReactNode;
  readouts?: ReadonlyArray<InteractiveReadoutItem> | ReactNode;
  controls?: ReactNode;
}

function isLegendItemArray(
  value: InteractivePanelProps['legend'],
): value is ReadonlyArray<InteractiveLegendItem> {
  return Array.isArray(value);
}

function isReadoutItemArray(
  value: InteractivePanelProps['readouts'],
): value is ReadonlyArray<InteractiveReadoutItem> {
  return Array.isArray(value);
}

export function InteractivePanel({
  title,
  theme = 'light',
  badge,
  inline = true,
  onReset,
  resetLabel,
  headerActions,
  children,
  legend,
  readouts,
  controls,
}: InteractivePanelProps) {
  const isDark = theme === 'dark';
  const resolvedBadge = badge ?? (isDark ? 'SIMULATION 3D' : 'SIMULATION 2D');
  const resolvedResetLabel =
    resetLabel ?? (isDark ? 'Réinitialiser la vue' : 'Réinitialiser');

  const hasLegend =
    legend !== undefined &&
    legend !== null &&
    (!isLegendItemArray(legend) || legend.length > 0);
  const hasReadouts =
    readouts !== undefined &&
    readouts !== null &&
    (!isReadoutItemArray(readouts) || readouts.length > 0);
  const hasInfoBar = hasLegend || hasReadouts;

  const rootClasses = [
    'interactive-panel',
    isDark ? 'interactive-panel--dark' : 'interactive-panel--light',
    inline ? 'interactive-panel--inline' : 'interactive-panel--standalone',
  ].join(' ');

  return (
    <section className={rootClasses} role="region" aria-label={title}>
      <header className="interactive-panel__header">
        <div className="interactive-panel__heading">
          {resolvedBadge && (
            <span className="interactive-panel__badge mono">{resolvedBadge}</span>
          )}
          <span className="interactive-panel__title">{title}</span>
        </div>

        {(headerActions || onReset) && (
          <div className="interactive-panel__header-actions">
            {headerActions}
            {onReset && (
              <button
                type="button"
                className="interactive-panel__reset-btn"
                onClick={onReset}
              >
                {resolvedResetLabel}
              </button>
            )}
          </div>
        )}
      </header>

      <div className="interactive-panel__stage">{children}</div>

      {hasInfoBar && (
        <div className="interactive-panel__info">
          {hasLegend && (
            <div className="interactive-panel__legend" aria-label="Légende">
              {isLegendItemArray(legend)
                ? legend.map((item) => (
                    <span
                      key={item.label}
                      className="interactive-panel__legend-item"
                    >
                      <span
                        className={`interactive-panel__swatch${
                          item.dashed ? ' interactive-panel__swatch--dashed' : ''
                        }`}
                        style={
                          item.dashed
                            ? { borderTopColor: item.color }
                            : { backgroundColor: item.color }
                        }
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  ))
                : legend}
            </div>
          )}

          {hasReadouts && (
            <div
              className="interactive-panel__readouts mono"
              aria-label="Grandeurs calculées"
            >
              {isReadoutItemArray(readouts)
                ? readouts.map((item) => (
                    <span
                      key={item.label}
                      className="interactive-panel__readout"
                    >
                      <span className="interactive-panel__readout-label">
                        {item.label} =
                      </span>{' '}
                      <span className="interactive-panel__readout-value">
                        {item.value}
                        {item.unit ? ` ${item.unit}` : ''}
                      </span>
                    </span>
                  ))
                : readouts}
            </div>
          )}
        </div>
      )}

      {controls && <div className="interactive-panel__controls">{controls}</div>}
    </section>
  );
}

export interface InteractiveFallbackProps {
  id: string;
  inline?: boolean;
}

export function InteractiveFallback({
  id,
  inline = true,
}: InteractiveFallbackProps) {
  return (
    <div
      className={`interactive-fallback${
        inline ? '' : ' interactive-fallback--standalone'
      }`}
      role="status"
    >
      Module interactif indisponible : <code className="mono">{id}</code>.
    </div>
  );
}
