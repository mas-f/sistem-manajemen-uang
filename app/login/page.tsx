import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { signInWithGoogle } from "@/app/actions/auth";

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

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4 shrink-0"
      fill="none"
    >
      <path
        d="M21.805 12.23c0-.72-.065-1.41-.185-2.07H12v3.92h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.045-4.4 3.045-7.49Z"
        fill="currentColor"
        fillOpacity="0.92"
      />
      <path
        d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
        fill="currentColor"
        fillOpacity="0.78"
      />
      <path
        d="M6.28 13.73A5.99 5.99 0 0 1 5.96 12c0-.6.11-1.18.32-1.73V7.63H2.87A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.37l3.21-2.64Z"
        fill="currentColor"
        fillOpacity="0.64"
      />
      <path
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2A10 10 0 0 0 2.87 7.63l3.41 2.64c.81-2.41 3.06-4.21 5.72-4.21Z"
        fill="currentColor"
        fillOpacity="0.86"
      />
    </svg>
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
            <form action={signInWithGoogle}>
              <button
                type="submit"
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                <GoogleMark />
                <span>Lanjutkan dengan Google</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
