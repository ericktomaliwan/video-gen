"use client";

import { useEffect, useRef, useState } from "react";
import type { Job } from "@/lib/types";
import { GeneratorForm, type FormPreset } from "./generator-form";
import { fileUrl, JobCard } from "./job-card";

const POLL_MS = 5000;

function needsPolling(job: Job) {
  return (
    job.status === "processing" || (job.status === "completed" && !job.videoFile)
  );
}

export function Studio() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [preset, setPreset] = useState<{ key: number; value?: FormPreset }>({
    key: 0,
  });
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/jobs")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: { jobs: Job[] }) => setJobs(data.jobs))
      .catch(() => {
        setLoadError(true);
        setJobs([]);
      });
  }, []);

  // While any job is still generating (or its video is still being copied
  // locally), ask the server for updates. The server is what talks to Atlas.
  const pendingIds = (jobs ?? []).filter(needsPolling).map((j) => j.id);
  const pendingKey = pendingIds.join(",");
  useEffect(() => {
    if (!pendingKey) return;
    const ids = pendingKey.split(",");
    const timer = setInterval(async () => {
      const updates = await Promise.all(
        ids.map((id) =>
          fetch(`/api/jobs/${id}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { job: Job } | null) => d?.job)
            .catch(() => undefined),
        ),
      );
      setJobs((current) =>
        current?.map((job) => updates.find((u) => u?.id === job.id) ?? job) ??
        current,
      );
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pendingKey]);

  function reuse(job: Job) {
    setPreset((p) => ({
      key: p.key + 1,
      value: {
        modelKey: job.modelKey,
        prompt: job.prompt,
        resolution: job.resolution,
        duration: job.duration,
        audio: job.audio,
        images: job.images.map((image) => fileUrl("images", image.file)),
      },
    }));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function remove(job: Job) {
    if (!confirm("Delete this video? This can't be undone.")) return;
    const response = await fetch(`/api/jobs/${job.id}`, { method: "DELETE" });
    if (response.ok) {
      setJobs((current) => current?.filter((j) => j.id !== job.id) ?? current);
    }
  }

  const generating = pendingIds.length;

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-14 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div ref={formRef} className="scroll-mt-20 lg:sticky lg:top-20 lg:self-start">
        <GeneratorForm
          key={preset.key}
          preset={preset.value}
          onCreated={(job) => setJobs((current) => [job, ...(current ?? [])])}
        />
      </div>

      <section aria-labelledby="videos-heading">
        <div className="flex items-baseline justify-between gap-x-4 border-b border-gray-950/10 pb-3 dark:border-white/10">
          <h2
            id="videos-heading"
            className="text-sm/7 font-semibold text-gray-950 dark:text-white"
          >
            Your videos
          </h2>
          {jobs && jobs.length > 0 && (
            <p className="text-xs/6 text-gray-500 dark:text-gray-400">
              {generating > 0 ? `${generating} generating · ` : ""}
              {jobs.length} total
            </p>
          )}
        </div>

        {loadError && (
          <p className="mt-6 text-sm/6 text-red-600 dark:text-red-400">
            Couldn&apos;t load your videos. Refresh to try again.
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 xl:grid-cols-4">
          {jobs === null ? (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i}>
                <div className="aspect-9/16 animate-pulse rounded-lg bg-gray-950/5 dark:bg-white/5" />
                <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-gray-950/5 dark:bg-white/5" />
              </div>
            ))
          ) : jobs.length === 0 ? (
            <div className="col-span-full flex aspect-video max-h-80 w-full flex-col items-center justify-center rounded-lg border border-dashed border-gray-950/15 p-6 text-center dark:border-white/15">
              <p className="text-sm/6 font-medium text-gray-950 dark:text-white">
                No videos yet
              </p>
              <p className="mt-1 max-w-xs text-sm/6 text-gray-500 dark:text-gray-400">
                Write a prompt, pick a model and hit Generate. Videos usually
                take 30 seconds to 3 minutes.
              </p>
            </div>
          ) : (
            jobs.map((job) => (
              <JobCard key={job.id} job={job} onReuse={reuse} onDelete={remove} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
