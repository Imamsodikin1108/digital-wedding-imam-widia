"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform, type Variants } from "framer-motion";
import { Divider } from "./Ornaments";

const ease = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease } },
};

export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.18 } },
};

const reveals = {
  up: fadeUp,
  left: {
    hidden: { opacity: 0, x: -70 },
    show: { opacity: 1, x: 0, transition: { duration: 1, ease } },
  },
  right: {
    hidden: { opacity: 0, x: 70 },
    show: { opacity: 1, x: 0, transition: { duration: 1, ease } },
  },
  zoom: {
    hidden: { opacity: 0, scale: 0.8 },
    show: { opacity: 1, scale: 1, transition: { duration: 1, ease } },
  },
  flip: {
    hidden: { opacity: 0, rotateX: -70, y: 30, transformPerspective: 800 },
    show: { opacity: 1, rotateX: 0, y: 0, transformPerspective: 800, transition: { duration: 1, ease } },
  },
} satisfies Record<string, Variants>;

export type RevealFrom = keyof typeof reveals;

export function Reveal({
  children,
  className = "",
  variants,
  from = "up",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  variants?: Variants;
  from?: RevealFrom;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      variants={variants ?? reveals[from]}
      transition={delay ? { delay } : undefined}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
    >
      {children}
    </motion.div>
  );
}

/** Teks muncul kata demi kata (naik dan memudar). */
export function Words({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  return (
    <motion.span
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045, delayChildren: delay } } }}
    >
      {text.split(" ").map((w, i, all) => (
        <motion.span
          key={i}
          className="inline-block"
          variants={{
            hidden: { opacity: 0, y: 18 },
            show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
          }}
        >
          {w}
          {i < all.length - 1 && " "}
        </motion.span>
      ))}
    </motion.span>
  );
}

export function Section({
  id,
  eyebrow,
  title,
  children,
  light = false,
  tight = false,
  wide = false,
}: {
  id?: string;
  eyebrow?: string;
  title?: string;
  children: ReactNode;
  light?: boolean;
  /** Jarak atas-bawah dan judul lebih rapat di layar kecil (agar muat satu layar HP). */
  tight?: boolean;
  /** Isi tidak dibatasi lebar kolom (untuk konten selebar layar, mis. pita foto). */
  wide?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // Dua bola cahaya bergeser berlawanan arah saat di-scroll (efek parallax).
  const orbA = useTransform(scrollYProgress, [0, 1], ["-12%", "14%"]);
  const orbB = useTransform(scrollYProgress, [0, 1], ["14%", "-12%"]);

  return (
    <section
      ref={ref}
      id={id}
      className={`relative overflow-hidden px-4 md:px-6 ${tight ? "py-6 md:py-24" : "py-24"} ${light ? "bg-night-alt text-snow" : "bg-night text-snow"}`}
    >
      <div className="bg-songket pointer-events-none absolute inset-0" />
      {!light && <div className="bg-dots pointer-events-none absolute inset-0" />}
      <motion.div
        style={{ y: orbA }}
        className="pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-accent)_22%,transparent),transparent_70%)] will-change-transform"
        aria-hidden
      />
      <motion.div
        style={{ y: orbB }}
        className="pointer-events-none absolute -right-24 bottom-10 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-accent-2)_18%,transparent),transparent_70%)] will-change-transform"
        aria-hidden
      />
      <div className={`relative mx-auto text-center ${wide ? "" : "max-w-3xl"}`}>
        {(eyebrow || title) && (
          <div className={tight ? "mb-3 md:mb-12" : "mb-12"}>
            {eyebrow && (
              <motion.p
                className="mb-2 font-script text-3xl text-accent md:text-4xl"
                initial={{ opacity: 0, letterSpacing: "0.3em", y: 14 }}
                whileInView={{ opacity: 1, letterSpacing: "0em", y: 0 }}
                viewport={{ once: true, margin: "-80px" }}
                transition={{ duration: 1.2, ease }}
              >
                {eyebrow}
              </motion.p>
            )}
            {title && (
              <h2 className="mb-5 font-serif text-3xl tracking-wide md:text-4xl">
                <Words text={title} delay={0.2} />
              </h2>
            )}
            <Divider />
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
