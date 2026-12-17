import { ImageResponse } from "next/og";
import { inviteView } from "@/server/invites";

// The picture shown when an invite link is shared on social media or in a chat.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "FlyBY invite";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const v = await inviteView((await params).id).catch(() => null);
  const when = v?.startsAt?.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" }) ?? "";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 64, background: "linear-gradient(135deg,#ff7a55,#ff5b3a 45%,#3a1208)", color: "#140a06" }}>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 800, letterSpacing: 2 }}>{`FLYBY · ${(v?.venue ?? "").toUpperCase()}`}</div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 110, fontWeight: 900, lineHeight: 1 }}>{v?.theme ?? "You’re invited"}</div>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginTop: 16 }}>{when}</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 34, fontWeight: 800, background: "rgba(255,255,255,.35)", borderRadius: 999, padding: "10px 26px", alignSelf: "flex-start" }}>
          {v ? `${v.going.length}/${v.spots} going · join now` : "Join on FlyBY"}
        </div>
      </div>
    ),
    size,
  );
}
