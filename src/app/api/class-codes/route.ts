import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  if (user.role === "TEACHER") {
    const codes = await db.classCode.findMany({
      where: { teacherId: user.id },
      select: { id: true, code: true, className: true, active: true, createdAt: true },
      orderBy: { createdAt: "desc" }
    });
    return NextResponse.json({ codes });
  }

  const codes = await db.classCode.findMany({
    where: { active: true, teacherId: { not: null } },
    select: {
      id: true, code: true, className: true, active: true,
      teacher: { select: { name: true } }
    },
    orderBy: { createdAt: "desc" }
  });
  const myClass = user.classCodeId
    ? await db.classCode.findFirst({
        where: { id: user.classCodeId, active: true },
        select: { id: true, code: true, className: true, teacher: { select: { name: true } } }
      })
    : null;
  return NextResponse.json({ codes, myClass });
}

export async function POST(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "TEACHER") return NextResponse.json({ error: "Teacher access only." }, { status: 403 });
  try {
    const body = await req.json();
    const className = String(body.className || "").trim();
    if (className.length < 2) return NextResponse.json({ error: "Enter a class name." }, { status: 400 });
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const row = await db.classCode.create({
      data: { code, className, active: false, teacherId: user.id },
      select: { id: true, code: true, className: true, active: true, createdAt: true }
    });
    return NextResponse.json({ code: row });
  } catch {
    return NextResponse.json({ error: "Could not create the class code." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSession();
  if (!user || user.role !== "TEACHER") return NextResponse.json({ error: "Teacher access only." }, { status: 403 });
  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id || typeof body.active !== "boolean") return NextResponse.json({ error: "Choose a class code and its active status." }, { status: 400 });
    const result = await db.classCode.updateMany({
      where: { id, teacherId: user.id },
      data: { active: body.active }
    });
    if (!result.count) return NextResponse.json({ error: "That class code does not belong to your account." }, { status: 404 });
    const code = await db.classCode.findUnique({
      where: { id },
      select: { id: true, code: true, className: true, active: true }
    });
    return NextResponse.json({ code });
  } catch {
    return NextResponse.json({ error: "Could not update that class code." }, { status: 500 });
  }
}
