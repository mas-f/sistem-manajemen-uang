import { NextRequest, NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { auth } from "@/auth";
import { isOwnedReceiptBlobUrl } from "@/lib/blob";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const url = request.nextUrl.searchParams.get("url");
  if (!url || !isOwnedReceiptBlobUrl(url, session.user.id)) {
    return NextResponse.json(
      { error: "Akses ditolak." },
      { status: 403 }
    );
  }

  try {
    const result = await get(url, { access: "private" });

    if (!result || result.statusCode !== 200 || !result.stream) {
      return NextResponse.json(
        { error: "Bukti transaksi tidak ditemukan." },
        { status: 404 }
      );
    }

    return new NextResponse(result.stream, {
      status: 200,
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Gagal mengambil bukti transaksi privat:", error);
    return NextResponse.json(
      { error: "Gagal memuat gambar bukti transaksi." },
      { status: 500 }
    );
  }
}
