"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import { Icon as PhIcon } from "@/components/Icon";
import { takePhotoForTool } from "@/lib/photo-handoff";
import { EDITOR_EXAMPLES } from "@/lib/home-media";
import AdSlot from "@/components/AdSlot";
import { onTry } from "@/lib/try-example";
import { IMAGEGEN_TIME } from "@/lib/tool-facts";
import RegionUnavailablePanel from "@/components/RegionUnavailablePanel";
import { fetchPng } from "@/lib/download-png";
import { ONE_PHOTO_BYTES, TWO_PHOTOS_BYTES, shrinkPhoto } from "@/lib/shrink-photo";

// Display ad unit shown in the result panel from the first edit on (see AdSlot).
const EDITOR_AD_SLOT = process.env.NEXT_PUBLIC_ADSENSE_SLOT_EDITOR;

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

/** Filled in when a background photo is added and the prompt is still empty or a preset. */
const BACKGROUND_PROMPT =
  "Put the product into my background photo, on the nearest flat surface. Keep its shape, color and every detail unchanged. Match the light and add a natural shadow.";

type AspectRatio = "auto" | "1:1" | "16:9" | "9:16" | "4:3" | "3:4";
const ASPECTS: { value: AspectRatio; w: number; h: number }[] = [
  { value: "auto", w: 0, h: 0 },
  { value: "1:1", w: 12, h: 12 },
  { value: "16:9", w: 16, h: 9 },
  { value: "9:16", w: 9, h: 16 },
  { value: "4:3", w: 14, h: 10.5 },
  { value: "3:4", w: 10.5, h: 14 },
];

// Right-panel example until the user picks a photo. Real tool output,
// see public/tools/ai-image-editor/prompt.txt.
const DEMO = {
  before: "/tools/ai-image-editor/before.webp",
  after: "/tools/ai-image-editor/after.webp",
  prompt: "Give it a sunlit studio background",
};

type Credits = { daily: number; hourly: number; dailyMax: number; hourlyMax: number; nextAt: number; regionBlocked?: boolean };
type Limit = { message: string; nextAt: number };

export default function AiImageEditorTool() {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const backgroundRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  // Sample pictures give way to the next example, the visitor's own photos never do.
  const [isSample, setIsSample] = useState(false);
  const [background, setBackground] = useState<{ file: File; url: string; sample: boolean } | null>(null);
  const [resultHasBackground, setResultHasBackground] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("auto");
  const [loading, setLoading] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [resultUrl, setResultUrl] = useState("");
  const [error, setError] = useState("");
  const [limit, setLimit] = useState<Limit | null>(null);
  const [credits, setCredits] = useState<Credits | null>(null);
  const [dragging, setDragging] = useState(false);
  const [regionBlocked, setRegionBlocked] = useState(false);
  // The ad unit mounts with the first edit and then stays (requested once).
  const [showAd, setShowAd] = useState(false);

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

  function isUsable(f: File): boolean {
    if (!f.type.startsWith("image/")) {
      setError("Please choose a JPG, PNG or WebP image.");
      return false;
    }
    if (f.size > MAX_BYTES) {
      setError("This photo is over 10 MB. Try a smaller one.");
      return false;
    }
    setError("");
    return true;
  }

  function applyBackground(f: File, sample = false) {
    if (!isUsable(f)) return;
    setBackground({ file: f, url: URL.createObjectURL(f), sample });
    setPrompt((p) => (!p.trim() || PRESETS.some((x) => x.prompt === p) ? BACKGROUND_PROMPT : p));
  }

  function removeBackground() {
    setBackground(null);
    setPrompt((p) => (p === BACKGROUND_PROMPT ? "" : p));
  }

  function applyFile(f: File, sample = false) {
    if (!isUsable(f)) return;
    setFile(f);
    setIsSample(sample);
    setPreviewUrl(URL.createObjectURL(f));
    setResultUrl("");
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.[0]) applyFile(e.target.files[0]);
    e.target.value = ""; // otherwise picking the same file again after a sample does nothing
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

  // Links under the examples. No dependency list on purpose: the handler needs the current photos.
  const tryRequest = useRef(0);
  useEffect(() =>
    onTry(({ prompt: p, photo, exampleId }) => {
      if (loading) return; // an edit is running, do not swap its photos
      setResultUrl("");
      const request = ++tryRequest.current;
      const failed = () => setError("Couldn't load the example. Please try again.");
      if (exampleId) {
        loadExample(exampleId).catch(failed);
        return;
      }
      if (!p) return;
      setPrompt(p);
      // This prompt is for one photo: a sample background from another example has to go.
      if (background?.sample) setBackground(null);
      if (!photo || (file && !isSample)) return; // the visitor's own photo stays
      fetchSample(photo, "example.webp")
        .then((f) => request === tryRequest.current && applyFile(f, true))
        .catch(failed);
    }),
  );

  async function fetchSample(src: string, name: string): Promise<File> {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return new File([blob], name, { type: blob.type || "image/webp" });
  }

  async function loadExample(id: string) {
    const ex = EDITOR_EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    const [photo, scene] = await Promise.all([
      fetchSample(ex.photo ?? ex.src, `example-${ex.id}.webp`),
      ex.background ? fetchSample(ex.background, `example-${ex.id}-background.webp`) : null,
    ]);
    applyFile(photo, true);
    if (scene) applyBackground(scene, true);
    else setBackground(null);
    setPrompt(ex.prompt);
  }

  async function onGenerate() {
    if (!file || !prompt.trim()) return;
    setLoading(true);
    setStartedAt(Date.now());
    setError("");
    setResultUrl("");
    setShowAd(true);
    if (window.innerWidth < 1024) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    try {
      const form = new FormData();
      const maxBytes = background ? TWO_PHOTOS_BYTES : ONE_PHOTO_BYTES;
      form.append("image", await shrinkPhoto(file, maxBytes));
      if (background) form.append("background", await shrinkPhoto(background.file, maxBytes));
      form.append("prompt", prompt.trim());
      if (aspectRatio !== "auto") form.append("aspectRatio", aspectRatio);
      const res = await fetch("/api/ai-image-edit", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 451) {
          setRegionBlocked(true);
        } else if (res.status === 429 || data.reason === "global") {
          const retry = Number(res.headers.get("Retry-After")) || 0;
          setLimit({ message: data.error, nextAt: retry ? Date.now() + retry * 1000 : 0 });
        } else {
          setError(data.error || "Something went wrong. Please try again.");
        }
        return;
      }
      setResultHasBackground(!!background);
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
      const blob = await fetchPng(resultUrl);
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

  if (regionBlocked || credits?.regionBlocked) return <RegionUnavailablePanel />;

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* ---------------- Left: the form ---------------- */}
      <div className="p-4 sm:p-6 lg:border-r lg:border-stone-200">
        <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} />

        <input
          ref={backgroundRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) applyBackground(e.target.files[0]);
            e.target.value = ""; // the same file can be picked again after Remove
          }}
        />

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
        {previewUrl && isSample && (
          <p className="mt-2 text-[13px] text-stone-600">This is a sample photo. Replace it to edit your own.</p>
        )}
        {!previewUrl && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {EDITOR_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => loadExample(ex.id)}
                className="relative overflow-hidden rounded-lg border border-stone-200 hover:border-brand-400"
                aria-label={`Try the example: ${ex.alt}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ex.src} alt={ex.alt} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                {ex.background && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ex.background} alt="" className="absolute bottom-1 right-1 w-2/5 rounded border-2 border-white" loading="lazy" />
                )}
              </button>
            ))}
          </div>
        )}

        {previewUrl &&
          (background ? (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-stone-200 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={background.url} alt="Your background" className="h-14 w-14 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 text-[14px] text-stone-700">
                {background.sample ? "Sample background added" : "Background photo added"}
                <span className="block text-[13px] text-stone-500">The subject moves into this scene</span>
              </span>
              <button type="button" onClick={removeBackground} className="min-h-11 px-2 text-[14px] font-medium text-brand-700 underline">
                Remove
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => backgroundRef.current?.click()}
              className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-xl border border-stone-300 px-3 py-2 text-left hover:border-brand-400"
            >
              <Icon name="image" />
              <span className="text-[14px] font-medium text-stone-800">
                Add a background photo
                <span className="block text-[13px] font-normal text-stone-500">Optional. The subject moves into that scene.</span>
              </span>
            </button>
          ))}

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
        <p className="mt-1.5 text-[13px] text-stone-500">{background ? "Auto picks the shape closest to your background photo." : "Auto keeps the original proportions."}</p>

        {/* Credits */}
        <div className="mt-5 flex items-start gap-2 text-[14px]">
          <Icon name="lightning" size={18} className="mt-0.5 text-brand-600" />
          <div>
            <p className="font-semibold text-stone-900">
              {left === null ? "5 free edits a day" : `${left} of ${credits!.dailyMax} free edits left today`}
            </p>
            <p className="text-[13px] text-stone-500">3 free edits per hour · 5 per day</p>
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
        <p className="mt-2 text-center text-[13px] text-stone-500">{IMAGEGEN_TIME}</p>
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
            {resultHasBackground ? (
              // The scene is a different photo, so a before/after slider would compare nothing.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resultUrl} alt="Your edited photo" className="w-full rounded-2xl" />
            ) : (
              <BeforeAfterSlider beforeSrc={previewUrl} afterSrc={resultUrl} beforeLabel="Before" afterLabel="After" alt="Your photo" beforeOnLeft />
            )}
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
                  removeBackground();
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
            <p className="mb-3 text-[14px] font-semibold text-stone-700">{isSample ? "Sample photo" : "Your photo"}</p>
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
        {showAd && <AdSlot slot={EDITOR_AD_SLOT} className="mt-5" />}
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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/state-limit.svg" alt="" width={160} height={120} className="opacity-80" />
      <p className="mt-4 font-display text-[20px] font-bold">You have used your free edits for now</p>
      <p className="mt-2 max-w-sm text-[15px] text-stone-600">
        {limit?.message ?? "AI image tools give 3 free edits per hour and 5 per day."}
        {when && !limit ? ` Next free edit ${when}.` : ""}
      </p>
      <p className="mt-4 text-[14px] text-stone-500">
        Background removal, upscaling and image to text have their own limits and still work.
      </p>
      <Link href="/enhance/background-remover" className="mt-4 rounded-xl border border-stone-300 px-4 py-2.5 text-[15px] font-medium hover:border-stone-400">
        Try the background remover
      </Link>
    </div>
  );
}

// Icons: Phosphor regular from public/brand/icons (see components/Icon.tsx).
// ---------------------------------------------------------------------------

type IconName = "upload" | "image" | "camera" | "square" | "palette" | "eraser" | "glasses" | "pencil" | "lightning" | "warning" | "download" | "clock";

const PH: Record<IconName, string> = {
  upload: "UploadSimple",
  image: "Image",
  camera: "Camera",
  square: "Square",
  palette: "Palette",
  eraser: "Eraser",
  glasses: "Eyeglasses",
  pencil: "PencilSimpleLine",
  lightning: "Lightning",
  warning: "WarningCircle",
  download: "DownloadSimple",
  clock: "Clock",
};

function Icon({ name, size = 20, className = "" }: { name: IconName; size?: number; className?: string }) {
  return <PhIcon name={PH[name]} size={size} className={className} />;
}
