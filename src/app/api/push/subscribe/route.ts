import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { getVapidPublicKey } from "@/lib/web-push";

export const runtime = "nodejs";

const bodySchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  audience: z.enum(["admin", "customer"]).default("admin"),
});

export async function GET() {
  const key = getVapidPublicKey();
  if (!key) {
    return NextResponse.json({ error: "Push non configuré" }, { status: 503 });
  }
  return NextResponse.json({ publicKey: key });
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Subscription invalide" }, { status: 400 });
  }

  const { endpoint, keys, audience } = parsed.data;
  if (audience === "admin" && token.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await getPrisma().pushSubscription.upsert({
    where: { endpoint },
    create: {
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      audience,
      userId: String(token.id),
    },
    update: {
      p256dh: keys.p256dh,
      auth: keys.auth,
      audience,
      userId: String(token.id),
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) {
    return NextResponse.json({ error: "endpoint requis" }, { status: 400 });
  }

  await getPrisma().pushSubscription.deleteMany({
    where: { endpoint: body.endpoint, userId: String(token.id) },
  });

  return NextResponse.json({ ok: true });
}
