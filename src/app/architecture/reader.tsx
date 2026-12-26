"use client";

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Expand, ExternalLink } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export function Contents({ entries }: { entries: [string, string][] }) {
  const [current, setCurrent] = useState(entries[0][0]);
  useEffect(() => {
    const sections = entries.map(([id]) => document.getElementById(id));
    function update() {
      const end =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      const active = sections
        .filter((s) => s && s.getBoundingClientRect().top <= 100)
        .at(-1);
      setCurrent(
        end ? entries[entries.length - 1][0] : (active?.id ?? entries[0][0]),
      );
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [entries]);
  return (
    <nav
      aria-label="On this page"
      className="min-w-0 print:hidden xl:sticky xl:top-6 xl:order-last xl:max-h-[90vh] xl:overflow-auto"
    >
      <h2 className="mb-2 px-2 text-sm">On this page</h2>
      <div className="grid grid-cols-2 gap-0.5 text-[13px] sm:grid-cols-3 xl:grid-cols-1">
        {entries.map(([id, label]) => (
          <a
            style={{ whiteSpace: "normal" }}
            key={id}
            href={"#" + id}
            aria-current={current === id ? "location" : undefined}
            className="aria-[current=location]:bg-secondary aria-[current=location]:text-foreground"
          >
            {label}
          </a>
        ))}
      </div>
    </nav>
  );
}

export function Capture({
  file,
  title,
  caption,
  width,
  height,
}: {
  file: string;
  title: string;
  caption: string;
  width: number;
  height: number;
}) {
  const src = "/evidence/" + file + ".png";
  return (
    <Dialog>
      <DialogTrigger className="group block w-full min-w-0 break-inside-avoid rounded-xl border bg-card p-2 text-left shadow-xs transition-colors hover:border-ring print:mb-4 print:rounded-none print:border-0 print:p-0 print:text-black print:shadow-none">
        <span className="flex items-center justify-between gap-2 px-1 pb-2 text-sm font-semibold">
          <span>
            <span className="sr-only">Expand </span>
            {title}
          </span>
          <Expand
            aria-hidden="true"
            size={15}
            className="text-muted-foreground group-hover:text-foreground print:hidden"
          />
        </span>
        <Image
          alt=""
          src={src}
          width={width}
          height={height}
          loading="eager"
          unoptimized
          className="block h-auto w-full rounded-md border print:rounded-none"
        />
        <span className="block px-1 pt-2 text-xs leading-5 text-muted-foreground print:text-black">
          {caption}
        </span>
      </DialogTrigger>
      <DialogContent className="block max-h-[94dvh] overflow-auto rounded-xl bg-card p-4 sm:max-w-6xl">
        <DialogTitle className="pr-9">{title}</DialogTitle>
        <DialogDescription className="mb-3">{caption}</DialogDescription>
        <Image
          src={src}
          width={width}
          height={height}
          unoptimized
          alt={title}
          className="mx-auto max-h-[68dvh] w-auto rounded border object-contain"
        />
        <a
          className="link mt-3 inline-flex items-center gap-1"
          href={src}
          target="_blank"
          rel="noreferrer"
        >
          Open full size <ExternalLink size={14} />
        </a>
      </DialogContent>
    </Dialog>
  );
}
