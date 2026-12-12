import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { connection, type NextRequest } from "next/server";
import { IMAGES_DIR, VIDEOS_DIR } from "@/lib/store";

const ROOTS: Record<string, string> = {
  images: IMAGES_DIR,
  videos: VIDEOS_DIR,
};

const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/**
 * Serves stored images and videos. Supports HTTP Range requests, which
 * browsers (Safari especially) need in order to seek and play video.
 */
export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/files/[...path]">,
) {
  await connection();
  const [folder, name, ...rest] = (await ctx.params).path;
  const root = ROOTS[folder];
  // Only a single, plain file name inside a known folder.
  if (!root || !name || rest.length || name !== path.basename(name)) {
    return new Response("Not found", { status: 404 });
  }
  const filePath = path.join(root, name);

  let size: number;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error();
    size = info.size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers = new Headers({
    "Content-Type":
      TYPES[path.extname(name).toLowerCase()] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=31536000, immutable",
  });
  if (request.nextUrl.searchParams.has("download")) {
    headers.set("Content-Disposition", `attachment; filename="${name}"`);
  }

  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    let start: number;
    let end: number;
    if (range[1]) {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    } else {
      // "bytes=-500" means the last 500 bytes.
      start = Math.max(size - Number(range[2]), 0);
      end = size - 1;
    }
    if (start > end || start >= size) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(
      Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream,
      { status: 206, headers },
    );
  }

  headers.set("Content-Length", String(size));
  return new Response(
    Readable.toWeb(createReadStream(filePath)) as ReadableStream,
    { headers },
  );
}
