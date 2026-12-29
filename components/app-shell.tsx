"use client";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Ellipsis,
  HandCoins,
  Home,
  LogOut,
  PieChart,
  Plus,
  Repeat,
  Tag,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOutUser } from "@/app/actions/auth";
import type { TransactionFormOptions } from "@/lib/transactions";
import { TransactionFormModal } from "@/components/transaction-form-modal";

export interface AppUser {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

interface AppShellProps {
  user: AppUser;
  pageTitle?: string;
  periodLabel?: string;
  formOptions?: TransactionFormOptions;
  children: ReactNode;
}

const ROUTE_TITLES: Record<string, string> = {
  "/": "Beranda",
  "/riwayat": "Riwayat",
  "/dompet": "Dompet",
  "/kategori": "Kategori",
  "/anggaran": "Anggaran",
  "/utang-piutang": "Utang & Piutang",
  "/berulang": "Berulang",
  "/laporan": "Laporan",
};

const DESKTOP_NAV = [
  { href: "/", label: "Beranda", icon: Home, ready: true },
  { href: "/riwayat", label: "Riwayat", icon: ArrowLeftRight, ready: true },
  { href: "/dompet", label: "Dompet", icon: Wallet, ready: true },
  { href: "/kategori", label: "Kategori", icon: Tag, ready: true },
  { href: "/anggaran", label: "Anggaran", icon: PieChart, ready: true },
  { href: "/utang-piutang", label: "Utang & Piutang", icon: HandCoins, ready: true },
  { href: "/berulang", label: "Berulang", icon: Repeat, ready: true },
  { href: "/laporan", label: "Laporan", icon: BarChart3, ready: true },
] as const;

const MOBILE_MORE_NAV = [
  { href: "/kategori", label: "Kategori", icon: Tag, ready: true },
  { href: "/anggaran", label: "Anggaran", icon: PieChart, ready: true },
  { href: "/utang-piutang", label: "Utang & Piutang", icon: HandCoins, ready: true },
  { href: "/berulang", label: "Berulang", icon: Repeat, ready: true },
  { href: "/laporan", label: "Laporan", icon: BarChart3, ready: true },
] as const;

function getInitials(name: string | null, email: string | null): string {
  const source = name?.trim() || email?.trim() || "U";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function UserAvatar({ user }: { user: AppUser }) {
  if (user.image) {
    return (
      <Image
        src={user.image}
        alt={user.name ?? "Foto profil"}
        width={28}
        height={28}
        className="size-7 shrink-0 rounded-full border border-slate-200 object-cover"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 font-mono text-[11px] font-medium text-slate-700"
    >
      {getInitials(user.name, user.email)}
    </span>
  );
}

export function AppShell({
  user,
  pageTitle,
  periodLabel,
  formOptions,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const resolvedTitle = pageTitle ?? ROUTE_TITLES[pathname] ?? "ARUS";
  const [moreOpen, setMoreOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [quickTxOpen, setQuickTxOpen] = useState(false);
  const [isSigningOut, startSignOut] = useTransition();

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSigningOut) {
        setLogoutConfirmOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [logoutConfirmOpen, isSigningOut]);

  function openLogoutConfirm() {
    setMoreOpen(false);
    setLogoutConfirmOpen(true);
  }

  function handleConfirmSignOut() {
    startSignOut(async () => {
      await signOutUser();
    });
  }

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (>= md) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="space-y-4 p-4">
          <Link
            href="/"
            className="flex items-center gap-2 px-1 text-sm font-semibold tracking-[0.08em] text-slate-900"
          >
            <Image
              src="/logo-tanpa-text.png"
              alt="Logo ARUS"
              width={28}
              height={28}
              priority
              className="size-7 shrink-0 object-contain"
            />
            <span>ARUS</span>
          </Link>

          <button
            type="button"
            disabled={!formOptions}
            onClick={() => setQuickTxOpen(true)}
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus className="size-4" strokeWidth={1.75} />
            <span>Catat transaksi</span>
          </button>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2"
        >
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            if (!item.ready) {
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  className="flex h-9 items-center justify-between rounded-md px-3 text-sm text-slate-400"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[11px] text-slate-400">Segera</span>
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-md px-3 text-sm transition-colors",
                  isActive
                    ? "bg-slate-100 font-medium text-slate-900"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon className="size-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer profil & keluar */}
        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-2.5">
            <UserAvatar user={user} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-900">
                {user.name ?? "Pengguna"}
              </p>
              {user.email ? (
                <p className="truncate text-[11px] text-slate-500">
                  {user.email}
                </p>
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={openLogoutConfirm}
            className="mt-3 flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="size-3.5" strokeWidth={1.5} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (< md) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <span className="text-base font-semibold tracking-[-0.02em] text-slate-900">
          {resolvedTitle}
        </span>
        {periodLabel ? (
          <span className="text-xs font-medium text-slate-600">
            {periodLabel}
          </span>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="md:pl-60">
        <div className="w-full px-4 pt-5 pb-28 md:px-6 md:py-8 lg:px-10 lg:py-10">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation (< md) */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          <Link
            href="/"
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-1 text-[11px]",
              pathname === "/"
                ? "font-medium text-slate-900"
                : "text-slate-500"
            )}
          >
            <Home className="size-4" strokeWidth={1.5} />
            <span>Beranda</span>
          </Link>

          <Link
            href="/riwayat"
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-1 text-[11px]",
              pathname === "/riwayat"
                ? "font-medium text-slate-900"
                : "text-slate-500"
            )}
          >
            <ArrowLeftRight className="size-4" strokeWidth={1.5} />
            <span>Riwayat</span>
          </Link>

          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={!formOptions}
              onClick={() => setQuickTxOpen(true)}
              aria-label="Catat transaksi"
              className="flex size-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Plus className="size-5" strokeWidth={1.75} />
            </button>
          </div>

          <Link
            href="/dompet"
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-1 text-[11px]",
              pathname === "/dompet"
                ? "font-medium text-slate-900"
                : "text-slate-500"
            )}
          >
            <Wallet className="size-4" strokeWidth={1.5} />
            <span>Dompet</span>
          </Link>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 text-[11px]",
              moreOpen ? "font-medium text-slate-900" : "text-slate-500"
            )}
          >
            <Ellipsis className="size-4" strokeWidth={1.5} />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Bottom Sheet */}
      <div
        aria-hidden={!moreOpen}
        className={cn(
          "fixed inset-0 z-40 transition-opacity duration-200 ease-out md:hidden",
          moreOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => setMoreOpen(false)}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="dialog"
          aria-modal={moreOpen}
          aria-label="Menu lainnya"
          className={cn(
            "fixed inset-x-0 bottom-0 rounded-t-xl border-t border-slate-200 bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out",
            moreOpen ? "translate-y-0" : "translate-y-full"
          )}
        >
          <div className="flex items-center justify-between pb-4">
            <span className="text-sm font-semibold text-slate-900">
              Lainnya
            </span>
            <button
              type="button"
              tabIndex={moreOpen ? 0 : -1}
              onClick={() => setMoreOpen(false)}
              aria-label="Tutup menu"
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {MOBILE_MORE_NAV.map((item) => {
              const Icon = item.icon;
              if (item.ready) {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    tabIndex={moreOpen ? 0 : -1}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex min-h-12 items-center gap-3 text-sm transition-colors",
                      isActive
                        ? "font-medium text-slate-900"
                        : "text-slate-700 hover:text-slate-900"
                    )}
                  >
                    <Icon className="size-4" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  className="flex min-h-12 items-center justify-between text-sm text-slate-400"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="size-4" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </span>
                  <span className="text-xs text-slate-400">Segera</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 pt-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar user={user} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-900">
                  {user.name ?? "Pengguna"}
                </p>
                {user.email ? (
                  <p className="truncate text-[11px] text-slate-500">
                    {user.email}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="button"
              tabIndex={moreOpen ? 0 : -1}
              onClick={openLogoutConfirm}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            >
              <LogOut className="size-3.5" strokeWidth={1.5} />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dialog Konfirmasi Keluar */}
      <div
        aria-hidden={!logoutConfirmOpen}
        className={cn(
          "fixed inset-0 z-50 flex items-center justify-center px-4 transition-opacity duration-150 ease-out",
          logoutConfirmOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
      >
        <div
          aria-hidden="true"
          onClick={() => {
            if (!isSigningOut) setLogoutConfirmOpen(false);
          }}
          className="fixed inset-0 bg-slate-900/20"
        />
        <div
          role="alertdialog"
          aria-modal={logoutConfirmOpen}
          aria-labelledby="logout-dialog-title"
          aria-describedby="logout-dialog-description"
          className={cn(
            "relative z-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 transition-transform duration-150 ease-out",
            logoutConfirmOpen ? "scale-100" : "scale-[0.98]"
          )}
        >
          <h2
            id="logout-dialog-title"
            className="text-base font-semibold tracking-[-0.01em] text-slate-900"
          >
            Keluar dari akun?
          </h2>
          <p
            id="logout-dialog-description"
            className="mt-2 text-sm leading-relaxed text-slate-600"
          >
            Sesi Anda di perangkat ini akan diakhiri. Anda dapat masuk kembali
            kapan saja menggunakan akun Google Anda.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2">
            <button
              type="button"
              tabIndex={logoutConfirmOpen ? 0 : -1}
              disabled={isSigningOut}
              onClick={() => setLogoutConfirmOpen(false)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              tabIndex={logoutConfirmOpen ? 0 : -1}
              disabled={isSigningOut}
              onClick={handleConfirmSignOut}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSigningOut ? "Keluar..." : "Ya, keluar"}
            </button>
          </div>
        </div>
      </div>
      {/* Modal Catat Transaksi Cepat */}
      {formOptions ? (
        <TransactionFormModal
          open={quickTxOpen}
          onClose={() => setQuickTxOpen(false)}
          options={formOptions}
        />
      ) : null}
    </div>
  );
}
