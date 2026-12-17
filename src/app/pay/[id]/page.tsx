import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { formatNok } from "@/domain/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chip in", robots: { index: false } };

/** Landing page for SMS/email chip-in links. Vipps requests are paid directly in the Vipps app. */
export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return <main><h1>Link not found</h1></main>;
  const c = await db().query.chipIns.findFirst({ where: eq(schema.chipIns.id, id) });
  if (!c) return <main><h1>Link not found</h1></main>;
  return (
    <main>
      <p className="mut sm">Chip-in request</p>
      <h1>Thanks for the good time! 🍻</h1>
      <div className="card">{c.message}</div>
      {c.status === "paid"
        ? <div className="card" style={{ textAlign: "center" }}><h2>Paid – thank you! 🙌</h2></div>
        : <form method="post" action={`/api/pay/${c.id}`}><button className="btn">Pay {formatNok(c.amountOre)}</button></form>}
      <p className="sm mut" style={{ textAlign: "center" }}>
        {/* TODO: /api/pay/[id] should start a Vipps/card payment (redirect flow) and return here. */}
        Secure payment. No app needed.
      </p>
    </main>
  );
}
