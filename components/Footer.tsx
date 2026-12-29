import Link from "next/link";
import Logo from "./Logo";

const COLUMNS = [
  {
    title: "Photo tools",
    links: [
      { href: "/enhance/ai-image-editor", label: "AI Photo Editor" },
      { href: "/enhance/background-remover", label: "Background Remover" },
      { href: "/enhance/photo-upscaler", label: "Photo Upscaler" },
      { href: "/enhance/photo-colorizer", label: "Photo Colorizer" },
      { href: "/enhance/photo-to-cartoon", label: "Photo to Cartoon" },
      { href: "/pet/ai-pet-portrait-generator", label: "Pet Portraits" },
    ],
  },
  {
    title: "Text tools",
    links: [
      { href: "/ocr/image-to-text", label: "Image to Text (OCR)" },
      { href: "/text-art/ai-text-effect", label: "AI Text Effect Generator" },
      { href: "/effects/add-text-to-photo", label: "Add Text to Photo" },
      { href: "/effects/curved-text-generator", label: "Curved Text Generator" },
      { href: "/effects/neon", label: "Neon Font Generator" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-stone-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div>
          <Logo size="sm" />
          <p className="mt-2 text-[14px] text-stone-500">Your everyday photo studio.</p>
        </div>

        {/* Desktop: columns */}
        {COLUMNS.map((col) => (
          <div key={col.title} className="hidden md:block">
            <p className="mb-3 text-[14px] font-semibold text-stone-900">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[14px] text-stone-600 hover:text-brand-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* Mobile: accordions */}
        <div className="divide-y divide-stone-200 border-y border-stone-200 md:hidden">
          {COLUMNS.map((col) => (
            <details key={col.title} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-[15px] font-semibold text-stone-900 [&::-webkit-details-marker]:hidden">
                {col.title}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="transition group-open:rotate-180" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <ul className="space-y-1 pb-3">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="block py-1.5 text-[15px] text-stone-600">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </div>
      <div className="border-t border-stone-200 py-5 text-center text-[13px] text-stone-500">
        © {new Date().getFullYear()} textphoto.app
      </div>
    </footer>
  );
}
