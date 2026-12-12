"use client";

import { Field, Textarea } from "@headlessui/react";
import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { prepareReference } from "@/lib/image";
import {
  DEFAULT_MODEL_KEY,
  durationsFor,
  estimateCost,
  formatUSD,
  getModel,
  modeFor,
  MODELS,
  normalizeSettings,
  PROMPT_MAX_LENGTH,
  resolutionsFor,
  type ModelDef,
} from "@/lib/models";
import type { Job } from "@/lib/types";
import { Button } from "./button";
import { FieldLabel, Segmented, Select, Toggle } from "./controls";
import { SparkIcon } from "./icons";
import { ReferenceSlots, type PickedImage } from "./image-slots";

/** Settings to start the form from, e.g. when reusing a past job. */
export type FormPreset = {
  modelKey: string;
  prompt: string;
  resolution: string;
  duration: number;
  audio: boolean;
  /** URLs of the job's stored reference images. */
  images: string[];
};

type State = {
  modelKey: string;
  references: PickedImage[];
  prompt: string;
  resolution: string;
  duration: number;
  audio: boolean;
};

/** Snaps resolution and duration to values the current model accepts. */
function normalize(state: State): State {
  const model = getModel(state.modelKey) ?? MODELS[0];
  return {
    ...state,
    modelKey: model.key,
    ...normalizeSettings(model, state.resolution, state.duration),
  };
}

function initialState(preset?: FormPreset): State {
  const model = getModel(preset?.modelKey ?? "") ?? getModel(DEFAULT_MODEL_KEY)!;
  return normalize({
    modelKey: model.key,
    references: [],
    prompt: preset?.prompt ?? "",
    resolution: preset?.resolution ?? model.defaultResolution,
    duration: preset?.duration ?? model.defaultDuration,
    audio: preset?.audio ?? true,
  });
}

function picked(blob: Blob): PickedImage {
  return { id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) };
}

const IMAGE_MODELS = MODELS.filter((m) => m.maxReferenceImages);

export function GeneratorForm({
  preset,
  onCreated,
}: {
  preset?: FormPreset;
  onCreated: (job: Job) => void;
}) {
  const [state, setState] = useState(() => initialState(preset));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urls = useRef(new Set<string>());

  const model = getModel(state.modelKey)!;
  const mode = modeFor(model, state.references.length);
  const cost = estimateCost(model, state.duration);

  const track = (image: PickedImage) => {
    urls.current.add(image.url);
    return image;
  };
  const release = (image?: PickedImage) => {
    if (!image) return;
    URL.revokeObjectURL(image.url);
    urls.current.delete(image.url);
  };

  // Free every object URL when the form goes away.
  useEffect(() => {
    const set = urls.current;
    return () => set.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // Reusing a past job: load its stored images back into the slots.
  useEffect(() => {
    if (!preset?.images.length) return;
    let cancelled = false;
    Promise.all(
      preset.images.map(async (src) => {
        const response = await fetch(src);
        if (!response.ok) throw new Error();
        return response.blob();
      }),
    )
      .then((blobs) => {
        if (cancelled) return;
        const images = blobs.map((blob) => {
          const image = picked(blob);
          urls.current.add(image.url);
          return image;
        });
        setState((s) => normalize({ ...s, references: images }));
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load the images from that video.");
      });
    return () => {
      cancelled = true;
    };
  }, [preset]);

  function update(patch: Partial<State>) {
    setState((s) => normalize({ ...s, ...patch }));
  }

  async function addReferences(files: File[]) {
    setError(null);
    try {
      const images = await Promise.all(
        files.map(async (file) => track(picked(await prepareReference(file)))),
      );
      setState((s) =>
        normalize({ ...s, references: [...s.references, ...images] }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that image.");
    }
  }

  async function replaceReference(id: string, file: File) {
    setError(null);
    try {
      const image = track(picked(await prepareReference(file)));
      release(state.references.find((r) => r.id === id));
      update({
        references: state.references.map((r) => (r.id === id ? image : r)),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that image.");
    }
  }

  function removeReference(id: string) {
    release(state.references.find((r) => r.id === id));
    update({ references: state.references.filter((r) => r.id !== id) });
  }

  async function submit() {
    if (submitting || !state.prompt.trim()) return;
    setSubmitting(true);
    setError(null);
    const form = new FormData();
    form.set("requestId", crypto.randomUUID());
    form.set("model", state.modelKey);
    form.set("prompt", state.prompt.trim());
    form.set("resolution", state.resolution);
    form.set("duration", String(state.duration));
    form.set("audio", String(state.audio));
    if (mode === "reference") {
      state.references
        .slice(0, model.maxReferenceImages)
        .forEach((r, i) => form.append("reference", r.blob, `reference-${i + 1}.jpg`));
    }
    try {
      const response = await fetch("/api/generate", { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? `Request failed (HTTP ${response.status}).`);
      } else {
        onCreated(data.job);
      }
    } catch {
      setError("Couldn't reach the server. Is the dev server running?");
    } finally {
      setSubmitting(false);
    }
  }

  const durations = durationsFor(model, state.resolution);
  const resolutions = resolutionsFor(model);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="rounded-2xl outline outline-gray-950/10 dark:outline-white/10"
    >
      <div className="space-y-6 p-5">
        <div>
          <span className="text-sm/7 font-medium text-gray-950 dark:text-white">
            Reference images
          </span>
          <div className="mt-2">
            {model.maxReferenceImages ? (
              <ReferenceSlots
                images={state.references}
                max={model.maxReferenceImages}
                tag={model.referenceTag}
                onAdd={addReferences}
                onReplace={replaceReference}
                onRemove={removeReference}
              />
            ) : (
              <TextOnlyNotice
                model={model}
                kept={state.references.length}
                onSwitch={(modelKey) => update({ modelKey })}
              />
            )}
          </div>
        </div>

        <Field>
          <FieldLabel
            hint={`${state.prompt.length.toLocaleString()} / ${PROMPT_MAX_LENGTH.toLocaleString()}`}
          >
            Prompt
          </FieldLabel>
          <Textarea
            value={state.prompt}
            maxLength={PROMPT_MAX_LENGTH}
            rows={5}
            onChange={(e) => update({ prompt: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={
              mode === "reference" && model.referenceTag
                ? `${model.referenceTag}1 unboxes ${model.referenceTag}2 on a kitchen counter, handheld close-up, upbeat…`
                : "A barista pours latte art in slow motion, warm morning light, handheld close-up…"
            }
            className={clsx(
              "mt-2 block w-full resize-y rounded-lg bg-white px-3 py-2",
              "text-base/6 text-gray-950 placeholder:text-gray-400 sm:text-sm/6 dark:bg-white/10 dark:text-white dark:placeholder:text-gray-500",
              "outline -outline-offset-1 outline-gray-950/15 focus:outline-2 focus:outline-blue-500 dark:outline-white/15",
            )}
          />
        </Field>

        <Select
          label="Model"
          value={state.modelKey}
          onChange={(modelKey) => update({ modelKey })}
          options={MODELS.map((m) => ({
            value: m.key,
            label: m.label,
            description: `${m.description} ${
              m.maxReferenceImages
                ? `Takes up to ${m.maxReferenceImages} images.`
                : "Text only."
            }`,
            meta: `$${m.pricePerSecond}/s`,
          }))}
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Segmented
            label="Resolution"
            hint={model.resolutions.length === 1 ? "Fixed" : undefined}
            value={state.resolution}
            onChange={(resolution) => update({ resolution })}
            options={resolutions}
          />
          <Segmented
            label="Length"
            hint={
              durations.length < model.durations.length
                ? `Only ${durations.map((d) => `${d}s`).join(", ")} at ${
                    resolutions.find((o) => o.value === state.resolution)?.label
                  }`
                : undefined
            }
            value={state.duration}
            onChange={(duration) => update({ duration })}
            options={durations.map((d) => ({ value: d, label: `${d}s` }))}
          />
        </div>

        <Toggle
          label="Sound"
          description={
            model.audio === "always"
              ? "This model always generates sound."
              : "Generate music, effects and speech with the video."
          }
          checked={model.audio === "always" || state.audio}
          disabled={model.audio === "always"}
          onChange={(audio) => update({ audio })}
        />

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm/6 text-red-700 dark:bg-red-500/10 dark:text-red-300"
          >
            {error}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-x-4 border-t border-gray-950/10 px-5 py-4 dark:border-white/10">
        <div className="min-w-0">
          <p className="text-sm/6 font-semibold text-gray-950 dark:text-white">
            ≈ {formatUSD(cost)}
          </p>
          <p className="truncate text-xs/5 text-gray-500 dark:text-gray-400">
            {state.duration}s × ${model.pricePerSecond}/s ·{" "}
            {mode === "reference" ? "with references" : "text only"}
          </p>
        </div>
        <Button
          type="submit"
          disabled={submitting || !state.prompt.trim()}
          className="shrink-0 whitespace-nowrap"
        >
          <SparkIcon className="stroke-current" />
          {submitting ? (
            "Submitting…"
          ) : (
            <span>
              Generate<span className="max-sm:hidden"> · {formatUSD(cost)}</span>
            </span>
          )}
        </Button>
      </div>
    </form>
  );
}

function TextOnlyNotice({
  model,
  kept,
  onSwitch,
}: {
  model: ModelDef;
  kept: number;
  onSwitch: (modelKey: string) => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-gray-950/15 px-4 py-3 text-sm/6 text-gray-600 dark:border-white/15 dark:text-gray-400">
      <p>
        {model.label} works from text only.
        {kept > 0 &&
          ` Your ${kept === 1 ? "image is" : `${kept} images are`} kept but won't be sent.`}
      </p>
      {IMAGE_MODELS.length > 0 && (
        <p className="mt-1">
          To use images, switch to{" "}
          {IMAGE_MODELS.map((m, i) => (
            <span key={m.key}>
              {i > 0 && (i === IMAGE_MODELS.length - 1 ? " or " : ", ")}
              <button
                type="button"
                onClick={() => onSwitch(m.key)}
                className="font-medium text-gray-950 underline decoration-gray-950/25 underline-offset-2 hover:decoration-gray-950 dark:text-white dark:decoration-white/25"
              >
                {m.label}
              </button>
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}
