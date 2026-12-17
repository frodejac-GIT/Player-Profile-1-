import { verifyMachineEvent } from "@/domain/sessionToken";
import { machineEvent } from "@/integrations/machine";
import { env } from "@/lib/env";
import { handler, json, fail } from "@/lib/http";
import { handleMachineEvent } from "@/server/machineEvents";

/** Machine → platform: game started / finished with results (/ replay ready, when enabled). Idempotent. */
export const POST = handler(async (req: Request) => {
  const raw = await req.text();
  if (!verifyMachineEvent(raw, req.headers.get("x-flyby-signature"), env().MACHINE_SIGNING_SECRET)) return fail(401, "bad_signature");
  return json(await handleMachineEvent(machineEvent.parse(JSON.parse(raw))));
});
