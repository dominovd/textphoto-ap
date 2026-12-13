import Link from "next/link";
import { Icon } from "@/components/Icon";

/**
 * Shown instead of the AI edit tools to visitors from regions where Meta's
 * Muse Image may not be used (lib/geo.ts). The page content around the tool
 * stays the same for everyone (no cloaking); only the tool box is swapped.
 * Links go to tools that run in the browser or on our own GPU (no per-call cost).
 */
const FREE_TOOLS = [
  { href: "/enhance/background-remover", icon: "Scissors", title: "Background remover", text: "Cut out the subject in one click" },
  { href: "/enhance/photo-upscaler", icon: "ArrowsOut", title: "Photo upscaler", text: "Make small photos sharper and bigger" },
  { href: "/effects/neon", icon: "Lightbulb", title: "Neon text", text: "Glowing text with 8 neon fonts" },
  { href: "/ocr/image-to-text", icon: "Scan", title: "Image to text", text: "Copy text from any photo" },
];

export default function RegionUnavailablePanel({
  title = "AI photo editing isn't available in your region yet",
}: {
  title?: string;
}) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center sm:p-8">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-700">
        <Icon name="Info" size={24} />
      </span>
      <p className="mt-4 font-display text-[20px] font-bold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[15px] text-stone-600">
        These free tools work everywhere — no sign-up needed:
      </p>
      <div className="mt-5 grid gap-3 text-left sm:grid-cols-2">
        {FREE_TOOLS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 transition hover:border-brand-400"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Icon name={t.icon} size={20} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold text-stone-900">{t.title}</span>
              <span className="block text-[13px] text-stone-500">{t.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
