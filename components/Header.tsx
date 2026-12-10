"use client";

import Link from "next/link";
import { useState } from "react";
import Logo from "./Logo";
import { NAV_CATEGORIES } from "@/lib/nav";

const MAIN_LINKS = [
  { href: "/enhance/ai-image-editor", label: "Image Editor" },
  { href: "/pet/ai-pet-portrait-generator", label: "Pet Portraits" },
  { href: "/text-art/ai-text-effect", label: "Text Effects" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Logo />

        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Main">
          {MAIN_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-3 py-2 text-[15px] font-medium text-stone-700 hover:bg-stone-100"
            >
              {l.label}
            </Link>
          ))}
          <div className="group relative">
            <button
              type="button"
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-[15px] font-medium text-stone-700 hover:bg-stone-100"
              aria-haspopup="true"
            >
              All tools <Chevron />
            </button>
            <div className="invisible absolute right-0 top-full w-60 pt-2 opacity-0 transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <ul className="rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
                {NAV_CATEGORIES.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/${c.slug}`}
                      className="block rounded-lg px-3 py-2 text-[14px] text-stone-700 hover:bg-stone-100"
                    >
                      {c.label}
                    </Link>
                  </li>
                ))}
                <li className="mt-1 border-t border-stone-100 pt-1">
                  <Link
                    href="/search"
                    className="block rounded-lg px-3 py-2 text-[14px] font-medium text-brand-700 hover:bg-stone-100"
                  >
                    Search all tools
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </nav>

        <Link
          href="/enhance/ai-image-editor"
          className="ml-auto hidden rounded-lg bg-brand-600 px-4 py-2 text-[15px] font-semibold text-white hover:bg-brand-700 md:ml-2 md:inline-flex"
        >
          Edit a photo
        </Link>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="ml-auto flex h-11 w-11 items-center justify-center rounded-lg text-stone-800 hover:bg-stone-100 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {open && (
        <div className="max-h-[calc(100vh-64px)] overflow-y-auto border-t border-stone-200 bg-white md:hidden">
          <nav className="px-4 py-3" aria-label="Mobile" onClick={(e) => {
            // Close the menu after any link tap.
            if ((e.target as HTMLElement).closest("a")) close();
          }}>
            <ul>
              {MAIN_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="block py-3 text-[17px] font-semibold text-stone-900">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] font-medium uppercase tracking-wide text-stone-500">
              All tools
            </p>
            <ul className="mt-1 grid grid-cols-2 gap-x-4">
              {NAV_CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={`/${c.slug}`} className="block py-2.5 text-[15px] text-stone-700">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2 pb-2">
              <Link
                href="/search"
                className="rounded-lg border border-stone-300 px-4 py-3 text-center text-[15px] font-medium text-stone-800"
              >
                Search
              </Link>
              <Link
                href="/enhance/ai-image-editor"
                className="rounded-lg bg-brand-600 px-4 py-3 text-center text-[15px] font-semibold text-white"
              >
                Edit a photo
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
