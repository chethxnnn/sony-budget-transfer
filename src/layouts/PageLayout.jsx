// Every page sits in this frame: the Format A title band (breadcrumb, title, subtitle, status, actions)
// and the page body at the standard width. Content after the body (dialogs, drawers) goes in `after`.
export default function PageLayout({ crumbs, title, subtitle, meta, actions, bodyClassName = '', after, children }) {
  return (
    <div className="animate-fade">
      <div className="mb-6 border-b border-line bg-white max-md:mb-4">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-4 px-6 pb-5 pt-4 max-md:gap-3 max-md:px-4 max-md:pb-4">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb">
              <ol className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {crumbs.map((crumb, i) => (
                  <li key={crumb.label} className="flex items-center gap-1.5">
                    {i > 0 && <span aria-hidden="true">›</span>}
                    {crumb.onClick
                      ? <button type="button" onClick={crumb.onClick} className="font-semibold text-brand transition-colors hover:text-brand-dark hover:underline">{crumb.label}</button>
                      : <span aria-current="page" className="font-semibold text-ink">{crumb.label}</span>}
                  </li>
                ))}
              </ol>
            </nav>
            <h1 className="text-2xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
            {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
          </div>
          {actions && <div className="no-print flex flex-wrap items-center gap-2 max-md:w-full">{actions}</div>}
        </div>
      </div>
      <div className={`mx-auto max-w-[1440px] px-6 max-md:px-3 ${bodyClassName}`}>{children}</div>
      {after}
    </div>
  );
}
