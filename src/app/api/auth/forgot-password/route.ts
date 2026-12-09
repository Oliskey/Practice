import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    if (typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    // Always return the same response so people cannot check which emails have accounts.
    if (!user) return NextResponse.json({ ok: true });

    const gmailUser = process.env.GMAIL_USER;
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://academy.oliskey.com";
    const secret = process.env.AUTH_SECRET;

    if (!gmailUser || !gmailAppPassword || !secret || secret.length < 32) {
      return NextResponse.json(
        { error: "Password recovery email is not configured yet. Please contact the academy owner." },
        { status: 503 }
      );
    }

    const token = await new SignJWT({ purpose: "password-reset" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(new TextEncoder().encode(secret));

    const link = appUrl.replace(/\/$/, "") + "/reset-password?token=" + encodeURIComponent(token);
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailAppPassword }
    });

    await transporter.sendMail({
      from: { name: "OLISKEY Canva Academy", address: gmailUser },
      to: user.email,
      subject: "Reset your OLISKEY Canva Academy password",
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#172033"><h2>Reset your password</h2><p>We received a request to reset your OLISKEY Canva Academy password.</p><p><a href="${link}" style="display:inline-block;padding:13px 20px;background:#155eef;color:white;text-decoration:none;border-radius:8px">Set a new password</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p></div>`
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not process your request. Please try again." }, { status: 500 });
  }
}
