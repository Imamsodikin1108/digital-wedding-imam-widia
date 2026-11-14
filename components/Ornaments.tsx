"use client";

import { useId } from "react";
import { motion } from "framer-motion";

/** Pita belah ketupat ala tepi kain songket (tinggi tetap, berulang ke samping). */
export function SongketBand({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  const id = useId();
  return (
    <svg
      className={`h-9 w-full ${className}`}
      style={{
        ...(flip ? { transform: "scaleY(-1)" } : null),
        // Ujung kiri-kanan memudar agar menyatu dengan latar.
        maskImage: "linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)",
      }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden
    >
      <defs>
        {/* Motif tumpal (pucuk rebung) berselang belah ketupat, khas tepi kain songket. */}
        <pattern id={id} width="32" height="36" patternUnits="userSpaceOnUse">
          <path d="M3 4L16 25L29 4Z" fill="currentColor" fillOpacity=".14" />
          <path d="M9 4L16 15L23 4" />
          <circle cx="16" cy="29" r="1.4" fill="currentColor" stroke="none" />
          <path d="M-4 13L0 9L4 13L0 17ZM28 13L32 9L36 13L32 17Z" strokeWidth=".8" />
        </pattern>
      </defs>
      <rect width="100%" height="36" fill={`url(#${id})`} stroke="none" />
      <path d="M0 .5H4000M0 4.5H4000" />
      <path d="M0 31.5H4000" strokeWidth=".6" strokeOpacity=".7" />
      <path d="M0 35.5H4000" />
    </svg>
  );
}

/** Garis berhias dengan belah ketupat di tengah: pemisah judul. */
export function Divider() {
  return (
    <div className="flex items-center justify-center text-accent" aria-hidden>
      <svg width="240" height="24" viewBox="0 0 240 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M0 12 H96"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
        />
        <motion.path
          d="M144 12 H240"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
        />
        <path d="M120 3 L129 12 L120 21 L111 12Z" />
        <motion.path
          d="M120 8 L124 12 L120 16 L116 12Z"
          fill="currentColor"
          animate={{ scale: [1, 1.5, 1] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "120px 12px" }}
        />
        <circle cx="102" cy="12" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="138" cy="12" r="1.6" fill="currentColor" stroke="none" />
      </svg>
    </div>
  );
}

/** Serpihan emas yang jatuh pelan. */
export function Petals({ count = 14 }: { count?: number }) {
  const items = Array.from({ length: count }, (_, i) => ({
    left: (i * 73) % 100,
    delay: (i * 1.3) % 9,
    duration: 11 + ((i * 7) % 9),
    size: 8 + ((i * 5) % 10),
    drift: ((i % 2 ? 1 : -1) * (20 + ((i * 11) % 40))),
  }));
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {items.map((p, i) => (
        <motion.span
          key={i}
          className="absolute -top-6 block rounded-[100%_0_100%_0] petal"
          style={{ left: `${p.left}%`, width: p.size, height: p.size * 1.3, opacity: 0.7 }}
          animate={{ y: ["0vh", "110vh"], x: [0, p.drift, -p.drift / 2], rotate: [0, 200, 400] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: "linear" }}
        />
      ))}
    </div>
  );
}

/** Bros emas berumbai (seperti di busana mempelai) sebagai hiasan. */
export function Brooch({ className = "" }: { className?: string }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  const tassels = [
    { x: 38, y2: 138 },
    { x: 49, y2: 150 },
    { x: 60, y2: 158 },
    { x: 71, y2: 150 },
    { x: 82, y2: 138 },
  ];
  return (
    <svg viewBox="0 0 120 170" className={className} fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
      <g transform="translate(60 60)">
        <circle r="44" />
        <circle r="38" strokeDasharray="1.5 4" strokeLinecap="round" />
        {petals.map((a) => (
          <ellipse key={a} cx="0" cy="-25" rx="6.5" ry="15" transform={`rotate(${a})`} />
        ))}
        <circle r="13" />
        <path d="M0 -9 L9 0 L0 9 L-9 0Z" />
        <circle r="2.5" fill="currentColor" stroke="none" />
      </g>
      {tassels.map((t) => (
        <g key={t.x}>
          <path d={`M${t.x} 106 V${t.y2 - 4}`} />
          <circle cx={t.x} cy={t.y2} r="3" fill="currentColor" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

/** Bola cahaya emas yang melayang pelan: memberi kedalaman pada latar. */
export function Glow() {
  const orbs = [
    { c: "rgba(212,162,76,0.3)", s: 340, x: ["-10%", "10%", "-10%"], y: ["-5%", "15%", "-5%"], d: 18, pos: "left-[-15%] top-[5%]" },
    { c: "rgba(140,90,40,0.38)", s: 380, x: ["8%", "-12%", "8%"], y: ["0%", "-12%", "0%"], d: 22, pos: "right-[-20%] top-[30%]" },
    { c: "rgba(236,208,138,0.2)", s: 300, x: ["-6%", "12%", "-6%"], y: ["6%", "-8%", "6%"], d: 26, pos: "left-[10%] bottom-[-10%]" },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {orbs.map((o, i) => (
        <motion.div
          key={i}
          className={`absolute rounded-full will-change-transform ${o.pos}`}
          style={{ width: o.s * 1.5, height: o.s * 1.5, background: `radial-gradient(circle, ${o.c}, transparent 68%)` }}
          animate={{ x: o.x, y: o.y }}
          transition={{ duration: o.d, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
