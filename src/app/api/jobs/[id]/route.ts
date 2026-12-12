import { connection, type NextRequest } from "next/server";
import { refreshJob } from "@/lib/jobs";
import { deleteJob } from "@/lib/store";

/** Returns the job, checking Atlas first if it's still generating. */
export async function GET(
  _request: NextRequest,
  ctx: RouteContext<"/api/jobs/[id]">,
) {
  await connection();
  const { id } = await ctx.params;
  const job = await refreshJob(id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  return Response.json({ job });
}

/** Deletes the job and its local files. Does not cancel it on Atlas. */
export async function DELETE(
  _request: NextRequest,
  ctx: RouteContext<"/api/jobs/[id]">,
) {
  const { id } = await ctx.params;
  const job = await deleteJob(id);
  if (!job) return Response.json({ error: "Job not found." }, { status: 404 });
  return Response.json({ ok: true });
}
