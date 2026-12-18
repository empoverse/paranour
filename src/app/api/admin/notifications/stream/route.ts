import { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getPrisma } from "@/lib/prisma";
import { isStudioRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function requireAdmin(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  if (!token?.id || !isStudioRole(token.role as string)) return null;
  return token;
}

export async function GET(req: NextRequest) {
  if (!(await requireAdmin(req))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let cursor: Date | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      const tick = async () => {
        try {
          const prisma = getPrisma();
          const unread = await prisma.adminNotification.count({ where: { readAt: null } });

          if (!cursor) {
            const latest = await prisma.adminNotification.findFirst({
              orderBy: { createdAt: "desc" },
              select: { createdAt: true },
            });
            cursor = latest?.createdAt ?? new Date();
            send("heartbeat", { unread, at: Date.now() });
            return;
          }

          const fresh = await prisma.adminNotification.findMany({
            where: { createdAt: { gt: cursor } },
            orderBy: { createdAt: "asc" },
            take: 20,
          });

          for (const latest of fresh) {
            cursor = latest.createdAt;
            send("notification", {
              id: latest.id,
              type: latest.type,
              title: latest.title,
              body: latest.body,
              href: latest.href,
              createdAt: latest.createdAt,
            });
          }

          send("heartbeat", { unread, at: Date.now() });
        } catch (error) {
          send("error", { message: error instanceof Error ? error.message : "stream error" });
        }
      };

      await tick();
      timer = setInterval(() => {
        void tick();
      }, 1500);

      req.signal.addEventListener("abort", () => {
        closed = true;
        if (timer) clearInterval(timer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      closed = true;
      if (timer) clearInterval(timer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
