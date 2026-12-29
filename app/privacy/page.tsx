import type { Metadata } from "next";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How TextPhoto handles uploads, usage data, cookies and advertising, and how to opt out of personalized ads.",
  alternates: { canonical: "https://textphoto.app/privacy" },
};

export default function Privacy() {
  return (
    <PageShell
      title="Privacy Policy"
      description="Last updated: December 26, 2026"
    >
      <p>
        This policy explains what information TextPhoto (&quot;we&quot;)
        collects when you use textphoto.app, how we use it, how advertising
        works on the site, and how you can contact us about it.
      </p>

      <h2>1. What we collect</h2>
      <h3>Photos and text you upload</h3>
      <p>
        When you use a tool that requires an upload (e.g. the photo editor or
        image to text), your file is sent to our processing server and may be
        forwarded to a third-party AI provider for processing.
      </p>
      <ul>
        <li>
          Temporary copies of uploads and results on our storage are deleted
          automatically, normally within 48 hours.
        </li>
        <li>
          We do not use your uploads to train AI models. AI providers process
          files under their own terms.
        </li>
        <li>
          If you press Share on a text effect, the image and its text get a
          public page. The page stops working after 90 days. Email us if you
          want the image removed.
        </li>
      </ul>

      <h3>Usage data</h3>
      <p>
        We count page views, tool runs, errors and the country a request comes
        from. We use your IP address to apply the free usage limits and to
        prevent abuse. In our usage statistics it is stored only as a hash, for
        up to 120 days.
      </p>

      <h3>Email (when you contact us)</h3>
      <p>
        If you email us at{" "}
        <a href="mailto:info@textphoto.app">info@textphoto.app</a>, we keep
        the email thread for support purposes only.
      </p>

      <h2 id="ads">2. Cookies and advertising</h2>
      <p>
        We use Google AdSense to show ads. This is how it works:
      </p>
      <ul>
        <li>
          Third-party vendors, including Google, use cookies to serve ads based
          on your earlier visits to this website or other websites.
        </li>
        <li>
          Google&apos;s advertising cookies let Google and its partners show
          you ads based on your visits to this site and other sites on the
          internet.
        </li>
        <li>
          Google and its partners may also receive your IP address, browser and
          device information, and the address of the page you are viewing. See{" "}
          <a
            href="https://policies.google.com/technologies/partner-sites"
            target="_blank"
            rel="noopener noreferrer"
          >
            how Google uses information from sites that use its services
          </a>
          .
        </li>
        <li>We do not give advertisers the photos or text you upload.</li>
      </ul>

      <h3>How to opt out of personalized ads</h3>
      <ul>
        <li>
          Turn off personalized ads from Google in{" "}
          <a
            href="https://www.google.com/settings/ads"
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Ads Settings
          </a>
          .
        </li>
        <li>
          Opt out of personalized ads from other participating vendors at{" "}
          <a
            href="https://www.aboutads.info/choices/"
            target="_blank"
            rel="noopener noreferrer"
          >
            aboutads.info/choices
          </a>
          .
        </li>
        <li>
          Block or delete cookies in your browser settings. The tools work
          without advertising cookies.
        </li>
      </ul>

      <h3>Visitors from the EEA, the UK and Switzerland</h3>
      <p>
        We show personalized ads in these regions only with your consent. You
        can agree, refuse or choose individual options in the consent message.
      </p>

      <h2>3. Third parties</h2>
      <p>
        We use the following services to run the site. Each has its own privacy
        policy:
      </p>
      <ul>
        <li>
          <strong>Google AdSense</strong>: advertising.
        </li>
        <li>
          <strong>Vercel</strong>: hosting, image storage and web analytics.
        </li>
        <li>
          <strong>Plausible</strong>: web analytics without cookies.
        </li>
        <li>
          <strong>Cloudflare</strong> and <strong>Upstash</strong>: temporary
          file storage, usage limits and statistics.
        </li>
        <li>
          <strong>Meta</strong> (Muse Image) and <strong>fal.ai</strong>{" "}
          (Seedream, Nano Banana) as a backup: AI Photo Editor, Pet Portraits, AI
          Text Effects and Photo to Cartoon.
        </li>
        <li>
          <strong>Vast.ai</strong>: hosting of our GPU server for the background
          remover, upscaler and colorizer. <strong>fal.ai</strong>{" "}
          and <strong>Replicate</strong> are backups.
        </li>
        <li>
          <strong>OpenRouter</strong>, <strong>Meta</strong> (Muse Ember) and{" "}
          <strong>Anthropic</strong> (Claude Haiku) as a backup: Image to Text.
        </li>
      </ul>

      <h2>4. Your rights</h2>
      <p>
        You can ask for a copy or deletion of any data we hold about you by
        emailing <a href="mailto:info@textphoto.app">info@textphoto.app</a>.
      </p>

      <h2>5. Changes to this policy</h2>
      <p>
        If we change anything material, we&apos;ll update the &quot;Last
        updated&quot; date at the top of this page.
      </p>

      <h2>6. Contact</h2>
      <p>
        Questions? Email{" "}
        <a href="mailto:info@textphoto.app">info@textphoto.app</a>.
      </p>
    </PageShell>
  );
}
