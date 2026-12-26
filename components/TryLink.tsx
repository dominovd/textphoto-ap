"use client";

import { sendTry, type TryDetail } from "@/lib/try-example";

/** Fills the tool form on this page and scrolls to it. Without JavaScript it is a normal link. */
export default function TryLink({ href, detail, className, children }: { href: string; detail: TryDetail; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab: let the address do it
        e.preventDefault();
        sendTry(detail);
        window.history.replaceState(null, "", href);
        document.getElementById("tool-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {children}
    </a>
  );
}
