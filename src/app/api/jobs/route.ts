import { connection } from "next/server";
import { listJobs } from "@/lib/store";

export async function GET() {
  await connection();
  return Response.json({ jobs: await listJobs() });
}
