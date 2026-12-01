import type { Metadata } from "next";
import KirimTool from "@/components/KirimTool";

export const metadata: Metadata = {
  title: "Kirim Undangan — Imam & Widia",
  robots: { index: false, follow: false },
};

export default function Kirim() {
  return <KirimTool />;
}
