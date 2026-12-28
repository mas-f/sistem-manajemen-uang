"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Printer } from "lucide-react";
import type { ReportData } from "@/lib/reports";
import { formatRupiah, formatSignedRupiah } from "@/lib/money";
import { formatJakartaDate } from "@/lib/date";

interface PrintReportViewProps {
  data: ReportData;
  userName: string;
  userEmail: string | null;
  printedAtLabel: string;
  backHref: string;
}

const TYPE_LABEL = {
  INCOME: "Masuk",
  EXPENSE: "Keluar",
  TRANSFER: "Transfer",
} as const;

export function PrintReportView({
  data,
  userName,
  userEmail,
  printedAtLabel,
  backHref,
}: PrintReportViewProps) {
  return (
    <div className="min-h-dvh bg-slate-50 print:bg-white">
      {/* Toolbar non-cetak */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            <ArrowLeft className="size-4" strokeWidth={1.5} />
            <span>Kembali ke Laporan</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:text-sm"
          >
            <Printer className="size-4" strokeWidth={1.5} />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>

      {/* Lembar A4 Monokrom */}
      <article className="mx-auto my-6 max-w-4xl rounded-lg border border-slate-200 bg-white p-6 sm:p-10 print:my-0 print:max-w-none print:rounded-none print:border-0 print:p-0">
        {/* Kop Laporan */}
        <header className="flex flex-col justify-between gap-4 border-b border-slate-300 pb-6 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Image
                src="/logo-tanpa-text.png"
                alt="ARUS"
                width={24}
                height={24}
                className="size-6 object-contain"
              />
              <span className="text-sm font-semibold tracking-[0.08em] text-slate-900">
                ARUS
              </span>
            </div>
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-slate-900">
              Laporan Arus Kas Pribadi
            </h1>
            <p className="text-xs text-slate-600">
              Periode: {data.periodLabel} · Cakupan: {data.walletLabel}
            </p>
          </div>

          <div className="text-xs text-slate-600 sm:text-right">
            <p className="font-medium text-slate-900">{userName}</p>
            {userEmail ? <p>{userEmail}</p> : null}
            <p className="mt-1 text-slate-500">Dicetak {printedAtLabel}</p>
          </div>
        </header>

        {/* Ringkasan Angka */}
        <section className="grid grid-cols-2 gap-4 border-b border-slate-200 py-5 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Total Pemasukan
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {formatRupiah(data.summary.income)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Total Pengeluaran
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {formatRupiah(data.summary.expense)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Arus Bersih
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {data.summary.net > 0
                ? `+${formatRupiah(data.summary.net)}`
                : formatRupiah(data.summary.net)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Saldo Saat Ini
            </p>
            <p className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {formatRupiah(data.summary.currentTotalBalance)}
            </p>
          </div>
        </section>

        {/* Rincian Pengeluaran per Kategori */}
        {data.expenseByCategory.length > 0 ? (
          <section className="py-6">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.04em] text-slate-700">
              Rincian Pengeluaran per Kategori
            </h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-300 text-slate-600">
                  <th className="py-2 text-left font-medium">Kategori</th>
                  <th className="py-2 text-right font-medium">Transaksi</th>
                  <th className="py-2 text-right font-medium">Porsi</th>
                  <th className="py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.expenseByCategory.map((cat) => (
                  <tr key={cat.id}>
                    <td className="py-2 text-slate-900">{cat.name}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-600">
                      {cat.count}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-600">
                      {cat.percentage}%
                    </td>
                    <td className="py-2 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatRupiah(cat.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {/* Tabel Daftar Transaksi */}
        <section className="border-t border-slate-200 pt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.04em] text-slate-700">
              Daftar Transaksi
            </h2>
            <span className="text-xs text-slate-500">
              {data.transactions.length} catatan
            </span>
          </div>

          {data.transactions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Tidak ada transaksi pada periode ini.
            </p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-300 text-slate-600">
                  <th className="py-2 pr-3 text-left font-medium">Tanggal</th>
                  <th className="py-2 pr-3 text-left font-medium">Tipe</th>
                  <th className="py-2 pr-3 text-left font-medium">
                    Kategori / Catatan
                  </th>
                  <th className="py-2 pr-3 text-left font-medium">Dompet</th>
                  <th className="py-2 text-right font-medium">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.transactions.map((tx) => (
                  <tr key={tx.id} className="break-inside-avoid">
                    <td className="whitespace-nowrap py-2 pr-3 font-mono tabular-nums text-slate-600">
                      {formatJakartaDate(tx.occurredAt)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-3 text-slate-700">
                      {TYPE_LABEL[tx.type]}
                    </td>
                    <td className="py-2 pr-3 text-slate-900">
                      <span className="font-medium">{tx.categoryName}</span>
                      {tx.note ? (
                        <span className="block text-[11px] text-slate-500">
                          {tx.note}
                        </span>
                      ) : null}
                      {tx.type === "TRANSFER" && tx.adminFee > 0 ? (
                        <span className="block text-[11px] text-slate-500">
                          Biaya admin {formatRupiah(tx.adminFee)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3 text-slate-700">
                      {tx.type === "TRANSFER"
                        ? `${tx.walletName} → ${tx.destinationWalletName ?? "Dompet"}`
                        : tx.walletName}
                    </td>
                    <td className="whitespace-nowrap py-2 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatSignedRupiah(tx.amount, tx.type)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </article>
    </div>
  );
}
