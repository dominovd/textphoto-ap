"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { takePhotoForTool } from "@/lib/photo-handoff";
import { EDITOR_EXAMPLES } from "@/lib/home-media";

/**
 * AI Photo Editor (redesign 2026-12-10, layout from the tool-page mockup).
 *
 * Left: three steps (photo, prompt, image shape), credits line, Edit button.
 * Right panel changes with state: example → your photo → progress → result,
 * or the daily-limit panel. On phones the right panel sits under the form.
 */

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PROMPT = 500; // same as app/api/ai-image-edit

type Preset = { label: string; icon: IconName; prompt: string };
const PRESETS: Preset[] = [
  {
    label: "Change background",
    icon: "image",
    prompt:
      "Replace the background with a soft, blurred sunset on a tropical beach. Keep the main subject sharp and untouched.",
  },
  {
    label: "Studio background",
    icon: "square",
    prompt:
      "Replace the background with a clean pure white studio backdrop. Keep the subject perfectly preserved with realistic edge lighting.",
  },
  {
    label: "Change a color",
    icon: "palette",
    prompt:
      "Change the color of the main object to deep emerald green. Keep texture, lighting, and shadows realistic.",
  },
  {
    label: "Remove an object",
    icon: "eraser",
    prompt:
      "Remove the most distracting object in the background, filling the space naturally with surrounding scenery.",
  },
  {
    label: "Add sunglasses",
    icon: "glasses",
    prompt:
      "Add stylish black aviator sunglasses to the person, fit naturally on the face with realistic reflections.",
  },
  {
    label: "Make a sketch",
    icon: "pencil",
    prompt:
      "Convert the entire image into a hand-drawn pencil sketch with cross-hatching and soft graphite shading on white paper.",
  },
];

type AspectRatio = "auto" | "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
const ASPECTS: { value: AspectRatio; w: number; h: number }[] = [
  { value: "auto", w: 0, h: 0 },
  { value: "1:1", w: 12, h: 12 },
  { value: "16:9", w: 16, h: 9 },
  { value: "9:16", w: 9, h: 16 },
  { value: "4:3", w: 14, h: 10.5 },
  { value: "3:4", w: 10.5, h: 14 },
];

// Right-panel example until the user picks a photo. Seeded May 2026,
// replace with /tools/ai-image-editor/before.webp + after.webp when ready.
const DEMO_BLOB = "https://0sbqqt82hdpagq0d.public.blob.vercel-storage.com/editor-demo";
const DEMO = {
  before: `${DEMO_BLOB}/bg-before.webp`,
  after: `${DEMO_BLOB}/bg-after.webp`,
  prompt: "Give it a sunlit studio background",
};

type Credits = { daily: number; hourly: number; dailyMax: number; hourlyMax: number; nextAt: number };
type Limit = { message: string; nextAt: number };

export default function AiImageEditorTool() {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("auto");
  const [loading, setLoading] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [resultUrl, setResultUrl] = useState("");
  const [error, setError] = useState("");
  const [limit, setLimit] = useState<Limit | null>(null);
  const [credits, setCredits] = useState<Credits | null>(null);
  const [dragging, setDragging] = useState(false);

  const refreshCredits = useCallback(async () => {
    try {
      const r = await fetch("/api/imagegen-remaining", { cache: "no-store" });
      if (r.ok) setCredits(await r.json());
    } catch {
      // Credits line falls back to the nominal limits.
    }
  }, []);

  useEffect(() => {
    fetch("/api/imagegen-remaining", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Credits | null) => j && setCredits(j))
      .catch(() => {});
  }, []);

  function applyFile(f: File) {
    if (!f.type.startsWith("image/")) {
      setError("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("This photo is over 10 MB. Try a smaller one.");
      return;
    }
    setError("");
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResultUrl("");
  }

  // Photo handed over from the homepage hero (?from=home) or an example
  // picked there (?example=<id>). Runs once on mount, then cleans the URL.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exampleId = params.get("example");
    const fromHome = params.get("from") === "home";
    if (!exampleId && !fromHome) return;
    (async () => {
      try {
        if (fromHome) {
          const f = await takePhotoForTool();
          if (f) applyFile(f);
        } else {
          await loadExample(exampleId!);
        }
      } catch {
        // Nothing to restore: the user can still upload by hand.
      } finally {
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
      }
    })();
    // Strict mode runs this twice in dev; only one run gets the stored
    // photo (takePhotoForTool deletes it), so no cancel flag is needed.
    // Runs once on mount on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadExample(id: string) {
    const ex = EDITOR_EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    const res = await fetch(ex.src);
    const blob = await res.blob();
    applyFile(new File([blob], `example-${ex.id}.webp`, { type: blob.type || "image/webp" }));
    setPrompt(ex.prompt);
  }

  async function onGenerate() {
    if (!file || !prompt.trim()) return;
    setLoading(true);
    setStartedAt(Date.now());
    setError("");
    setResultUrl("");
    if (window.innerWidth < 1024) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const form = new FormData();
      form.append("image", file);
      form.append("prompt", prompt.trim());
      if (aspectRatio !== "auto") form.append("aspectRatio", aspectRatio);
      const res = await fetch("/api/ai-image-edit", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 || data.reason === "global") {
          const retry = Number(res.headers.get("Retry-After")) || 0;
          setLimit({ message: data.error, nextAt: retry ? Date.now() + retry * 1000 : 0 });
        } else {
          setError(data.error || "Something went wrong. Please try again.");
        }
        return;
      }
      setResultUrl(data.url);
    } catch {
      setError("Couldn't reach the server or it didn't respond. Please try again.");
    } finally {
      setLoading(false);
      refreshCredits();
    }
  }

  async function onDownload() {
    if (!resultUrl) return;
    try {
      const res = await fetch(resultUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `textphoto-edit-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(resultUrl, "_blank");
    }
  }

  const left = credits ? credits.daily : null;
  const outOfCredits = credits !== null && (credits.daily <= 0 || credits.hourly <= 0);
  const canEdit = !!file && !!prompt.trim() && !loading && !outOfCredits;

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* ---------------- Left: the form ---------------- */}
      <div className="p-4 sm:p-6 lg:border-r lg:border-stone-200">
        <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && applyFile(e.target.files[0])} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => e.target.files?.[0] && applyFile(e.target.files[0])} />

        <StepTitle n={1}>Add your photo</StepTitle>
        {/* Desktop drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) applyFile(f);
          }}
          onClick={() => galleryRef.current?.click()}
          className={`hidden cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed p-4 transition sm:flex ${
            dragging ? "border-brand-500 bg-brand-50" : "border-stone-300 hover:border-brand-400"
          }`}
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Your photo" className="h-16 w-16 rounded-lg object-cover" />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
              <Icon name="upload" />
            </span>
          )}
          <span className="text-[15px] text-stone-700">
            {previewUrl ? (
              <>
                Photo added. <span className="font-medium text-brand-700 underline">Replace</span>
              </>
            ) : (
              <>
                Drop an image or <span className="font-medium text-brand-700 underline">browse</span>
              </>
            )}
            <span className="block text-[13px] text-stone-500">JPG, PNG or WebP · Up to 10 MB</span>
          </span>
        </div>
        {/* Mobile buttons */}
        <div className="sm:hidden">
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Your photo" className="mb-2 h-20 w-20 rounded-lg object-cover" />
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => galleryRef.current?.click()} className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-stone-300 text-[15px] font-semibold text-stone-800">
              <Icon name="image" /> {previewUrl ? "Replace" : "Choose photo"}
            </button>
            <button type="button" onClick={() => cameraRef.current?.click()} className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-stone-300 text-[15px] font-semibold text-stone-800">
              <Icon name="camera" /> Take photo
            </button>
          </div>
          <p className="mt-1.5 text-[13px] text-stone-500">JPG, PNG or WebP · Up to 10 MB</p>
        </div>
        {!previewUrl && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {EDITOR_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => loadExample(ex.id)}
                className="overflow-hidden rounded-lg border border-stone-200 hover:border-brand-400"
                aria-label={`Try the example: ${ex.alt}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ex.src} alt={ex.alt} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        <StepTitle n={2}>Describe your edit</StepTitle>
        <div className="relative">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value.slice(0, MAX_PROMPT))}
            rows={3}
            placeholder="Replace the background with a sunlit studio. Keep the subject unchanged."
            className="w-full resize-none rounded-xl border border-stone-300 px-3 py-2.5 pb-6 text-[15px] outline-none focus:border-brand-500"
          />
          <span className="pointer-events-none absolute bottom-2 right-3 text-[12px] text-stone-400">
            {prompt.length} / {MAX_PROMPT}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setPrompt(p.prompt)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[14px] transition ${
                prompt === p.prompt ? "border-brand-600 bg-brand-50 text-brand-800" : "border-stone-300 text-stone-700 hover:border-stone-400"
              }`}
            >
              <Icon name={p.icon} size={16} /> {p.label}
            </button>
          ))}
        </div>

        <StepTitle n={3}>Image shape</StepTitle>
        <div className="grid grid-cols-6 overflow-hidden rounded-lg border border-stone-300">
          {ASPECTS.map((a) => (
            <button
              key={a.value}
              type="button"
              onClick={() => setAspectRatio(a.value)}
              className={`flex min-h-11 flex-col items-center justify-center gap-0.5 border-r border-stone-200 text-[13px] last:border-r-0 ${
                aspectRatio === a.value ? "bg-brand-600 font-semibold text-white" : "text-stone-700 hover:bg-stone-50"
              }`}
              aria-pressed={aspectRatio === a.value}
            >
              {a.value !== "auto" && (
                <span className="block rounded-[2px] border border-current" style={{ width: a.w, height: a.h }} aria-hidden="true" />
              )}
              {a.value === "auto" ? "Auto" : a.value}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[13px] text-stone-500">Auto keeps the original proportions.</p>

        {/* Credits */}
        <div className="mt-5 flex items-start gap-2 text-[14px]">
          <Icon name="lightning" size={18} className="mt-0.5 text-brand-600" />
          <div>
            <p className="font-semibold text-stone-900">
              {left === null ? "3 free edits a day" : `${left} of ${credits!.dailyMax} free edits left today`}
            </p>
            <p className="text-[13px] text-stone-500">1 free edit per hour · 3 per day</p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-[14px] text-red-700">
            <Icon name="warning" size={18} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}

        <button
          type="button"
          onClick={onGenerate}
          disabled={!canEdit}
          className="mt-4 w-full rounded-xl bg-brand-600 py-3.5 text-[16px] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
        >
          {loading ? "Editing…" : !file ? "Add a photo to start" : !prompt.trim() ? "Describe your edit" : "Edit image"}
        </button>
        <p className="mt-2 text-center text-[13px] text-stone-500">Usually 8–20 seconds</p>
      </div>

      {/* ---------------- Right: example / photo / progress / result / limit ---------------- */}
      <div ref={panelRef} className="scroll-mt-20 border-t border-stone-200 bg-stone-50 p-4 sm:p-6 lg:border-t-0">
        {limit || (outOfCredits && !loading && !resultUrl) ? (
          <LimitPanel limit={limit} credits={credits} />
        ) : loading ? (
          <Progress previewUrl={previewUrl} startedAt={startedAt} />
        ) : resultUrl ? (
          <div>
            <p className="mb-3 font-display text-[20px] font-bold">Your edit is ready</p>
            <BeforeAfterSlider beforeSrc={previewUrl} afterSrc={resultUrl} beforeLabel="Before" afterLabel="After" alt="Your photo" beforeOnLeft />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={onDownload} className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 text-[16px] font-semibold text-white hover:bg-brand-700">
                <Icon name="download" /> Download PNG
              </button>
              <button type="button" onClick={() => setResultUrl("")} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-[15px] font-medium">
                <Icon name="pencil" size={18} /> Edit again
              </button>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl("");
                  setResultUrl("");
                }}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white text-[15px] font-medium"
              >
                <Icon name="upload" size={18} /> New photo
              </button>
            </div>
            <p className="mt-3 text-center text-[13px] text-stone-500">The image link expires within a few hours. Download it to keep it.</p>
          </div>
        ) : previewUrl ? (
          <div>
            <p className="mb-3 text-[14px] font-semibold text-stone-700">Your photo</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Your photo" className="max-h-[480px] w-full rounded-2xl bg-stone-200 object-contain" />
          </div>
        ) : (
          <div>
            <p className="mb-3 text-[14px] font-semibold text-brand-700">Example</p>
            <BeforeAfterSlider beforeSrc={DEMO.before} afterSrc={DEMO.after} beforeLabel="Before" afterLabel="After" alt="Example edit" beforeOnLeft cover className="aspect-[4/3]" />
            <p className="mt-3 text-center text-[15px] italic text-stone-600">“{DEMO.prompt}”</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StepTitle({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <p className={`mb-2 text-[15px] font-semibold text-stone-900 ${n > 1 ? "mt-6" : ""}`}>
      {n}. {children}
    </p>
  );
}

function Progress({ previewUrl, startedAt }: { previewUrl: string; startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000));
  const pct = Math.min(95, (sec / 20) * 100);
  const stage = sec < 3 ? "Uploading your photo" : sec < 14 ? "Applying your edit" : "Finishing the image";
  return (
    <div role="status" aria-live="polite">
      <div className="relative overflow-hidden rounded-2xl bg-stone-200">
        {previewUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="" className="max-h-[480px] w-full object-contain opacity-60 blur-sm" />
        )}
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 flex justify-between text-[14px] text-stone-600">
        <span>{stage}…</span>
        <span>{sec} s</span>
      </p>
    </div>
  );
}

function LimitPanel({ limit, credits }: { limit: Limit | null; credits: Credits | null }) {
  const nextAt = limit?.nextAt || credits?.nextAt || 0;
  const [mins] = useState(() => (nextAt ? Math.max(1, Math.ceil((nextAt - Date.now()) / 60000)) : 0));
  const when = !mins ? "" : mins < 60 ? `in ${mins} min` : `in about ${Math.ceil(mins / 60)} h`;
  return (
    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon name="clock" size={28} />
      </span>
      <p className="mt-4 font-display text-[20px] font-bold">You have used your free edits for now</p>
      <p className="mt-2 max-w-sm text-[15px] text-stone-600">
        {limit?.message ?? "AI image tools give 1 free edit per hour and 3 per day."}
        {when && !limit ? ` Next free edit ${when}.` : ""}
      </p>
      <p className="mt-4 text-[14px] text-stone-500">
        Captions, OCR, background removal and text effects have their own limits and still work.
      </p>
      <Link href="/enhance/background-remover" className="mt-4 rounded-xl border border-stone-300 px-4 py-2.5 text-[15px] font-medium hover:border-stone-400">
        Try the background remover
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Icons: Phosphor-style line icons (see the image & icon brief), inlined so the
// tool has no icon-font dependency. Will move to @phosphor-icons/react.
// ---------------------------------------------------------------------------

type IconName = "upload" | "image" | "camera" | "square" | "palette" | "eraser" | "glasses" | "pencil" | "lightning" | "warning" | "download" | "clock";

const PATHS: Record<IconName, React.ReactNode> = {
  upload: <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />,
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m21 16-5-5-8 8" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  square: <rect x="4.5" y="4.5" width="15" height="15" rx="2" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2s-.8-1.5-.8-2.5c0-1.2 1-2 2.3-2H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7.5" r="1" />
      <circle cx="14.5" cy="7.5" r="1" />
    </>
  ),
  eraser: <path d="m8.5 20-5-5a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L11 20H8.5ZM20 20h-9M7 10.5l6.5 6.5" />,
  glasses: (
    <>
      <circle cx="6.5" cy="14.5" r="3.5" />
      <circle cx="17.5" cy="14.5" r="3.5" />
      <path d="M10 14.5h4M3 14 5 6.5h2M21 14l-2-7.5h-2" />
    </>
  ),
  pencil: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 7.5l3 3" />,
  lightning: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" />,
  warning: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.2v.3" />
    </>
  ),
  download: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
