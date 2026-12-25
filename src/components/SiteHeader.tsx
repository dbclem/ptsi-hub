import type { LoadedCatalog } from '../catalog';
import { homeHref } from '../router';
import { useGlobalSearch } from './GlobalSearch';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface SiteHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  catalog: LoadedCatalog;
}

export function SiteHeader({ breadcrumbs, catalog }: SiteHeaderProps) {
  const { headerControl, paletteModal, liveStatus } = useGlobalSearch(catalog);

  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <div className="site-header__left">
            <a className="site-brand" href={homeHref()}>
              PTSI-Hub
            </a>
            <span className="site-header__divider" aria-hidden="true" />
            <nav className="site-breadcrumb" aria-label="Fil d'Ariane">
              {breadcrumbs.map((item, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span key={`${item.label}-${index}`} className="site-breadcrumb__item">
                    {index > 0 && (
                      <span className="site-breadcrumb__sep" aria-hidden="true">
                        /
                      </span>
                    )}
                    {isLast || !item.href ? (
                      <span
                        className="site-breadcrumb__current"
                        aria-current={isLast ? 'page' : undefined}
                      >
                        {item.label}
                      </span>
                    ) : (
                      <a className="site-breadcrumb__link" href={item.href}>
                        {item.label}
                      </a>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>
          <div className="site-header__right">{headerControl}</div>
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveStatus}
        </div>
      </header>
      {paletteModal}
    </>
  );
}
