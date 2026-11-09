import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/supabase/getAuthUser";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, isServiceRoleConfigured } from "@/lib/supabase/serviceClient";
import {
  buildEnhancePrompt,
  buildVariationPrompt,
  editImage,
  generateImageFromText,
  isImageGenerationConfigured,
  type GeneratedImage,
} from "@/lib/imageGeneration";
import { generateVideo, isVideoGenerationConfigured } from "@/lib/videoGeneration";
import { generateCvDocx, type CvInput } from "@/lib/cvBuilder";

const IMAGE_SERVICES = new Set(["image_standard", "image_hq", "image_variation", "image_enhance", "image_custom"]);
const VIDEO_SERVICES = new Set(["video_short", "video_medium", "video_long", "image_to_video"]);
const DOCUMENT_SERVICES = new Set(["cv_builder"]);
const NEEDS_SOURCE_IMAGE = new Set(["image_variation", "image_enhance", "image_custom", "image_to_video"]);
const NEEDS_PROMPT = new Set(["image_standard", "image_hq", "image_custom"]);

function parseCvInput(raw: unknown): CvInput | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const fullName = typeof data.fullName === "string" ? data.fullName.trim() : "";
  if (!fullName) return null;

  const experience = Array.isArray(data.experience)
    ? data.experience.map((e) => {
        const row = (e ?? {}) as Record<string, unknown>;
        return {
          title: String(row.title ?? "").trim(),
          company: String(row.company ?? "").trim(),
          dates: String(row.dates ?? "").trim(),
          bullets: Array.isArray(row.bullets) ? row.bullets.map((b) => String(b)).filter((b) => b.trim()) : [],
        };
      })
    : [];

  const education = Array.isArray(data.education)
    ? data.education.map((e) => {
        const row = (e ?? {}) as Record<string, unknown>;
        return {
          qualification: String(row.qualification ?? "").trim(),
          institution: String(row.institution ?? "").trim(),
          year: String(row.year ?? "").trim(),
        };
      })
    : [];

  const skills = Array.isArray(data.skills) ? data.skills.map((s) => String(s).trim()).filter(Boolean) : [];

  return {
    fullName,
    email: String(data.email ?? "").trim(),
    phone: String(data.phone ?? "").trim(),
    location: String(data.location ?? "").trim(),
    targetRole: String(data.targetRole ?? "").trim(),
    summary: String(data.summary ?? "").trim(),
    experience,
    education,
    skills,
  };
}

type StartJobRow = { job_id: string; credit_cost: number; balance: number };

// The full reserve -> generate -> capture/refund billing cycle described in
// schema.sql sections 12-15. Every credit movement happens inside those
// SECURITY DEFINER database functions, not here — this route's job is only
// to call them in the right order and actually talk to the AI provider in
// between, so a crash here can never leave a wallet in a half-charged state
// (the job just stays "processing" until a retry or an admin look, and the
// customer was never double-charged because start_generation_job is only
// ever called once per request).
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Storage isn't configured yet." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const serviceKey = String(body.serviceKey ?? "");
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const sourceImageBase64 = typeof body.sourceImageBase64 === "string" ? body.sourceImageBase64 : null;
  const sourceImageMimeType = typeof body.sourceImageMimeType === "string" ? body.sourceImageMimeType : "image/png";

  const isImage = IMAGE_SERVICES.has(serviceKey);
  const isVideo = VIDEO_SERVICES.has(serviceKey);
  const isDocument = DOCUMENT_SERVICES.has(serviceKey);
  if (!isImage && !isVideo && !isDocument) {
    return NextResponse.json({ error: "Unknown service." }, { status: 400 });
  }
  if (isImage && !isImageGenerationConfigured()) {
    return NextResponse.json({ error: "AI image generation isn't configured yet." }, { status: 503 });
  }
  if (NEEDS_PROMPT.has(serviceKey) && !prompt) {
    return NextResponse.json({ error: "Describe the image you want first." }, { status: 400 });
  }
  if (NEEDS_SOURCE_IMAGE.has(serviceKey) && !sourceImageBase64) {
    return NextResponse.json({ error: "Upload a source image first." }, { status: 400 });
  }
  if (isVideo && serviceKey !== "image_to_video" && !prompt) {
    return NextResponse.json({ error: "Describe the video you want first." }, { status: 400 });
  }

  const cvInput = isDocument ? parseCvInput(body.cvData) : null;
  if (isDocument && !cvInput) {
    return NextResponse.json({ error: "Add at least your full name first." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: rows, error: startError } = await supabase.rpc("start_generation_job", {
    p_service_key: serviceKey,
    p_input: isDocument
      ? { fullName: cvInput!.fullName, targetRole: cvInput!.targetRole }
      : { prompt: prompt || null, hasSourceImage: Boolean(sourceImageBase64) },
  });

  if (startError) {
    console.error(`start_generation_job(${serviceKey}) failed:`, startError.message, startError.details ?? "");
    const message = startError.message.includes("Insufficient credits")
      ? "You don't have enough credits for this. Buy more credits and try again."
      : "Could not start this generation. Please try again.";
    return NextResponse.json({ error: message }, { status: startError.message.includes("Insufficient") ? 402 : 500 });
  }

  const job = (rows as StartJobRow[] | null)?.[0];
  if (!job) {
    console.error(`start_generation_job(${serviceKey}) returned no row:`, JSON.stringify(rows));
    return NextResponse.json({ error: "Could not start this generation. Please try again." }, { status: 500 });
  }

  const serviceClient = createServiceClient();
  const sourceImage = sourceImageBase64
    ? { mimeType: sourceImageMimeType, data: Buffer.from(sourceImageBase64, "base64") }
    : undefined;

  async function fail(message: string) {
    await supabase.rpc("fail_generation_job", { p_job_id: job!.job_id, p_error: message });
  }

  try {
    if (isDocument) {
      const docxBuffer = await generateCvDocx(cvInput!);
      const path = `${job.job_id}/cv.docx`;
      const { error: uploadError } = await serviceClient.storage.from("generated-media").upload(path, docxBuffer, {
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        upsert: true,
      });
      if (uploadError) throw new Error(uploadError.message);

      await supabase.rpc("complete_generation_job", { p_job_id: job.job_id, p_output: { documentPath: path } });

      const { data: signed } = await supabase.storage.from("generated-media").createSignedUrl(path, 3600);
      return NextResponse.json({ jobId: job.job_id, balance: job.balance, documentUrl: signed?.signedUrl ?? null });
    }

    if (isVideo) {
      if (!isVideoGenerationConfigured()) {
        throw new Error(
          "Video generation isn't enabled yet on this deployment — your credits have been refunded.",
        );
      }
      const video = await generateVideo(prompt, sourceImage);
      const path = `${job.job_id}/video.mp4`;
      const { error: uploadError } = await serviceClient.storage
        .from("generated-media")
        .upload(path, video.data, { contentType: video.mimeType, upsert: true });
      if (uploadError) throw new Error(uploadError.message);

      await supabase.rpc("complete_generation_job", { p_job_id: job.job_id, p_output: { videoPath: path } });
      return NextResponse.json({ jobId: job.job_id, balance: job.balance, videoPath: path });
    }

    let images: GeneratedImage[];
    if (serviceKey === "image_variation") {
      images = await editImage(buildVariationPrompt(), sourceImage!);
    } else if (serviceKey === "image_enhance") {
      images = await editImage(buildEnhancePrompt(), sourceImage!);
    } else if (serviceKey === "image_custom") {
      // The customer's own instruction, run directly against their uploaded
      // photo/logo (e.g. "turn this into a wedding invitation flyer, gold and
      // navy") — unlike the fixed variation/enhance prompts above, Nano
      // Banana treats this as a real compositing instruction, not just a
      // transform of the same image.
      images = await editImage(prompt, sourceImage!);
    } else {
      images = await generateImageFromText(prompt);
    }

    const paths: string[] = [];
    for (let i = 0; i < images.length; i++) {
      const ext = images[i].mimeType === "image/jpeg" ? "jpg" : "png";
      const path = `${job.job_id}/output-${i}.${ext}`;
      const { error: uploadError } = await serviceClient.storage
        .from("generated-media")
        .upload(path, images[i].data, { contentType: images[i].mimeType, upsert: true });
      if (uploadError) throw new Error(uploadError.message);
      paths.push(path);
    }

    await supabase.rpc("complete_generation_job", { p_job_id: job.job_id, p_output: { imagePaths: paths } });

    return NextResponse.json({
      jobId: job.job_id,
      balance: job.balance,
      images: images.map((img, i) => ({
        path: paths[i],
        dataUrl: `data:${img.mimeType};base64,${img.data.toString("base64")}`,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Generation failed.";
    console.error(`Generation job ${job.job_id} (${serviceKey}) failed:`, message);
    await fail(message);
    return NextResponse.json({ error: message, refunded: job.credit_cost > 0 }, { status: 502 });
  }
}
