"use client";

import { useState } from "react";

/**
 * "Try an example" photos under a tool. A click loads the photo into the
 * tool's own file input, as if the user had picked it.
 */
export default function ToolExamples({ examples }: { examples: string[] }) {
  const [busy, setBusy] = useState<string | null>(null);

  async function load(src: string, i: number) {
    setBusy(src);
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const file = new File([blob], `example-${i + 1}.webp`, { type: blob.type || "image/webp" });
      const input = document.querySelector<HTMLInputElement>(
        '#tool-top input[type="file"]:not([capture])',
      );
      if (!input) return;
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      document.getElementById("tool-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <span className="text-sm text-stone-600">No photo at hand? Try an example:</span>
      {examples.map((src, i) => (
        <button
          key={src}
          type="button"
          onClick={() => load(src, i)}
          disabled={busy !== null}
          aria-label={`Use example photo ${i + 1}`}
          className="h-14 w-14 overflow-hidden rounded-xl border-2 border-white shadow-sm ring-1 ring-stone-200 transition hover:ring-brand-500 disabled:opacity-60"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
        </button>
      ))}
    </div>
  );
}
