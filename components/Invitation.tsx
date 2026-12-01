"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useScroll, useSpring, useTransform } from "framer-motion";
import { wedding } from "@/lib/data";
import { Brooch, Divider, Glow } from "./Ornaments";
import { Reveal, Section, Words, stagger } from "./Section";

const eventDate = new Date(wedding.date);
const dateFormat = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});
const dateLabel = dateFormat.format(eventDate);
// Acara tanpa tanggal sendiri mengikuti tanggal pernikahan; tanggal "YYYY-MM-DD" dibaca pukul 12.00 WIB agar tidak bergeser hari.
const eventDateLabel = (date?: string) => (date ? dateFormat.format(new Date(`${date}T12:00:00+07:00`)) : dateLabel);

/** Menaikkan volume pelan-pelan (di iOS volume tak bisa diatur lewat skrip, jadi lagu langsung berbunyi penuh). */
function fadeInVolume(a: HTMLAudioElement, to: number, ms: number) {
  a.volume = 0;
  const t0 = Date.now();
  const id = window.setInterval(() => {
    const k = Math.min(1, (Date.now() - t0) / ms);
    a.volume = to * k;
    if (k >= 1) window.clearInterval(id);
  }, 50);
}

export default function Invitation() {
  const params = useSearchParams();
  const guest = params.get("to") ?? "Tamu Undangan";
  const [open, setOpen] = useState(false);
  const [intro, setIntro] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const sfx = useRef<HTMLAudioElement>(null);
  const userPaused = useRef(false);
  const musicTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    document.body.style.overflow = open && !intro ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, intro]);

  useEffect(() => () => window.clearTimeout(musicTimer.current), []);

  const openInvitation = () => {
    setOpen(true);
    setIntro(true);
    window.scrollTo({ top: 0 });
    // Dipanggil dari klik pengguna, jadi suara diizinkan browser. Suara Sharingan (madara.mp3) lebih dulu; lagu baru berbunyi setelah suara itu selesai.
    const a = audio.current;
    const fx = sfx.current;
    if (!a) return;
    a.volume = 0.8;
    if (!fx) {
      a.muted = false;
      a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      return;
    }
    // Lagu "dihidupkan" senyap dari klik ini (dibolehkan semua browser, termasuk iOS), lalu dibunyikan dari awal begitu suara Sharingan selesai.
    a.muted = true;
    a.currentTime = 0;
    a.play().catch(() => {});
    let started = false;
    const startMusic = () => {
      if (started) return;
      started = true;
      window.clearTimeout(musicTimer.current);
      fx.removeEventListener("ended", startMusic);
      a.currentTime = 0;
      a.muted = false;
      fadeInVolume(a, 0.8, 1500);
      (a.paused ? a.play() : Promise.resolve()).then(() => setPlaying(true)).catch(() => setPlaying(false));
    };
    fx.addEventListener("ended", startMusic);
    fx.currentTime = 0;
    fx.volume = 1;
    // Bila suara gagal diputar (mis. berkas tak ada) lagu langsung mulai; batas waktu menjaga lagu tetap mulai jika "ended" tak pernah datang.
    fx.play().catch(startMusic);
    musicTimer.current = window.setTimeout(startMusic, 6000);
  };

  // Jika browser memblokir autoplay, mulai musik pada interaksi pertama berikutnya.
  useEffect(() => {
    if (!open) return;
    const start = () => {
      const a = audio.current;
      if (a && a.paused && !userPaused.current) a.play().then(() => setPlaying(true)).catch(() => {});
    };
    document.addEventListener("pointerdown", start, { once: true });
    return () => document.removeEventListener("pointerdown", start);
  }, [open]);

  const toggleMusic = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      userPaused.current = false;
      a.volume = 0.8;
      a.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      userPaused.current = true;
      a.pause();
      setPlaying(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      {!open && (
        <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden>
          {INTRO_PHOTOS.slice(0, 3).map((src) => (
            <Image key={src} src={src} alt="" width={900} height={600} sizes="100vw" loading="eager" />
          ))}
        </div>
      )}
      <audio ref={audio} src="/music/smaragita.mp3" loop preload="auto" />
      <audio ref={sfx} src="/music/madara.mp3" preload="auto" />
      <AnimatePresence>{!open && <Cover guest={guest} onOpen={openInvitation} />}</AnimatePresence>
      <AnimatePresence>{intro && <Intro guest={guest} onDone={() => setIntro(false)} />}</AnimatePresence>
      {open && !intro && (
        <main>
          <ProgressBar />
          <Hero />
          <Salam />
          <Couple />
          <Story />
          <Countdown />
          <Events />
          <Gallery />
          <Gift />
          <Rsvp guest={guest} />
          <Footer />
          <MusicButton playing={playing} onToggle={toggleMusic} />
        </main>
      )}
    </MotionConfig>
  );
}

/* ---------- Cover ---------- */
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.9, ease: [0.22, 1, 0.36, 1] as const },
});

function Cover({ guest, onOpen }: { guest: string; onOpen: () => void }) {
  return (
    <motion.div
      className="force-dark fixed inset-0 z-50 flex flex-col items-center justify-end overflow-hidden bg-night px-6 pb-10 pt-12 text-center text-snow"
      exit={{ y: "-100%", transition: { duration: 1.1, ease: [0.76, 0, 0.24, 1] } }}
    >
      <div className="absolute inset-y-0 left-1/2 w-full max-w-[600px] -translate-x-1/2 [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
        {/* Digeser naik supaya wajah berada di atas teks; sisa ruang di bawah tertutup gradasi gelap. */}
        <div className="absolute inset-0 -translate-y-[12%]">
          <Image src="/photos/cover-wid07424.jpg" alt="" fill priority sizes="600px" className="object-cover object-[50%_0%]" />
        </div>
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent via-35% to-[#120e09]" />
      <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#120e09] via-[#120e09]/85 to-transparent" />

      <div className="relative flex w-full max-w-[600px] flex-col items-center">
        <motion.p {...rise(0.4)} className="pl-[0.4em] font-label text-xs uppercase tracking-[0.4em] text-accent-2">
          The Wedding Of
        </motion.p>
        <motion.h1 {...rise(0.6)} className="shimmer text-accent-gradient mt-3 font-script text-6xl leading-tight sm:text-7xl md:text-8xl">
          {wedding.groom.name} <span className="px-1 font-serif text-3xl italic text-accent sm:text-4xl">&amp;</span> {wedding.bride.name}
        </motion.h1>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.8 }}
          className="relative mt-5 w-full max-w-sm px-4 py-3 [text-shadow:0_2px_12px_rgba(0,0,0,0.6)]"
        >
          {/* Tanpa kotak: hanya kabut gelap lembut di belakang teks agar tetap terbaca di atas foto */}
          <div className="pointer-events-none absolute -inset-x-10 -inset-y-6 bg-[radial-gradient(ellipse_at_center,rgba(14,10,6,0.78)_0%,rgba(14,10,6,0.5)_45%,transparent_72%)]" />
          <div className="relative">
            <p className="pl-[0.3em] font-label text-[11px] uppercase tracking-[0.3em] text-accent">Kepada Yth.</p>
            <p className="mt-1 text-sm text-snow/70">Bapak/Ibu/Saudara/i</p>
            <div className="scale-75">
              <Divider />
            </div>
            <p className="text-balance break-words font-serif text-3xl leading-snug text-snow">{guest}</p>
            <p className="mt-2 text-sm italic text-snow/60">di tempat</p>
          </div>
        </motion.div>
        <motion.button
          {...rise(1)}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.95 }}
          onClick={onOpen}
          className="mt-8 rounded-full bg-gradient-to-r from-accent to-accent-2 py-3 pl-[calc(2.25rem+0.25em)] pr-9 font-label text-sm font-semibold uppercase tracking-[0.25em] text-ink shadow-[0_0_40px_-5px_var(--color-accent)]"
        >
          Buka Undangan
        </motion.button>
      </div>
    </motion.div>
  );
}

/* ---------- Intro sinematik (setelah "Buka Undangan" diklik) ---------- */
const INTRO_STEPS = [
  {
    ms: 5000,
    node: (g: string) => (
      <>
        <p className="font-label pl-[0.4em] text-xs uppercase tracking-[0.4em] text-accent-2">Kami mengundang</p>
        <p className="mt-4 text-balance break-words font-serif text-3xl text-snow sm:text-4xl">{g}</p>
      </>
    ),
  },
  { ms: 4000, node: () => <p className="font-label pl-[0.45em] text-sm uppercase tracking-[0.45em] text-accent-2">Pada pernikahan</p> },
  {
    ms: 7000,
    node: () => (
      <>
        <p className="shimmer text-accent-gradient font-script text-7xl leading-tight sm:text-8xl">
          {wedding.groom.name}
          <span className="block font-serif text-4xl italic text-accent sm:text-5xl">&amp;</span>
          {wedding.bride.name}
        </p>
        <p className="mt-4 pl-[0.1em] font-serif text-lg tracking-widest text-snow">{dateLabel}</p>
      </>
    ),
  },
];

// Foto hero: foto terakhir intro sekaligus slide pertama di Hero, supaya transisinya menyambung.
const HERO_PHOTO = "/photos/gallery/wid07328.jpg";

// Satu foto per adegan; ganti/tambah path di sini untuk mengubah latar intro. Semua dari folder photos/final.
const INTRO_PHOTOS = [
  "/photos/cover-wid07424.jpg",
  "/photos/gallery/wid07433.jpg",
  "/photos/gallery/wid07293.jpg",
  "/photos/gallery/wid07303.jpg",
  "/photos/gallery/wid07304.jpg",
  "/photos/gallery/wid07332.jpg",
  "/photos/gallery/wid07347.jpg",
  HERO_PHOTO,
];
const PHOTO_MS = 1800;

function Intro({ guest, onDone }: { guest: string; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    const t = setTimeout(() => (step < INTRO_STEPS.length - 1 ? setStep(step + 1) : done.current()), INTRO_STEPS[step].ms);
    return () => clearTimeout(t);
  }, [step]);

  // Foto berganti terus secara berkala, terlepas dari pergantian teks; berhenti di foto terakhir.
  useEffect(() => {
    if (photo >= INTRO_PHOTOS.length - 1) return;
    const t = setTimeout(() => setPhoto(photo + 1), PHOTO_MS);
    return () => clearTimeout(t);
  }, [photo]);

  return (
    <motion.div
      className="force-dark fixed inset-0 z-[60] overflow-hidden bg-black text-center text-snow"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.2 } }}
      transition={{ duration: 0.8 }}
    >
      {/* Foto latar berganti tiap adegan (cross-fade) dan bergerak pelan (Ken Burns) */}
      {/* Muat foto berikutnya agar pergantian tidak berkedip */}
      <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden>
        <Image src={INTRO_PHOTOS[(photo + 1) % INTRO_PHOTOS.length]} alt="" width={900} height={600} sizes="100vw" loading="eager" />
      </div>
      <div className="absolute inset-0">
        <AnimatePresence>
          <motion.div
            key={photo}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1.2 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.2 }, scale: { duration: PHOTO_MS / 1000 + 1.5, ease: "linear" } }}
          >
            <Image src={INTRO_PHOTOS[photo]} alt="" fill priority sizes="100vw" className="object-cover object-[50%_20%]" />
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="absolute inset-0 bg-[#120e09]/65" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#000_95%)]" />

      <div className="absolute inset-0 flex items-center justify-center px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            className="max-w-xl"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            {INTRO_STEPS[step].node(guest)}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Loading: Sharingan berputar */}
      <div className="absolute inset-x-0 bottom-[3dvh] z-10 flex justify-center">
        <IntroLoader />
      </div>
    </motion.div>
  );
}

/* ---------- Loading: Mangekyō Sharingan Madara ---------- */
// Digambar dari bentuk dasar SVG: koordinat -100…100, iris berjari-jari 70, sudut 0° = ke kanan dan bertambah searah jarum jam.
const polar = (r: number, deg: number): [number, number] => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
const pt = ([x, y]: [number, number]) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;

/** Cincin luar: tujuh duri melengkung seperti bilah gergaji, ujungnya mengarah searah jarum jam. */
const SPIKE_RING = (() => {
  const n = 7;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a0 = (360 / n) * i - 90;
    const a1 = a0 + 360 / n;
    d += `${i ? "L" : "M"}${pt(polar(74, a0))}Q${pt(polar(87, a0 + 14))} ${pt(polar(99, a0 + 46))}Q${pt(polar(80, a0 + 43))} ${pt(polar(74, a1))}`;
  }
  return `${d}Z`;
})();

/** Tiga lengan hitam lebar (ke bawah, kiri-atas, kanan-atas) yang melebar ke tepi iris. */
const ARMS = [90, 210, 330].map((deg) => {
  const [ux, uy] = polar(1, deg);
  const at = (r: number, w: number) => pt([ux * r - uy * w, uy * r + ux * w]);
  return `M${at(30, -11)}L${at(76, -19)}L${at(76, 19)}L${at(30, 11)}Z`;
});

/** Lensa untuk triquetra (tiga lensa saling bertumpuk); sumbu lokal di +x, panjang 80, lebar 48. */
const LENS = (() => {
  const a = 40;
  const w = 24;
  const rho = Math.round(((a * a + w * w) / (2 * w)) * 100) / 100;
  return `M${-a} 0A${rho} ${rho} 0 0 1 ${a} 0A${rho} ${rho} 0 0 1 ${-a} 0Z`;
})();
const TRIQUETRA_ANGLES = [-90, 30, 150];

/** Tomoe (bentuk koma): kepala di titik asal, ekor melengkung ke kanan-atas. */
const TOMOE = "M0 -4.2C5 -4.2 9 -7.5 11.5 -12C9.5 -3 7 4.2 0 4.2C-2.3 4.2 -4.2 2.3 -4.2 0C-4.2 -2.3 -2.3 -4.2 0 -4.2Z";

/**
 * Loading: Mangekyō Sharingan Madara. Cincin duri di border luar berputar searah jarum jam,
 * iris berputar pelan berlawanan arah, dan cahaya merah berdenyut di belakangnya.
 */
function IntroLoader() {
  const id = useId();
  return (
    // Kecil dan sebaris (mata + tulisan) di tepi bawah, supaya foto yang beranimasi di belakangnya tetap terlihat.
    <motion.div
      className="flex items-center gap-3"
      role="progressbar"
      aria-label="Memuat undangan"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="relative h-11 w-11 shrink-0">
        <motion.div
          className="absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(230,25,35,0.5),transparent_68%)]"
          animate={{ opacity: [0.4, 0.9, 0.4], scale: [0.92, 1.08, 0.92] }}
          transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity }}
        />

        {/* Border luar: duri berputar searah jarum jam */}
        <motion.div className="absolute inset-0" animate={{ rotate: 360 }} transition={{ duration: 5, ease: "linear", repeat: Infinity }}>
          <svg viewBox="-100 -100 200 200" className="h-full w-full" aria-hidden>
            <defs>
              <linearGradient id={`${id}-spike`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#b01616" />
                <stop offset="1" stopColor="#5a0707" />
              </linearGradient>
            </defs>
            <path d={SPIKE_RING} fill={`url(#${id}-spike)`} stroke="#a79a9a" strokeWidth=".9" strokeLinejoin="round" />
            <circle r="75" fill="#5a0808" stroke="#0a0000" strokeWidth="1.6" />
          </svg>
        </motion.div>

        {/* Iris: berputar pelan berlawanan arah dengan border */}
        <motion.div className="absolute inset-0" animate={{ rotate: -360 }} transition={{ duration: 14, ease: "linear", repeat: Infinity }}>
          <svg viewBox="-100 -100 200 200" className="h-full w-full" aria-hidden>
            <defs>
              <radialGradient id={`${id}-iris`} cx="0" cy="0" r="70" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#ff2a22" />
                <stop offset=".45" stopColor="#d4141a" />
                <stop offset=".85" stopColor="#9a0710" />
                <stop offset="1" stopColor="#6e0409" />
              </radialGradient>
              <clipPath id={`${id}-clip`}>
                <circle r="70" />
              </clipPath>
            </defs>
            <circle r="70" fill={`url(#${id}-iris)`} stroke="#0a0000" strokeWidth="1.6" />
            <circle r="52" fill="none" stroke="#ff4a3a" strokeOpacity=".28" strokeWidth=".7" />
            <circle r="61" fill="none" stroke="#ff4a3a" strokeOpacity=".22" strokeWidth=".6" />
            <g clipPath={`url(#${id}-clip)`} fill="#080000">
              {ARMS.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
            {/* Triquetra: garis merah tebal di bawah garis hitam agar tampak saling menumpuk */}
            {[
              { stroke: "#d4141a", width: 5.2 },
              { stroke: "#080000", width: 2.6 },
            ].map((s) => (
              <g key={s.stroke} fill="none" stroke={s.stroke} strokeWidth={s.width} strokeLinejoin="round">
                {TRIQUETRA_ANGLES.map((a) => (
                  <path key={a} d={LENS} transform={`rotate(${a}) translate(20 0)`} />
                ))}
              </g>
            ))}
            {TRIQUETRA_ANGLES.map((a) => {
              const [x, y] = polar(37, a);
              return <circle key={a} cx={x} cy={y} r="5.6" fill="#d01018" stroke="#080000" strokeWidth="2.4" />;
            })}
            {[0, 60, 120, 180, 240, 300].map((a) => {
              const [x, y] = polar(57, a);
              return <path key={a} d={TOMOE} fill="#080000" transform={`translate(${x} ${y}) rotate(${a + 90}) scale(.95)`} />;
            })}
            {[0, 120, 240].map((a) => (
              <path key={a} d={TOMOE} fill="#080000" transform={`rotate(${a}) translate(8.2 0) scale(.82)`} />
            ))}
            <circle r="4.2" fill="#ff3a30" />
          </svg>
        </motion.div>
      </div>
      <p className="font-label text-[10px] uppercase tracking-[0.25em] text-snow [text-shadow:0_1px_8px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.9)]">
        Mohon tunggu sebentar
        <span aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="inline-block"
              animate={{ opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.25 }}
            >
              .
            </motion.span>
          ))}
        </span>
      </p>
    </motion.div>
  );
}

/** Rel scroll vertikal di tepi kanan: garis emas terisi mengikuti scroll, dengan belah ketupat bercahaya sebagai penanda. */
function ProgressBar() {
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 110, damping: 24 });
  const top = useTransform(smooth, (v) => `${v * 100}%`);
  return (
    <div className="pointer-events-none fixed bottom-[16dvh] right-2 top-[16dvh] z-40 w-3 md:right-4" aria-hidden>
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-accent/25" />
      <motion.div
        style={{ scaleY: smooth }}
        className="absolute inset-y-0 left-1/2 w-px origin-top -translate-x-1/2 bg-gradient-to-b from-accent-2 via-accent to-accent shadow-[0_0_8px_var(--color-accent)]"
      />
      {[0, 25, 50, 75, 100].map((t) => (
        <span key={t} className="absolute left-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-accent/50" style={{ top: `${t}%` }} />
      ))}
      <motion.span style={{ top }} className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="block h-3 w-3 rotate-45 border border-accent-2 bg-accent shadow-[0_0_12px_2px_var(--color-accent)]" />
      </motion.span>
    </div>
  );
}

/* ---------- Hero ---------- */
// Foto hero berganti terus secara berkala; dimulai dari HERO_PHOTO.
const HERO_PHOTOS = [HERO_PHOTO, ...INTRO_PHOTOS.filter((p) => p !== HERO_PHOTO)];
const HERO_MS = 5000;

function Hero() {
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSlide((i) => (i + 1) % HERO_PHOTOS.length), HERO_MS);
    return () => clearInterval(id);
  }, []);
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 600], [0, 120]);
  const opacity = useTransform(scrollY, [0, 500], [1, 0]);
  return (
    <section className="force-dark relative flex min-h-dvh items-center justify-center overflow-hidden bg-night px-6 text-center text-snow">
      {/* Foto dibatasi lebarnya di layar lebar; sisi kiri-kanan memudar ke latar. */}
      <motion.div
        className="absolute inset-0 md:left-auto md:right-0 md:w-[72%] md:[mask-image:linear-gradient(to_right,transparent,#000_28%)]"
        initial={{ scale: 1.12 }}
        animate={{ scale: 1 }}
        transition={{ duration: 3, ease: "easeOut" }}
      >
        {/* Muat foto berikutnya agar pergantian tidak berkedip */}
        <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden>
          <Image src={HERO_PHOTOS[(slide + 1) % HERO_PHOTOS.length]} alt="" width={640} height={800} sizes="100vw" loading="eager" />
        </div>
        <AnimatePresence>
          <motion.div
            key={slide}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1.12 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.5 }, scale: { duration: HERO_MS / 1000 + 2, ease: "linear" } }}
          >
            <Image
              src={HERO_PHOTOS[slide]}
              alt="Imam & Widia"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[50%_65%]"
            />
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-b from-[#120e09]/65 via-[#120e09]/30 via-50% to-[#120e09]/90" />
      <Glow />
      <motion.div style={{ y, opacity }} className="relative flex flex-col items-center justify-center [text-shadow:0_2px_14px_rgba(0,0,0,0.45)]">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3, duration: 1 }}
          className="pl-[0.45em] font-label text-xs uppercase tracking-[0.45em] text-accent-2"
        >
          Pernikahan
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          className="shimmer text-accent-gradient my-4 font-script text-7xl leading-tight md:text-8xl"
        >
          {wedding.groom.name}
          <span className="block font-serif text-4xl italic text-accent md:text-5xl">&amp;</span>
          {wedding.bride.name}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 1 }}
          className="font-serif text-lg tracking-widest text-snow"
        >
          {dateLabel}
        </motion.p>
      </motion.div>
      <motion.div
        className="absolute bottom-12 flex h-10 w-6 justify-center rounded-full border border-accent/60 pt-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        aria-hidden
      >
        <motion.span className="h-2 w-1 rounded-full bg-accent" animate={{ y: [0, 14, 0] }} transition={{ duration: 1.8, repeat: Infinity }} />
      </motion.div>
    </section>
  );
}

/* ---------- Salam ---------- */
function Salam() {
  return (
    <Section light eyebrow="Salam Pembuka" title="Assalamu’alaikum Wr. Wb.">
      <div>
        <motion.div
          initial={{ opacity: 0, scale: 0, rotate: -180 }}
          whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div animate={{ rotate: [-4, 4, -4], y: [0, -6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
            <Brooch className="mx-auto mb-8 h-24 text-accent" />
          </motion.div>
        </motion.div>
        <p className="mx-auto max-w-xl text-xl leading-relaxed">
          <Words
            delay={0.3}
            text="Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami. Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu."
          />
        </p>
        <motion.blockquote
          initial={{ opacity: 0, x: -40 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto mt-10 max-w-xl pl-5 text-left italic text-snow/75"
        >
          <motion.span
            className="absolute inset-y-0 left-0 w-0.5 origin-top bg-accent"
            initial={{ scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.4, delay: 0.3 }}
          />
          “Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya
          kamu merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.”
          <footer className="mt-2 text-sm not-italic text-sogan">— QS. Ar-Rum: 21</footer>
        </motion.blockquote>
      </div>
    </Section>
  );
}

/* ---------- Mempelai ---------- */
/** Bingkai oval berhias: cincin putus-putus yang mengalir, belah ketupat yang mengorbit, dan cahaya berdenyut. */
function OvalFrame({ src, alt, delay }: { src: string; alt: string; delay: number }) {
  const orbit = "M140 4 A136 176 0 1 1 139.9 4";
  return (
    <motion.div
      className="relative h-56 w-44 shrink-0 md:mx-auto md:mb-8 md:h-[22rem] md:w-[17.5rem]"
      animate={{ y: [0, -8, 0] }}
      transition={{ duration: 6, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      <motion.div
        className="absolute -inset-4 rounded-[50%] bg-[radial-gradient(ellipse,color-mix(in_srgb,var(--color-accent)_45%,transparent),transparent_68%)]"
        animate={{ opacity: [0.35, 0.8, 0.35], scale: [0.95, 1.08, 0.95] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <svg viewBox="0 0 280 360" className="absolute inset-0 h-full w-full text-accent" fill="none" aria-hidden>
        <motion.ellipse
          cx="140" cy="180" rx="136" ry="176"
          stroke="currentColor" strokeWidth="1.6" strokeDasharray="1 9" strokeLinecap="round"
        />
        <ellipse cx="140" cy="180" rx="126" ry="166" stroke="currentColor" strokeOpacity=".35" strokeWidth="1" />
        {[0, 7].map((b) => (
          <path key={b} d="M0 -7 L5 0 L0 7 L-5 0Z" fill="currentColor">
            <animateMotion dur="14s" begin={`-${b + delay}s`} repeatCount="indefinite" path={orbit} />
          </path>
        ))}
        {[ [140, 4], [140, 356] ].map(([x, y]) => (
          <path key={y} d={`M${x} ${y - 9} L${x + 7} ${y} L${x} ${y + 9} L${x - 7} ${y}Z`} fill="currentColor" />
        ))}
      </svg>
      <div className="absolute inset-3 rounded-[50%] border-2 border-accent md:inset-4 bg-ink-2 p-1.5 shadow-[0_0_60px_-15px_var(--color-accent)]">
        <div className="relative h-full w-full overflow-hidden rounded-[50%] border border-accent/40">
          <motion.div
            className="absolute inset-0"
            initial={{ scale: 1.25 }}
            whileInView={{ scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 2, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              className="absolute inset-0"
              animate={{ scale: [1, 1.07, 1] }}
              transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
            >
              <Image src={src} alt={alt} fill sizes="280px" className="object-cover object-top" />
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}

function Couple() {
  const people = [
    { ...wedding.groom, side: "left" as const },
    { ...wedding.bride, side: "right" as const },
  ];
  const line = (d: number) => ({
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true },
    transition: { duration: 0.9, delay: d, ease: [0.22, 1, 0.36, 1] as const },
  });
  return (
    <Section id="mempelai" eyebrow="Mempelai" title="Kedua Mempelai" tight>
      <div className="grid grid-cols-1 items-center gap-y-0 md:grid-cols-[1fr_auto_1fr] md:gap-10">
        {people.map((p, i) => (
          <motion.div
            key={p.name}
            initial={{ opacity: 0, x: p.side === "left" ? -80 : 80, rotate: p.side === "left" ? -4 : 4 }}
            whileInView={{ opacity: 1, x: 0, rotate: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            className={`flex items-center gap-3 md:block md:text-center ${i === 1 ? "order-3 flex-row-reverse text-right" : "order-1 text-left"}`}
          >
            <OvalFrame src={p.photo} alt={p.full} delay={i * 1.5} />
            <div className="min-w-0 flex-1">
            <motion.h3 {...line(0.3)} className="font-script text-4xl text-accent-2 md:text-5xl">
              {p.name}
            </motion.h3>
            <motion.p {...line(0.5)} className="font-serif text-base leading-tight md:mt-1 md:text-lg">
              {p.full}
            </motion.p>
            <motion.p {...line(0.7)} className="mt-1 text-sm leading-snug text-snow/70 md:mt-2 md:text-lg">
              {p.parents}
            </motion.p>
            </div>
          </motion.div>
        ))}
        <span className="relative z-10 order-2 -my-3 flex justify-center md:my-0 md:block">
        <motion.span
          className="font-script text-3xl text-accent md:text-6xl"
          initial={{ scale: 0, rotate: -90 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", delay: 0.5 }}
        >
          <motion.span
            className="block"
            animate={{ scale: [1, 1.18, 1], rotate: [0, 6, -6, 0] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
          >
            &amp;
          </motion.span>
        </motion.span>
        </span>
      </div>
    </Section>
  );
}

/* ---------- Kisah ---------- */
function Story() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 60%"] });
  const line = useSpring(scrollYProgress, { stiffness: 90, damping: 22 });
  return (
    <Section light eyebrow="Perjalanan Cinta" title="Kisah Kami">
      <ol ref={ref} className="relative mx-auto max-w-xl space-y-12 pl-8 text-left">
        <span className="absolute inset-y-0 left-0 w-px bg-accent/20" />
        <motion.span style={{ scaleY: line }} className="absolute inset-y-0 left-0 w-px origin-top bg-accent shadow-[0_0_10px_var(--color-accent)]" />
        {wedding.story.map((s, i) => (
          <motion.li
            key={s.year}
            initial={{ opacity: 0, x: i % 2 ? 60 : -60 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <motion.span
              className="absolute -left-[2.45rem] top-1.5 h-3 w-3 rotate-45 border border-accent bg-ink shadow-[0_0_14px_var(--color-accent)]"
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              transition={{ type: "spring", delay: 0.3 }}
            >
            </motion.span>
            <p className="font-label text-sm tracking-[0.3em] text-accent">{s.year}</p>
            <h3 className="mt-1 font-serif text-2xl">{s.title}</h3>
            <p className="mt-1 text-lg text-snow/70">{s.text}</p>
          </motion.li>
        ))}
      </ol>
    </Section>
  );
}

/* ---------- Countdown ---------- */
function Countdown() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const diff = Math.max(0, eventDate.getTime() - (now ?? eventDate.getTime()));
  const units = [
    { label: "Hari", value: Math.floor(diff / 864e5) },
    { label: "Jam", value: Math.floor(diff / 36e5) % 24 },
    { label: "Menit", value: Math.floor(diff / 6e4) % 60 },
    { label: "Detik", value: Math.floor(diff / 1e3) % 60 },
  ];

  return (
    <Section eyebrow="Menuju Hari Bahagia" title="Hitung Mundur">
      <motion.div
        className="grid grid-cols-4 gap-3 md:gap-6"
        variants={stagger}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
      >
        {units.map((u) => (
          <motion.div
            key={u.label}
            variants={{
              hidden: { opacity: 0, rotateX: -80, y: 30, transformPerspective: 700 },
              show: { opacity: 1, rotateX: 0, y: 0, transformPerspective: 700, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
            }}
            whileHover={{ y: -6, scale: 1.04 }}
            className="glass relative rounded-2xl py-5"
          >
            <div className="relative h-10 overflow-hidden font-serif text-3xl text-accent-2 md:h-14 md:text-5xl">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={u.value}
                  className="block leading-10 md:leading-[3.5rem]"
                  initial={{ y: "100%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "-100%", opacity: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  {String(u.value).padStart(2, "0")}
                </motion.span>
              </AnimatePresence>
            </div>
            <p className="mt-2 text-xs uppercase tracking-widest text-snow/70 md:text-sm">{u.label}</p>
          </motion.div>
        ))}
      </motion.div>
    </Section>
  );
}

/* ---------- Acara ---------- */
function Events() {
  return (
    <Section id="acara" light eyebrow="Rangkaian Acara" title="Waktu & Tempat">
      <motion.div
        className="grid gap-8 md:grid-cols-2"
        variants={stagger}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
      >
        {wedding.events.map((e, i, all) => (
          <motion.div
            key={e.title}
            variants={{
              hidden: { opacity: 0, x: i % 2 ? 80 : -80, rotateY: i % 2 ? 25 : -25, transformPerspective: 1000 },
              show: { opacity: 1, x: 0, rotateY: 0, transformPerspective: 1000, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] } },
            }}
            whileHover={{ y: -8 }}
            // Jumlah acara ganjil: kartu terakhir berada di tengah, selebar satu kolom.
            className={`glass card-glow-tr relative overflow-hidden rounded-3xl p-8 ${
              all.length % 2 === 1 && i === all.length - 1 ? "md:col-span-2 md:w-[calc(50%-1rem)] md:justify-self-center" : ""
            }`}
          >
            <div className="pointer-events-none absolute inset-2 rounded-2xl border border-accent/20" />
            <h3 className="font-script text-4xl text-accent-2">{e.title}</h3>
            <p className="mt-4 font-serif">{eventDateLabel(e.date)}</p>
            {e.time && <p className="text-accent">{e.time}</p>}
            <p className="mt-4 font-serif text-lg">{e.place}</p>
            <p className="text-snow/70">{e.address}</p>
            <div className="mt-5 overflow-hidden rounded-2xl border border-accent/30 shadow-[0_10px_30px_-15px_rgba(0,0,0,0.6)]">
              <iframe
                title={`Peta lokasi ${e.title}`}
                // Dengan koordinat peta ditandai tepat (zoom 16); tanpa koordinat, lokasi dicari dari teks (zoom lebih jauh).
                src={
                  e.lat != null && e.lng != null
                    ? `https://maps.google.com/maps?q=${e.lat},${e.lng}&z=16&output=embed`
                    : `https://maps.google.com/maps?q=${encodeURIComponent(e.query ?? e.address)}&z=13&output=embed`
                }
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-56 w-full border-0"
              />
            </div>
            <motion.a
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              href={e.map}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block rounded-full border border-accent px-6 py-2 text-sm uppercase tracking-widest text-accent transition-colors hover:bg-accent hover:text-ink"
            >
              Lihat Peta
            </motion.a>
          </motion.div>
        ))}
      </motion.div>
    </Section>
  );
}

/* ---------- Galeri ---------- */
const GALLERY_FILES = [
  "wid07258",
  "wid07269",
  "wid07278",
  "wid07293",
  "wid07303",
  "wid07304",
  "wid07328",
  "wid07332",
  "wid07347",
  "wid07424",
  "wid07433",
  "wid07415",
  "wid07400",
  "wid07394",
  "wid07387",
  "wid07382",
  "wid07373",
  "wid07369",
  "wid07367",
  "wid07364",
  "wid07362",
  "wid07350",
  "wid07346",
  "wid07318",
  "wid07308",
  "wid07286",
  "wid07266",
  "wid07263",
  "wid07260",
];
const photos = GALLERY_FILES.map((name) => ({ src: `/photos/gallery/${name}.jpg` }));
const PREVIEW = 12;

/**
 * Video "Kilas Momen": semua foto galeri dalam satu video vertikal 9:16 (public/video/kilas-momen.mp4, tanpa suara karena situs sudah memutar musik).
 * Berputar otomatis (senyap, berulang) saat terlihat dan berhenti saat di luar layar; ketuk untuk jeda/putar.
 * Pengguna yang meminta gerak dikurangi tidak diputar otomatis, melainkan menekan tombol putar.
 */
function KilasVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!userPaused.current) v.play().catch(() => {});
        } else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      userPaused.current = false;
      v.play().catch(() => {});
    } else {
      userPaused.current = true;
      v.pause();
    }
  };

  return (
    <Reveal from="zoom">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[360px] overflow-hidden rounded-3xl bg-ink-2 shadow-[0_25px_60px_-20px_rgba(70,40,10,0.55)] ring-1 ring-accent/40 outline outline-1 outline-offset-[6px] outline-accent/30 md:max-w-[420px]">
        <video
          ref={ref}
          src="/video/kilas-momen.mp4"
          poster="/video/kilas-momen-poster.jpg"
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="h-full w-full object-cover"
          aria-label="Video kilas momen Imam dan Widia"
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Jeda video" : "Putar video"}
          className="group absolute inset-0 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span
            className={`flex h-16 w-16 items-center justify-center rounded-full bg-black/45 text-accent-2 backdrop-blur transition duration-300 group-hover:bg-accent group-hover:text-ink ${
              playing ? "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100" : "opacity-100"
            }`}
          >
            {playing ? (
              <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden>
                <rect x="5" y="4" width="4" height="14" rx="1" />
                <rect x="13" y="4" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden>
                <path d="M7 4.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
              </svg>
            )}
          </span>
        </button>
      </div>
    </Reveal>
  );
}

function Gallery() {
  // Foto galeri ada di /public/photos/gallery; daftarnya diatur di GALLERY_FILES.
  const [active, setActive] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [dir, setDir] = useState(1);

  const close = () => setActive(null);
  // d = arah (+1 maju / -1 mundur); to = indeks tujuan langsung (untuk thumbnail).
  const go = (d: number, to?: number) => {
    setDir(d >= 0 ? 1 : -1);
    setActive((i) => (i === null ? i : to ?? (i + d + photos.length) % photos.length));
  };

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  return (
    <>
      <Section eyebrow="Momen Kami" title="Galeri">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {(showAll ? photos : photos.slice(0, PREVIEW)).map((p, i) => (
            // Tiap foto beranimasi sendiri; foto yang baru muncul lewat "Lihat Semua" tidak ikut variant induk.
            <motion.button
              key={p.src}
              type="button"
              onClick={() => setActive(i)}
              initial={{ opacity: 0, y: 30, scale: 0.94 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: (i % 3) * 0.1 }}
              whileTap={{ scale: 0.97 }}
              aria-label={`Buka foto ${i + 1}`}
              className={`group relative aspect-[2/3] overflow-hidden rounded-2xl bg-ink-2 ring-1 ring-accent/25`}
            >
              <Image
                src={p.src}
                alt={`Foto galeri ${i + 1}`}
                fill
                sizes="(min-width: 768px) 33vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <span className="absolute bottom-2 right-3 font-label text-xs text-white/90 opacity-0 transition-opacity group-hover:opacity-100">
                {String(i + 1).padStart(2, "0")}/{String(photos.length).padStart(2, "0")}
              </span>
            </motion.button>
          ))}
        </div>

        {photos.length > PREVIEW && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowAll((v) => !v)}
            className="mt-8 rounded-full border border-accent px-7 py-2.5 font-label text-xs uppercase tracking-[0.25em] text-accent transition-colors hover:bg-accent hover:text-ink"
          >
            {showAll ? "Tampilkan Lebih Sedikit" : `Lihat Semua Foto (${photos.length})`}
          </motion.button>
        )}

        <AnimatePresence>
          {active !== null && (
            <motion.div
              className="force-dark fixed inset-0 z-[90] overflow-hidden bg-[#0b0805] text-snow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              onClick={close}
              role="dialog"
              aria-modal="true"
              aria-label="Galeri foto"
            >
              {/* Latar: foto yang sedang dibuka, diperbesar dan dikaburkan */}
              <AnimatePresence initial={false}>
                <motion.div
                  key={active}
                  className="pointer-events-none absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photos[active].src} alt="" className="h-full w-full scale-125 object-cover opacity-45 blur-2xl" />
                </motion.div>
              </AnimatePresence>
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(11,8,5,0.85)_100%)]" />

              {/* Tutup */}
              <div className="absolute inset-x-0 top-0 z-10 flex justify-end px-5 pt-4" onClick={(e) => e.stopPropagation()}>
                <button
                  aria-label="Tutup"
                  onClick={close}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-accent-2 backdrop-blur transition hover:bg-accent hover:text-ink"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M1 1l12 12M13 1L1 13" />
                  </svg>
                </button>
              </div>

              {/* Foto utuh (tanpa dipotong), mengikuti rasio aslinya */}
              <div className="absolute inset-x-5 bottom-28 top-16 flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                <AnimatePresence initial={false} custom={dir} mode="popLayout">
                  <motion.div
                    key={active}
                    custom={dir}
                    variants={{
                      enter: (d: number) => ({ x: d * 80, opacity: 0, scale: 0.92, rotate: d * 2 }),
                      center: { x: 0, opacity: 1, scale: 1, rotate: 0 },
                      exit: (d: number) => ({ x: d * -80, opacity: 0, scale: 0.92, rotate: d * -2 }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.4}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -60) go(1);
                      else if (info.offset.x > 60) go(-1);
                    }}
                    className="relative flex max-h-full max-w-full cursor-grab active:cursor-grabbing"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photos[active].src}
                      alt={`Foto galeri ${active + 1}`}
                      draggable={false}
                      className="relative max-h-[calc(100dvh-12.5rem)] max-w-full select-none rounded-2xl object-contain shadow-[0_25px_70px_-15px_rgba(0,0,0,0.9)] outline outline-1 outline-offset-[7px] outline-accent/70"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Kontrol melayang di bawah */}
              <div className="absolute inset-x-0 bottom-6 z-10 flex justify-center px-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/35 p-1.5 backdrop-blur-xl">
                  <button
                    aria-label="Foto sebelumnya"
                    onClick={() => go(-1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-accent-2 transition hover:bg-accent hover:text-ink"
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10 3L5 8l5 5" />
                    </svg>
                  </button>
                  <div className="w-36 px-2 text-center sm:w-44">
                    <p className="font-label text-xs tracking-[0.25em] text-snow">
                      {String(active + 1).padStart(2, "0")} <span className="text-snow/40">/ {String(photos.length).padStart(2, "0")}</span>
                    </p>
                    <div className="relative mt-1.5 h-[2px] overflow-hidden rounded-full bg-white/15">
                      <motion.span
                        className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-accent to-accent-2"
                        animate={{ width: `${((active + 1) / photos.length) * 100}%` }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                  <button
                    aria-label="Foto berikutnya"
                    onClick={() => go(1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-accent-2 transition hover:bg-accent hover:text-ink"
                  >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 3l5 5-5 5" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Muat foto tetangga agar perpindahan mulus */}
              <div className="pointer-events-none absolute h-0 w-0 overflow-hidden opacity-0" aria-hidden>
                {[1, -1].map((o) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={o} src={photos[(active + o + photos.length) % photos.length].src} alt="" />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      {/* Satu video berisi semua foto galeri */}
      <Section eyebrow="Dalam Satu Video" title="Semua Foto Kami">
        <KilasVideo />
      </Section>
    </>
  );
}

/* ---------- Hadiah ---------- */
function Gift() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (n: string) => {
    try {
      await navigator.clipboard.writeText(n);
      setCopied(n);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* clipboard tidak tersedia */
    }
  };
  return (
    <Section light eyebrow="Tanda Kasih" title="Amplop Digital">
      <Reveal>
        <p className="mx-auto mb-10 max-w-lg text-lg">
          Kehadiran dan doa restu Bapak/Ibu/Saudara/i merupakan hadiah terindah bagi kami. Apabila berkenan memberikan
          tanda kasih, dapat disalurkan melalui rekening berikut.
        </p>
      </Reveal>
      <div className="grid gap-6 md:grid-cols-2">
        {wedding.gifts.map((g) => (
          <Reveal key={g.bank + g.holder} from="zoom">
            <div className="glass card-glow-tl rounded-3xl p-7">
              <div className="mx-auto flex h-14 w-44 items-center justify-center rounded-xl bg-white px-4 py-2 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.logo} alt={`Logo Bank ${g.bank}`} className="max-h-full max-w-full object-contain" />
              </div>
              <p className="mt-3 font-serif text-2xl tracking-widest">{g.number}</p>
              <p className="mt-1 text-snow/70">a.n. {g.holder}</p>
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={() => copy(g.number)}
                whileHover={{ scale: 1.06 }}
                className="relative mt-5 overflow-hidden rounded-full bg-accent px-6 py-2 text-sm font-semibold uppercase tracking-widest text-ink"
              >
                {copied === g.number ? "Tersalin ✓" : "Salin Nomor"}
              </motion.button>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/* ---------- RSVP & Ucapan ---------- */
type Wish = { id: string; name: string; status: string; message: string; createdAt: string };

// Waktu relatif berbahasa Indonesia, mis. "5 menit lalu".
function timeAgo(iso: string, now: number) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.floor(Math.max(0, now - t) / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(t));
}

const WISH_POLL_MS = 30000;

function Rsvp({ guest }: { guest: string }) {
  // Ucapan disimpan di server (app/api/wishes) sehingga semua tamu bisa menulis dan saling membaca.
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState(guest === "Tamu Undangan" ? "" : guest);
  const [status, setStatus] = useState("Hadir");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // kolom jebakan untuk bot; tamu sungguhan tidak melihatnya
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [now, setNow] = useState(0);

  // Ambil ucapan saat bagian ini tampil, lalu segarkan berkala selama tab terlihat.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/wishes", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { wishes: Wish[]; total: number };
        if (cancelled) return;
        setWishes(data.wishes);
        setTotal(data.total);
        setLoadError(false);
        setNow(Date.now());
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, WISH_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending || !name.trim() || !message.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, status, message, website }),
      });
      const data = (await res.json().catch(() => ({}))) as { wish?: Wish; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, text: data.error ?? "Gagal mengirim. Silakan coba lagi." });
        return;
      }
      const wish = data.wish;
      if (wish) {
        setWishes((w) => [wish, ...w.filter((x) => x.id !== wish.id)]);
        setTotal((t) => t + 1);
        setNow(Date.now());
      }
      setMessage("");
      setFeedback({ ok: true, text: "Terima kasih, ucapan Anda sudah terkirim." });
    } catch {
      setFeedback({ ok: false, text: "Tidak ada koneksi. Silakan coba lagi." });
    } finally {
      setSending(false);
    }
  };

  const field =
    "w-full rounded-xl border border-accent/40 bg-ink-2/70 px-4 py-3 text-snow placeholder:text-snow/40 outline-none transition focus:border-accent-2 focus:ring-2 focus:ring-accent/40";

  return (
    <Section id="rsvp" eyebrow="Konfirmasi Kehadiran" title="RSVP & Ucapan">
      <Reveal from="flip">
        <form onSubmit={submit} className="space-y-4 text-left">
          <input className={field} placeholder="Nama" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          <input
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            className="absolute left-[-9999px] h-0 w-0 opacity-0"
          />
          <select className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Hadir</option>
            <option>Tidak Hadir</option>
            <option>Masih Ragu</option>
          </select>
          <textarea
            className={`${field} min-h-28`}
            placeholder="Tuliskan ucapan dan doa Anda..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={500}
            required
          />
          <p className="-mt-2 text-right text-xs text-snow/50">{message.length}/500</p>
          <motion.button
            whileHover={sending ? undefined : { scale: 1.03 }}
            whileTap={sending ? undefined : { scale: 0.97 }}
            disabled={sending}
            className="w-full rounded-full bg-gradient-to-r from-accent to-accent-2 py-3 font-serif font-semibold uppercase tracking-[0.25em] text-ink disabled:opacity-60"
          >
            {sending ? "Mengirim…" : "Kirim"}
          </motion.button>
          {feedback && (
            <p role="status" className={`text-center text-sm ${feedback.ok ? "text-accent-2" : "text-red-400"}`}>
              {feedback.text}
            </p>
          )}
        </form>
      </Reveal>
      <div className="mt-10 text-left">
        <p className="mb-3 font-label text-xs uppercase tracking-[0.25em] text-accent-2">{total > 0 ? `${total} ucapan & doa` : "Ucapan & doa"}</p>
        {wishes.length === 0 ? (
          <p className="rounded-2xl border border-accent/30 bg-ink-2/60 p-4 text-center text-snow/70">
            {loading
              ? "Memuat ucapan…"
              : loadError
                ? "Ucapan belum dapat dimuat. Coba muat ulang halaman."
                : "Belum ada ucapan. Jadilah yang pertama mengirimkan doa."}
          </p>
        ) : (
          <ul className="max-h-96 space-y-4 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {wishes.map((w) => (
                <motion.li
                  key={w.id}
                  layout
                  initial={{ opacity: 0, y: -20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="rounded-2xl border border-accent/30 bg-ink-2/60 p-4"
                >
                  <p className="font-serif text-accent-2">
                    {w.name} <span className="ml-2 rounded-full bg-accent/20 px-2 py-0.5 text-xs text-accent">{w.status}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-lg text-snow/90">{w.message}</p>
                  <p className="mt-2 text-xs text-snow/40">{timeAgo(w.createdAt, now)}</p>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </Section>
  );
}

/* ---------- Footer ---------- */
function Footer() {
  return (
    <footer className="force-dark relative overflow-hidden bg-night px-6 pb-24 pt-24 text-center text-snow">
      <Glow />
      <Reveal className="relative">
        <motion.div animate={{ rotate: [-4, 4, -4], y: [0, -6, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
          <Brooch className="mx-auto mb-6 h-24 text-accent" />
        </motion.div>
        <Divider />
        <p className="mx-auto mt-8 max-w-md text-lg text-snow/80">
          <Words text="Atas kehadiran dan doa restu Bapak/Ibu/Saudara/i, kami mengucapkan terima kasih. Semoga Allah SWT senantiasa melimpahkan keberkahan kepada kita semua." />
        </p>
        <p className="mt-6 font-serif">Wassalamu’alaikum Wr. Wb.</p>
        <motion.p
          className="shimmer text-accent-gradient mt-2 font-script text-6xl"
          initial={{ opacity: 0, scale: 0.7 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, delay: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {wedding.groom.name} &amp; {wedding.bride.name}
        </motion.p>
        <p className="mt-10 text-xs text-snow/40">
          Musik latar: Smaragita — Adif Marhaendra feat. Linda Adista.
        </p>
      </Reveal>
    </footer>
  );
}

/* ---------- Tombol musik ---------- */
function MusicButton({ playing, onToggle }: { playing: boolean; onToggle: () => void }) {
  return (
    <motion.button
      initial={{ scale: 0, rotate: -90 }}
      animate={{ scale: 1 }}
      transition={{ delay: 1.5, type: "spring" }}
      whileTap={{ scale: 0.9 }}
      onClick={onToggle}
      aria-label={playing ? "Jeda musik" : "Putar musik"}
      className="fixed bottom-5 right-4 z-40 flex h-12 w-12 items-center justify-center glass rounded-full text-accent"
    >
      <motion.span animate={{ rotate: playing ? 360 : 0 }} transition={playing ? { duration: 4, repeat: Infinity, ease: "linear" } : {}}>
        {playing ? "♫" : "♪"}
      </motion.span>
      {!playing && <span className="absolute h-px w-7 rotate-45 bg-accent-2" />}
    </motion.button>
  );
}
