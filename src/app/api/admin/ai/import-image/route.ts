import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { put } from "@vercel/blob";
import { fetchRemoteImage } from "@/lib/remote-image";
import { removeWhiteBackgroundServer } from "@/lib/remove-white-bg.server";
import { optimizeImageToWebp } from "@/lib/image-optimize.server";
import { isStudioRole } from "@/lib/permissions";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id || !isStudioRole(token.role as string) || token.active === false) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    imageUrl?: string;
    sourceUrl?: string | null;
    removeWhiteBg?: boolean;
  };
  const imageUrl = String(body.imageUrl || "").trim();
  if (!imageUrl) {
    return NextResponse.json({ error: "imageUrl requis" }, { status: 400 });
  }

  try {
    const file = await fetchRemoteImage(imageUrl, body.sourceUrl);
    // Opt-in only — never strip white background unless the client asks.
    const removeBg = body.removeWhiteBg === true;
    const input = Buffer.from(await file.arrayBuffer());

    const uploadBody = removeBg
      ? await removeWhiteBackgroundServer(input)
      : (await optimizeImageToWebp(input)).buffer;

    const pathname = `products/web/${crypto.randomUUID()}.webp`;
    const blob = await put(pathname, uploadBody, {
      access: "public",
      addRandomSuffix: false,
      contentType: "image/webp",
    });

    return NextResponse.json({
      url: blob.url,
      sourceUrl: body.sourceUrl || null,
      removedWhiteBg: removeBg,
      format: "webp",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Import impossible",
      },
      { status: 400 }
    );
  }
}
