import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { storage } from "@/integrations/storage";
import { currentPlayerId } from "@/lib/auth";
import { fail, handler } from "@/lib/http";
import { track } from "@/server/analytics";
import { features } from "@/lib/features";

/** Open a replay: only the player it belongs to, via a short-lived signed URL. */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  if (!features.replays) return fail(404, "replays_not_available");
  const { id } = await params;
  const me = await currentPlayerId();
  if (!me) return fail(401, "login_required");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(404, "replay_not_found");
  const clip = await db().query.replays.findFirst({ where: eq(schema.replays.id, id) });
  if (!clip || clip.playerId !== me) return fail(404, "replay_not_found");
  await track("replay_opened", { playerId: me, sessionId: clip.sessionId });
  const url = await storage().signedUrl(clip.storageKey, 600);
  if (!url) return new NextResponse(`<!doctype html><meta name=viewport content="width=device-width"><body style="font:16px system-ui;background:#0b0a09;color:#f3ebdd;padding:24px"><h1>Replay coming soon</h1><p>Video storage isn’t connected in this environment yet (${clip.highlight ?? "clip"}, ${clip.durationSeconds}s).</p><p><a style="color:#ff5b3a" href="/game/${clip.sessionId}">Back to your game</a></p>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  return NextResponse.redirect(url, 302);
});
