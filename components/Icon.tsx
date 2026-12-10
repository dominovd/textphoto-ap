import type { SVGProps } from "react";
import { PHOSPHOR } from "@/lib/phosphor-paths";

/**
 * Phosphor icon (regular weight) from public/brand/icons.
 * Uses currentColor, so the parent sets the color. Default size 1.4em.
 */
export function Icon({
  name,
  size = "1.4em",
  ...rest
}: { name: string; size?: string | number } & SVGProps<SVGSVGElement>) {
  const paths = PHOSPHOR[name] ?? PHOSPHOR.Sparkle;
  return (
    <svg
      viewBox="0 0 256 256"
      fill="currentColor"
      width={size}
      height={size}
      aria-hidden="true"
      {...rest}
    >
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
