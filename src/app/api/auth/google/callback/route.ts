import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const redirectUri = () =>
  process.env.GOOGLE_REDIRECT_URI || "https://academy.oliskey.com/api/auth/google/callback";

function loginError(request: Request, code: string) {
  const response = NextResponse.redirect(new URL("/login?googleError=" + code, request.url));
  response.cookies.set("oliskey_google_oauth_state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}

export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return loginError(request, "not_configured");

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const savedState = jar.get("oliskey_google_oauth_state")?.value;
  if (!code || !state || !savedState || state !== savedState) return loginError(request, "state");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri(),
        grant_type: "authorization_code"
      }),
      cache: "no-store"
    });
    if (!tokenResponse.ok) return loginError(request, "exchange");
    const tokenData = await tokenResponse.json() as { id_token?: string };
    if (!tokenData.id_token) return loginError(request, "token");

    const { payload } = await jwtVerify(tokenData.id_token, googleKeys, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId
    });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    if (!email || payload.email_verified !== true || !payload.sub) return loginError(request, "unverified");

    let user = await db.user.findUnique({ where: { email } });
    if (!user) {
      user = await db.user.create({
        data: {
          name: name || email.split("@")[0],
          email,
          passwordHash: await bcrypt.hash(randomBytes(48).toString("hex"), 12),
          role: "STUDENT"
        }
      });
    }

    await createSession({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      className: user.className,
      classCodeId: user.classCodeId
    });
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies.set("oliskey_google_oauth_state", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("[google-oauth] Sign-in failed:", error instanceof Error ? error.message : String(error));
    return loginError(request, "failed");
  }
}
