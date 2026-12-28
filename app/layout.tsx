import type { Metadata, Viewport } from "next";
import { Inter, IBM_Plex_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ARUS",
    template: "%s — ARUS",
  },
  description:
    "ARUS — Aplikasi pencatatan arus kas pribadi yang tenang untuk memantau dompet, transaksi, dan anggaran bulanan.",
  icons: {
    icon: "/logo-tanpa-text.png",
    apple: "/logo-tanpa-text.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${inter.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 font-sans text-slate-900">
        {children}
        <Toaster
          theme="light"
          position="top-right"
          toastOptions={{
            className:
              "!rounded-md !border !border-slate-200 !bg-white !text-slate-900 !shadow-none !font-sans !text-sm",
          }}
        />
      </body>
    </html>
  );
}
