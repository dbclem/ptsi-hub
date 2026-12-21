import { homeHref } from '../router';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface SiteHeaderProps {
  breadcrumbs: BreadcrumbItem[];
}

export function SiteHeader({ breadcrumbs }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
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
                  <span className="site-breadcrumb__current" aria-current={isLast ? 'page' : undefined}>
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
    </header>
  );
}
