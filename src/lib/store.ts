import "server-only";

import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import type { Job } from "./types";

/**
 * Local, single-user storage. Jobs live in storage/jobs.json, and uploaded
 * images and finished videos live next to it. Fine for a personal tool run on
 * your own machine; swap for a database + object storage before deploying.
 */
export const STORAGE_DIR =
  process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
export const IMAGES_DIR = path.join(STORAGE_DIR, "images");
export const VIDEOS_DIR = path.join(STORAGE_DIR, "videos");
const JOBS_FILE = path.join(STORAGE_DIR, "jobs.json");

let ready: Promise<void> | null = null;
function ensureDirs() {
  ready ??= Promise.all([
    mkdir(IMAGES_DIR, { recursive: true }),
    mkdir(VIDEOS_DIR, { recursive: true }),
  ]).then(() => undefined);
  return ready;
}

async function readJobs(): Promise<Job[]> {
  await ensureDirs();
  try {
    return JSON.parse(await readFile(JOBS_FILE, "utf8")) as Job[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeJobs(jobs: Job[]) {
  // Write to a temp file and rename, so a crash never leaves half a JSON file.
  const tmp = `${JOBS_FILE}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(jobs, null, 2));
  await rename(tmp, JOBS_FILE);
}

// Serialize every read-modify-write so concurrent requests can't clobber
// each other's changes.
let queue: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

export function listJobs(): Promise<Job[]> {
  return withLock(async () =>
    (await readJobs()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );
}

export function getJob(id: string): Promise<Job | undefined> {
  return withLock(async () => (await readJobs()).find((job) => job.id === id));
}

export function insertJob(job: Job): Promise<Job> {
  return withLock(async () => {
    const jobs = await readJobs();
    jobs.push(job);
    await writeJobs(jobs);
    return job;
  });
}

export function updateJob(
  id: string,
  patch: Partial<Omit<Job, "id">>,
): Promise<Job | undefined> {
  return withLock(async () => {
    const jobs = await readJobs();
    const index = jobs.findIndex((job) => job.id === id);
    if (index === -1) return undefined;
    jobs[index] = {
      ...jobs[index],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await writeJobs(jobs);
    return jobs[index];
  });
}

export function deleteJob(id: string): Promise<Job | undefined> {
  return withLock(async () => {
    const jobs = await readJobs();
    const job = jobs.find((j) => j.id === id);
    if (!job) return undefined;
    await writeJobs(jobs.filter((j) => j.id !== id));
    await Promise.all([
      ...job.images.map((image) =>
        rm(path.join(IMAGES_DIR, image.file), { force: true }),
      ),
      job.videoFile
        ? rm(path.join(VIDEOS_DIR, job.videoFile), { force: true })
        : Promise.resolve(),
    ]);
    return job;
  });
}

export async function saveImage(data: Blob, ext: string): Promise<string> {
  await ensureDirs();
  const file = `${randomUUID()}.${ext}`;
  await writeFile(
    path.join(IMAGES_DIR, file),
    Buffer.from(await data.arrayBuffer()),
  );
  return file;
}

/** Streams a remote file to storage/videos and returns its file name. */
export async function downloadVideo(url: string, jobId: string) {
  await ensureDirs();
  const response = await fetch(url);
  if (!response.ok || !response.body) {
    throw new Error(`Could not download the video (HTTP ${response.status}).`);
  }
  const ext = path.extname(new URL(url).pathname).slice(1) || "mp4";
  const file = `${jobId}.${ext}`;
  const tmp = path.join(VIDEOS_DIR, `${file}.part`);
  await pipeline(
    Readable.fromWeb(response.body as WebReadableStream),
    createWriteStream(tmp),
  );
  await rename(tmp, path.join(VIDEOS_DIR, file));
  return file;
}
