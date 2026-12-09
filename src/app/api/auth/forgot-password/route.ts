import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let stage = "request";
  try {
    const body = await req.json();
    const email = body?.email;
    if (typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    stage = "database lookup";
    const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    // Always return the same response so people cannot check which emails have accounts.
    if (!user) return NextResponse.json({ ok: true });

    stage = "configuration check";
    const gmailUser = process.env.GMAIL_USER;
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://academy.oliskey.com";
    const secret = process.env.AUTH_SECRET;

    if (!gmailUser || !gmailAppPassword || !secret || secret.length < 32) {
      console.error("[password-reset] Missing required Gmail or auth configuration.");
      return NextResponse.json(
        { error: "Password recovery email is not configured yet. Please contact the academy owner." },
        { status: 503 }
      );
    }

    stage = "reset token creation";
    const token = await new SignJWT({ purpose: "password-reset" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(new TextEncoder().encode(secret));

    const link = appUrl.replace(/\/$/, "") + "/reset-password?token=" + encodeURIComponent(token);
    stage = "Gmail SMTP send";
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: gmailUser, pass: gmailAppPassword },
      connectionTimeout: 15000,
      greetingTimeout: 10000,
      socketTimeout: 20000
    });

    await transporter.sendMail({
      from: { name: "OLISKEY Canva Academy", address: gmailUser },
      to: user.email,
      subject: "Reset your OLISKEY Canva Academy password",
      text: `We received a request to reset your OLISKEY Canva Academy password. Open this link to set a new password: ${link}. This link expires in 30 minutes. If you did not request this, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#172033"><h2>Reset your password</h2><p>We received a request to reset your OLISKEY Canva Academy password.</p><p><a href="${link}" style="display:inline-block;padding:13px 20px;background:#155eef;color:white;text-decoration:none;border-radius:8px">Set a new password</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p></div>`
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[password-reset] Failed during ${stage}:`, detail);
    return NextResponse.json(
      { error: "We could not send your reset email. Please check the Gmail settings or try again later." },
      { status: 502 }
    );
  }
}
