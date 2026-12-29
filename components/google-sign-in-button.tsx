"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { signInWithGoogle } from "@/app/actions/auth";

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

export function GoogleSignInButton() {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (isPending) return;
    startTransition(async () => {
      await signInWithGoogle();
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      aria-busy={isPending}
      onClick={handleClick}
      className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:opacity-75"
    >
      {isPending ? (
        <Loader2 className="size-4 shrink-0 animate-spin" strokeWidth={1.75} />
      ) : (
        <GoogleMark />
      )}
      <span>
        {isPending ? "Mengarahkan ke Google..." : "Lanjutkan dengan Google"}
      </span>
    </button>
  );
}
