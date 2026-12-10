import Link from "next/link";

/**
 * textphoto.app logo: frame + T mark and the wordmark.
 *
 * Usage:
 *   <Logo />                  → icon + wordmark, default md size, linked to /
 *   <Logo size="sm" />        → smaller (for footer)
 *   <Logo iconOnly />         → just the gradient square, no wordmark
 *   <Logo asLink={false} />   → render plain (e.g. inside another anchor)
 */
export default function Logo({
  size = "md",
  iconOnly = false,
  asLink = true,
}: {
  size?: "sm" | "md";
  iconOnly?: boolean;
  asLink?: boolean;
}) {
  const boxClass = size === "sm" ? "w-7 h-7" : "w-8 h-8";
  const wordClass =
    size === "sm"
      ? "font-display font-bold text-[15px]"
      : "font-display font-bold text-[17px]";

  const content = (
    <span className="flex items-center gap-2 text-stone-900">
      <LogoMark className={boxClass} />
      {!iconOnly && <span className={wordClass}>textphoto.app</span>}
    </span>
  );

  if (!asLink) return content;
  return (
    <Link href="/" aria-label="textphoto.app home" className="inline-flex">
      {content}
    </Link>
  );
}

/** Brand mark from public/brand/logo-mark.svg (frame + T), uses currentColor. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="3" y="3" width="26" height="26" rx="3" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M10 10h12v3h-4.5v10h-3V13H10z" fill="currentColor" />
    </svg>
  );
}
