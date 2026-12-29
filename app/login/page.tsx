import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { GoogleSignInButton } from "@/components/google-sign-in-button";

export const metadata: Metadata = {
  title: "Masuk",
};

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "Akses masuk dibatalkan. Silakan coba lagi dengan akun Google Anda.",
  Configuration:
    "Konfigurasi autentikasi belum lengkap. Periksa AUTH_SECRET, AUTH_GOOGLE_ID, dan AUTH_GOOGLE_SECRET di file .env.",
  OAuthCallbackError:
    "Terjadi kendala saat menghubungkan akun Google. Pastikan Redirect URI sudah terdaftar di Google Cloud Console.",
  Default: "Gagal masuk ke akun. Silakan coba beberapa saat lagi.",
};

async function LoginErrorNotice({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  if (!params.error) return null;

  const message = ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES.Default;

  return (
    <div
      role="alert"
      className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700"
    >
      {message}
    </div>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
          <div className="space-y-6">
            {/* Wordmark */}
            <div className="space-y-2">
              <div className="flex justify-center pb-2">
                <Image
                  src="/logo-dengan-text.png"
                  alt="ARUS"
                  width={96}
                  height={96}
                  priority
                  className="size-24 object-contain"
                />
              </div>
              <h1 className="text-center text-xl font-semibold tracking-[-0.02em] text-slate-900">
                Masuk ke akun Anda
              </h1>
              <p className="text-center text-sm leading-relaxed text-slate-600">
                Catat arus kas, kelola dompet, dan pantau anggaran bulanan
                secara terpisah untuk setiap akun Google.
              </p>
            </div>

            <Suspense fallback={null}>
              <LoginErrorNotice searchParams={searchParams} />
            </Suspense>

            {/* Aksi tunggal */}
            <GoogleSignInButton />
          </div>
        </div>
      </div>
    </main>
  );
}
