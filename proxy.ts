import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

export const proxy = auth;

export const config = {
  matcher: [
    /*
     * Proteksi seluruh route kecuali:
     * - api/auth (endpoint OAuth)
     * - _next/static & _next/image
     * - favicon.ico, manifest, dan file statis publik
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
