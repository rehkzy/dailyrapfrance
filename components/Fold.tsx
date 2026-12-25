import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/* Rubrique repliée : le titre et un résumé restent visibles, le détail s'ouvre au tap. */
export default function Fold({ title, hint, id, open, children }: { title: string; hint?: string; id?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="pf-fold" id={id} open={open}>
      <summary>
        <span className="pf-fold-title">{title}</span>
        {hint && <span className="pf-fold-hint">{hint}</span>}
        <ChevronDown size={16} className="pf-fold-chev" aria-hidden />
      </summary>
      <div className="pf-fold-body">{children}</div>
    </details>
  );
}
