import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { auth } from "@/auth";
import {
  deleteReceiptBlobSafely,
  isOwnedReceiptBlobUrl,
  MAX_RECEIPT_SIZE_BYTES,
} from "@/lib/blob";

const BLOCKED_IMAGE_TYPES = new Set(["image/svg+xml"]);

function resolveImageExtension(file: File): string {
  const mime = file.type.toLowerCase();
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/avif") return "avif";
  if (mime === "image/heic") return "heic";
  if (mime === "image/heif") return "heif";

  const extFromName = file.name.split(".").pop()?.toLowerCase();
  if (extFromName && /^[a-z0-9]{2,5}$/.test(extFromName)) {
    return extFromName;
  }
  return "jpg";
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { ok: false, error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Konfigurasi Vercel Blob (BLOB_READ_WRITE_TOKEN) belum diatur di environment.",
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { ok: false, error: "File gambar kosong." },
        { status: 400 }
      );
    }

    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Ukuran gambar maksimal 1 MB." },
        { status: 400 }
      );
    }

    const mimeType = file.type.toLowerCase();
    if (!mimeType.startsWith("image/") || BLOCKED_IMAGE_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Hanya file gambar (JPG, PNG, WebP, GIF, dll.) yang diizinkan.",
        },
        { status: 400 }
      );
    }

    const ext = resolveImageExtension(file);
    const pathname = `receipts/${session.user.id}/${crypto.randomUUID()}.${ext}`;

    const blob = await put(pathname, file, {
      access: "private",
      contentType: mimeType,
      addRandomSuffix: false,
    });

    return NextResponse.json({
      ok: true,
      url: blob.url,
    });
  } catch (error) {
    console.error("Gagal mengunggah bukti transaksi:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "Gagal mengunggah gambar. Silakan coba beberapa saat lagi.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { ok: false, error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as { url?: string };
    const url = typeof body?.url === "string" ? body.url : "";

    if (!url || !isOwnedReceiptBlobUrl(url, session.user.id)) {
      return NextResponse.json(
        { ok: false, error: "URL bukti transaksi tidak valid." },
        { status: 400 }
      );
    }

    await deleteReceiptBlobSafely(url, session.user.id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Permintaan tidak valid." },
      { status: 400 }
    );
  }
}
