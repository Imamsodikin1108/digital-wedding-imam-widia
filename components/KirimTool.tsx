"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { addGuestLine, defaultTemplate, fillTemplate, guestLink, parseGuests, removeLine, toCsv, waUrl, type GuestRow } from "@/lib/kirim";
import { readXlsxRows, rowsToText } from "@/lib/xlsx";

/*
 * Halaman /kirim: impor daftar tamu (nama + nomor WhatsApp) -> pesan personal -> buka chat WhatsApp tiap tamu.
 * WhatsApp tidak mengizinkan kirim massal otomatis dari situs, jadi tiap tamu dibuka satu per satu dengan pesan
 * yang sudah terisi; pengirim tinggal menekan Kirim. Semua data hanya ada di browser ini (localStorage).
 */

// template: v2 karena pesan bawaan diganti (v1 menyimpan pesan bawaan lama). Pesan hanya disimpan bila diubah pengguna.
const KEY = { list: "kirim:v1:list", template: "kirim:v2:template", base: "kirim:v1:base", sent: "kirim:v1:sent" } as const;

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* mode privat / penyimpanan penuh: abaikan, halaman tetap jalan */
    }
  },
  remove(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* abaikan */
    }
  },
};

const SAMPLE = "Bapak Budi Santoso\t081234567890\nIbu Siti Aminah\t0813-1111-2222\nKeluarga Pak Agus\t+62 856 7777 8888";

const field =
  "w-full rounded-xl border border-accent/40 bg-ink-2/70 px-4 py-3 text-snow placeholder:text-snow/40 outline-none transition focus:border-accent-2 focus:ring-2 focus:ring-accent/40";
const btnPrimary =
  "inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-accent-2 disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "inline-flex items-center justify-center rounded-full border border-accent px-4 py-2 text-sm text-accent transition hover:bg-accent hover:text-ink disabled:cursor-not-allowed disabled:opacity-50";
const card = "rounded-2xl border border-accent/30 bg-ink-2/60 p-5 sm:p-6";
const MAX_FILE = 5 * 1024 * 1024;

// CSV dari Excel kadang berbentuk "ANSI" (Windows-1252), bukan UTF-8.
function decodeText(buf: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

// Alamat yang hanya bisa dibuka di komputer sendiri (tamu tidak akan bisa membuka tautannya).
const isLocalAddress = (u: string) => /localhost|127\.0\.0\.1|\[::1\]|(^|\/\/)(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u);

export default function KirimTool() {
  const [text, setText] = useState("");
  const [template, setTemplate] = useState(defaultTemplate);
  const [base, setBase] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const [onlyPending, setOnlyPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Muat data tersimpan setelah halaman tampil di browser (bukan saat render server).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- memuat localStorage hanya mungkin setelah mount */
    setText(store.get(KEY.list) ?? "");
    setTemplate(store.get(KEY.template) ?? defaultTemplate());
    setBase(store.get(KEY.base) ?? window.location.origin);
    try {
      const s: unknown = JSON.parse(store.get(KEY.sent) ?? "[]");
      if (Array.isArray(s)) setSent(s.filter((x): x is string => typeof x === "string"));
    } catch {
      /* data rusak: mulai dari kosong */
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (loaded) store.set(KEY.list, text);
  }, [loaded, text]);
  useEffect(() => {
    if (!loaded) return;
    // Simpan hanya jika pesan sudah diubah; selama masih sama dengan bawaan, selalu pakai bawaan terbaru.
    if (template === defaultTemplate()) store.remove(KEY.template);
    else store.set(KEY.template, template);
  }, [loaded, template]);
  useEffect(() => {
    if (loaded) store.set(KEY.base, base);
  }, [loaded, base]);
  useEffect(() => {
    if (loaded) store.set(KEY.sent, JSON.stringify(sent));
  }, [loaded, sent]);
  useEffect(() => () => clearTimeout(noteTimer.current), []);

  const rows = useMemo(() => parseGuests(text), [text]);
  const valid = useMemo(() => rows.filter((r) => !r.error), [rows]);
  const invalid = useMemo(() => rows.filter((r) => r.error), [rows]);
  const sentSet = useMemo(() => new Set(sent), [sent]);
  const pending = useMemo(() => valid.filter((r) => !sentSet.has(r.phone)), [valid, sentSet]);
  const sentCount = valid.length - pending.length;
  const shown = onlyPending ? pending : valid;

  const flash = (msg: string) => {
    setNote(msg);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 4000);
  };

  const linkFor = (r: GuestRow) => guestLink(base, r.name);
  const messageFor = (r: GuestRow) => fillTemplate(template, r.name, linkFor(r));
  const waFor = (r: GuestRow) => waUrl(r.phone, messageFor(r));

  const mark = (phone: string, done: boolean) =>
    setSent((s) => (done ? (s.includes(phone) ? s : [...s, phone]) : s.filter((p) => p !== phone)));

  const openNext = () => {
    const r = pending[0];
    if (!r) return;
    window.open(waFor(r), "_blank", "noopener,noreferrer");
    mark(r.phone, true);
  };

  const copy = async (r: GuestRow) => {
    try {
      await navigator.clipboard.writeText(messageFor(r));
      flash(`Pesan untuk ${r.name} disalin.`);
    } catch {
      flash("Tidak bisa menyalin otomatis. Salin dari kotak pratinjau di atas.");
    }
  };

  const download = () => {
    const csv = toCsv(valid.map((r) => ({ name: r.name, phone: r.phone, link: linkFor(r), message: messageFor(r) })));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "daftar-undangan-imam-widia.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE) {
      flash("File terlalu besar (maksimal 5 MB).");
      return;
    }
    let content: string;
    try {
      if (/\.xlsx$/i.test(file.name)) content = rowsToText(await readXlsxRows(await file.arrayBuffer()));
      else if (/\.(xls|ods|numbers)$/i.test(file.name)) {
        flash("Format .xls lama belum didukung. Simpan sebagai .xlsx atau CSV, lalu pilih lagi.");
        return;
      } else content = decodeText(await file.arrayBuffer());
    } catch {
      flash("File tidak bisa dibaca. Pastikan formatnya .xlsx atau CSV dan tidak rusak atau diberi kata sandi.");
      return;
    }
    const parsed = parseGuests(content);
    if (parsed.length === 0) {
      flash("File ini belum berisi tamu. Isi nama dan nomor di baris di bawah judul kolom, lalu pilih lagi.");
      return;
    }
    if (text.trim() && !window.confirm("Ganti daftar tamu yang sekarang dengan isi file ini?")) return;
    setText(content);
    const ok = parsed.filter((r) => !r.error).length;
    const bad = parsed.length - ok;
    flash(`${ok} tamu dibaca dari “${file.name}”${bad ? `, ${bad} baris bermasalah` : ""}.`);
  };

  const addGuest = (e: FormEvent) => {
    e.preventDefault();
    const r = addGuestLine(text, newName, newPhone);
    if (!r.ok) {
      setAddError(r.error);
      return;
    }
    setText(r.text);
    setNewName("");
    setNewPhone("");
    setAddError(null);
    nameRef.current?.focus(); // siap mengetik tamu berikutnya
  };

  const removeRow = (line: number) => setText((t) => removeLine(t, line));

  const clearAll = () => {
    if (!window.confirm("Hapus seluruh daftar tamu dan status terkirim dari browser ini?")) return;
    setText("");
    setSent([]);
  };

  const previewName = valid[0]?.name ?? "Bapak/Ibu (contoh)";
  const preview = fillTemplate(template, previewName, guestLink(base || "https://alamat-situs-anda", previewName));
  const next = pending[0];

  return (
    <main className="min-h-dvh bg-ink px-4 py-10 text-snow sm:py-14">
      <div className="mx-auto max-w-3xl space-y-8">
        <header>
          <p className="font-label text-xs uppercase tracking-[0.3em] text-accent-2">Khusus pengelola undangan</p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Kirim Undangan via WhatsApp</h1>
          <p className="mt-3 max-w-2xl text-lg text-snow/75">
            Impor nama dan nomor tamu, lalu kirim undangan dengan tautan personal (“Kepada Yth. nama tamu”). Karena aturan WhatsApp, chat tiap tamu
            dibuka satu per satu dengan pesan yang sudah terisi, dan Anda tinggal menekan Kirim.
          </p>
          <p className="mt-2 text-sm text-snow/60">Daftar tamu hanya disimpan di browser ini dan tidak dikirim ke server mana pun.</p>
        </header>

        {/* 1. Daftar tamu */}
        <section className={card} aria-labelledby="h-tamu">
          <h2 id="h-tamu" className="font-serif text-xl">
            1. Daftar tamu
          </h2>
          <p className="mt-1 text-snow/70">Isi dengan salah satu cara di bawah, atau gabungkan keduanya. Nomor boleh berformat 0812…, +62 812…, atau 62812….</p>

          <form onSubmit={addGuest} className="mt-4 rounded-xl border border-accent/25 bg-ink/60 p-4">
            <p className="font-serif text-snow">A. Tambah tamu satu per satu</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input
                ref={nameRef}
                className={field}
                placeholder="Nama tamu"
                aria-label="Nama tamu"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setAddError(null);
                }}
                maxLength={80}
                autoComplete="off"
              />
              <input
                className={field}
                placeholder="Nomor WhatsApp, mis. 0812…"
                aria-label="Nomor WhatsApp"
                value={newPhone}
                onChange={(e) => {
                  setNewPhone(e.target.value);
                  setAddError(null);
                }}
                inputMode="tel"
                maxLength={24}
                autoComplete="off"
              />
              <button type="submit" className={btnPrimary}>
                Tambah
              </button>
            </div>
            {addError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {addError}
              </p>
            )}
          </form>

          <div className="mt-4 rounded-xl border border-accent/25 bg-ink/60 p-4">
            <p className="font-serif text-snow">B. Impor banyak tamu sekaligus</p>
            <p className="mt-1 text-sm text-snow/70">
              Unduh template Excel, isi nama dan nomor tamu, lalu pilih filenya di sini. File CSV juga bisa, atau salin kolom Nama dan Nomor HP dari
              Excel / Google Sheets lalu tempel di kotak di bawah.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a href="/template-daftar-tamu.xlsx" download="Template-Daftar-Tamu-Imam-Widia.xlsx" className={btnPrimary}>
                Unduh template Excel
              </a>
              <label className={`${btnGhost} cursor-pointer`}>
                Pilih file Excel / CSV
                <input
                  type="file"
                  accept=".xlsx,.csv,.tsv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="sr-only"
                  onChange={onFile}
                />
              </label>
            </div>
          </div>

          <label htmlFor="tamu" className="mt-4 block font-serif text-snow">
            Daftar tamu
          </label>
          <p className="text-sm text-snow/60">Isinya bisa diedit langsung di kotak ini; satu tamu per baris.</p>
          <textarea
            id="tamu"
            className={`${field} mt-2 min-h-40 font-mono text-sm`}
            placeholder={"Bapak Budi Santoso\t081234567890\nIbu Siti Aminah\t0813-1111-2222"}
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className={btnGhost} onClick={() => setText(SAMPLE)} disabled={!!text.trim()}>
              Isi contoh
            </button>
            <button type="button" className="px-2 text-sm text-snow/60 underline hover:text-snow disabled:opacity-40" onClick={clearAll} disabled={!text && !sent.length}>
              Hapus daftar
            </button>
          </div>
          <p className="mt-3 text-sm text-snow/60">
            Jika membuat daftar sendiri di Excel, format kolom nomor sebagai Teks agar angka 0 di depan tidak hilang (template sudah begitu).
          </p>

          {rows.length > 0 && (
            <p className="mt-4 text-snow/85" aria-live="polite">
              <b>{valid.length}</b> tamu siap dikirim
              {invalid.length > 0 && (
                <>
                  , <b className="text-red-600">{invalid.length}</b> baris bermasalah
                </>
              )}
              .
            </p>
          )}
          {invalid.length > 0 && (
            <ul className="mt-3 space-y-2 rounded-xl border border-red-500/40 bg-red-500/5 p-4 text-sm">
              {invalid.map((r) => (
                <li key={r.line} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="text-snow/60">Baris {r.line}:</span> <span className="break-all">{r.name || r.phone || "(kosong)"}</span> —{" "}
                    <span className="text-red-600">{r.error}</span>
                  </span>
                  <button type="button" className="text-xs text-snow/60 underline hover:text-snow" onClick={() => removeRow(r.line)}>
                    Hapus baris
                  </button>
                </li>
              ))}
              <li className="text-snow/60">Perbaiki di kotak di atas; daftar diperbarui otomatis. Baris bermasalah tidak ikut dikirim.</li>
            </ul>
          )}
        </section>

        {/* 2. Pesan */}
        <section className={card} aria-labelledby="h-pesan">
          <h2 id="h-pesan" className="font-serif text-xl">
            2. Pesan WhatsApp
          </h2>
          <p className="mt-1 text-snow/70">
            <code className="rounded bg-snow/10 px-1">{"{nama}"}</code> diganti nama tamu dan <code className="rounded bg-snow/10 px-1">{"{link}"}</code>{" "}
            diganti tautan undangan personalnya. Tanda *teks* menebalkan tulisan di WhatsApp.
          </p>

          <label htmlFor="base" className="mt-4 block text-sm text-snow/70">
            Alamat situs undangan
          </label>
          <input id="base" className={`${field} mt-1`} value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://nama-situs-anda.vercel.app" inputMode="url" />
          {base && isLocalAddress(base) && (
            <p className="mt-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-700">
              Alamat ini hanya bisa dibuka di komputer Anda sendiri, jadi tamu tidak akan bisa membuka tautannya. Buka halaman ini dari alamat situs yang
              sudah live (Vercel), atau ketik alamat situs yang benar di kolom ini.
            </p>
          )}

          <label htmlFor="pesan" className="mt-4 block text-sm text-snow/70">
            Isi pesan
          </label>
          <textarea id="pesan" className={`${field} mt-1 min-h-72 text-base`} value={template} onChange={(e) => setTemplate(e.target.value)} />
          {!template.includes("{link}") && (
            <p className="mt-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-700">Pesan belum memuat {"{link}"}, jadi tamu tidak menerima tautan undangan.</p>
          )}
          <div className="mt-2">
            <button type="button" className="text-sm text-snow/60 underline hover:text-snow" onClick={() => setTemplate(defaultTemplate())}>
              Kembalikan pesan bawaan
            </button>
          </div>

          <p className="mt-5 text-sm text-snow/70">Pratinjau untuk “{previewName}”:</p>
          <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-accent/30 bg-ink p-4 font-sans text-base text-snow/90">
            {preview}
          </pre>
        </section>

        {/* 3. Kirim */}
        <section className={card} aria-labelledby="h-kirim">
          <h2 id="h-kirim" className="font-serif text-xl">
            3. Kirim
          </h2>

          {valid.length === 0 ? (
            <p className="mt-2 text-snow/70">Isi daftar tamu di langkah 1 dulu.</p>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2 text-sm" aria-live="polite">
                <span className="rounded-full bg-snow/10 px-3 py-1">Siap kirim: {valid.length}</span>
                <span className="rounded-full bg-accent/20 px-3 py-1 text-accent">Terkirim: {sentCount}</span>
                <span className="rounded-full bg-snow/10 px-3 py-1">Belum: {pending.length}</span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className={btnPrimary} onClick={openNext} disabled={!next}>
                  {next ? `Kirim berikutnya: ${next.name}` : "Semua sudah terkirim"}
                </button>
                <button type="button" className={btnGhost} onClick={download}>
                  Unduh daftar + tautan (CSV)
                </button>
              </div>
              <p className="mt-2 text-sm text-snow/60">
                Tombol “Kirim berikutnya” membuka chat WhatsApp tamu yang belum dikirimi. Tekan Kirim di WhatsApp, kembali ke halaman ini, lalu klik lagi.
                Tamu ditandai “Terkirim” saat chat-nya dibuka.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-snow/80">
                  <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
                  Tampilkan yang belum dikirim saja
                </label>
                <button
                  type="button"
                  className="text-sm text-snow/60 underline hover:text-snow disabled:opacity-40"
                  onClick={() => window.confirm("Tandai semua tamu sebagai belum terkirim?") && setSent([])}
                  disabled={!sent.length}
                >
                  Reset status terkirim
                </button>
              </div>

              <ul className="mt-3 space-y-2">
                {shown.map((r, idx) => {
                  const done = sentSet.has(r.phone);
                  return (
                    <li key={r.line} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/25 bg-ink/60 px-4 py-3">
                      <span className="w-6 shrink-0 text-xs text-snow/50">{idx + 1}</span>
                      <div className="min-w-0 flex-1 basis-44">
                        <p className="break-words font-serif text-snow">{r.name}</p>
                        <p className="text-sm text-snow/60">+{r.phone}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs ${done ? "bg-accent/20 text-accent" : "bg-snow/10 text-snow/60"}`}>
                        {done ? "Terkirim" : "Belum"}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <a href={waFor(r)} target="_blank" rel="noopener noreferrer" onClick={() => mark(r.phone, true)} className={btnPrimary}>
                          Kirim WhatsApp
                        </a>
                        <button type="button" className={btnGhost} onClick={() => copy(r)}>
                          Salin pesan
                        </button>
                        <button type="button" className="text-xs text-snow/60 underline hover:text-snow" onClick={() => mark(r.phone, !done)}>
                          {done ? "Tandai belum" : "Tandai terkirim"}
                        </button>
                        <button type="button" className="text-xs text-snow/60 underline hover:text-snow" onClick={() => removeRow(r.line)}>
                          Hapus
                        </button>
                      </div>
                    </li>
                  );
                })}
                {shown.length === 0 && <li className="rounded-xl border border-accent/25 p-4 text-center text-snow/70">Semua tamu sudah ditandai terkirim.</li>}
              </ul>
            </>
          )}
        </section>
      </div>

      {note && (
        <p role="status" className="fixed inset-x-4 bottom-5 z-50 mx-auto w-fit max-w-md rounded-full bg-snow px-5 py-2.5 text-center text-sm text-ink shadow-xl">
          {note}
        </p>
      )}
    </main>
  );
}
