/*
 * Pembaca .xlsx minimal tanpa pustaka tambahan, hanya untuk halaman /kirim (jalan di browser):
 * membuka zip lewat DecompressionStream, lalu membaca isi SHEET PERTAMA sebagai tabel teks.
 * Sheet lain (mis. "Petunjuk" di template) diabaikan. File .xls lama dan format lain tidak didukung.
 */

const utf8 = new TextDecoder("utf-8");
const MAX_ROWS = 5000;

type Zip = { u8: Uint8Array; dv: DataView; entries: Map<string, { method: number; csize: number; offset: number }> };

function readZip(buf: ArrayBuffer): Zip {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  // Cari "end of central directory" dari belakang (komentar zip maksimal 65535 byte).
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Bukan file .xlsx yang valid");

  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries: Zip["entries"] = new Map();
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.byteLength || dv.getUint32(p, true) !== 0x02014b50) throw new Error("Struktur zip rusak");
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const offset = dv.getUint32(p + 42, true);
    const name = utf8.decode(u8.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, "/");
    entries.set(name, { method, csize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return { u8, dv, entries };
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data.slice().buffer]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readEntry(zip: Zip, name: string): Promise<string | null> {
  const e = zip.entries.get(name);
  if (!e) return null;
  const { dv, u8 } = zip;
  if (dv.getUint32(e.offset, true) !== 0x04034b50) throw new Error("Struktur zip rusak");
  const start = e.offset + 30 + dv.getUint16(e.offset + 26, true) + dv.getUint16(e.offset + 28, true);
  const raw = u8.subarray(start, start + e.csize);
  if (e.method === 0) return utf8.decode(raw);
  if (e.method === 8) return utf8.decode(await inflateRaw(raw));
  throw new Error("Jenis kompresi zip tidak didukung");
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Isi file Excel tidak bisa dibaca");
  return doc;
}

const all = (root: Document | Element, tag: string) => Array.from(root.getElementsByTagNameNS("*", tag));

/** "B12" -> 1 (indeks kolom mulai 0) */
function colIndex(ref: string) {
  let n = 0;
  for (const ch of ref.replace(/[^A-Za-z]/g, "").toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return Math.max(0, n - 1);
}

function cellText(c: Element, shared: string[]): string {
  const type = c.getAttribute("t");
  const v = all(c, "v")[0]?.textContent ?? "";
  if (type === "s") return shared[Number(v)] ?? "";
  if (type === "inlineStr") return all(c, "t").map((t) => t.textContent ?? "").join("");
  if (type === "b") return v === "1" ? "TRUE" : "FALSE";
  if (type === "str" || type === "e") return v;
  if (v === "") return "";
  // Angka murni: tulis sebagai bilangan bulat biasa (6281234567890), bukan notasi ilmiah.
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  const s = String(n);
  return /e/i.test(s) ? v : s;
}

/** Baca sheet pertama .xlsx menjadi baris-baris sel teks. */
export async function readXlsxRows(buf: ArrayBuffer): Promise<string[][]> {
  const zip = readZip(buf);

  const wbXml = await readEntry(zip, "xl/workbook.xml");
  if (!wbXml) throw new Error("Bukan file Excel (.xlsx) yang valid");
  const first = all(parseXml(wbXml), "sheet")[0];
  const rid = first?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? first?.getAttribute("r:id");

  let target = "xl/worksheets/sheet1.xml";
  const relsXml = await readEntry(zip, "xl/_rels/workbook.xml.rels");
  if (rid && relsXml) {
    const rel = all(parseXml(relsXml), "Relationship").find((r) => r.getAttribute("Id") === rid);
    const t = rel?.getAttribute("Target");
    if (t) target = t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "");
  }

  const ssXml = await readEntry(zip, "xl/sharedStrings.xml");
  const shared = ssXml ? all(parseXml(ssXml), "si").map((si) => all(si, "t").map((t) => t.textContent ?? "").join("")) : [];

  const sheetXml = await readEntry(zip, target);
  if (!sheetXml) throw new Error("Sheet pertama tidak ditemukan");

  const rows: string[][] = [];
  for (const row of all(parseXml(sheetXml), "row")) {
    if (rows.length >= MAX_ROWS) break;
    const cells: string[] = [];
    let auto = 0;
    for (const c of Array.from(row.children)) {
      if (c.localName !== "c") continue;
      const ref = c.getAttribute("r");
      const col = ref ? colIndex(ref) : auto;
      auto = col + 1;
      cells[col] = cellText(c, shared);
    }
    rows.push(Array.from(cells, (v) => v ?? ""));
  }
  return rows;
}

/**
 * Baris sel -> teks berpemisah tab (satu tamu per baris), siap dipakai parseGuests.
 * Posisi kolom dipertahankan (sel kosong tetap menjadi kolom kosong) agar judul kolom cocok dengan isinya; baris kosong dibuang.
 */
export function rowsToText(rows: string[][]) {
  return rows
    .map((r) => {
      const cells = r.map((c) => c.replace(/[\t\r\n]+/g, " ").trim());
      while (cells.length && !cells[cells.length - 1]) cells.pop();
      return cells.join("\t");
    })
    .filter((line) => line.replace(/\t/g, "") !== "")
    .join("\n");
}
