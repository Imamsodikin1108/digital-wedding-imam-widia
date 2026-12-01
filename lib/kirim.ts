import { wedding } from "./data";

/*
 * Logika halaman /kirim: impor daftar tamu (nama + nomor WhatsApp), buat tautan undangan personal
 * dan pesan WhatsApp-nya. Semua berjalan di browser; nomor tamu tidak pernah dikirim ke server.
 */

export type GuestRow = {
  line: number; // nomor baris di daftar yang ditempel (mulai 1)
  name: string;
  phone: string; // format wa.me: hanya angka dengan kode negara, mis. 6281234567890; kosong bila tidak terbaca
  error: string | null;
};

/* ---------- Nomor telepon ---------- */
// Excel/Sheets mengubah angka panjang jadi notasi ilmiah (6.28E+12) bila kolom tidak berformat Teks; angka aslinya sudah hilang.
const SCI_ERROR = "Nomor berubah jadi notasi ilmiah (mis. 6.28E+12). Format kolom nomor sebagai Teks, lalu ketik ulang nomornya";

export function normalizePhone(input: string): { ok: true; phone: string } | { ok: false; error: string } {
  const s = input.trim().replace(/\.0+$/, ""); // "6281234567890.0" (sisa ekspor Excel)
  if (/\d[.,]?\d*E\+?\d+/i.test(s)) return { ok: false, error: SCI_ERROR };
  const plus = s.startsWith("+");
  let d = s.replace(/\D/g, "");
  if (!d) return { ok: false, error: "Nomor kosong" };

  if (d.startsWith("00")) d = d.slice(2); // 0062... / 0060...
  else if (!plus) {
    if (d.startsWith("0")) d = "62" + d.slice(1); // 0812... -> 62812...
    else if (d.startsWith("8")) d = "62" + d; // 812... (nol di depan hilang karena format angka)
  }
  if (d.startsWith("620")) d = "62" + d.slice(3); // "+62 0812..." salah ketik

  if (d.startsWith("62")) {
    if (!/^628\d{8,11}$/.test(d)) return { ok: false, error: "Bukan nomor HP Indonesia yang valid (harus 08… / +62 8…)" };
    return { ok: true, phone: d };
  }
  if (!plus) return { ok: false, error: "Awali dengan 0 atau kode negara (mis. +62)" };
  if (d.length < 9 || d.length > 15) return { ok: false, error: "Panjang nomor tidak wajar" };
  return { ok: true, phone: d };
}

/* ---------- Membaca daftar tamu ---------- */
const PHONE_FIELD = /^\+?\d[\d\s().-]{6,}$/;

export function detectDelimiter(text: string): string | null {
  if (text.includes("\t")) return "\t"; // salin-tempel dari Excel / Google Sheets
  const semi = (text.match(/;/g) ?? []).length;
  const comma = (text.match(/,/g) ?? []).length;
  if (!semi && !comma) return null;
  return semi >= comma ? ";" : ","; // CSV Excel Indonesia memakai titik koma
}

function splitFields(line: string, delim: string | null): string[] {
  if (!delim) return [line.trim()];
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += c;
    } else if (c === '"' && cur === "") quoted = true;
    else if (c === delim) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out.map((f) => f.trim());
}

const cleanName = (s: string) => s.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();

function extract(raw: string, delim: string | null): { name: string; phoneRaw: string } | null {
  const fields = splitFields(raw, delim).filter(Boolean);
  if (fields.length >= 2) {
    const idx = fields.findIndex((f) => PHONE_FIELD.test(f));
    if (idx >= 0) {
      // Kolom lain = nama; kolom angka pendek (nomor urut "1", "2", ...) dibuang.
      const name = fields.filter((f, i) => i !== idx && !/^\d{1,4}$/.test(f)).join(" ");
      return { name: cleanName(name), phoneRaw: fields[idx] };
    }
  }
  // Satu kolom: "Nama 0812..." atau "0812... Nama"
  const line = fields.join(" ").trim();
  let m = line.match(/^(.*?\S)[\s:–—-]+(\+?\d[\d\s().-]{6,}\d)$/);
  if (m) return { name: cleanName(m[1]), phoneRaw: m[2] };
  m = line.match(/^(\+?\d[\d\s().-]{6,}\d)[\s:–—-]+(.*\S)$/);
  if (m) return { name: cleanName(m[2]), phoneRaw: m[1] };
  if (PHONE_FIELD.test(line)) return { name: "", phoneRaw: line }; // hanya nomor, tanpa nama
  return null;
}

const HEADER_HINT = /nama|name|nomor|no\.?\s*(hp|wa)|telepon|telp|phone|\bhp\b|\bwa\b|whatsapp/i;

/*
 * Jika baris pertama berisi judul kolom yang jelas (ada kolom Nama dan kolom Nomor/HP/WA), baris-baris berikutnya dibaca
 * menurut kolom itu, jadi kolom lain (Catatan, No urut, dst.) tidak ikut tergabung ke nama tamu.
 * Tanpa judul kolom, kolom dikenali dari bentuk isinya (lihat extract).
 */
type Cols = { name: number; phone: number };

function headerCols(fields: string[]): Cols | null {
  const low = fields.map((f) => f.toLowerCase());
  const name = low.findIndex((f) => /\b(nama|name)\b/.test(f));
  const phone = low.findIndex((f) => /\bhp\b|\bwa\b|whatsapp|telp|telepon|phone|ponsel|handphone|^nomor$/.test(f)); // "Nomor Urut" bukan nomor HP
  return name >= 0 && phone >= 0 && name !== phone ? { name, phone } : null;
}

const extractMapped = (raw: string, delim: string | null, cols: Cols) => {
  const f = splitFields(raw, delim);
  return { name: cleanName(f[cols.name] ?? ""), phoneRaw: (f[cols.phone] ?? "").trim() };
};

export function parseGuests(text: string): GuestRow[] {
  const delim = detectDelimiter(text);
  const rows: GuestRow[] = [];
  const seen = new Map<string, number>(); // nomor -> baris pertama yang memakainya
  let first = true;
  let cols: Cols | null = null;

  text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((raw, i) => {
      if (!raw.trim()) return;
      if (/^sep=.$/i.test(raw.trim())) return; // petunjuk pemisah kolom di baris pertama CSV untuk Excel
      const line = i + 1;
      const isFirst = first;
      first = false;

      if (isFirst) {
        cols = headerCols(splitFields(raw, delim));
        if (cols) return; // baris judul kolom
      }

      const ex = cols ? extractMapped(raw, delim, cols) : extract(raw, delim);
      if (cols && ex && !ex.phoneRaw) {
        rows.push({ line, name: ex.name, phone: "", error: "Nomor tidak ditemukan" });
        return;
      }
      if (!ex) {
        if (isFirst && HEADER_HINT.test(raw)) return; // baris judul kolom ("Nama, Nomor HP")
        const error = /\d[.,]\d+E\+?\d+/i.test(raw) ? SCI_ERROR : "Nomor tidak ditemukan";
        rows.push({ line, name: cleanName(raw), phone: "", error });
        return;
      }
      const p = normalizePhone(ex.phoneRaw);
      if (!p.ok) {
        rows.push({ line, name: ex.name, phone: ex.phoneRaw, error: p.error });
        return;
      }
      if (!ex.name) {
        rows.push({ line, name: "", phone: p.phone, error: "Nama kosong" });
        return;
      }
      const dup = seen.get(p.phone);
      if (dup !== undefined) {
        rows.push({ line, name: ex.name, phone: p.phone, error: `Nomor sama dengan baris ${dup}` });
        return;
      }
      seen.set(p.phone, line);
      rows.push({ line, name: ex.name, phone: p.phone, error: null });
    });

  return rows;
}

/* ---------- Mengubah daftar ---------- */
/** Menambah satu tamu di akhir daftar (memakai pemisah kolom yang sudah dipakai daftar itu). */
export function addGuestLine(text: string, name: string, phone: string): { ok: true; text: string } | { ok: false; error: string } {
  const n = cleanName(name);
  if (!n) return { ok: false, error: "Nama wajib diisi." };
  const p = normalizePhone(phone);
  if (!p.ok) return { ok: false, error: `${p.error}.` };
  const dupe = parseGuests(text).find((r) => !r.error && r.phone === p.phone);
  if (dupe) return { ok: false, error: `Nomor ini sudah ada di daftar (${dupe.name}).` };

  const delim = detectDelimiter(text) ?? "\t";
  // Tanda kutip hanya perlu untuk CSV (koma / titik koma); pemisah tab tidak muncul di dalam nama karena spasi sudah dirapikan.
  const cell = (v: string) => (delim !== "\t" && /[",;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const line = [cell(n), cell(phone.trim())].join(delim);
  const base = text.replace(/\s+$/, "");
  return { ok: true, text: base ? `${base}\n${line}` : line };
}

/** Menghapus satu baris (nomor baris mulai 1, sama seperti GuestRow.line). */
export function removeLine(text: string, line: number) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  lines.splice(line - 1, 1);
  return lines.join("\n");
}

/* ---------- Tautan & pesan ---------- */
export const guestLink = (base: string, name: string) => `${base.trim().replace(/\/+$/, "")}/?to=${encodeURIComponent(name)}`;

// split/join (bukan replace) agar tanda "$" di nama tidak ditafsirkan khusus.
export const fillTemplate = (template: string, name: string, link: string) => template.split("{nama}").join(name).split("{link}").join(link);

export const waUrl = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

/** Pesan bawaan, disusun dari lib/data.ts. {nama} dan {link} diganti per tamu. */
export function defaultTemplate() {
  const tanggal = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(wedding.date));
  // Acara pada tanggal pernikahan (Akad, Resepsi) dipisah dari acara bertanggal sendiri (Ngunduh Mantu).
  const main = wedding.events.filter((e) => !e.date);
  const [first] = main;
  const extra = wedding.events.flatMap((e) =>
    e.date
      ? [
          "",
          `*${e.title}*`,
          new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(
            new Date(`${e.date}T12:00:00+07:00`),
          ),
          ...(e.time ? [e.time] : []),
          `Lokasi: ${e.address}`,
          `Peta: ${e.map}`,
        ]
      : [],
  );
  // Nama lengkap tanpa gelar ("Imam Sodikin, S.Kom." -> "Imam Sodikin"); pesan ini ditulis oleh calon pengantin pria sendiri.
  const groomFull = wedding.groom.full.split(",")[0].trim();
  const brideFull = wedding.bride.full.split(",")[0].trim();
  return [
    "Assalamu’alaikum Wr. Wb.",
    "",
    "Kepada Yth.",
    "{nama}",
    "",
    `Dengan memohon rahmat dan ridho Allah SWT, saya ${groomFull} bersama calon istri saya, ${brideFull}, bermaksud melangsungkan pernikahan. Dengan segala kerendahan hati, kami mengundang Bapak/Ibu/Saudara/i untuk hadir dan memberikan doa restu pada acara kami:`,
    "",
    `*${wedding.groom.name} & ${wedding.bride.name}*`,
    tanggal,
    ...main.map((e) => (e.time ? `${e.title}: ${e.time}` : e.title)),
    `Lokasi: ${first.address}`,
    `Peta: ${first.map}`,
    ...extra,
    "",
    "Undangan digital beserta informasi lengkapnya dapat dibuka di tautan berikut:",
    "{link}",
    "",
    "Kehadiran dan doa restu Bapak/Ibu/Saudara/i merupakan kehormatan dan kebahagiaan bagi kami. Atas perhatian dan kehadirannya, kami ucapkan terima kasih.",
    "",
    "Wassalamu’alaikum Wr. Wb.",
    "",
    "Hormat kami,",
    `${wedding.groom.name} & ${wedding.bride.name}`,
  ].join("\n");
}

/* ---------- Ekspor ---------- */
const csvCell = (v: string) => (/[",\n\r;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV (dengan BOM agar Excel membaca UTF-8) berisi nama, nomor, tautan, dan pesan lengkap tiap tamu. */
export function toCsv(rows: { name: string; phone: string; link: string; message: string }[]) {
  const lines = [["Nama", "Nomor WhatsApp", "Link Undangan", "Pesan"], ...rows.map((r) => [r.name, r.phone, r.link, r.message])];
  return "﻿" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n");
}
