import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { getPrisma } from "@/lib/prisma";

let configured = false;

function ensureVapid() {
  if (configured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || `mailto:contact@paranour.ma`;
  if (!publicKey || !privateKey) return false;
  setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

export function getVapidPublicKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
}

export type PushPayload = {
  title: string;
  body: string;
  href?: string | null;
  tag?: string;
};

export async function sendPushToAudience(audience: "admin" | "customer", payload: PushPayload) {
  if (!ensureVapid()) {
    console.warn("web-push: VAPID keys missing — skip");
    return { sent: 0, removed: 0 };
  }

  const prisma = getPrisma();
  const subs = await prisma.pushSubscription.findMany({ where: { audience } });
  if (!subs.length) return { sent: 0, removed: 0 };

  const link = payload.href || "/admin";
  const body = JSON.stringify({
    title: payload.title,
    body: payload.body,
    link,
    href: link,
    tag: payload.tag || "paranour",
  });

  let sent = 0;
  const stale: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
          {
            TTL: 60 * 60 * 12,
            urgency: "high",
          }
        );
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) {
          stale.push(sub.id);
        } else {
          console.error("web-push send failed", status || error);
        }
      }
    })
  );

  if (stale.length) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: stale } } });
  }

  return { sent, removed: stale.length };
}
