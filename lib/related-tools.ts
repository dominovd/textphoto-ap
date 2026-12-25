/**
 * "What to do next" links on tool pages, picked by task, not by category.
 * [slug, reason]. Image to Text has no natural next tool: it gets only the
 * link to the full list.
 */
export const RELATED_TOOLS: Record<string, [slug: string, reason: string][]> = {
  "ai-image-editor": [
    ["background-remover", "Get the subject on a transparent background."],
    ["photo-upscaler", "Make a small result larger."],
  ],
  "background-remover": [
    ["ai-image-editor", "Describe a new background and let AI build the scene."],
    ["photo-upscaler", "Enlarge a small cut-out before you place it."],
  ],
  "photo-upscaler": [
    ["background-remover", "Cut the subject out of the larger photo."],
    ["photo-colorizer", "Add color to an old black and white scan."],
  ],
  "photo-colorizer": [
    ["photo-upscaler", "Enlarge the scan for a print."],
    ["ai-image-editor", "Fix a color the model guessed wrong."],
  ],
  "photo-to-cartoon": [
    ["ai-pet-portrait-generator", "Put your pet in a costume, 12 styles."],
    ["ai-image-editor", "Ask for a pencil sketch or another look."],
  ],
  "ai-pet-portrait-generator": [
    ["photo-to-cartoon", "Turn the same photo into a drawing."],
    ["ai-image-editor", "Describe a change the 12 styles do not cover."],
  ],
  "ai-text-effect": [["neon", "Need exact spelling? Neon uses real fonts and has no limit."]],
  neon: [["ai-text-effect", "Want letters made of fire or gold? AI paints them."]],
  "image-to-text": [],
};
