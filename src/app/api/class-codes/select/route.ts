import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "STUDENT") return NextResponse.json({ error: "Student access only." }, { status: 403 });
  try {
    const body = await req.json();
    const classCodeId = String(body.classCodeId || "");
    if (!classCodeId) return NextResponse.json({ error: "Choose your class." }, { status: 400 });
    const code = await db.classCode.findFirst({
      where: { id: classCodeId, active: true, teacherId: { not: null } },
      select: { id: true, className: true, teacher: { select: { name: true } } }
    });
    if (!code) return NextResponse.json({ error: "That class is not available. Ask your teacher to activate it." }, { status: 404 });
    const updated = await db.user.update({
      where: { id: user.id },
      data: { className: code.className, classCodeId: code.id },
      select: { id: true, className: true, classCodeId: true }
    });
    return NextResponse.json({ user: updated, class: code });
  } catch {
    return NextResponse.json({ error: "Could not save your class. Please try again." }, { status: 500 });
  }
}
