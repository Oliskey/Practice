import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const cookieName = "oliskey_academy_session";
function secret() { const value = process.env.AUTH_SECRET; if (!value || value.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters."); return new TextEncoder().encode(value); }
export type UserSession = { id: string; name: string; email: string; role: "STUDENT" | "TEACHER"; className: string | null; classCodeId?: string | null };
export async function createSession(user: UserSession) {
  const token = await new SignJWT(user).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret());
  const jar = await cookies(); jar.set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
}
export async function getSession(): Promise<UserSession | null> {
  const jar = await cookies(); const token = jar.get(cookieName)?.value; if (!token) return null;
  try { const { payload } = await jwtVerify(token, secret()); const id = String(payload.id || ""); if (!id) return null; const user = await db.user.findUnique({ where: { id }, select: { id:true,name:true,email:true,role:true,className:true,classCodeId:true } }); return user as UserSession | null; } catch { return null; }
}
export async function clearSession() { const jar = await cookies(); jar.delete(cookieName); }
