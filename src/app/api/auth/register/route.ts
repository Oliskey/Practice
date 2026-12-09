import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";

function matchesTeacherCode(supplied: string, expected: string) {
  if (!supplied || !expected) return false;
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  return suppliedBuffer.length === expectedBuffer.length && timingSafeEqual(suppliedBuffer, expectedBuffer);
}

export async function POST(req: Request) {
  let stage = "request";
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const role = body?.role === "TEACHER" ? "TEACHER" : body?.role === "STUDENT" ? "STUDENT" : "";

    if (!role) {
      return NextResponse.json({ error: "Choose Student or Teacher." }, { status: 400 });
    }
    if (name.length < 2 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || password.length < 8) {
      return NextResponse.json({ error: "Enter your name, a valid email and a password with at least 8 characters." }, { status: 400 });
    }

    if (role === "TEACHER") {
      const expectedCode = process.env.TEACHER_SETUP_CODE || "";
      const suppliedCode = String(body?.setupCode || "").trim();
      if (!matchesTeacherCode(suppliedCode, expectedCode)) {
        return NextResponse.json({ error: "The teacher access code is not correct. Ask the academy owner for the private code." }, { status: 403 });
      }
    }

    stage = "checking existing account";
    if (await db.user.findUnique({ where: { email } })) {
      return NextResponse.json({ error: "This email is already registered. Please sign in instead." }, { status: 409 });
    }

    let className: string | null = null;
    if (role === "STUDENT") {
      const classCode = String(body?.classCode || "").trim().toUpperCase();
      if (classCode) {
        stage = "checking class code";
        const code = await db.classCode.findUnique({ where: { code: classCode } });
        if (!code || !code.active) {
          return NextResponse.json({ error: "That class code is not active. Leave it blank or ask your teacher for the correct code." }, { status: 400 });
        }
        className = code.className;
      }
    }

    stage = "creating account";
    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        role,
        className
      },
      select: { id: true, name: true, email: true, role: true, className: true }
    });

    stage = "creating session";
    await createSession(user);
    return NextResponse.json({ user });
  } catch (error) {
    console.error(`[auth-register] Failed during ${stage}:`, error instanceof Error ? error.message : String(error));
    return NextResponse.json({ error: "We could not create your account. Please try again. If the problem continues, contact the academy." }, { status: 500 });
  }
}
