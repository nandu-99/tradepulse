"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Moon,
  Sun,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  ListOrdered,
  Bell,
  FlaskConical,
  Scale,
  FileText,
  Workflow,
} from "lucide-react";
import {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetTitle,
} from "./ui/sheet";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { TourButton } from "./tour";

const pages = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "Orders", href: "/orders", icon: ListOrdered },
  { label: "Incidents", href: "/incidents", icon: Bell },
  { label: "Reconciliation", href: "/reconciliation", icon: Scale },
  { label: "Reports", href: "/reports", icon: FileText },
  { label: "Simulation Lab", href: "/simulation", icon: FlaskConical },
  { label: "Architecture", href: "/architecture", icon: Workflow },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="flex items-center gap-2 text-lg font-semibold tracking-tight"
      aria-label="TradePulse"
    >
      <span className="rounded-lg bg-primary p-1.5 text-primary-foreground">
        <Activity size={19} />
      </span>
      {!compact && "TradePulse"}
    </div>
  );
}

function Pages({
  compact = false,
  close,
}: {
  compact?: boolean;
  close?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {pages.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={close}
          aria-label={label}
          title={compact ? label : undefined}
          aria-current={
            pathname === href ||
            (href !== "/" && pathname.startsWith(href + "/"))
              ? "page"
              : undefined
          }
          className="flex h-10 items-center gap-3 transition-colors"
        >
          <Icon size={18} className="shrink-0" />
          {!compact && label}
        </Link>
      ))}
    </nav>
  );
}

function ThemeButton({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size={compact ? "icon" : "default"}
      className={compact ? "" : "w-full justify-start"}
      aria-label={compact ? "Switch theme" : undefined}
      title="Switch theme"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
      {!compact && (
        <>
          <span className="dark:hidden">Dark mode</span>
          <span className="hidden dark:block">Light mode</span>
        </>
      )}
    </Button>
  );
}

export function Navigation() {
  const [compact, setCompact] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);
  const toggle = compact ? "Expand sidebar" : "Collapse sidebar";
  return (
    <>
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col gap-6 overflow-y-auto border-r bg-[var(--frame)] px-3 py-5 motion-safe:transition-[width] lg:flex ${compact ? "w-16" : "w-60"}`}
      >
        <div
          className={
            compact
              ? "flex flex-col items-center gap-3"
              : "flex items-center justify-between pl-2"
          }
        >
          <Brand compact={compact} />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={toggle}
            title={toggle}
            aria-expanded={!compact}
            onClick={() => setCompact(!compact)}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </div>
        <Pages compact={compact} />
        <div className="mt-auto flex flex-col items-center gap-3 border-t pt-4">
          <Badge
            className="tone cyan self-center"
            variant="outline"
            title="Simulation"
          >
            {compact ? "Sim" : "Simulation"}
          </Badge>
          <div className="flex w-full flex-col gap-1">
            <TourButton compact={compact} />
            <ThemeButton compact={compact} />
          </div>
        </div>
      </aside>
      <header className="flex items-center gap-2 border-b px-3 py-2 lg:hidden print:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open sidebar">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            showCloseButton={false}
            aria-describedby={undefined}
            className="w-72 max-w-[90vw] gap-6 overflow-y-auto px-4 py-5"
          >
            <SheetTitle className="sr-only">TradePulse navigation</SheetTitle>
            <div className="row">
              <Brand />
              <SheetClose asChild>
                <Button variant="ghost" size="icon" aria-label="Close sidebar">
                  <X />
                </Button>
              </SheetClose>
            </div>
            <Pages close={() => setOpen(false)} />
            <div className="flex flex-col gap-1 border-t pt-3">
              <TourButton closeDrawer={() => setOpen(false)} />
              <ThemeButton />
            </div>
          </SheetContent>
        </Sheet>
        <Brand />
        <Badge className="tone cyan ml-auto" variant="outline">
          Simulation
        </Badge>
        <ThemeButton compact />
      </header>
    </>
  );
}
