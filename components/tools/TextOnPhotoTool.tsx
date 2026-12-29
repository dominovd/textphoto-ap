"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { UploadAffordance } from "@/lib/tool-icons";
import { getTextFont, loadTextFonts, TEXT_FONTS } from "@/lib/text-fonts";
import { onTry } from "@/lib/try-example";
import { exportSvg, missingLetters } from "@/lib/text-svg";
import {
  DEFAULT_LAYER,
  DOC_W,
  drawDoc,
  exportDoc,
  exportWidth,
  frameSize,
  resetMeasure,
  type Shape,
  type TextLayer,
} from "@/lib/text-engine";

/**
 * Text editor on a canvas: Add Text to Photo ("photo") starts with a picture,
 * Curved Text Generator ("curve") starts with bent text on a transparent
 * canvas. Everything runs on the visitor's device, there is no limit.
 */

const MAX_MB = 25;
const MAX_LAYERS = 12;
const MAX_CHARS = 300;

const CHECKER =
  "bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%,transparent_75%,#e2e8f0_75%,#e2e8f0),linear-gradient(45deg,#e2e8f0_25%,#fff_25%,#fff_75%,#e2e8f0_75%,#e2e8f0)] bg-[size:20px_20px] bg-[position:0_0,10px_10px]";

const SAMPLES = [
  { src: "/tools/ai-image-editor/product-candle-promo.webp", label: "Candle" },
  { src: "/home/hero-before.webp", label: "Dog" },
  { src: "/home/bg-after.webp", label: "Vase" },
];

const SWATCHES = ["#ffffff", "#111111", "#ffd23f", "#e63946", "#1f6b45", "#1d4ed8", "#f4a6c1"];

const SIZES = [
  { id: "square", label: "Square", w: 2000, h: 2000 },
  { id: "wide", label: "Wide 16:9", w: 1920, h: 1080 },
  { id: "story", label: "Story 9:16", w: 1080, h: 1920 },
];

type Style = { name: string; set: Partial<TextLayer> };
/** One click sets every look option, so a style never inherits leftovers. */
const PLAIN: Partial<TextLayer> = { outline: 0, shadow: 0, box: false, uppercase: false, spacing: 0, opacity: 1 };
const STYLES: Style[] = [
  { name: "Clean", set: { ...PLAIN, font: "montserrat", color: "#ffffff", shadow: 25 } },
  { name: "Meme", set: { ...PLAIN, font: "anton", color: "#ffffff", uppercase: true, outline: 6, outlineColor: "#111111" } },
  { name: "Label", set: { ...PLAIN, font: "inter", color: "#ffffff", box: true, boxColor: "#111111" } },
  { name: "Script", set: { ...PLAIN, font: "dancing", color: "#ffffff", shadow: 20 } },
  { name: "Varsity", set: { ...PLAIN, font: "graduate", color: "#e63946", uppercase: true, outline: 5, outlineColor: "#ffffff" } },
  { name: "Comic", set: { ...PLAIN, font: "bangers", color: "#ffd23f", outline: 6, outlineColor: "#111111", spacing: 3 } },
];

const SHAPES: { id: string; label: string; set: Partial<TextLayer> }[] = [
  { id: "straight", label: "Straight", set: { shape: "straight" } },
  { id: "arch", label: "Arch", set: { shape: "arc", bend: 40 } },
  { id: "smile", label: "Smile", set: { shape: "arc", bend: -40 } },
  { id: "circle", label: "Circle", set: { shape: "circle", spread: false, bottom: false } },
  { id: "wave", label: "Wave", set: { shape: "wave", bend: 45 } },
];

const shapeId = (l: TextLayer) => (l.shape === "arc" ? (l.bend < 0 ? "smile" : "arch") : l.shape);

type Photo = { el: HTMLImageElement; w: number; h: number; name: string };
type Scene = { layers: TextLayer[]; background: string | null; sizeId: string };

let nextId = 1;
const newLayer = (set: Partial<TextLayer>): TextLayer => ({ ...DEFAULT_LAYER, ...set, id: `t${nextId++}` });

function firstScene(mode: "photo" | "curve"): Scene {
  return mode === "curve"
    ? {
        layers: [newLayer({ text: "Fresh coffee daily", font: "alfa", size: 92, color: "#1f6b45", shape: "arc", bend: 40 })],
        background: null,
        sizeId: "square",
      }
    : { layers: [], background: "#1f6b45", sizeId: "square" };
}

/** Text near the top has no room for the rotate handle above it. */
const rotateBelow = (l: TextLayer) => l.y < 0.3 && Math.abs(l.rotation) < 90;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default function TextOnPhotoTool({ mode }: { mode: "photo" | "curve" }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [blank, setBlank] = useState(mode === "curve");
  const [scene, setScene] = useState<Scene>(() => firstScene(mode));
  const [selected, setSelected] = useState<string | null>(() => scene.layers[0]?.id ?? null);
  const [past, setPast] = useState<Scene[]>([]);
  const [future, setFuture] = useState<Scene[]>([]);
  const [format, setFormat] = useState<"png" | "jpg" | "svg">("png");
  const [crop, setCrop] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fontsReady, setFontsReady] = useState(0);
  const [stageW, setStageW] = useState(0);
  const [guides, setGuides] = useState({ x: false, y: false });
  const [over, setOver] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const sceneRef = useRef(scene);
  const lastPush = useRef({ key: "", at: 0 });

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  const open = Boolean(photo) || blank;
  const size = SIZES.find((s) => s.id === scene.sizeId) ?? SIZES[0];
  const natural = photo ? { w: photo.w, h: photo.h } : { w: size.w, h: size.h };
  const ratio = natural.h / natural.w;
  const docH = DOC_W * ratio;
  const layer = scene.layers.find((l) => l.id === selected) ?? null;
  const transparent = !photo && scene.background === null;

  // ---------- history ----------

  /** Saves the state before a change. Changes with the same key within a second count as one step. */
  const remember = useCallback((key: string) => {
    const now = Date.now();
    const same = key === lastPush.current.key && now - lastPush.current.at < 1000;
    lastPush.current = { key, at: now };
    if (same) return;
    const before = sceneRef.current;
    setPast((p) => [...p.slice(-49), before]);
    setFuture([]);
  }, []);

  const patch = useCallback((id: string, set: Partial<TextLayer>) => {
    setScene((s) => ({ ...s, layers: s.layers.map((l) => (l.id === id ? { ...l, ...set } : l)) }));
  }, []);

  const change = (set: Partial<TextLayer>) => {
    if (!layer) return;
    remember(`${layer.id}:${Object.keys(set).join()}`);
    patch(layer.id, set);
  };

  function step(from: Scene[], setFrom: typeof setPast, setTo: typeof setPast) {
    const target = from[from.length - 1];
    if (!target) return;
    lastPush.current = { key: "", at: 0 };
    setFrom((x) => x.slice(0, -1));
    setTo((x) => [...x, scene]);
    setScene(target);
    if (!target.layers.some((l) => l.id === selected)) setSelected(target.layers[0]?.id ?? null);
  }

  // ---------- photo ----------

  const loadPhoto = useCallback(
    async (blob: Blob, name: string) => {
      setError("");
      if (blob.size > MAX_MB * 1024 * 1024) {
        setError(`This file is over ${MAX_MB} MB. Choose a smaller one.`);
        return;
      }
      const url = URL.createObjectURL(blob);
      const el = new Image();
      el.src = url;
      try {
        await el.decode();
      } catch {
        URL.revokeObjectURL(url);
        setError("This browser cannot open that file. Save the photo as JPG or PNG and try again.");
        return;
      }
      setPhoto((old) => {
        if (old) URL.revokeObjectURL(old.el.src);
        return { el, w: el.naturalWidth, h: el.naturalHeight, name };
      });
      setBlank(true);
      if (!sceneRef.current.layers.length) {
        const l = newLayer({ ...STYLES[0].set, text: "Your text here", y: 0.2 });
        setScene((s) => ({ ...s, layers: [l] }));
        setSelected(l.id);
      }
    },
    [],
  );

  const loadSample = useCallback(
    async (src: string) => {
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error();
        await loadPhoto(await res.blob(), src.split("/").pop()!.replace(/\.\w+$/, ""));
      } catch {
        setError("Could not load the example. Check your connection and try again.");
      }
    },
    [loadPhoto],
  );

  // Paste a copied picture anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
      if (f) {
        e.preventDefault();
        void loadPhoto(f, "photo");
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadPhoto]);

  // "Try this" links in the examples below the tool.
  useEffect(
    () =>
      onTry(({ exampleId }) => {
        const ex = exampleId ? EXAMPLES[exampleId] : undefined;
        if (!ex) return;
        remember(`example:${exampleId}:${Date.now()}`);
        const layers = ex.layers.map(newLayer);
        setBlank(true);
        setScene((s) => ({ ...s, layers, background: ex.background ?? null, sizeId: "square" }));
        setSelected(layers[0].id);
        if (ex.photo) void loadSample(ex.photo);
        else setPhoto(null);
      }),
    [loadSample, remember],
  );

  // ---------- preview ----------

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const maxH = window.innerHeight * (window.innerWidth < 1024 ? 0.38 : 0.62);
      setStageW(Math.floor(Math.min(el.clientWidth, maxH / ratio)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ratio, open]);

  const fontKey = [...new Set(scene.layers.map((l) => l.font))].sort().join();
  useEffect(() => {
    let live = true;
    void loadTextFonts(fontKey.split(",").filter(Boolean)).then(() => {
      if (!live) return;
      resetMeasure();
      setFontsReady((n) => n + 1);
    });
    return () => {
      live = false;
    };
  }, [fontKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !stageW) return;
    const id = requestAnimationFrame(() =>
      drawDoc(
        canvas,
        { ratio, photo: photo?.el ?? null, background: scene.background, layers: scene.layers },
        Math.round(stageW * Math.min(2, window.devicePixelRatio || 1)),
      ),
    );
    return () => cancelAnimationFrame(id);
  }, [scene, photo, ratio, stageW, fontsReady]);

  // fontsReady: the frame has to be measured again once the real font is there.
  const frames = useMemo(
    () => (stageW ? new Map(scene.layers.map((l) => [l.id, frameSize(l)])) : new Map<string, { w: number; h: number }>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene.layers, stageW, fontsReady],
  );

  // ---------- drag, resize, rotate ----------

  function startGesture(e: React.PointerEvent, l: TextLayer, kind: "move" | "size" | "rotate") {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setSelected(l.id);
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = rect.left + l.x * rect.width;
    const cy = rect.top + l.y * rect.height;
    const from = { x: e.clientX, y: e.clientY };
    const dist0 = Math.max(8, Math.hypot(from.x - cx, from.y - cy));
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const dx = ev.clientX - from.x;
      const dy = ev.clientY - from.y;
      if (!moved) {
        if (Math.hypot(dx, dy) < 3) return;
        moved = true;
        remember(`gesture:${l.id}:${Date.now()}`);
      }
      if (kind === "move") {
        let x = clamp(l.x + dx / rect.width, 0, 1);
        let y = clamp(l.y + dy / rect.height, 0, 1);
        const sx = Math.abs(x - 0.5) * rect.width < 6;
        const sy = Math.abs(y - 0.5) * rect.height < 6;
        if (sx) x = 0.5;
        if (sy) y = 0.5;
        setGuides({ x: sx, y: sy });
        patch(l.id, { x, y });
      } else if (kind === "size") {
        const k = Math.hypot(ev.clientX - cx, ev.clientY - cy) / dist0;
        const s = clamp(Math.round(l.size * k), 12, 400);
        patch(l.id, { size: s, outline: Math.round(((l.outline * s) / l.size) * 10) / 10, diameter: clamp(Math.round((l.diameter * s) / l.size), 100, 1400) });
      } else {
        let deg = (Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + (rotateBelow(l) ? -90 : 90);
        if (deg < -180) deg += 360;
        if (deg > 180) deg -= 360;
        const near = Math.round(deg / 45) * 45;
        patch(l.id, { rotation: Math.abs(deg - near) < 3 ? near : Math.round(deg) });
      }
    };
    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setGuides({ x: false, y: false });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function onLayerKey(e: React.KeyboardEvent, l: TextLayer) {
    const d = e.shiftKey ? 0.05 : 0.005;
    const by: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] };
    if (by[e.key]) {
      e.preventDefault();
      remember(`${l.id}:keys`);
      patch(l.id, { x: clamp(l.x + by[e.key][0], 0, 1), y: clamp(l.y + by[e.key][1], 0, 1) });
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeLayer(l.id);
    } else if (e.key === "Enter") {
      e.preventDefault();
      setSelected(l.id);
      textRef.current?.focus();
    }
  }

  // ---------- layers ----------

  function addLayer(copy?: TextLayer) {
    if (scene.layers.length >= MAX_LAYERS) return;
    remember(`add:${Date.now()}`);
    const l = copy
      ? newLayer({ ...copy, x: clamp(copy.x + 0.04, 0, 1), y: clamp(copy.y + 0.06, 0, 1) })
      : newLayer({ ...(layer ? { font: layer.font, color: layer.color } : STYLES[0].set), text: "New text", size: 70, y: 0.8 });
    setScene((s) => ({ ...s, layers: [...s.layers, l] }));
    setSelected(l.id);
  }

  function removeLayer(id: string) {
    remember(`remove:${id}`);
    const rest = scene.layers.filter((l) => l.id !== id);
    setScene((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== id) }));
    setSelected(rest[rest.length - 1]?.id ?? null);
  }

  function toFront(id: string) {
    remember(`front:${id}`);
    setScene((s) => ({ ...s, layers: [...s.layers.filter((l) => l.id !== id), ...s.layers.filter((l) => l.id === id)] }));
  }

  // ---------- export ----------

  // A photo cannot become vector shapes, so SVG is offered only without one.
  const type = photo && format === "svg" ? "png" : format;
  const outW = exportWidth(natural.w, ratio);
  const cropping = transparent && crop && type !== "jpg";

  async function onDownload() {
    setBusy(true);
    setError("");
    try {
      await loadTextFonts(scene.layers.map((l) => l.font));
      resetMeasure();
      if (type === "svg") {
        const missing = await missingLetters(scene.layers);
        if (missing.length) {
          setError(`These characters have no outline in the chosen font: ${missing.slice(0, 12).join(" ")}. Download a PNG or change the text.`);
          return;
        }
      }
      const doc = { ratio, photo: photo?.el ?? null, background: scene.background, layers: scene.layers };
      const blob = type === "svg" ? await exportSvg(doc, outW, cropping) : await exportDoc(doc, outW, type, cropping);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${photo ? photo.name : mode === "curve" ? "curved-text" : "text"}-textphoto.${type}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      console.error(e);
      setError(photo ? "The image could not be saved. Try a smaller photo." : "The file could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const fileInput = (
    <input
      type="file"
      accept="image/*"
      className="sr-only"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) void loadPhoto(f, f.name.replace(/\.\w+$/, ""));
      }}
    />
  );
  const drop = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) void loadPhoto(f, f.name.replace(/\.\w+$/, ""));
    },
  };
  const errorBox = error && (
    <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {error}
    </p>
  );

  // ---------- start screen ----------

  if (!open) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <label
          {...drop}
          className={`block cursor-pointer rounded-xl border-2 border-dashed px-6 py-14 text-center focus-within:border-brand-500 hover:border-brand-400 ${over ? "border-brand-500 bg-brand-50" : "border-slate-300"}`}
        >
          {fileInput}
          <UploadAffordance />
          <span className="block text-lg font-semibold">Choose a photo</span>
          <span className="mt-1 block text-sm text-stone-600">or drop it here, or paste it with Ctrl+V</span>
          <span className="mt-1 block text-sm text-stone-600">The photo stays on your device.</span>
        </label>
        {errorBox}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="text-sm text-stone-600">No photo at hand?</span>
          {SAMPLES.map((s) => (
            <button key={s.src} type="button" onClick={() => loadSample(s.src)} aria-label={`Use the ${s.label.toLowerCase()} photo`} className="h-14 w-14 overflow-hidden rounded-xl ring-1 ring-stone-200 transition hover:ring-2 hover:ring-brand-500">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const l = newLayer({ ...STYLES[0].set, text: "Your text here" });
              setScene((s) => ({ ...s, layers: [l] }));
              setSelected(l.id);
              setBlank(true);
            }}
            className={BTN}
          >
            Start with a plain background
          </button>
        </div>
      </div>
    );
  }

  // ---------- editor ----------

  const isCircle = layer?.shape === "circle";
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="sticky top-[62px] z-20 -mx-4 bg-paper px-4 pb-2 pt-2 sm:mx-0 sm:px-0 lg:top-20 lg:min-w-0 lg:flex-1 lg:py-0" {...drop}>
        <div className={`rounded-2xl border bg-white p-2 sm:p-3 ${over ? "border-brand-500" : "border-slate-200"}`}>
          <div ref={wrapRef} className="flex justify-center">
            <div
              className={`relative overflow-hidden rounded-lg ${transparent ? CHECKER : ""}`}
              style={{ width: stageW || "100%", height: stageW ? stageW * ratio : 300 }}
              onPointerDown={() => setSelected(null)}
            >
              <canvas ref={canvasRef} className="block h-full w-full" role="img" aria-label="Preview of your image with text" />
              {guides.x && <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-brand-500" />}
              {guides.y && <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-brand-500" />}
              {scene.layers.map((l) => {
                const f = frames.get(l.id);
                if (!f) return null;
                const on = l.id === selected;
                return (
                  <div
                    key={l.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Text: ${l.text || "empty"}. Drag or use arrow keys to move.`}
                    onPointerDown={(e) => startGesture(e, l, "move")}
                    onDoubleClick={() => textRef.current?.focus()}
                    onFocus={() => setSelected(l.id)}
                    onKeyDown={(e) => onLayerKey(e, l)}
                    className={`absolute cursor-move touch-none outline-none ${on ? "z-10 ring-2 ring-brand-500 ring-offset-1 ring-offset-white/60" : "hover:ring-1 hover:ring-brand-400"}`}
                    style={{
                      left: `${l.x * 100}%`,
                      top: `${l.y * 100}%`,
                      width: `${(f.w / DOC_W) * 100}%`,
                      height: `${(f.h / docH) * 100}%`,
                      transform: `translate(-50%, -50%) rotate(${l.rotation}deg)`,
                    }}
                  >
                    {on && (
                      <>
                        <span aria-hidden="true" onPointerDown={(e) => startGesture(e, l, "size")} className={`${HANDLE} -bottom-4 -right-4 cursor-nwse-resize`}>
                          <i className={DOT} />
                        </span>
                        <span aria-hidden="true" onPointerDown={(e) => startGesture(e, l, "rotate")} className={`${HANDLE} ${rotateBelow(l) ? "-bottom-9" : "-top-9"} left-1/2 -translate-x-1/2 cursor-grab`}>
                          <i className={`${DOT} rounded-full`} />
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" className={BTN} onClick={() => addLayer()} disabled={scene.layers.length >= MAX_LAYERS}>
            Add text
          </button>
          <button type="button" className={BTN} onClick={() => step(past, setPast, setFuture)} disabled={!past.length} aria-label="Undo" title="Undo">
            <Icon name="ArrowClockwise" size="18" className="-scale-x-100" />
          </button>
          <button type="button" className={BTN} onClick={() => step(future, setFuture, setPast)} disabled={!future.length} aria-label="Redo" title="Redo">
            <Icon name="ArrowClockwise" size="18" />
          </button>
          <label className={`${BTN} cursor-pointer focus-within:border-brand-500`}>
            {fileInput}
            {photo ? "Change photo" : "Add a photo"}
          </label>
        </div>
        {errorBox}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:w-[380px] lg:shrink-0">
        {layer ? (
          <div className="space-y-5">
            <div>
              <Label htmlFor="tp-text">Your text</Label>
              <textarea
                id="tp-text"
                ref={textRef}
                value={layer.text}
                maxLength={MAX_CHARS}
                rows={2}
                onFocus={(e) => ["Your text here", "New text"].includes(layer.text) && e.target.select()}
                onChange={(e) => change({ text: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-brand-500"
              />
              <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                <button type="button" className={LINK} onClick={() => addLayer(layer)}>Duplicate</button>
                {scene.layers.length > 1 && <button type="button" className={LINK} onClick={() => toFront(layer.id)}>Bring to front</button>}
                <button type="button" className={`${LINK} text-red-700`} onClick={() => removeLayer(layer.id)}>Delete</button>
              </div>
            </div>

            {mode === "curve" && <ShapeControls layer={layer} change={change} />}

            <div>
              <Label>Quick style</Label>
              <div className="grid grid-cols-3 gap-2">
                {STYLES.map((s) => (
                  <StyleButton key={s.name} style={s} onClick={() => change({ ...s.set, outline: ((s.set.outline ?? 0) * layer.size) / 90 })} />
                ))}
              </div>
            </div>

            <div>
              <Label>Font</Label>
              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1">
                {TEXT_FONTS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={layer.font === f.id}
                    onClick={() => change({ font: f.id })}
                    className={`min-h-11 truncate rounded-lg border px-3 py-1.5 text-left text-[17px] leading-tight ${layer.font === f.id ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-300"}`}
                    style={{ fontFamily: f.family, fontWeight: f.weight }}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            <Range label="Size" value={layer.size} min={12} max={400} onChange={(size) => change({ size })} />
            <ColorRow label="Color" value={layer.color} onChange={(color) => change({ color })} />

            {mode === "photo" && <ShapeControls layer={layer} change={change} />}

            <div className="space-y-3">
              <Range label="Outline" value={layer.outline} min={0} max={30} onChange={(outline) => change({ outline })} />
              {layer.outline > 0 && <ColorRow label="Outline color" value={layer.outlineColor} onChange={(outlineColor) => change({ outlineColor })} />}
            </div>
            <div className="space-y-3">
              <Range label="Shadow" value={layer.shadow} min={0} max={100} onChange={(shadow) => change({ shadow })} />
              {layer.shadow > 0 && <ColorRow label="Shadow color" value={layer.shadowColor} onChange={(shadowColor) => change({ shadowColor })} />}
            </div>
            {layer.shape === "straight" && (
              <div className="space-y-3">
                <Check label="Label behind the text" checked={layer.box} onChange={(box) => change({ box })} />
                {layer.box && <ColorRow label="Label color" value={layer.boxColor} onChange={(boxColor) => change({ boxColor })} />}
              </div>
            )}

            <details className="group rounded-lg border border-slate-200 px-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Spacing, rotation and opacity
                <Icon name="CaretDown" size="1.1em" className="transition group-open:rotate-180" />
              </summary>
              <div className="space-y-4 pb-4 pt-1">
                <Range label="Letter spacing" value={layer.spacing} min={-10} max={60} onChange={(spacing) => change({ spacing })} />
                {layer.text.includes("\n") && (
                  <Range label="Line height" value={layer.lineHeight} min={0.7} max={2} step={0.05} onChange={(lineHeight) => change({ lineHeight })} />
                )}
                {layer.text.includes("\n") && layer.shape === "straight" && (
                  <div>
                    <Label>Align lines</Label>
                    <div className="flex gap-2">
                      {(["left", "center", "right"] as const).map((a) => (
                        <button key={a} type="button" aria-pressed={layer.align === a} onClick={() => change({ align: a })} className={`${CHIP} capitalize ${layer.align === a ? CHIP_ON : ""}`}>
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <Range label="Rotation" unit="°" value={layer.rotation} min={-180} max={180} onChange={(rotation) => change({ rotation })} />
                <Range label="Opacity" unit="%" value={Math.round(layer.opacity * 100)} min={5} max={100} onChange={(o) => change({ opacity: o / 100 })} />
                <Check label="All caps" checked={layer.uppercase} onChange={(uppercase) => change({ uppercase })} />
              </div>
            </details>
          </div>
        ) : (
          <p className="rounded-lg bg-stone-50 p-4 text-sm text-stone-600">
            {scene.layers.length ? "Click a text on the picture to change it." : "Press Add text to start."}
          </p>
        )}

        {!photo && (
          <div className="mt-5 space-y-4 border-t border-slate-200 pt-5">
            <div>
              <Label>Canvas</Label>
              <div className="flex flex-wrap gap-2">
                {SIZES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={scene.sizeId === s.id}
                    onClick={() => {
                      remember("canvas");
                      setScene((x) => ({ ...x, sizeId: s.id }));
                    }}
                    className={`${CHIP} ${scene.sizeId === s.id ? CHIP_ON : ""}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <Check
              label="Transparent background"
              checked={scene.background === null}
              onChange={(on) => {
                remember("transparent");
                setScene((x) => ({ ...x, background: on ? null : "#ffffff" }));
              }}
            />
            {scene.background !== null && (
              <ColorRow
                label="Background color"
                value={scene.background}
                onChange={(background) => {
                  remember("background");
                  setScene((x) => ({ ...x, background }));
                }}
              />
            )}
          </div>
        )}
        {photo && (
          <button type="button" className={`${LINK} mt-4 text-sm`} onClick={() => setPhoto(null)}>
            Remove the photo, keep the text
          </button>
        )}

        <div className="mt-5 border-t border-slate-200 pt-5">
          <div className="mb-3 flex items-center gap-2">
            {(photo ? (["png", "jpg"] as const) : (["png", "jpg", "svg"] as const)).map((f) => (
              <button key={f} type="button" aria-pressed={type === f} onClick={() => setFormat(f)} className={`${CHIP} uppercase ${type === f ? CHIP_ON : ""}`}>
                {f}
              </button>
            ))}
            <span className="ml-auto text-sm text-stone-600">
              {cropping ? "Cut to the text" : `${outW} × ${Math.round(outW * ratio)} px`}
            </span>
          </div>
          {type === "svg" && <p className="mb-3 text-sm text-stone-600">Letters are saved as vector shapes, so no font is needed to open the file.</p>}
          {transparent && type !== "jpg" && (
            <div className="mb-3">
              <Check label="Cut empty space around the text" checked={crop} onChange={setCrop} />
            </div>
          )}
          {transparent && type === "jpg" && <p className="mb-3 text-sm text-stone-600">JPG has no transparency, so the background will be white.</p>}
          <button
            type="button"
            onClick={onDownload}
            disabled={busy || !scene.layers.some((l) => l.text.trim())}
            className="min-h-12 w-full rounded-xl bg-brand-600 font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-brand-300"
          >
            {busy ? "Saving…" : `Download ${type.toUpperCase()}`}
          </button>
        </div>
        {isCircle && layer.text.includes("\n") && (
          <p className="mt-3 text-sm text-stone-600">For text at the top and the bottom, use two texts with the same diameter.</p>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------

const BTN =
  "inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-white px-4 text-[14px] font-medium text-stone-800 hover:border-brand-400 disabled:cursor-not-allowed disabled:opacity-40";
const LINK = "inline-flex min-h-9 items-center font-medium text-brand-700 hover:underline";
const CHIP = "min-h-10 rounded-lg border border-slate-200 px-3 text-[14px] font-medium hover:border-brand-300";
const CHIP_ON = "border-brand-500 bg-brand-50 text-brand-800";
const HANDLE = "absolute flex h-8 w-8 touch-none items-center justify-center";
const DOT = "block h-3.5 w-3.5 rounded-sm border-2 border-brand-600 bg-white shadow";

function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  const cls = "mb-2 block text-sm font-semibold";
  return htmlFor ? <label htmlFor={htmlFor} className={cls}>{children}</label> : <span className={cls}>{children}</span>;
}

function Range({ label, value, onChange, unit = "", ...rest }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm font-semibold">
      <span className="flex justify-between">
        {label}
        <span className="font-normal tabular-nums text-stone-600">
          {Math.round(value * 100) / 100}
          {unit}
        </span>
      </span>
      <input type="range" value={value} onChange={(e) => onChange(Number(e.target.value))} {...rest} className="mt-1 h-6 w-full accent-brand-600" />
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-brand-600" />
      {label}
    </label>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex flex-wrap items-center gap-2">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`h-8 w-8 rounded-full border border-stone-300 ${value === c ? "ring-2 ring-brand-500 ring-offset-2" : ""}`}
            style={{ backgroundColor: c }}
          />
        ))}
        <input type="color" aria-label={`${label}: any color`} value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-9 cursor-pointer rounded-lg border border-stone-300 bg-white p-0.5" />
      </div>
    </div>
  );
}

function StyleButton({ style, onClick }: { style: Style; onClick: () => void }) {
  const f = getTextFont(style.set.font!);
  const o = style.set.outline ? style.set.outlineColor : null;
  return (
    <button type="button" onClick={onClick} className="flex h-12 items-center justify-center rounded-lg border border-slate-200 bg-stone-400 px-1 hover:border-brand-500">
      <span
        className="truncate px-1 text-[17px]"
        style={{
          fontFamily: f.family,
          fontWeight: f.weight,
          color: style.set.color,
          textTransform: style.set.uppercase ? "uppercase" : undefined,
          backgroundColor: style.set.box ? style.set.boxColor : undefined,
          borderRadius: 4,
          textShadow: o ? `1px 1px ${o}, -1px -1px ${o}, 1px -1px ${o}, -1px 1px ${o}` : style.set.shadow ? "1px 1px 3px rgba(0,0,0,.6)" : undefined,
        }}
      >
        {style.name}
      </span>
    </button>
  );
}

function ShapeControls({ layer, change }: { layer: TextLayer; change: (set: Partial<TextLayer>) => void }) {
  const id = shapeId(layer);
  return (
    <div>
      <Label>Shape</Label>
      <div className="grid grid-cols-5 gap-1.5">
        {SHAPES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={id === s.id}
            onClick={() => change(s.set)}
            className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[12px] font-medium ${id === s.id ? CHIP_ON : "border-slate-200 hover:border-brand-300"}`}
          >
            <ShapeIcon id={s.id} />
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-3">
        {layer.shape === "arc" && <Range label="Curve" value={layer.bend} min={-100} max={100} onChange={(bend) => change({ bend })} />}
        {layer.shape === "wave" && <Range label="Wave height" value={layer.bend} min={0} max={100} onChange={(bend) => change({ bend })} />}
        {layer.shape === "circle" && (
          <>
            <Range label="Diameter" value={layer.diameter} min={100} max={1400} step={10} onChange={(diameter) => change({ diameter })} />
            <Check label="Spread letters around the circle" checked={layer.spread} onChange={(spread) => change({ spread })} />
            <Check label="Run along the bottom" checked={layer.bottom} onChange={(bottom) => change({ bottom })} />
          </>
        )}
      </div>
    </div>
  );
}

const SHAPE_PATHS: Record<string, string> = {
  straight: "M3 10h26",
  arch: "M3 16Q16 0 29 16",
  smile: "M3 4Q16 20 29 4",
  circle: "M16 2a8 8 0 1 1 0 16a8 8 0 1 1 0-16",
  wave: "M3 10Q9 0 16 10T29 10",
};
function ShapeIcon({ id }: { id: Shape | string }) {
  return (
    <svg width="32" height="20" viewBox="0 0 32 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <path d={SHAPE_PATHS[id]} />
    </svg>
  );
}

/** Loaded by the "Open in the editor" links in components/ToolDemo.tsx. The demo pictures are exports of these. */
type Example = { photo?: string; background?: string; layers: Partial<TextLayer>[] };
const candle = "/tools/ai-image-editor/product-candle-promo.webp";
export const EXAMPLES: Record<string, Example> = {
  sale: {
    photo: candle,
    layers: [
      { ...PLAIN, text: "Winter sale", font: "abril", size: 104, color: "#ffffff", shadow: 30, y: 0.13 },
      { ...PLAIN, text: "20% off all candles", font: "inter", size: 38, color: "#111111", box: true, boxColor: "#ffd23f", x: 0.5, y: 0.91 },
    ],
  },
  meme: {
    photo: "/home/hero-before.webp",
    layers: [
      { ...PLAIN, text: "I heard the fridge", font: "anton", size: 112, color: "#ffffff", uppercase: true, outline: 7, y: 0.87 },
    ],
  },
  quote: {
    photo: "/home/bg-after.webp",
    layers: [{ ...PLAIN, text: "Slow\nmornings", font: "playfair", size: 56, color: "#15462f", align: "left", lineHeight: 1.05, x: 0.16, y: 0.16 }],
  },
  badge: {
    layers: [
      { ...PLAIN, text: "Olive & Oak", font: "graduate", size: 92, color: "#1f6b45", uppercase: true, shape: "circle", diameter: 620, spacing: 6, y: 0.32 },
      { ...PLAIN, text: "Since 2019", font: "graduate", size: 66, color: "#1f6b45", uppercase: true, shape: "circle", diameter: 720, spacing: 6, bottom: true, y: 0.76 },
      { ...PLAIN, text: "Bakery", font: "lobster", size: 130, color: "#e63946", y: 0.53 },
    ],
  },
  team: {
    background: "#ffffff",
    layers: [
      { ...PLAIN, text: "Northside", font: "graduate", size: 130, color: "#1d4ed8", uppercase: true, shape: "arc", bend: 22, y: 0.36 },
      { ...PLAIN, text: "Track club", font: "graduate", size: 66, color: "#111111", uppercase: true, y: 0.58 },
    ],
  },
  wave: {
    photo: candle,
    layers: [{ ...PLAIN, text: "Warm nights, slow light", font: "pacifico", size: 66, color: "#ffffff", shadow: 30, shape: "wave", bend: 35, y: 0.14 }],
  },
};
