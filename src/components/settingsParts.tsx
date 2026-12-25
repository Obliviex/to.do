import type { ReactNode } from 'react';

export function Group({ title, value, children }: { title: string; value?: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      <div className="flex justify-between mb-3 text-sm">
        <h3 className="font-medium">{title}</h3>
        {value && <span className="text-text-muted">{value}</span>}
      </div>
      {children}
    </section>
  );
}

export const optionClass = (selected: boolean) =>
  `rounded-lg px-3 py-2.5 text-sm transition-colors ${selected ? 'bg-accent text-on-accent' : 'pane hover:text-accent'}`;
