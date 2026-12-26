"use client";

import { shrinkPhoto } from "@/lib/shrink-photo";
import { useState } from "react";
import { UploadAffordance } from "@/lib/tool-icons";

const CONFIG = {
  endpoint: "/api/ocr",
  placeholder: "Receipts, screenshots, scanned docs",
  buttonLabel: "Extract text →",
  loadingLabel: "Reading characters…",
  extractedLabel: "Extracted text",
};

const LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "German",
  "Italian",
  "Portuguese",
  "Russian",
  "Ukrainian",
  "Polish",
  "Chinese",
  "Japanese",
  "Korean",
  "Arabic",
  "Hindi",
];

export default function OCRTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [empty, setEmpty] = useState(false);
  const [language, setLanguage] = useState("auto-detect");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState(false);

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setError("Image is over 10 MB. Choose a smaller one.");
      return;
    }
    setError("");
    setEmpty(false);
    setFile(f);
    setImageUrl(URL.createObjectURL(f));
    setText("");
  }

  async function onExtract() {
    if (!file) return;
    setLoading(true);
    setError("");
    setEmpty(false);
    setText("");
    try {
      const form = new FormData();
      form.append("image", await shrinkPhoto(file));
      form.append("language", language);
      const res = await fetch(CONFIG.endpoint, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      if (data.empty) {
        setEmpty(true);
        return;
      }
      setText(data.text || "");
    } catch {
      setError("Couldn't reach the server or it didn't respond. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function copy(value: string) {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Input */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <label className="text-sm font-semibold mb-3 block">
          1. Upload an image
        </label>
        <label className="block border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-brand-400 cursor-pointer">
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFileChange}
          />
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={file?.name || "preview"}
              className="max-h-44 mx-auto rounded-lg"
            />
          ) : (
            <>
              <UploadAffordance />
              <p className="text-sm text-slate-600">
                Drop an image or{" "}
                <span className="text-brand-600 font-medium">browse</span>
              </p>
              <p className="text-xs text-slate-400 mt-1">{CONFIG.placeholder}</p>
            </>
          )}
        </label>

        <label className="text-sm font-semibold mt-6 mb-3 block">
          2. Language
        </label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="w-full text-sm bg-slate-50 px-3 py-2 rounded-lg border border-slate-200"
        >
          <option value="auto-detect">Auto-detect</option>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={onExtract}
          disabled={loading || !file}
          className="mt-6 w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:bg-brand-300 disabled:cursor-not-allowed text-white font-semibold"
        >
          {loading ? "Working…" : CONFIG.buttonLabel}
        </button>
      </div>

      {/* Output */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 min-h-[400px] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">{CONFIG.extractedLabel}</h3>
          {text && (
            <button
              onClick={() => copy(text)}
              className="text-xs px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          )}
        </div>

        {!text && !loading && !empty && (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm text-center">
            Upload an image to get started.
          </div>
        )}
        {loading && (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm animate-pulse">
            {CONFIG.loadingLabel}
          </div>
        )}
        {empty && (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm text-center">
            No text detected in this image.
          </div>
        )}
        {text && (
          <div className="flex-1 space-y-3 overflow-auto">
            <div>
              <pre className="whitespace-pre-wrap text-sm bg-ink-800 rounded-lg p-4">
                {text}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
