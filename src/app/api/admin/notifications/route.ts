import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getPrisma } from "@/lib/prisma";
import { isStudioRole } from "@/lib/permissions";

async function requireAdminRequest(req: NextRequest) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  if (!token?.id || !isStudioRole(token.role as string)) return null;
  return token;
}

export async function GET(req: NextRequest) {
  if (!(await requireAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prisma = getPrisma();
    const [items, unread] = await Promise.all([
      prisma.adminNotification.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.adminNotification.count({ where: { readAt: null } }),
    ]);
    return NextResponse.json({ items, unread });
  } catch (error) {
    console.error("notifications GET", error);
    return NextResponse.json({ items: [], unread: 0 }, { status: 200 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await requireAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { ids?: string[]; all?: boolean };
  const prisma = getPrisma();

  if (body.all) {
    await prisma.adminNotification.updateMany({
      where: { readAt: null },
      data: { readAt: new Date() },
    });
  } else if (body.ids?.length) {
    await prisma.adminNotification.updateMany({
      where: { id: { in: body.ids }, readAt: null },
      data: { readAt: new Date() },
    });
  }

  const unread = await prisma.adminNotification.count({ where: { readAt: null } });
  return NextResponse.json({ ok: true, unread });
}
