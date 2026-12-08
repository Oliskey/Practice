import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { token, password } = await req.json();
    const expected = process.env.OWNER_PASSWORD_RESET_TOKEN || "";
    const ownerEmail = String(process.env.ACADEMY_OWNER_EMAIL || "").trim().toLowerCase();
    if (!expected || typeof token !== "string" || token.length !== expected.length || token !== expected) {
      return NextResponse.json({ error: "This password reset link is invalid or expired." }, { status: 403 });
    }
    if (typeof password !== "string" || password.length < 12) {
      return NextResponse.json({ error: "Choose a password with at least 12 characters." }, { status: 400 });
    }
    const user = await db.user.findUnique({ where: { email: ownerEmail } });
    if (!user || user.role !== "TEACHER") {
      return NextResponse.json({ error: "The academy owner account was not found." }, { status: 404 });
    }
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Password reset failed. Please try again." }, { status: 500 });
  }
}
