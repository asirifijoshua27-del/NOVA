import "server-only";
import { GoogleGenAI } from "@google/genai";

// Real AI video generation (text-to-video, image-to-video) has no free tier
// anywhere — Google's Veo models are billed per second of generated video
// (roughly GH₵1-7 per clip at current rates), with no way to call them for
// GH₵0. That's the opposite of every other integration in this app, so
// unlike Gemini/Paystack, this one is OFF by default and only turns on once
// an admin deliberately sets VIDEO_GENERATION_ENABLED=true — by which point
// the credit-wallet system (src/lib/credits.ts, schema.sql section 15)
// already guarantees a customer has paid in GHS for the credits before any
// of this runs, so the business is never out of pocket.
//
// IMPORTANT: this calls Google's Veo API shape as documented at the time
// this was written. It has NOT been live-tested against a real billing-
// enabled Google Cloud project (that needs a paid account this project
// doesn't have). Before flipping VIDEO_GENERATION_ENABLED on, test this
// function directly against your own key/project and fix the response
// parsing against whatever `ai.models.generateVideos` actually returns —
// Google's video APIs have changed shape before. Until then, every video
// generation request fails cleanly and the customer's credits are
// automatically refunded (see /api/generation/start).

export function isVideoGenerationConfigured(): boolean {
  return process.env.VIDEO_GENERATION_ENABLED === "true" && Boolean(process.env.GEMINI_API_KEY);
}

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const VIDEO_MODEL = "veo-3.0-generate-001";

export type GeneratedVideo = { mimeType: string; data: Buffer };

// prompt + optional source image (for image-to-video). Veo generations are
// long-running (often 1-6 minutes), so the SDK returns an "operation" that
// has to be polled rather than a direct result.
export async function generateVideo(
  prompt: string,
  sourceImage?: { mimeType: string; data: Buffer },
): Promise<GeneratedVideo> {
  if (!isVideoGenerationConfigured()) {
    throw new Error("Video generation is not enabled on this deployment yet.");
  }

  const ai = getClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Veo's
  // operation/response shape isn't in this SDK version's published types yet.
  let operation: any = await (ai.models as any).generateVideos({
    model: VIDEO_MODEL,
    prompt,
    ...(sourceImage
      ? { image: { imageBytes: sourceImage.data.toString("base64"), mimeType: sourceImage.mimeType } }
      : {}),
  });

  const deadline = Date.now() + 5 * 60 * 1000;
  while (!operation.done) {
    if (Date.now() > deadline) throw new Error("Video generation timed out.");
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    operation = await (ai.operations as any).getVideosOperation({ operation });
  }

  const video = operation.response?.generatedVideos?.[0]?.video;
  if (!video) throw new Error("The model did not return a video for this request.");

  const bytes: Buffer = video.videoBytes
    ? Buffer.from(video.videoBytes, "base64")
    : Buffer.from(await (await fetch(video.uri)).arrayBuffer());

  return { mimeType: "video/mp4", data: bytes };
}
