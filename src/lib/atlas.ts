import "server-only";

// Overridable so the app can be pointed at a mock server for testing.
const BASE_URL =
  process.env.ATLAS_BASE_URL ?? "https://api.atlascloud.ai/api/v1";

export class AtlasError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string | number,
  ) {
    super(message);
  }
}

function apiKey() {
  const key = process.env.ATLAS_API_KEY;
  if (!key) {
    throw new AtlasError(
      "ATLAS_API_KEY is not set. Add it to .env.local and restart the dev server.",
      500,
    );
  }
  return key;
}

/** Turns Atlas HTTP errors into messages that say what to do next. */
function friendlyMessage(status: number, detail: string) {
  switch (status) {
    case 401:
    case 403:
      return "Atlas rejected the API key. Check ATLAS_API_KEY in .env.local.";
    case 402:
      return "Your Atlas Cloud balance is too low. Top up and try again.";
    case 413:
      return "The request was too large. Try smaller images.";
    case 429:
      return "Atlas is rate limiting requests. Wait a minute and try again.";
    case 451:
      return "Atlas blocked this request under its content policy.";
    default:
      return detail || `Atlas returned HTTP ${status}.`;
  }
}

async function request<T>(pathname: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${pathname}`, {
    ...init,
    headers: { Authorization: `Bearer ${apiKey()}`, ...init.headers },
    cache: "no-store",
  });
  const text = await response.text();
  let body: Record<string, unknown> = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    // Non-JSON error pages fall through to the status-based message.
  }
  const detail = String(body.message ?? body.msg ?? body.error ?? "");
  if (!response.ok) {
    throw new AtlasError(
      friendlyMessage(response.status, detail),
      response.status,
    );
  }
  // Some Atlas errors arrive as HTTP 200 with a non-200 `code` in the body.
  if (typeof body.code === "number" && body.code !== 200 && body.code !== 0) {
    throw new AtlasError(
      friendlyMessage(body.code, detail),
      body.code >= 400 && body.code < 600 ? body.code : 502,
      body.code,
    );
  }
  return body as T;
}

/**
 * Uploads an image so a model can read it. Atlas may clean these up after a
 * while, which is fine: the model only needs it while the job runs.
 */
export async function uploadMedia(file: Blob, filename: string) {
  const form = new FormData();
  form.append("file", file, filename);
  const body = await request<{
    url?: string;
    data?: { url?: string; download_url?: string };
  }>("/model/uploadMedia", { method: "POST", body: form });
  const url = body.data?.url ?? body.data?.download_url ?? body.url;
  if (!url) throw new AtlasError("Atlas did not return an upload URL.", 502);
  return url;
}

/**
 * Submits a generation job. Never retried automatically: a submit that timed
 * out on our side may still have created a billed job on Atlas.
 */
export async function generateVideo(input: Record<string, unknown>) {
  const body = await request<{ id?: string; data?: { id?: string } }>(
    "/model/generateVideo",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  // The docs show the id at data.id; the model pages show it at the top level.
  const id = body.data?.id ?? body.id;
  if (!id) throw new AtlasError("Atlas did not return a job id.", 502);
  return id;
}

export type Prediction = {
  status: string;
  outputs: string[];
  error: string | null;
  errorCode?: string | number;
};

export async function getPrediction(id: string): Promise<Prediction> {
  const body = await request<{
    data?: {
      status?: string;
      outputs?: string[] | null;
      error?: string | { code?: string | number; message?: string } | null;
      error_code?: string | number;
    };
  }>(`/model/prediction/${encodeURIComponent(id)}`, { method: "GET" });
  const data = body.data ?? {};
  // `error` is a string on this endpoint but {code, message} on others.
  const error =
    typeof data.error === "object" && data.error !== null
      ? (data.error.message ?? null)
      : (data.error ?? null);
  const errorCode =
    data.error_code ??
    (typeof data.error === "object" ? data.error?.code : undefined);
  return {
    status: (data.status ?? "unknown").toLowerCase(),
    outputs: data.outputs ?? [],
    error,
    errorCode,
  };
}

const MODERATION_CODES = new Set(["1039", 1039]);

export function describeFailure(prediction: Prediction) {
  if (prediction.errorCode && MODERATION_CODES.has(prediction.errorCode)) {
    return "Blocked by content moderation. Try rewording the prompt or using different images.";
  }
  if (prediction.status === "timeout") {
    return "Atlas timed out generating this video. Try again.";
  }
  return prediction.error || "Generation failed on Atlas.";
}
