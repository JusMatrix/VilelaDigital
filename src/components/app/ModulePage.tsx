import type { LucideIcon } from "lucide-react";
import { PageHeader } from "./AppShell";

export function ModulePage({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: { icon: LucideIcon; title: string; text: string; tag?: string }[];
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(({ icon: Icon, title: t, text, tag }) => (
          <div
            key={t}
            className="group rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-ring/50"
          >
            <div className="flex items-start justify-between">
              <div className="grid size-10 place-items-center rounded-lg bg-secondary">
                <Icon className="size-5" />
              </div>
              {tag && (
                <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                  {tag}
                </span>
              )}
            </div>
            <h3 className="mt-5 font-medium">{t}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </>
  );
}
