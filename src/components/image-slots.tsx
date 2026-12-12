"use client";

import { clsx } from "clsx";
import type React from "react";
import { useState } from "react";
import { CloseIcon, PlusIcon } from "./icons";

export type PickedImage = { id: string; blob: Blob; url: string };

const ACCEPT = "image/jpeg,image/png,image/webp";

function imageFiles(list: FileList | null | undefined) {
  return Array.from(list ?? []).filter((file) => file.type.startsWith("image/"));
}

function Tile({
  label,
  image,
  multiple,
  className,
  onFiles,
  onRemove,
}: {
  label: string;
  image?: PickedImage;
  multiple?: boolean;
  className?: string;
  onFiles: (files: File[]) => void;
  onRemove?: () => void;
}) {
  const [dragging, setDragging] = useState(false);

  const drop = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const files = imageFiles(e.dataTransfer.files);
      if (files.length) onFiles(multiple ? files : files.slice(0, 1));
    },
  };

  return (
    <div className={clsx("relative", className)} {...drop}>
      <label
        className={clsx(
          "group relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-lg",
          "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-500",
          "cursor-pointer",
          image
            ? "bg-gray-950 ring-1 ring-gray-950/10 dark:ring-white/10"
            : clsx(
                "border border-dashed text-gray-500 dark:text-gray-400",
                dragging
                  ? "border-blue-500 bg-blue-500/5"
                  : "border-gray-950/20 hover:border-gray-950/40 hover:bg-gray-950/2.5 dark:border-white/20 dark:hover:border-white/40 dark:hover:bg-white/2.5",
              ),
        )}
      >
        <input
          type="file"
          accept={ACCEPT}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            const files = imageFiles(e.target.files);
            e.target.value = "";
            if (files.length) onFiles(files);
          }}
        />
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL */}
            <img src={image.url} alt={label} className="absolute inset-0 size-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-gray-950/70 px-2 pt-4 pb-1.5 text-xs/4 font-medium text-white">
              {label}
            </span>
          </>
        ) : (
          <>
            <PlusIcon className="stroke-current" />
            <span className="px-1 text-center text-xs/4 font-medium">{label}</span>
          </>
        )}
      </label>
      {image && onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label.toLowerCase()}`}
          className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-gray-950/60 text-white backdrop-blur-sm hover:bg-gray-950/80"
        >
          <CloseIcon className="stroke-white" />
        </button>
      )}
    </div>
  );
}

export function ReferenceSlots({
  images,
  max,
  tag,
  onAdd,
  onReplace,
  onRemove,
}: {
  images: PickedImage[];
  max: number;
  /** How the prompt refers to an image, e.g. "@Image" for @Image1. */
  tag?: string;
  onAdd: (files: File[]) => void;
  onReplace: (id: string, file: File) => void;
  onRemove: (id: string) => void;
}) {
  const extra = images.length - max;
  return (
    <div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {images.map((image, index) => (
          <Tile
            key={image.id}
            label={tag ? `${tag}${index + 1}` : `Image ${index + 1}`}
            image={image}
            // Kept from a model that allowed more, but won't be sent.
            className={clsx("aspect-3/4", index >= max && "opacity-40")}
            onFiles={([file]) => onReplace(image.id, file)}
            onRemove={() => onRemove(image.id)}
          />
        ))}
        {images.length < max && (
          <Tile
            label={images.length ? "Add" : "Add images"}
            multiple
            className="aspect-3/4"
            onFiles={(files) => onAdd(files.slice(0, max - images.length))}
          />
        )}
      </div>
      <p className="mt-2 text-xs/5 text-gray-500 dark:text-gray-400">
        {extra > 0
          ? `This model takes ${max} images. The faded ${extra === 1 ? "one" : extra} won't be used.`
          : `Optional. Up to ${max} images of people, products or places to keep consistent in the video.`}
        {tag && extra <= 0
          ? ` Mention them in the prompt as ${tag}1, ${tag}2…`
          : ""}
      </p>
    </div>
  );
}
