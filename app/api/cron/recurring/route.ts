import { NextRequest, NextResponse } from "next/server";
import { syncDueRecurringRules } from "@/lib/recurring";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { ok: false, error: "Tidak diizinkan." },
      { status: 401 }
    );
  }

  try {
    const result = await syncDueRecurringRules();
    return NextResponse.json({
      ok: true,
      processedRules: result.processedRules,
      createdTransactions: result.createdTransactions,
    });
  } catch (error) {
    console.error("Cron transaksi berulang gagal:", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menjalankan sinkronisasi." },
      { status: 500 }
    );
  }
}
