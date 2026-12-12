import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { AtlasError, generateVideo, uploadMedia } from "@/lib/atlas";
import {
  durationsFor,
  endpointFor,
  estimateCost,
  getModel,
  PROMPT_MAX_LENGTH,
  resolutionsFor,
  type GenerationMode,
} from "@/lib/models";
import { IMAGES_DIR, insertJob, saveImage } from "@/lib/store";
import type { Job, JobImage } from "@/lib/types";

const MAX_IMAGE_BYTES = 20 * 1024 * 1024; // the strictest model limit (Wan)
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Remembers recent submissions by the id the browser sends, so a double
// click or a retried request never creates (and bills) a second job.
const recentRequests = new Map<string, Promise<Response>>();

function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Expected a multipart form.");
  }

  const requestId = String(form.get("requestId") ?? "");
  if (requestId) {
    const existing = recentRequests.get(requestId);
    if (existing) return (await existing).clone();
  }
  const run = handle(form);
  if (requestId) {
    recentRequests.set(requestId, run);
    setTimeout(() => recentRequests.delete(requestId), 10 * 60 * 1000);
  }
  return (await run).clone();
}

async function handle(form: FormData): Promise<Response> {
  const model = getModel(String(form.get("model") ?? ""));
  if (!model) return fail("Unknown model.");

  const prompt = String(form.get("prompt") ?? "").trim();
  if (!prompt) return fail("Write a prompt first.");
  if (prompt.length > PROMPT_MAX_LENGTH) {
    return fail(`Keep the prompt under ${PROMPT_MAX_LENGTH} characters.`);
  }

  const references = form
    .getAll("reference")
    .filter((value): value is File => value instanceof File);
  for (const file of references) {
    if (!IMAGE_TYPES[file.type]) return fail("Images must be JPEG, PNG or WebP.");
    if (file.size > MAX_IMAGE_BYTES) return fail("Each image must be under 20 MB.");
  }

  let mode: GenerationMode = "text";
  if (references.length) {
    if (!model.endpoints.reference || !model.maxReferenceImages) {
      return fail(`${model.label} doesn't take reference images.`);
    }
    if (references.length > model.maxReferenceImages) {
      return fail(`${model.label} takes up to ${model.maxReferenceImages} images.`);
    }
    mode = "reference";
  }

  const resolution = String(form.get("resolution") ?? "");
  if (!resolutionsFor(model).some((o) => o.value === resolution)) {
    return fail(`${model.label} doesn't offer ${resolution || "that resolution"} here.`);
  }
  const duration = Number(form.get("duration"));
  if (!durationsFor(model, resolution).includes(duration)) {
    return fail(`${model.label} can't make a ${duration}s video at ${resolution}.`);
  }
  const audio = model.audio === "always" || form.get("audio") === "true";

  // Keep a local copy of each image for the history view, and upload it to
  // Atlas so the model can read it.
  const saved: JobImage[] = [];
  const cleanup = () =>
    Promise.all(
      saved.map((image) => rm(path.join(IMAGES_DIR, image.file), { force: true })),
    );

  try {
    // Promise.all keeps input order, so @Image1 is still the first image.
    const uploaded = await Promise.all(
      references.map(async (file, index) => {
        const ext = IMAGE_TYPES[file.type];
        const image: JobImage = {
          role: "reference",
          file: await saveImage(file, ext),
        };
        saved.push(image);
        return { image, url: await uploadMedia(file, `reference-${index + 1}.${ext}`) };
      }),
    );

    const modelId = endpointFor(model, mode)!;
    const body = {
      model: modelId,
      ...model.build({
        mode,
        prompt,
        resolution,
        duration,
        audio,
        referenceImages:
          mode === "reference" ? uploaded.map((u) => u.url) : undefined,
      }),
    };

    const predictionId = await generateVideo(body);
    const now = new Date().toISOString();
    const job: Job = {
      id: randomUUID(),
      predictionId,
      modelKey: model.key,
      modelId,
      modelLabel: model.label,
      prompt,
      resolution,
      duration,
      audio,
      estimatedCost: estimateCost(model, duration),
      images: uploaded.map((u) => u.image),
      status: "processing",
      createdAt: now,
      updatedAt: now,
    };
    await insertJob(job);
    return Response.json({ job }, { status: 201 });
  } catch (error) {
    await cleanup();
    if (error instanceof AtlasError) {
      return fail(error.message, error.status >= 500 ? 502 : error.status);
    }
    console.error(error);
    return fail("Something went wrong submitting the job.", 500);
  }
}
