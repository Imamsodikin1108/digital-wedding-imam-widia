import { connection, type NextRequest } from "next/server";
import { StorageNotConfiguredError, addWish, listWishes, newWish, parseWishInput } from "@/lib/wishes";

// Ucapan & RSVP tamu: GET = daftar ucapan (terbaru dulu), POST = kirim ucapan baru. Penyimpanan: lib/wishes.ts.

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY = 4000; // byte kasar; ucapan maksimal 500 karakter

// Pembatas kecepatan sederhana per IP (di memori; cukup untuk menahan spam iseng).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  const blocked = recent.length >= MAX_PER_WINDOW;
  if (!blocked) recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return blocked;
}

function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

function failure(e: unknown) {
  if (e instanceof StorageNotConfiguredError) {
    console.error("[wishes]", e.message);
    return Response.json({ error: "Penyimpanan ucapan belum disiapkan." }, { status: 503, headers: NO_STORE });
  }
  console.error("[wishes]", e);
  return Response.json({ error: "Terjadi kesalahan. Silakan coba lagi." }, { status: 500, headers: NO_STORE });
}

export async function GET() {
  await connection(); // selalu dijalankan saat ada permintaan, jangan di-prerender saat build
  try {
    const { wishes, total } = await listWishes(100);
    return Response.json({ wishes, total }, { headers: NO_STORE });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: NextRequest) {
  const text = await req.text();
  if (text.length > MAX_BODY) return Response.json({ error: "Data terlalu besar." }, { status: 413, headers: NO_STORE });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Data tidak valid." }, { status: 400, headers: NO_STORE });
  }

  // Kolom jebakan "website": manusia tidak melihatnya, bot biasanya mengisinya. Pura-pura berhasil, jangan simpan.
  if (typeof body === "object" && body !== null && typeof (body as { website?: unknown }).website === "string" && (body as { website: string }).website.trim()) {
    return Response.json({ ok: true }, { status: 201, headers: NO_STORE });
  }

  const parsed = parseWishInput(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400, headers: NO_STORE });

  if (rateLimited(clientIp(req))) {
    return Response.json({ error: "Terlalu sering mengirim. Coba lagi beberapa menit lagi." }, { status: 429, headers: NO_STORE });
  }

  try {
    const wish = newWish(parsed.value);
    await addWish(wish);
    return Response.json({ wish }, { status: 201, headers: NO_STORE });
  } catch (e) {
    return failure(e);
  }
}
