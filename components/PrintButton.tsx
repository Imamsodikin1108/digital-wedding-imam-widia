"use client";

export default function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="rounded-full border border-[#8a5a14] px-6 py-2.5 text-sm font-medium text-[#8a5a14] transition hover:bg-[#8a5a14] hover:text-[#f3e7cf]"
    >
      Cetak / Simpan PDF
    </button>
  );
}
