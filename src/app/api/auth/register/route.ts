import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (body.role === "TEACHER") {
      return NextResponse.json({ error: "Teacher accounts can only be created by the academy owner." }, { status: 403 });
    }
    if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
      return NextResponse.json({ error: "Enter your name, a valid email and a password with at least 8 characters." }, { status: 400 });
    }
    if (await db.user.findUnique({ where: { email } })) {
      return NextResponse.json({ error: "This email is already registered." }, { status: 409 });
    }
    const code = await db.classCode.findUnique({ where: { code: String(body.classCode || "").trim().toUpperCase() } });
    if (!code || !code.active) {
      return NextResponse.json({ error: "That class code is not active. Ask your teacher for the correct code." }, { status: 400 });
    }
    const user = await db.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "STUDENT", className: code.className },
      select: { id: true, name: true, email: true, role: true, className: true }
    });
    await createSession(user);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: "Could not create the account. Please try again." }, { status: 500 });
  }
}