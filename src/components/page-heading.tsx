import type { ReactNode } from "react";

/** Shared hierarchy for every operational page. */
export function PageHeading({ title, description, section, actions }: {
  title: string;
  description: string;
  section: string;
  actions?: ReactNode;
}) {
  return <header className="page-heading">
    <div>
      <p className="eyebrow text-muted">{section}</p>
      <h1>{title}</h1>
      <p className="page-description">{description}</p>
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </header>;
}
