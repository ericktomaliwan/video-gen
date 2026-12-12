import "server-only";

import { AtlasError, describeFailure, getPrediction } from "./atlas";
import { downloadVideo, getJob, updateJob } from "./store";
import type { Job } from "./types";

// One refresh per job at a time, so overlapping polls don't download twice.
const inFlight = new Map<string, Promise<Job | undefined>>();

// Don't hit Atlas more often than this for a single job, however often the
// browser asks.
const MIN_POLL_MS = 4000;
const lastPolled = new Map<string, number>();

export function refreshJob(id: string): Promise<Job | undefined> {
  const existing = inFlight.get(id);
  if (existing) return existing;
  const run = doRefresh(id).finally(() => inFlight.delete(id));
  inFlight.set(id, run);
  return run;
}

async function doRefresh(id: string): Promise<Job | undefined> {
  const job = await getJob(id);
  if (!job) return undefined;

  // Completed on Atlas but the local copy failed earlier: retry the download.
  if (job.status === "completed" && !job.videoFile && job.remoteVideoUrl) {
    return saveOutput(job, job.remoteVideoUrl);
  }
  if (job.status !== "processing") return job;

  const now = Date.now();
  if (now - (lastPolled.get(id) ?? 0) < MIN_POLL_MS) return job;
  lastPolled.set(id, now);

  let prediction;
  try {
    prediction = await getPrediction(job.predictionId);
  } catch (error) {
    // 404 means Atlas no longer knows this job; anything else is transient.
    if (error instanceof AtlasError && error.status === 404) {
      return updateJob(id, {
        status: "failed",
        error: "Atlas no longer has a record of this job.",
      });
    }
    return job;
  }

  switch (prediction.status) {
    case "completed":
    case "succeeded": {
      const url = prediction.outputs[0];
      if (!url) {
        return updateJob(id, {
          status: "failed",
          error: "Atlas finished but returned no video.",
        });
      }
      return saveOutput(job, url);
    }
    case "failed":
    case "timeout":
      return updateJob(id, {
        status: "failed",
        error: describeFailure(prediction),
      });
    default:
      // created, queued, processing, unknown: keep waiting.
      return job;
  }
}

async function saveOutput(job: Job, url: string) {
  const completedAt = job.completedAt ?? new Date().toISOString();
  try {
    const videoFile = await downloadVideo(url, job.id);
    return updateJob(job.id, {
      status: "completed",
      remoteVideoUrl: url,
      videoFile,
      completedAt,
      error: undefined,
    });
  } catch {
    // Keep the remote URL so the video still plays, and retry the copy on the
    // next poll.
    return updateJob(job.id, {
      status: "completed",
      remoteVideoUrl: url,
      completedAt,
    });
  }
}
