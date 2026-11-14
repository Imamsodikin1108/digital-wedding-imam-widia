/*
 * Ornamen statis untuk versi cetak (/cetak). Padanan komponen di Invitation.tsx dan Ornaments.tsx,
 * tetapi tanpa animasi: kertas tidak bisa bergerak, dan framer-motion memulai garisnya dari kondisi kosong.
 * Gaya (.oval, .oval-*, .divider) ada di app/cetak/page.tsx.
 */

const diamond = (x: number, y: number, rx: number, ry: number) => `M${x} ${y - ry} L${x + rx} ${y} L${x} ${y + ry} L${x - rx} ${y}Z`;

const ZOOM = 1.45; // foto diperbesar sebesar ini di dalam bingkai (foto sumber 700 px → ±290 dpi di kertas)
const FACE_AT = { x: 0.5, y: 0.36 }; // letak pusat wajah di dalam bingkai (0–1); sedikit di atas tengah karena oval menyempit ke atas
const clamp = (v: number) => Math.min(0, Math.max(-(ZOOM - 1) * 100, v)); // jangan sampai tepi foto terlihat

/** Foto berbingkai oval berhias, sama seperti OvalFrame di versi digital: cincin titik-titik emas, cincin tipis, belah ketupat. */
export function OvalPortrait({ src, alt, face = { x: 0.5, y: 0.3 } }: { src: string; alt: string; face?: { x: number; y: number } }) {
  const imgStyle = {
    width: `${ZOOM * 100}%`,
    height: `${ZOOM * 100}%`,
    left: `${clamp(-(face.x * ZOOM - FACE_AT.x) * 100)}%`,
    top: `${clamp(-(face.y * ZOOM - FACE_AT.y) * 100)}%`,
  };
  return (
    <div className="oval">
      <div className="oval-glow" />
      <svg viewBox="0 0 280 360" className="oval-ring" fill="none" aria-hidden>
        <ellipse cx="140" cy="180" rx="136" ry="176" stroke="currentColor" strokeWidth="1.6" strokeDasharray="1 9" strokeLinecap="round" />
        <ellipse cx="140" cy="180" rx="126" ry="166" stroke="currentColor" strokeOpacity=".35" strokeWidth="1" />
        {/* Dua belah ketupat kecil yang di versi digital mengorbit; di kertas diam di dua titik cincin */}
        {[
          [268, 120],
          [12, 240],
        ].map(([x, y]) => (
          <path key={`${x}-${y}`} d={diamond(x, y, 5, 7)} fill="currentColor" />
        ))}
        {[
          [140, 4],
          [140, 356],
        ].map(([x, y]) => (
          <path key={y} d={diamond(x, y, 7, 9)} fill="currentColor" />
        ))}
      </svg>
      <div className="oval-photo">
        <div className="oval-clip">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} style={imgStyle} />
        </div>
      </div>
    </div>
  );
}

/** Garis berhias dengan belah ketupat di tengah (padanan Divider di Ornaments.tsx, tanpa animasi). */
export function PrintDivider({ className = "" }: { className?: string }) {
  return (
    <svg className={`divider ${className}`} viewBox="0 0 240 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M0 12 H96" />
      <path d="M144 12 H240" />
      <path d="M120 3 L129 12 L120 21 L111 12Z" />
      <path d="M120 8 L124 12 L120 16 L116 12Z" fill="currentColor" />
      <circle cx="102" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="138" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
