import { NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const url = new URL(req.url).searchParams.get("url");
  if (!url) return NextResponse.json({ error: "File not found." }, { status: 404 });

  const row = await db.submission.findFirst({
    where: { fileUrl: url, ...(user.role === "STUDENT" ? { userId: user.id } : {}) },
    select: { fileUrl: true, fileName: true, user: { select: { classCodeId: true } } }
  });
  if (!row) return NextResponse.json({ error: "You do not have permission to open this file." }, { status: 403 });

  if (user.role === "TEACHER") {
    const membership = row.user.classCodeId
      ? await db.classCode.findFirst({
          where: { id: row.user.classCodeId, teacherId: user.id, active: true },
          select: { id: true }
        })
      : null;
    if (!membership) return NextResponse.json({ error: "You can only open work from students in your active classes." }, { status: 403 });
  }

  try {
    const result = await get(url, { access: "private" });
    if (!result || result.statusCode !== 200) return NextResponse.json({ error: "File not found." }, { status: 404 });
    return new Response(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Content-Disposition": "inline; filename=" + row.fileName.replace(/["\r\n]/g, ""),
        "Cache-Control": "private, no-store"
      }
    });
  } catch {
    return NextResponse.json({ error: "Could not open this file." }, { status: 404 });
  }
}
