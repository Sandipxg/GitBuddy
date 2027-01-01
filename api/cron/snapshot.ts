/// <reference types="node" />
import { timingSafeEqual } from "node:crypto";
import { getStore } from "../leaderboard.js";
import { rankAll, utcDay } from "../../src/server/leaderboard.js";

const env = process.env;
const RETENTION_DAYS = 60;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function authorized(req: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(req.headers.get("authorization") ?? "");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function daysBefore(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return utcDay(date);
}

export async function GET(req: Request): Promise<Response> {
  if (!authorized(req)) return json(401, { error: "unauthorized", message: "A valid cron authorization is required." });

  const store = getStore();
  if (!store) return json(503, { error: "not_configured", message: "The leaderboard isn't set up on this deployment yet." });

  try {
    const day = utcDay();
    const ranked = rankAll(await store.all());
    await store.saveRankSnapshots(
      day,
      ranked.map((entry) => ({ login: entry.login, rank: entry.rank, score: entry.score })),
    );
    await store.deleteRankSnapshotsBefore(daysBefore(day, RETENTION_DAYS));
    return json(200, { day, saved: ranked.length, retentionDays: RETENTION_DAYS });
  } catch {
    return json(500, { error: "server_error", message: "Couldn't save the leaderboard snapshot." });
  }
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "GET") return GET(req);
  return json(405, { error: "method_not_allowed", message: "Use GET." });
}
