# Reel Studio

A personal tool for generating vertical (9:16) videos for TikTok, Reels and
Shorts with [Atlas Cloud](https://www.atlascloud.ai) video models.

## Setup

```bash
cp .env.example .env.local   # then paste your Atlas API key into it
pnpm install
pnpm dev
```

Open http://localhost:3000. You can create an API key in the
[Atlas console](https://www.atlascloud.ai/console).

## How it works

1. **Reference images (optional).** Add photos of the people, products or
   places that should look the same throughout the video. Seedance and Wan take
   up to 10 images, MiniMax up to 9. With Seedance you can refer to them in the
   prompt as `@Image1`, `@Image2`… The other models work from text only.
2. **Prompt, model, resolution, length, sound.** The resolution and length
   options change with the model, so you can only pick combinations the model
   accepts. The Generate button shows the estimated cost.
3. **Generate.** The server uploads the images to Atlas, submits the job and
   saves it. The page checks every 5 seconds. When a video finishes, the
   server copies it into `storage/videos` so it outlives Atlas's temporary
   links.

Every request asks for 9:16, so videos come out vertical whatever shape your
images are.

## Models

| Model              | Price/s | Resolutions          | Lengths    | Reference images |
| ------------------ | ------- | -------------------- | ---------- | ---------------- |
| Seedance 2.5 Flash | $0.0787 | 480p, 720p, 1080p\*  | 4–30s      | Up to 10         |
| Kling 3.0 Standard | $0.0714 | 720p                 | 3–15s      | No (text only)   |
| Veo 3.1 Fast       | $0.08   | 720p, 1080p          | 4, 6, 8s   | No (text only)   |
| Veo 3.1            | $0.40   | 720p, 1080p          | 4, 6, 8s   | No (text only)   |
| Wan 3.0 Prime      | $0.0612 | 480p, 720p, 1080p    | 3–30s      | Up to 10         |
| MiniMax H3 Fast    | $0.0437 | 480p                 | 5–15s      | Up to 9          |

\*Upscaled from 720p (`1080p-esr`). Veo only renders 1080p at 8s. Veo 3.1's
reference mode isn't used: it has no aspect-ratio setting, so it can't
guarantee 9:16. Kling's needs a start frame, and Veo 3.1 Fast has none.

Prices are Atlas list prices from December 2026, and the in-app cost is an
estimate. Check your Atlas billing for actual charges.

To add or change a model, edit `src/lib/models.ts`. Each entry lists its Atlas
model ids, allowed options, and a `build()` function that maps the form onto
that model's request fields, which differ between vendors. The current
schemas are on each model's page at https://www.atlascloud.ai/models.

## Code map

- `src/lib/models.ts`: model catalog and request builders (shared by client and server)
- `src/lib/atlas.ts`: Atlas API client (server only)
- `src/lib/store.ts`: local job history (`storage/jobs.json`) and media files
- `src/lib/jobs.ts`: checks Atlas for status and downloads finished videos
- `src/app/api/*`: generate, job list and status, file serving
- `src/components/*`: the UI

## Limits

- **Local only.** Jobs and media are stored in `./storage` on disk, and there
  is no login. Before deploying anywhere, add auth and move storage to a
  database and object storage such as S3, R2 or Vercel Blob.
- Deleting a video doesn't cancel it on Atlas if it's still generating.
- `ATLAS_BASE_URL` can point the app at a mock API for testing without spending
  credits, and `STORAGE_DIR` keeps test jobs out of your real history.
