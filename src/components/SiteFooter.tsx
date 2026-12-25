import { adminHref } from '../router';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <span className="site-footer__brand">PTSI-Hub</span>
        <a className="site-footer__admin-link" href={adminHref()}>
          Administration
        </a>
      </div>
    </footer>
  );
}
