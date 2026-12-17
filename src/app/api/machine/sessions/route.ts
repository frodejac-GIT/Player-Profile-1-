import { verifyMachineEvent } from "@/domain/sessionToken";
import { openSessionRequest } from "@/integrations/machine";
import { env } from "@/lib/env";
import { handler, json, fail } from "@/lib/http";
import { openSession } from "@/server/sessions";

/** Machine → platform: open a session for a lane; returns the URL to render as a QR code. */
export const POST = handler(async (req: Request) => {
  const raw = await req.text();
  if (!verifyMachineEvent(raw, req.headers.get("x-flyby-signature"), env().MACHINE_SIGNING_SECRET)) return fail(401, "bad_signature");
  const body = openSessionRequest.parse(JSON.parse(raw));
  return json(await openSession(body.machineId, body.game, body.maxPlayers), 201);
});
