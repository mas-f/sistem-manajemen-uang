import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getReportData } from "@/lib/reports";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Sanitasi sel CSV untuk mencegah CSV Formula Injection saat dibuka di Excel/Sheets.
 */
function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  if (typeof value === "string" && FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

const TYPE_LABEL = {
  INCOME: "Masuk",
  EXPENSE: "Keluar",
  TRANSFER: "Transfer",
} as const;

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const sp = request.nextUrl.searchParams;
  const report = await getReportData(session.user.id, {
    preset: sp.get("preset") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    walletId: sp.get("wallet") ?? undefined,
  });

  const headers = [
    "Tanggal",
    "Tipe",
    "Kategori",
    "Dompet",
    "Dompet Tujuan",
    "Nominal (IDR)",
    "Biaya Admin (IDR)",
    "Catatan",
    "Status Statistik",
  ];

  const rows = report.transactions.map((tx) =>
    [
      escapeCsvCell(tx.dateKey),
      escapeCsvCell(TYPE_LABEL[tx.type]),
      escapeCsvCell(tx.categoryName),
      escapeCsvCell(tx.walletName),
      escapeCsvCell(tx.destinationWalletName ?? ""),
      tx.amount,
      tx.adminFee,
      escapeCsvCell(tx.note ?? ""),
      escapeCsvCell(tx.excludeFromStats ? "Mutasi Utang/Piutang" : "Normal"),
    ].join(",")
  );

  // Prefix UTF-8 BOM agar Excel membaca karakter Indonesia dengan rapi
  const csvContent = `\uFEFF${[headers.join(","), ...rows].join("\r\n")}`;
  const filename = `arus-laporan-${report.fromKey}-sd-${report.toKey}.csv`;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
