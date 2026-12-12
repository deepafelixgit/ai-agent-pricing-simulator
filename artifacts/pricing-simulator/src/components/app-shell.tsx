import { type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  const nav = [
    { href: "/", label: "Simulator", testId: "link-nav-simulator" },
    { href: "/compare", label: "Compare scenarios", testId: "link-nav-compare" },
    { href: "/methodology", label: "How it's calculated", testId: "link-nav-methodology" },
  ];
  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto max-w-[1480px] px-4 md:px-8 h-14 flex items-center justify-between gap-4">
          <Link href="/" data-testid="link-home" className="flex items-center gap-2.5 shrink-0">
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
              <rect width="24" height="24" rx="5" fill="hsl(var(--primary))" />
              <path d="M6 7l6 11 6-11" stroke="hsl(24 72% 58%)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="leading-none">
              <span className="block text-[13.5px] font-semibold tracking-tight">Vector Build</span>
              <span className="hidden sm:block text-[10.5px] text-muted-foreground mt-0.5">Pricing Committee Simulator</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
            {nav.map((n) => {
              const active = loc === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  data-testid={n.testId}
                  className={cn(
                    "px-3 h-8 inline-flex items-center rounded-md text-[12.5px] font-medium transition-all whitespace-nowrap",
                    active ? "bg-card text-foreground shadow-[0_1px_2px_hsl(222_47%_13%/.12)]" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-[1480px] px-4 md:px-8 py-5 flex flex-col sm:flex-row gap-2 justify-between text-[11.5px] text-muted-foreground">
          <p data-testid="text-footer-disclaimer">Illustrative model with fictional data. Not any company's actual financials.</p>
          <p className="num">Vector Build / Pricing v1</p>
        </div>
      </footer>
    </div>
  );
}
