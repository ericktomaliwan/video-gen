"use client";

import { clsx } from "clsx";
import type React from "react";
import { useEffect, useState } from "react";
import { formatUSD, getModel } from "@/lib/models";
import type { Job } from "@/lib/types";
import { DownloadIcon, RetryIcon, SoundIcon, TrashIcon } from "./icons";

export const fileUrl = (folder: "images" | "videos", file: string) =>
  `/api/files/${folder}/${encodeURIComponent(file)}`;

function resolutionLabel(job: Job) {
  return (
    getModel(job.modelKey)?.resolutions.find((o) => o.value === job.resolution)
      ?.label ?? job.resolution
  );
}

function useElapsed(since: string, active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
}

function formatElapsed(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function ActionButton({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const className =
    "flex size-7 items-center justify-center rounded-md bg-gray-950/50 text-white backdrop-blur-sm hover:bg-gray-950/75 focus:outline-2 focus:outline-blue-500";
  return href ? (
    <a href={href} aria-label={label} title={label} className={className} download>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={className}>
      {children}
    </button>
  );
}

export function JobCard({
  job,
  onReuse,
  onDelete,
}: {
  job: Job;
  onReuse: (job: Job) => void;
  onDelete: (job: Job) => void;
}) {
  const processing = job.status === "processing";
  const elapsed = useElapsed(job.createdAt, processing);
  const poster = job.images[0];
  const posterUrl = poster ? fileUrl("images", poster.file) : undefined;
  const videoUrl = job.videoFile ? fileUrl("videos", job.videoFile) : job.remoteVideoUrl;
  const downloadUrl = job.videoFile
    ? `${fileUrl("videos", job.videoFile)}?download`
    : job.remoteVideoUrl;

  return (
    <article>
      <div className="relative aspect-9/16 w-full overflow-hidden rounded-lg bg-gray-950 ring-1 ring-gray-950/10 dark:bg-gray-900 dark:ring-white/10">
        {job.status === "completed" && videoUrl ? (
          <video
            src={videoUrl}
            poster={posterUrl}
            controls
            playsInline
            loop
            preload="metadata"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <>
            {posterUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- served from local storage
              <img
                src={posterUrl}
                alt=""
                className={clsx(
                  "absolute inset-0 size-full object-cover",
                  processing ? "scale-110 opacity-60 blur-md" : "opacity-30 grayscale",
                )}
              />
            )}
            {processing && (
              <div className="absolute inset-0 overflow-hidden">
                <div className="animate-shimmer absolute inset-0 bg-linear-to-r from-transparent via-white/10 to-transparent" />
              </div>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
              {processing ? (
                <>
                  <p className="text-sm/6 font-semibold text-white">Generating…</p>
                  <p className="font-mono text-xs/5 text-white/70">
                    {formatElapsed(elapsed)}
                    {elapsed > 300 ? " · taking longer than usual" : ""}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm/6 font-semibold text-white">Failed</p>
                  <p className="text-xs/5 text-white/70">{job.error}</p>
                </>
              )}
            </div>
          </>
        )}
        <div className="pointer-events-none absolute top-2 left-2 flex gap-1">
          <span className="rounded-sm bg-gray-950/50 px-1 py-0.5 text-xs/3 font-semibold text-white backdrop-blur-sm">
            {job.duration}s
          </span>
          {job.audio && (
            <span className="flex items-center rounded-sm bg-gray-950/50 px-1 py-0.5 backdrop-blur-sm">
              <SoundIcon className="h-3 stroke-white" />
            </span>
          )}
        </div>
        <div className="absolute top-2 right-2 flex gap-1">
          {job.status === "completed" && downloadUrl && (
            <ActionButton label="Download" href={downloadUrl}>
              <DownloadIcon className="stroke-current" />
            </ActionButton>
          )}
          <ActionButton
            label={job.status === "failed" ? "Try again with these settings" : "Reuse these settings"}
            onClick={() => onReuse(job)}
          >
            <RetryIcon className="stroke-current" />
          </ActionButton>
          {!processing && (
            <ActionButton label="Delete" onClick={() => onDelete(job)}>
              <TrashIcon className="stroke-current" />
            </ActionButton>
          )}
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-sm/5 font-medium text-gray-950 dark:text-white" title={job.prompt}>
        {job.prompt}
      </p>
      <p className="mt-1 truncate text-xs/5 text-gray-500 dark:text-gray-400">
        {job.modelLabel} · {resolutionLabel(job)} · ≈{formatUSD(job.estimatedCost)}
      </p>
    </article>
  );
}
