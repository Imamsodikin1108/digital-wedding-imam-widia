import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

/*
 * Penyimpanan ucapan & RSVP tamu (dipakai oleh app/api/wishes/route.ts).
 *
 * Dua mode, dipilih otomatis:
 *  1. Neon (Postgres) — jika DATABASE_URL (atau POSTGRES_URL dari integrasi Vercel) terisi. Wajib untuk hosting serverless (Vercel).
 *                       Tabel "imam_widia_wishes" dibuat otomatis saat pertama dipakai.
 *  2. Berkas JSON     — data/wishes.json (atau WISHES_FILE). Cocok untuk komputer sendiri / VPS / Docker dengan volume.
 */

export const STATUSES = ["Hadir", "Tidak Hadir", "Masih Ragu"] as const;
export type Status = (typeof STATUSES)[number];

export type Wish = {
  id: string;
  name: string;
  status: Status;
  message: string;
  createdAt: string; // ISO
};

export const LIMITS = { name: 60, message: 500 } as const;
const MAX_STORED = 1000; // mode berkas: ucapan terlama dibuang bila lebih dari ini (Neon tidak dibatasi)

export class StorageNotConfiguredError extends Error {}

/* ---------- Validasi ---------- */
export function parseWishInput(body: unknown): { ok: true; value: Pick<Wish, "name" | "status" | "message"> } | { ok: false; error: string } {
  if (typeof body !== "object" || body === null) return { ok: false, error: "Data tidak valid." };
  const { name, status, message } = body as Record<string, unknown>;
  if (typeof name !== "string" || typeof message !== "string" || typeof status !== "string") {
    return { ok: false, error: "Data tidak valid." };
  }
  // Buang karakter kontrol; rapikan spasi.
  const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const n = clean(name).replace(/\s+/g, " ").trim();
  const m = clean(message).replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!n) return { ok: false, error: "Nama wajib diisi." };
  if (!m) return { ok: false, error: "Ucapan wajib diisi." };
  if (n.length > LIMITS.name) return { ok: false, error: `Nama maksimal ${LIMITS.name} karakter.` };
  if (m.length > LIMITS.message) return { ok: false, error: `Ucapan maksimal ${LIMITS.message} karakter.` };
  if (!(STATUSES as readonly string[]).includes(status)) return { ok: false, error: "Status kehadiran tidak valid." };
  return { ok: true, value: { name: n, status: status as Status, message: m } };
}

export function newWish(input: Pick<Wish, "name" | "status" | "message">): Wish {
  return { id: randomUUID(), ...input, createdAt: new Date().toISOString() };
}

/* ---------- Penyimpanan ---------- */
type Listing = { wishes: Wish[]; total: number };
type Store = {
  list(limit: number): Promise<Listing>;
  add(wish: Wish): Promise<void>;
};

const isWish = (v: unknown): v is Wish => {
  if (typeof v !== "object" || v === null) return false;
  const w = v as Record<string, unknown>;
  return typeof w.id === "string" && typeof w.name === "string" && typeof w.message === "string" && typeof w.status === "string" && typeof w.createdAt === "string";
};

/* Berkas JSON */
function fileStore(): Store {
  const file = process.env.WISHES_FILE || path.join(process.cwd(), "data", "wishes.json");

  const read = async (): Promise<Wish[]> => {
    try {
      // turbopackIgnore: jalur file ini dinamis (dari env); tanpa ini Next menelusuri & menyertakan seluruh proyek ke build server.
      const parsed: unknown = JSON.parse(await fs.readFile(/*turbopackIgnore: true*/ file, "utf8"));
      return Array.isArray(parsed) ? parsed.filter(isWish) : [];
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw e;
    }
  };

  // Antrean tulis: permintaan yang datang bersamaan dijalankan satu per satu agar tidak saling menimpa.
  let queue: Promise<unknown> = Promise.resolve();

  return {
    async list(limit) {
      await queue.catch(() => {});
      const all = await read();
      return { wishes: all.slice(0, limit), total: all.length };
    },
    add(wish) {
      const job = queue
        .catch(() => {})
        .then(async () => {
          const all = [wish, ...(await read())].slice(0, MAX_STORED);
          await fs.mkdir(path.dirname(file), { recursive: true });
          const tmp = `${file}.${process.pid}.tmp`;
          await fs.writeFile(tmp, JSON.stringify(all, null, 2), "utf8");
          await fs.rename(tmp, file);
        });
      queue = job;
      return job;
    },
  };
}

/* Neon (Postgres lewat HTTP; cocok untuk serverless) */
type WishRow = { id: string; name: string; status: string; message: string; created_at: Date | string; total: string | number };

function neonStore(url: string): Store {
  const sql = neon(url);

  // Nama tabel sengaja khusus proyek ini ("imam_widia_wishes"): database Neon bisa dipakai bersama aplikasi lain
  // yang punya tabel "wishes" dengan struktur berbeda, dan itu tidak boleh disentuh.
  // Buat tabel bila belum ada; cukup sekali per instance server. Gagal -> boleh dicoba lagi pada permintaan berikutnya.
  let ready: Promise<unknown> | undefined;
  const ensureTable = () => {
    ready ??= sql`
      CREATE TABLE IF NOT EXISTS imam_widia_wishes (
        id         text PRIMARY KEY,
        name       text NOT NULL,
        status     text NOT NULL,
        message    text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `.then(() => sql`CREATE INDEX IF NOT EXISTS imam_widia_wishes_created_at_idx ON imam_widia_wishes (created_at DESC)`)
      .catch((e) => {
        ready = undefined;
        throw e;
      });
    return ready;
  };

  return {
    async list(limit) {
      await ensureTable();
      // count(*) OVER() = jumlah seluruh baris sebelum LIMIT, jadi cukup satu permintaan.
      const rows = (await sql`
        SELECT id, name, status, message, created_at, count(*) OVER() AS total
        FROM imam_widia_wishes
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `) as WishRow[];
      const wishes: Wish[] = rows.map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status as Status,
        message: r.message,
        createdAt: new Date(r.created_at).toISOString(),
      }));
      return { wishes, total: rows.length ? Number(rows[0].total) : 0 };
    },
    async add(wish) {
      await ensureTable();
      await sql`
        INSERT INTO imam_widia_wishes (id, name, status, message, created_at)
        VALUES (${wish.id}, ${wish.name}, ${wish.status}, ${wish.message}, ${wish.createdAt})
      `;
    },
  };
}

let store: Store | undefined;
function getStore(): Store {
  if (store) return store;
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) return (store = neonStore(url));
  // Di hosting serverless, disk hanya-baca / sementara: ucapan akan hilang. Lebih baik gagal dengan pesan jelas.
  if (process.env.VERCEL) {
    throw new StorageNotConfiguredError("Set DATABASE_URL (connection string Neon) di Environment Variables Vercel.");
  }
  return (store = fileStore());
}

export const listWishes = (limit = 100) => getStore().list(limit);
export const addWish = (wish: Wish) => getStore().add(wish);
