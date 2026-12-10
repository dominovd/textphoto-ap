import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { tools, getTool } from "@/lib/tools";
import { getToolMedia, isPair } from "@/lib/tool-media";

// Layout: public/brand/og-template-layout.json
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "textphoto.app tool";

export function generateStaticParams() {
  return tools.map((t) => ({ category: t.category, tool: t.slug }));
}

async function pngDataUrl(publicPath: string, w: number, h: number) {
  const buf = await sharp(join(process.cwd(), "public", publicPath))
    .resize(w, h, { fit: "cover" })
    .png()
    .toBuffer();
  return `data:image/png;base64,${buf.toString("base64")}`;
}

export default async function Image({
  params,
}: {
  params: Promise<{ category: string; tool: string }>;
}) {
  const { category, tool } = await params;
  const t = getTool(category, tool);
  const title = (t?.name ?? "Free AI photo tools").replace(/^Free /, "");
  const subtitle = "Free, no signup, no watermark";

  const media = t ? getToolMedia(t.slug) : undefined;
  const pic = media?.main
    ? isPair(media.main)
      ? media.main.after
      : media.main.src
    : media?.examples?.[0];
  const img = pic ? await pngDataUrl(pic, 1024, 940) : null;

  const [regular, bold] = await Promise.all([
    readFile(join(process.cwd(), "public/brand/fonts/plus-jakarta-sans-latin-400-normal.woff")),
    readFile(join(process.cwd(), "public/brand/fonts/plus-jakarta-sans-latin-700-normal.woff")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#F7F6F2",
          color: "#202923",
          fontFamily: "Jakarta",
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", left: 64, top: 54, display: "flex", alignItems: "center", gap: 14 }}>
          <svg width="40" height="40" viewBox="0 0 32 32">
            <rect x="3" y="3" width="26" height="26" rx="3" fill="none" stroke="#202923" strokeWidth="2.4" />
            <path d="M10 10h12v3h-4.5v10h-3V13H10z" fill="#202923" />
          </svg>
          <div style={{ fontSize: 30, fontWeight: 700 }}>textphoto.app</div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 64,
            top: 182,
            width: img ? 500 : 1000,
            fontSize: 58,
            lineHeight: "70px",
            fontWeight: 700,
            display: "flex",
          }}
        >
          {title}
        </div>
        <div style={{ position: "absolute", left: 64, top: 394, width: 470, fontSize: 22, lineHeight: "32px", color: "#57534e" }}>
          {subtitle}
        </div>
        <div style={{ position: "absolute", left: 64, top: 554, fontSize: 18, color: "#1f6b45", fontWeight: 700 }}>
          {`textphoto.app/${category}/${tool}`}
        </div>
        {img && (
          // eslint-disable-next-line jsx-a11y/alt-text
          <img
            src={img}
            width={512}
            height={470}
            style={{ position: "absolute", left: 624, top: 80, borderRadius: 20, objectFit: "cover" }}
          />
        )}
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Jakarta", data: regular, weight: 400, style: "normal" },
        { name: "Jakarta", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
