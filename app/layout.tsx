import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond, Playfair_Display, Pinyon_Script } from "next/font/google";
import "./globals.css";

const body = Cormorant_Garamond({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const display = Playfair_Display({
  variable: "--font-display",
  subsets: ["latin"],
});

const label = Cinzel({
  variable: "--font-label",
  subsets: ["latin"],
});

const script = Pinyon_Script({
  variable: "--font-script",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Undangan Pernikahan Imam & Widia",
  description:
    "Sampurasun! Dengan penuh syukur kami mengundang Anda di hari bahagia pernikahan Imam & Widia.",
  openGraph: {
    title: "Pernikahan Imam & Widia",
    description: "Kami mengundang Anda untuk hadir dan memberikan doa restu.",
    type: "website",
    locale: "id_ID",
  },
};

export const viewport: Viewport = {
  themeColor: "#f3e7cf",
};

// Selalu mode terang (tidak ada tombol ganti tema); dipasang sebelum paint agar tidak berkedip.
const themeScript = `document.documentElement.dataset.theme="light"`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      data-theme="light"
      suppressHydrationWarning
      className={`${body.variable} ${display.variable} ${script.variable} ${label.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
