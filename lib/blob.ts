import { del } from "@vercel/blob";

export const MAX_RECEIPT_SIZE_BYTES = 1 * 1024 * 1024; // 1 MB

/**
 * Memastikan URL bukti transaksi adalah URL Vercel Blob (private/public) milik user terkait.
 */
export function isOwnedReceiptBlobUrl(url: string, userId: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (!parsed.hostname.endsWith(".blob.vercel-storage.com")) {
      return false;
    }
    return parsed.pathname.includes(`/receipts/${userId}/`);
  } catch {
    return false;
  }
}

/**
 * Menghapus file bukti transaksi dari Vercel Blob secara aman (tidak melempar error fatal).
 */
export async function deleteReceiptBlobSafely(
  url: string | null | undefined,
  userId: string
): Promise<void> {
  if (!url || !process.env.BLOB_READ_WRITE_TOKEN) return;
  if (!isOwnedReceiptBlobUrl(url, userId)) return;

  try {
    await del(url);
  } catch (error) {
    console.error("Gagal menghapus file bukti transaksi di Vercel Blob:", error);
  }
}
