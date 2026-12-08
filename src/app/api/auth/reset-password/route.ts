import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { token, password } = await req.json();
    const secret = process.env.AUTH_SECRET || "";
    if (!secret || secret.length < 32 || typeof token !== "string") {
      return NextResponse.json({ error: "This password reset link is invalid or expired. Request a new one." }, { status: 400 });
    }
    if (typeof password !== "string" || password.length < 12) {
      return NextResponse.json({ error: "Choose a password with at least 12 characters." }, { status: 400 });
    }
    let userId = "";
    try {
      const verified = await jwtVerify(token, new TextEncoder().encode(secret));
      if (verified.payload.purpose !== "password-reset" || typeof verified.payload.sub !== "string") throw new Error("Invalid token");
      userId = verified.payload.sub;
    } catch {
      return NextResponse.json({ error: "This password reset link has expired or is invalid. Request a new one." }, { status: 403 });
    }
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) return NextResponse.json({ error: "This account could not be found." }, { status: 404 });
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Password reset failed. Please try again." }, { status: 500 });
  }
}