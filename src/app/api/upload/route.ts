import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

export async function POST(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "Student sign-in required." }, { status: 403 });
  try {
    const membership = user.classCodeId
      ? await db.classCode.findFirst({
          where: { id: user.classCodeId, active: true, teacherId: { not: null } },
          select: { id: true }
        })
      : null;
    if (!membership) return NextResponse.json({ error: "Join an active class before uploading your work." }, { status: 403 });

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image or PDF first." }, { status: 400 });
    if (!allowed.includes(file.type) || file.size > 4 * 1024 * 1024) {
      return NextResponse.json({ error: "Use a PNG, JPG, WEBP or PDF file under 4 MB." }, { status: 400 });
    }
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 90);
    const blob = await put("student-work/" + user.id + "/" + Date.now() + "-" + safe, file, {
      access: "private", addRandomSuffix: true, contentType: file.type
    });
    return NextResponse.json({ url: blob.url, fileName: file.name });
  } catch {
    return NextResponse.json({ error: "Upload failed. Check your connection and try again." }, { status: 500 });
  }
}
