import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/button";
import { usePrimaryNavigation } from "@/components/usePrimaryNavigation";
import { trappedMenuIndex } from "@/lib/menu-focus";
import { cn } from "@/lib/utils";

const shell = "mx-auto flex w-full max-w-6xl items-center px-4 sm:px-6";

const navLinkClass = (isActive: boolean) =>
  cn(
    "relative rounded-lg px-3 py-2 text-sm transition-colors",
    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
  );

/**
 * The compact monogram always shows. The name and role only show on desktop pages other than home,
 * where the hero <h1> already prints the same name right below the navbar.
 */
function Brand({
  name,
  role,
  homeLabel,
  showName,
}: {
  name: string;
  role: string;
  homeLabel: string;
  showName: boolean;
}) {
  return (
    <Link
      to="/"
      aria-label={name ? `${name}, ${homeLabel}` : homeLabel}
      className="group flex min-h-11 items-center gap-2.5 rounded-lg sm:gap-3"
    >
      <BrandMark className="h-9 w-9 shadow-sm ring-1 ring-border/70 transition-shadow [border-radius:22%] group-hover:ring-primary/45" />
      {showName && name ? (
        <span className="hidden flex-col leading-none md:flex" aria-hidden="true">
          <span className="text-sm font-semibold tracking-tight text-foreground">{name}</span>
          <span className="mt-1 text-[0.625rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {role}
          </span>
        </span>
      ) : null}
    </Link>
  );
}

export const Navbar = () => {
  const location = useLocation();
  const menuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const menu = menuRef.current;
    const button = menuButtonRef.current;
    const items = () => (menu ? Array.from(menu.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")) : []);

    items()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsMenuOpen(false);
        button?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const list = items();
      if (list.length === 0) return;
      const current = list.indexOf(document.activeElement as HTMLElement);
      if (current === -1) {
        event.preventDefault();
        list[event.shiftKey ? list.length - 1 : 0]?.focus();
        return;
      }
      const atStart = current === 0 && event.shiftKey;
      const atEnd = current === list.length - 1 && !event.shiftKey;
      if (!atStart && !atEnd) return;
      event.preventDefault();
      list[trappedMenuIndex(list.length, current, event.shiftKey)]?.focus();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isMenuOpen]);

  const { items: navbarItems, resumeUrl, copy, profile } = usePrimaryNavigation();
  const isHome = location.pathname === "/";

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className={cn(shell, "h-16 justify-between")}>
        <Brand name={profile?.name || ""} role={copy["brand.role"]} homeLabel={copy["nav.home"]} showName={!isHome} />

        <nav className="hidden items-center gap-1 md:flex" aria-label={copy["nav.aria"]}>
          {navbarItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === "/"}
              className={({ isActive }) =>
                cn(
                  navLinkClass(isActive),
                  isActive &&
                    "after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary after:content-['']",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <span className="mx-2 h-5 w-px bg-border/80" aria-hidden="true" />
          <ThemeToggle />
          <Button size="sm" className="ml-2" asChild>
            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
              {copy["nav.resume"]}
            </a>
          </Button>
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen((open) => !open)}
            aria-label={isMenuOpen ? copy["nav.closeMenu"] : copy["nav.openMenu"]}
            aria-expanded={isMenuOpen}
            aria-controls={menuId}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              {isMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </Button>
        </div>
      </div>

      {isMenuOpen ? (
        <div id={menuId} ref={menuRef} className="surface-popover mx-3 mb-3 mt-2 border md:hidden">
          <nav className={cn(shell, "flex-col items-stretch gap-1 py-3")} aria-label={copy["nav.aria"]}>
            {navbarItems.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-3 text-sm transition-colors",
                    isActive
                      ? "bg-muted font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Button size="sm" className="mt-2" asChild>
              <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                {copy["nav.resume"]}
              </a>
            </Button>
          </nav>
        </div>
      ) : null}
    </header>
  );
};
