import TOOL_COPY from "@/content/tool-copy.json";

/**
 * Text blocks of a tool page under the examples. All copy lives in
 * content/tool-copy.json (DeepSeek drafts edited by hand, 2026-12-26; rules in
 * docs/content/tool-copy-rules.md, facts in docs/content/facts.md).
 */

export type Step = { title: string; description: string };
export type UseCase = Step & { examplePrompt?: string };

export type RichContent = {
  howItWorks: { title: string; steps: Step[] };
  limitations: { title: string; items: Step[] };
  useCases: { title: string; items: UseCase[] };
  /** Each tip starts with a **bold** lead. */
  proTips: { title: string; tips: string[] };
  faqTitle: string;
};

const COPY = TOOL_COPY as unknown as Record<string, RichContent>;

export function getRichContent(slug: string): RichContent | undefined {
  return COPY[slug];
}
