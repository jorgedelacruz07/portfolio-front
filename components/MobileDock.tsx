import { BriefcaseBusiness, FileText, FolderKanban, House, NotebookPen, type LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";

import { type PrimaryNavKey, usePrimaryNavigation } from "@/components/usePrimaryNavigation";
import { cn } from "@/lib/utils";

const icons: Record<PrimaryNavKey, LucideIcon> = {
  home: House,
  projects: FolderKanban,
  experiences: BriefcaseBusiness,
  articles: NotebookPen,
  resume: FileText,
};

const itemClass =
  "group relative flex min-h-[3.25rem] min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[0.6875rem] font-medium leading-none tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

/**
 * The layout leaves room for the phone dock so the footer can scroll clear of it.
 */
export function MobileDock() {
  const { items, copy } = usePrimaryNavigation();

  return (
    <nav aria-label={copy["nav.aria"]} className="mobile-dock fixed z-40 mx-auto max-w-md md:hidden">
      <ul className="grid gap-0.5 p-1.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const Icon = icons[item.key];
          return (
            <li key={item.href} className="min-w-0">
              <NavLink
                to={item.href}
                end={item.href === "/"}
                className={({ isActive }) =>
                  cn(
                    itemClass,
                    isActive
                      ? "bg-primary/[0.12] text-primary"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  )
                }
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="line-clamp-2 w-full break-words text-center">{item.label}</span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
