import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { rubric } from "@/lib/course";

export async function PATCH(req: Request) {
  const teacher = await getSession();
  if (!teacher || teacher.role !== "TEACHER") return NextResponse.json({ error: "Teacher access only." }, { status: 403 });
  try {
    const body = await req.json();
    const id = String(body.id || "");
    const target = await db.submission.findUnique({
      where: { id },
      select: { id: true, user: { select: { classCodeId: true } } }
    });
    if (!target?.user.classCodeId) return NextResponse.json({ error: "This student is not in one of your active classes." }, { status: 404 });
    const membership = await db.classCode.findFirst({
      where: { id: target.user.classCodeId, teacherId: teacher.id, active: true },
      select: { id: true }
    });
    if (!membership) return NextResponse.json({ error: "You can only review work from students in your active classes." }, { status: 403 });

    const scores = body.rubric || {};
    const total = rubric.reduce((sum, item) => sum + Math.max(0, Math.min(item.max, Number(scores[item.key] || 0))), 0);
    const status = body.status === "APPROVED" && total >= 75 ? "APPROVED" : "NEEDS_CORRECTION";
    const row = await db.submission.update({
      where: { id },
      data: {
        status, score: total, rubric: scores,
        feedback: String(body.feedback || "").slice(0, 2000),
        correction: status === "NEEDS_CORRECTION" ? String(body.correction || "Please make the changes in the feedback and submit again.").slice(0, 1200) : null,
        reviewedBy: teacher.id, reviewedAt: new Date()
      }
    });
    return NextResponse.json({ submission: row });
  } catch {
    return NextResponse.json({ error: "Could not save the marking." }, { status: 400 });
  }
}
