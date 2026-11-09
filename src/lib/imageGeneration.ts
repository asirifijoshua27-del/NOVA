import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-only — uses the same GEMINI_API_KEY as src/lib/ai.ts for the actual
// call, but unlike text generation, image generation is NOT free. Verified
// live against a real key: every image-capable model (gemini-2.5-flash-image,
// gemini-3.1-flash-image, gemini-3.1-flash-lite-image, gemini-3-pro-image)
// returns a 429 with free-tier quota hard-set to 0 — confirmed by multiple
// reports on Google's own developer forum that the Gemini API free tier
// simply doesn't include image-output models at all, unlike text. So this
// is gated OFF by default (IMAGE_GENERATION_ENABLED, same pattern as
// src/lib/videoGeneration.ts) until Google Cloud Billing is enabled on the
// project — and even then, several developers report the same limit:0 bug
// persisting, sometimes needing a freshly-generated API key afterwards. Test
// directly (e.g. `ai.models.generateContent({model: IMAGE_MODEL, ...})` in a
// standalone script) before flipping the flag on.
const IMAGE_MODEL = "gemini-2.5-flash-image";

export function isImageGenerationConfigured(): boolean {
  return process.env.IMAGE_GENERATION_ENABLED === "true" && Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export type GeneratedImage = { mimeType: string; data: Buffer };

type InlinePart = { inlineData?: { mimeType?: string; data?: string }; text?: string };

function extractImages(parts: InlinePart[] | undefined): GeneratedImage[] {
  const images: GeneratedImage[] = [];
  for (const part of parts ?? []) {
    if (part.inlineData?.data) {
      images.push({
        mimeType: part.inlineData.mimeType ?? "image/png",
        data: Buffer.from(part.inlineData.data, "base64"),
      });
    }
  }
  return images;
}

// Text-to-image. Used for both the "standard" and "high-quality" priced
// tiers — the prompt itself (and asking for more detail) is what changes;
// the model and call shape are identical, so there is nothing fake about
// charging two different credit amounts for the same underlying call.
export async function generateImageFromText(prompt: string): Promise<GeneratedImage[]> {
  const response = await getClient().models.generateContent({
    model: IMAGE_MODEL,
    contents: prompt,
  });

  const images = extractImages(response.candidates?.[0]?.content?.parts as InlinePart[] | undefined);
  if (images.length === 0) {
    throw new Error("The model did not return an image for this prompt.");
  }
  return images;
}

// Image-to-image: variations, enhancement, and any other "edit this photo"
// style request all go through the same call — only the instruction prompt
// differs (see the three callers below).
export async function editImage(prompt: string, sourceImage: { mimeType: string; data: Buffer }): Promise<GeneratedImage[]> {
  const response = await getClient().models.generateContent({
    model: IMAGE_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          { inlineData: { mimeType: sourceImage.mimeType, data: sourceImage.data.toString("base64") } },
        ],
      },
    ],
  });

  const images = extractImages(response.candidates?.[0]?.content?.parts as InlinePart[] | undefined);
  if (images.length === 0) {
    throw new Error("The model did not return an image for this request.");
  }
  return images;
}

export function buildVariationPrompt(): string {
  return (
    "Create a creative variation of this image: keep the same general subject " +
    "and composition, but vary the style, lighting or color treatment. Output " +
    "only the resulting image."
  );
}

export function buildEnhancePrompt(): string {
  return (
    "Enhance this image: improve sharpness, fix exposure and color balance, and " +
    "reduce noise. Do not add, remove, crop or change any object, person or text " +
    "in the image — keep the exact same subject and composition. Output only the " +
    "resulting image."
  );
}
