"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { savePhotoForTool } from "@/lib/photo-handoff";
import { EDITOR_EXAMPLES } from "@/lib/home-media";
import { HOME_COPY as C } from "@/lib/home-copy";

const EDITOR_PATH = "/enhance/ai-image-editor";
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Homepage hero upload. The homepage does not edit anything itself: the
 * picked photo is handed to the AI Image Editor page (IndexedDB) and the
 * browser goes there, so the editor page stays the one page for
 * "ai photo editor" queries.
 */
export default function HeroUpload() {
  const router = useRouter();
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handle(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("This photo is over 10 MB. Try a smaller one.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await savePhotoForTool(file);
      router.push(`${EDITOR_PATH}?from=home#tool-top`);
    } catch {
      // IndexedDB unavailable (private mode in some browsers): open the editor empty.
      router.push(`${EDITOR_PATH}#tool-top`);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-sm">
      <p className="mb-3 text-center text-[15px] font-semibold text-stone-900">{C.uploadLabel}</p>
      <input
        ref={galleryRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handle(e.target.files?.[0])}
      />

      {/* Desktop: drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        className={`hidden sm:flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition ${
          dragging ? "border-brand-500 bg-brand-50" : "border-stone-300"
        }`}
      >
        <UploadGlyph />
        <p className="mt-2 text-[15px] text-stone-700">Drop a photo here</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => galleryRef.current?.click()}
          className="mt-4 w-full max-w-xs rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {busy ? "Opening the editor…" : "Choose a photo to edit"}
        </button>
        <p className="mt-3 text-[13px] text-stone-500">
          JPG, PNG or WebP · Up to 10 MB
        </p>
      </div>

      {/* Mobile: gallery + camera buttons, no drop zone */}
      <div className="sm:hidden">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => galleryRef.current?.click()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            <GalleryGlyph /> Choose photo
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-[15px] font-semibold text-stone-800 disabled:opacity-60"
          >
            <CameraGlyph /> Take photo
          </button>
        </div>
        <p className="mt-2 text-center text-[13px] text-stone-500">
          JPG, PNG or WebP · Up to 10 MB
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[14px] text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center gap-3 text-[13px] text-stone-500">
        <span className="h-px flex-1 bg-stone-200" />
        Or try an example
        <span className="h-px flex-1 bg-stone-200" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {EDITOR_EXAMPLES.map((ex) => (
          <Link
            key={ex.id}
            href={`${EDITOR_PATH}?example=${ex.id}#tool-top`}
            className="group overflow-hidden rounded-lg border border-stone-200"
          >
            <span className="relative block overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ex.src}
                alt={ex.alt}
                className="aspect-square w-full object-cover transition group-hover:scale-105"
                loading="lazy"
              />
              {ex.background && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ex.background} alt="" className="absolute bottom-1.5 right-1.5 w-[45%] rounded border-2 border-white" loading="lazy" />
              )}
            </span>
            <span className="block px-2 py-1.5 text-center text-[12px] leading-tight text-stone-700">{ex.label}</span>
          </Link>
        ))}
      </div>

      <ul className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-stone-600">
        {C.uploadTerms.map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <CheckGlyph /> {t}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-center text-[13px] text-stone-500">{C.uploadProcessing}{" "}
        <Link href="/privacy" className="underline underline-offset-2">Privacy</Link>
      </p>
    </div>
  );
}

function UploadGlyph() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-stone-700" aria-hidden="true">
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />
    </svg>
  );
}

function GalleryGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-5-5-8 8" />
    </svg>
  );
}

function CameraGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export function CheckGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-600" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </svg>
  );
}
