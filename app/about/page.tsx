import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "About",
  description:
    "TextPhoto is a set of free photo and text tools: AI photo editor, background remover, upscaler, pet portraits, image to text and text on photos. No signup.",
  alternates: { canonical: "https://textphoto.app/about" },
};

export default function About() {
  return (
    <PageShell
      title="About TextPhoto"
      description="Free photo and text tools that work in your browser, no account needed."
    >
      <h2>What we do</h2>
      <p>
        TextPhoto is a small set of free tools for photos and the text on them.
        You can{" "}
        <Link href="/enhance/ai-image-editor">edit a photo by describing the change</Link>,{" "}
        <Link href="/enhance/background-remover">remove a background</Link>,{" "}
        <Link href="/enhance/photo-upscaler">upscale a small image</Link>,{" "}
        <Link href="/enhance/photo-colorizer">colorize a black and white photo</Link>,{" "}
        <Link href="/pet/ai-pet-portrait-generator">make a pet portrait</Link>,{" "}
        <Link href="/ocr/image-to-text">copy text out of a picture</Link> or
        <Link href="/effects/add-text-to-photo">add text to a photo</Link>. Every
        tool works in the browser without an account.
      </p>

      <h2>Why we built it</h2>
      <p>
        Many photo tools ask for a signup or a payment before you see a result.
        We wanted the opposite: open the page, add a photo, get the result and
        download it.
      </p>

      <h2>How it works</h2>
      <p>
        Most tools send your photo to our server or to an AI provider, which
        returns the result. Add Text to Photo, Curved Text and Neon Text run
        entirely in your browser and upload nothing. AI output is not perfect, so check it before you use it. Our{" "}
        <Link href="/privacy">privacy policy</Link> explains how uploads are
        handled.
      </p>

      <h2>AI models we use</h2>
      <ul>
        <li>
          <strong>AI Photo Editor, Pet Portraits and Photo to Cartoon</strong>: Muse Image by
          Meta. Backup: Seedream v4 by ByteDance, hosted by fal.ai.
        </li>
        <li>
          <strong>AI Text Effects</strong>: Muse Image by Meta. Backup: Nano
          Banana by Google, hosted by fal.ai.
        </li>
        <li>
          <strong>Background Remover</strong>: BiRefNet on our GPU server.
        </li>
        <li>
          <strong>Photo Upscaler</strong>: Real-ESRGAN on our GPU server.
        </li>
        <li>
          <strong>Photo Colorizer</strong>: DDColor on our GPU server.
        </li>
        <li>
          <strong>Image to Text</strong>: Muse Ember by Meta, through OpenRouter.
          Claude Haiku 4.5 by Anthropic is the backup.
        </li>
        <li>
          <strong>Add Text to Photo, Curved Text and Neon Text</strong>: no AI
          model, they are rendered in your browser.
        </li>
      </ul>
      <p>
        If our GPU server is busy, fal.ai or Replicate handles the photo
        instead.
      </p>

      <h2 id="limits" className="scroll-mt-20">How the limits work</h2>
      <p>
        Every AI run costs us money, so runs are limited per person. That keeps
        the tools free for everyone.
      </p>
      <ul>
        <li>
          <strong>AI Photo Editor, Pet Portraits, AI Text Effects and Photo to Cartoon</strong>{" "}
          share one limit: 3 generations an hour and 5 a day.
        </li>
        <li>
          <strong>
            Background Remover, Photo Upscaler, Photo Colorizer and Image to Text
          </strong>{" "}
          allow 3 runs an hour each. Together they allow 7 an hour and 10 a day.
        </li>
        <li>
          <strong>Add Text to Photo, Curved Text and Neon Text</strong> have no limit.
        </li>
      </ul>
      <p>
        If a run fails on our side, for example because of an error or a timeout,
        you get it back, up to 3 times a day. A request refused by the safety
        filter still counts. So does a finished result you do not like.
      </p>

      <h2>How the site is funded</h2>
      <p>
        The tools are free to use. Running AI models costs money, so we set
        limits per person and use advertising (Google AdSense) to cover the costs.
        We don&apos;t sell the photos you upload or
        give them to advertisers. Read more about{" "}
        <Link href="/privacy#ads">cookies and ads</Link>.
      </p>

      <h2>Get in touch</h2>
      <p>
        Questions, feedback, partnership ideas, tool requests: email us at{" "}
        <a href="mailto:info@textphoto.app">info@textphoto.app</a>.
      </p>
    </PageShell>
  );
}
