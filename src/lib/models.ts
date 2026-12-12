/**
 * The models offered in the picker, and how each one's Atlas request is
 * built. Field names and allowed values come from each model's Input Schema
 * on atlascloud.ai/models (checked December 2026). Atlas models don't share
 * one schema: the ratio field is `ratio` on some and `aspect_ratio` on others,
 * and the audio flag is `generate_audio`, `sound` or `audio`. Adding a model
 * means adding an entry here.
 *
 * Images are only ever sent as reference images, which tell the model what
 * people, products or places should look like. Every model below outputs 9:16.
 */

export type GenerationMode = "text" | "reference";

export type GenerationInput = {
  mode: GenerationMode;
  prompt: string;
  resolution: string;
  duration: number;
  audio: boolean;
  referenceImages?: string[];
};

type Option = { value: string; label: string };

export type ModelDef = {
  key: string;
  label: string;
  vendor: string;
  description: string;
  /** Atlas list price in USD per second of output. */
  pricePerSecond: number;
  endpoints: { text: string; reference?: string };
  /** How many reference images the model takes; unset means text only. */
  maxReferenceImages?: number;
  /** How the prompt points at an image, e.g. "@Image" for @Image1. */
  referenceTag?: string;
  resolutions: Option[];
  defaultResolution: string;
  durations: number[];
  /** Some models only allow certain durations at certain resolutions. */
  durationsFor?: (resolution: string) => number[];
  defaultDuration: number;
  /** "toggle": the user chooses. "always": the model always adds sound. */
  audio: "toggle" | "always";
  build: (input: GenerationInput) => Record<string, unknown>;
};

const r = (value: string, label = value): Option => ({ value, label });

export const MODELS: ModelDef[] = [
  {
    key: "seedance-2.5-flash",
    label: "Seedance 2.5 Flash",
    vendor: "ByteDance",
    description: "Fast, cheap, long clips. Up to 10 reference images.",
    pricePerSecond: 0.0787,
    endpoints: {
      text: "bytedance/seedance-2.5-flash/text-to-video",
      reference: "bytedance/seedance-2.5-flash/reference-to-video",
    },
    maxReferenceImages: 10,
    referenceTag: "@Image",
    resolutions: [r("480p"), r("720p"), r("1080p-esr", "1080p")],
    defaultResolution: "720p",
    durations: [4, 5, 8, 10, 15, 20, 30],
    defaultDuration: 8,
    audio: "toggle",
    build: (input) => ({
      prompt: input.prompt,
      duration: input.duration,
      resolution: input.resolution,
      generate_audio: input.audio,
      output_format: "mp4",
      watermark: false,
      ratio: "9:16",
      ...(input.mode === "reference" && {
        reference_images: input.referenceImages,
      }),
    }),
  },
  {
    key: "kling-v3.0-std",
    label: "Kling 3.0 Standard",
    vendor: "Kuaishou",
    description: "Strong motion and realism. Fixed 720p.",
    pricePerSecond: 0.0714,
    endpoints: { text: "kwaivgi/kling-v3.0-std/text-to-video" },
    resolutions: [r("720p")],
    defaultResolution: "720p",
    durations: [3, 5, 8, 10, 15],
    defaultDuration: 5,
    audio: "toggle",
    // No resolution field: Standard mode always renders 720p.
    build: (input) => ({
      prompt: input.prompt,
      duration: input.duration,
      sound: input.audio,
      aspect_ratio: "9:16",
    }),
  },
  {
    key: "veo3.1-fast",
    label: "Veo 3.1 Fast",
    vendor: "Google",
    description: "High quality at a low price.",
    pricePerSecond: 0.08,
    endpoints: { text: "google/veo3.1-fast/text-to-video" },
    resolutions: [r("720p"), r("1080p")],
    defaultResolution: "720p",
    durations: [4, 6, 8],
    // Google's docs say 1080p output must be 8 seconds long.
    durationsFor: (resolution) => (resolution === "720p" ? [4, 6, 8] : [8]),
    defaultDuration: 8,
    audio: "toggle",
    build: (input) => buildVeo(input),
  },
  {
    key: "veo3.1",
    label: "Veo 3.1",
    vendor: "Google",
    description: "Google's top model. Best quality, about 5× the cost of Fast.",
    pricePerSecond: 0.4,
    endpoints: { text: "google/veo3.1/text-to-video" },
    resolutions: [r("720p"), r("1080p")],
    defaultResolution: "720p",
    durations: [4, 6, 8],
    durationsFor: (resolution) => (resolution === "720p" ? [4, 6, 8] : [8]),
    defaultDuration: 8,
    audio: "toggle",
    build: (input) => buildVeo(input),
  },
  {
    key: "wan-3.0-prime",
    label: "Wan 3.0 Prime",
    vendor: "Alibaba",
    description: "Long clips up to 30s with native audio. Cheapest at 1080p.",
    pricePerSecond: 0.0612,
    endpoints: {
      text: "alibaba/wan-3.0-prime/text-to-video",
      reference: "alibaba/wan-3.0-prime/reference-to-video",
    },
    maxReferenceImages: 10,
    resolutions: [r("480p"), r("720p"), r("1080p")],
    defaultResolution: "720p",
    durations: [3, 5, 8, 10, 15, 20, 30],
    defaultDuration: 5,
    audio: "toggle",
    build: (input) => ({
      prompt: input.prompt,
      duration: input.duration,
      resolution: input.resolution,
      audio: input.audio,
      ratio: "9:16",
      ...(input.mode === "reference" && {
        refers: toRefers(input.referenceImages),
      }),
    }),
  },
  {
    key: "minimax-h3-fast",
    label: "MiniMax H3 Fast",
    vendor: "MiniMax",
    description: "Cheapest option for quick drafts. 480p, always has sound.",
    pricePerSecond: 0.0437,
    endpoints: {
      text: "minimax/h3-fast/text-to-video",
      reference: "minimax/h3-fast/reference-to-video",
    },
    maxReferenceImages: 9,
    resolutions: [r("480P", "480p")],
    defaultResolution: "480P",
    durations: [5, 8, 10, 15],
    defaultDuration: 8,
    audio: "always",
    build: (input) => ({
      prompt: input.prompt,
      duration: input.duration,
      resolution: input.resolution,
      ratio: "9:16", // defaults to 1:1 (text) or 16:9 (reference) if left out
      ...(input.mode === "reference" && {
        refers: toRefers(input.referenceImages),
      }),
    }),
  },
];

/** Wan and MiniMax take references as `{url, type}` objects. */
function toRefers(urls: string[] = []) {
  return urls.map((url) => ({ url, type: "image" }));
}

function buildVeo(input: GenerationInput) {
  return {
    prompt: input.prompt,
    duration: input.duration,
    resolution: input.resolution,
    aspect_ratio: "9:16",
    generate_audio: input.audio,
  };
}

export const DEFAULT_MODEL_KEY = MODELS[0].key;
export const PROMPT_MAX_LENGTH = 2500;

export function getModel(key: string) {
  return MODELS.find((model) => model.key === key);
}

/** "reference" when the model takes images and some were added. */
export function modeFor(model: ModelDef, imageCount: number): GenerationMode {
  return model.maxReferenceImages && imageCount > 0 ? "reference" : "text";
}

export function resolutionsFor(model: ModelDef) {
  return model.resolutions;
}

export function durationsFor(model: ModelDef, resolution: string) {
  return model.durationsFor?.(resolution) ?? model.durations;
}

export function endpointFor(model: ModelDef, mode: GenerationMode) {
  return mode === "reference" ? model.endpoints.reference : model.endpoints.text;
}

export function estimateCost(model: ModelDef, duration: number) {
  return Math.round(model.pricePerSecond * duration * 10000) / 10000;
}

export function formatUSD(amount: number) {
  return amount < 1
    ? `$${amount.toFixed(2)}`
    : `$${amount.toFixed(2).replace(/\.00$/, "")}`;
}

/**
 * Picks the closest valid settings after the model or resolution
 * changes, so the form never holds a combination the model would reject.
 */
export function normalizeSettings(
  model: ModelDef,
  resolution: string,
  duration: number,
) {
  const resolutions = resolutionsFor(model);
  const nextResolution = resolutions.some((o) => o.value === resolution)
    ? resolution
    : resolutions.some((o) => o.value === model.defaultResolution)
      ? model.defaultResolution
      : resolutions[0].value;
  const durations = durationsFor(model, nextResolution);
  const nextDuration = durations.includes(duration)
    ? duration
    : durations.includes(model.defaultDuration)
      ? model.defaultDuration
      : durations.reduce((best, d) =>
          Math.abs(d - duration) < Math.abs(best - duration) ? d : best,
        );
  return { resolution: nextResolution, duration: nextDuration };
}
