import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

/*
 * Penyimpanan ucapan & RSVP tamu (dipakai oleh app/api/wishes/route.ts).
 *
 * Dua mode, dipilih otomatis:
 *  1. Upstash Redis  — jika UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN terisi
 *                      (atau KV_REST_API_URL + KV_REST_API_TOKEN dari integrasi Vercel). Wajib untuk hosting serverless (Vercel).
 *  2. Berkas JSON    — data/wishes.json (atau WISHES_FILE). Cocok untuk komputer sendiri / VPS / Docker dengan volume.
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
const MAX_STORED = 1000; // ucapan terlama dibuang bila lebih dari ini
const REDIS_KEY = "wishes:imam-widia";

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

/* Upstash Redis (REST) */
function upstashStore(url: string, token: string): Store {
  const base = url.replace(/\/+$/, "");
  const call = async (path: string, body: unknown) => {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Upstash ${res.status}`);
    return res.json() as Promise<unknown>;
  };

  return {
    async list(limit) {
      const out = (await call("/pipeline", [
        ["LRANGE", REDIS_KEY, 0, limit - 1],
        ["LLEN", REDIS_KEY],
      ])) as { result?: unknown; error?: string }[];
      const rows = Array.isArray(out[0]?.result) ? (out[0].result as unknown[]) : [];
      const wishes: Wish[] = [];
      for (const row of rows) {
        try {
          const v: unknown = typeof row === "string" ? JSON.parse(row) : row;
          if (isWish(v)) wishes.push(v);
        } catch {
          /* lewati baris rusak */
        }
      }
      const total = typeof out[1]?.result === "number" ? out[1].result : wishes.length;
      return { wishes, total };
    },
    async add(wish) {
      const out = (await call("/pipeline", [
        ["LPUSH", REDIS_KEY, JSON.stringify(wish)],
        ["LTRIM", REDIS_KEY, 0, MAX_STORED - 1],
      ])) as { error?: string }[];
      if (out.some((o) => o.error)) throw new Error("Upstash command failed");
    },
  };
}

let store: Store | undefined;
function getStore(): Store {
  if (store) return store;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return (store = upstashStore(url, token));
  // Di hosting serverless, disk hanya-baca / sementara: ucapan akan hilang. Lebih baik gagal dengan pesan jelas.
  if (process.env.VERCEL) {
    throw new StorageNotConfiguredError("Set UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN di environment hosting.");
  }
  return (store = fileStore());
}

export const listWishes = (limit = 100) => getStore().list(limit);
export const addWish = (wish: Wish) => getStore().add(wish);
