"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const AD_CLIENT = "ca-pub-8760387849932146"; // same as app/layout.tsx and public/ads.txt

/**
 * One manual AdSense unit. Renders nothing until a slot id exists (create a
 * Display ad unit in AdSense and put its id into the NEXT_PUBLIC_* env).
 * Requested once per mount — never refreshed by script (AdSense policy).
 */
export default function AdSlot({ slot, className = "" }: { slot?: string; className?: string }) {
  const pushed = useRef(false);
  useEffect(() => {
    if (!slot || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers or a missing script must never break the tool.
    }
  }, [slot]);

  if (!slot) return null;
  return (
    <div className={className}>
      <p className="mb-1 text-center text-[11px] uppercase tracking-wide text-stone-400">Advertisement</p>
      <ins
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
