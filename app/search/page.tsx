import type { Metadata } from "next";
import { Suspense } from "react";
import { tools } from "@/lib/tools";
import { categories } from "@/lib/categories";
import SearchClient from "./SearchClient";

export const metadata: Metadata = {
  title: "Search tools",
  description:
    "Find a TextPhoto tool by task: edit a photo, remove a background, upscale, colorize, make a pet portrait or extract text.",
  alternates: { canonical: "https://textphoto.app/search" },
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-slate-400">
          Loading…
        </div>
      }
    >
      <SearchClient
        allTools={tools}
        allCategories={categories.map((c) => ({
          slug: c.slug,
          name: c.name,
          gradient: c.gradient,
        }))}
      />
    </Suspense>
  );
}
