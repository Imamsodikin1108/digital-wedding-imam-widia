import { Fragment } from "react";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { wedding } from "@/lib/data";
import { SongketBand } from "@/components/Ornaments";
import { OvalPortrait, PrintDivider } from "@/components/PrintOrnaments";
import PrintButton from "@/components/PrintButton";

export const metadata: Metadata = {
  title: "Cetak Undangan — Imam & Widia",
  robots: { index: false },
};

const date = new Date(wedding.date);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o }).format(date);
const hari = fmt({ weekday: "long" });
const [d, m, y] = [fmt({ day: "2-digit" }), fmt({ month: "2-digit" }), fmt({ year: "numeric" })];

// Foto galeri berformat potret (2:3 atau 4:5); sel galeri 2:3, foto 4:5 hanya terpotong sedikit di kiri-kanan.
const gallery = ["wid07293", "wid07303", "wid07304", "wid07328", "wid07332", "wid07433"].map((n) => `/photos/gallery/${n}.jpg`);

/* eslint-disable @next/next/no-img-element */
/*
 * Template undangan cetak A5 (148 × 210 mm), 4 halaman:
 * 1 Sampul · 2 Mempelai · 3 Acara & petunjuk arah · 4 Galeri & penutup.
 */
export default async function Cetak() {
  const ev = wedding.events[0];
  const qr = await QRCode.toString(ev.map, { type: "svg", margin: 0, color: { dark: "#2a1d10", light: "#0000" } });

  return (
    <main className="cetak">
      <style>{css}</style>

      <div className="toolbar">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {/* PDF siap cetak (A5, 4 halaman, tanpa header/footer) di public/; buat ulang bila data atau foto berubah. */}
          <a
            href="/undangan-cetak-A5.pdf"
            download="Undangan-Imam-Widia-A5.pdf"
            className="rounded-full bg-[#8a5a14] px-6 py-2.5 text-sm font-medium text-[#f3e7cf] shadow-lg transition hover:bg-[#6b4410]"
          >
            Unduh PDF
          </a>
          <PrintButton />
        </div>
        <p>
          <b>Unduh PDF</b> berisi file A5 siap cetak tanpa header/footer. Untuk cetak lewat browser: atur kertas ke <b>A5</b>, margin <b>None</b>, matikan <b>Headers and footers</b>, aktifkan <b>Background graphics</b>. Sampul punya kotak krem kosong di bawah “Kepada Yth.” (68 × 36 mm) untuk menempel label nama tamu, mis. label 32 × 64 mm. Data diubah di <code>lib/data.ts</code>.
        </p>
      </div>

      {/* ===== 1. Sampul ===== */}
      <section className="sheet cover">
        <img className="bleed" src="/photos/cover-wid07424.jpg" alt="" />
        <div className="shade" />
        <div className="frame thin" />
        <div className="cover-top">
          <p className="label">The Wedding of</p>
        </div>
        <div className="cover-bottom">
          <h1 className="names">
            {wedding.groom.name}
            <i>&amp;</i>
            {wedding.bride.name}
          </h1>
          <div className="rule" />
          <p className="stamp">
            {d} <span>·</span> {m} <span>·</span> {y}
          </p>
          <p className="label small">{ev.place}, Cilacap</p>
          {/* Kotak kosong untuk menempel label nama tamu (ukuran diatur lewat --label-w / --label-h di CSS) */}
          <div className="tag">
            <p className="label small">Kepada Yth.</p>
            <div className="slot" />
            <p className="tag-note">di Tempat</p>
          </div>
        </div>
      </section>

      {/* ===== 2. Mempelai ===== */}
      <section className="sheet paper">
        <div className="frame thin" />
        <SongketBand className="band top" />
        <div className="col">
          <p className="arab">بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ</p>
          <p className="label">Assalamu’alaikum Wr. Wb.</p>
          <p className="lead">
            Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami
          </p>

          <div className="couple">
            {[wedding.groom, wedding.bride].map((p, i) => (
              <Fragment key={p.name}>
                {i === 1 && <span className="amp">&amp;</span>}
                <figure>
                  <OvalPortrait src={p.photo} alt={p.full} face={p.face} />
                  <figcaption>
                    <p className="nick">{p.name}</p>
                    <h2>{p.full}</h2>
                    <p className="parents">{p.parents}</p>
                  </figcaption>
                </figure>
              </Fragment>
            ))}
          </div>

          <p className="quote">
            “…Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu merasa tenteram kepadanya, dan dijadikan-Nya di
            antaramu rasa kasih dan sayang.” <b>QS. Ar-Rum: 21</b>
          </p>
        </div>
        <SongketBand className="band bottom" flip />
      </section>

      {/* ===== 3. Acara & petunjuk arah ===== */}
      <section className="sheet paper">
        <div className="frame thin" />
        <SongketBand className="band top" />
        <div className="col">
          <p className="label">Save the Date</p>
          <p className="bigdate">
            <b>{d}</b>
            <span>
              {fmt({ month: "long" })}
              <br />
              {y}
            </span>
          </p>
          <p className="hari">{hari}</p>
          <PrintDivider />

          <div className="events">
            {/* Hanya acara pada tanggal pernikahan; Ngunduh Mantu (tanggal & tempat berbeda) belum dimuat di cetakan A5. */}
            {wedding.events.filter((e) => !e.date).map((e) => (
              <div key={e.title}>
                <h3>{e.title}</h3>
                <p>{e.time}</p>
              </div>
            ))}
          </div>

          <div className="place">
            <p className="label small">Lokasi</p>
            <h2>{ev.place}</h2>
            <p>{ev.address}</p>
          </div>

          <div className="direction">
            <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
            <div>
              <p className="label small">Petunjuk Arah</p>
              <p>Pindai kode QR dengan kamera ponsel untuk membuka Google Maps dan petunjuk arah menuju lokasi acara.</p>
              {ev.lat != null && ev.lng != null && (
                <p className="coord">
                  {ev.lat.toFixed(5)}°, {ev.lng.toFixed(5)}°
                </p>
              )}
            </div>
          </div>
        </div>
        <SongketBand className="band bottom" flip />
      </section>

      {/* ===== 4. Galeri & penutup ===== */}
      <section className="sheet dark">
        <div className="frame thin" />
        <SongketBand className="band top" />
        <div className="col">
          <p className="label">Our Moments</p>
          <div className="grid">
            {gallery.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
          <p className="lead light">
            Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.
          </p>
          <p className="label small">Wassalamu’alaikum Wr. Wb.</p>
          <p className="sign">
            {wedding.groom.name} &amp; {wedding.bride.name}
          </p>
          <p className="family">Keluarga Besar Bapak Suradi &amp; Bapak Rasko</p>
        </div>
        <SongketBand className="band bottom" flip />
      </section>
    </main>
  );
}

const css = `
.cetak{--gold:#8a5a14;--gold-2:#a9741f;--gold-l:#d4a24c;--ink:#2a1d10;--paper:#f6ecd6;--night:#120e09;--snow:#f3e6c8;background:#cfc3aa;padding:24px 0 64px;display:flex;flex-direction:column;align-items:center;gap:24px;color:var(--ink);font-family:var(--font-body),serif}
.toolbar{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font-size:14px;max-width:420px;padding:0 16px}
.toolbar code{background:#0001;padding:0 4px;border-radius:3px}

.sheet{width:148mm;height:210mm;position:relative;overflow:hidden;break-after:page;box-shadow:0 10px 40px #0004;flex:none;display:flex;flex-direction:column;color:var(--ink)}
.sheet.paper{background:var(--paper)}
.sheet.dark{background:var(--night);color:var(--snow);--gold:#d4a24c}
.frame{position:absolute;inset:6mm;pointer-events:none;z-index:2}
.frame.thin{border:.25mm solid var(--gold)}
.band{height:8mm;flex:none;margin:8mm 8mm 0;color:var(--gold);position:relative;z-index:1;width:auto}
.band.bottom{margin:0 8mm 8mm}
.col{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;text-align:center;padding:2mm 14mm;position:relative;z-index:1}

.label{font-family:var(--font-label),serif;font-size:7.5pt;letter-spacing:.32em;text-transform:uppercase;color:var(--gold)}
.label.small{font-size:6.5pt;letter-spacing:.26em}
.arab{font-size:15pt;color:var(--gold);direction:rtl}
.lead{font-size:10pt;line-height:1.4;color:#4a3720;max-width:96mm}
.lead.light{color:#d9c9a4;font-style:italic}

/* sampul */
.cover{background:var(--night);color:var(--snow);--gold:#d4a24c;--label-w:68mm;--label-h:36mm}
/* Foto digeser ke atas agar separuh bawah sampul lapang untuk nama, tanggal, dan kotak label */
.bleed{position:absolute;left:0;top:-12mm;width:100%;height:auto;display:block}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,#120e09aa 0%,#120e0900 22%,#120e0900 36%,#120e09b0 47%,#120e09ee 56%,#120e09 64%,#120e09 100%)}
.cover-top{position:absolute;top:15mm;left:0;right:0;text-align:center;z-index:3}
.cover-top .label{color:var(--snow)}
.cover-bottom{position:absolute;left:0;right:0;bottom:14mm;text-align:center;z-index:3;display:flex;flex-direction:column;align-items:center;gap:3mm}
.names{font-family:var(--font-script),cursive;font-weight:400;font-size:42pt;line-height:1.05;color:var(--snow);display:flex;flex-direction:row;align-items:baseline;gap:3.5mm}
.names i{font-family:var(--font-display),serif;font-style:normal;font-size:15pt;color:var(--gold-l)}
.rule{width:18mm;height:.3mm;background:var(--gold-l)}
.stamp{font-family:var(--font-display),serif;font-size:13pt;letter-spacing:.3em;color:var(--snow)}
.stamp span{color:var(--gold-l)}

/* tempat label nama tamu: kotak krem polos (label 32×64 mm muat dengan sisa tepi), diberi bingkai emas tipis */
.tag{display:flex;flex-direction:column;align-items:center;gap:2mm;margin-top:2.5mm}
.tag .label{color:var(--gold-l)}
.slot{width:var(--label-w);height:var(--label-h);background:var(--paper);border:.3mm solid var(--gold-l);outline:.2mm solid var(--gold-l);outline-offset:.8mm;border-radius:.8mm}
.tag-note{font-size:8.5pt;font-style:italic;color:#d9c9a4;line-height:1;margin-top:.8mm}

/* mempelai: dua bingkai oval berdampingan seperti di versi digital */
.couple{display:grid;grid-template-columns:1fr auto 1fr;column-gap:1mm;align-items:start;width:100%}
.couple figure{display:flex;flex-direction:column;align-items:center;text-align:center;min-width:0}
.couple .nick{font-family:var(--font-script),cursive;font-size:27pt;line-height:1;color:var(--gold-2);margin-top:3.5mm}
.couple h2{font-family:var(--font-display),serif;font-size:10.5pt;font-weight:600;line-height:1.25;margin-top:1.5mm}
.couple .parents{font-size:8.5pt;font-style:italic;color:#4a3720;margin-top:1.5mm;line-height:1.3}
.amp{font-family:var(--font-script),cursive;font-size:34pt;color:var(--gold);line-height:1;align-self:start;margin-top:23mm}

.oval{position:relative;width:46mm;height:59.1mm;flex:none;color:var(--gold)}
.oval-glow{position:absolute;inset:-3mm;border-radius:50%;background:radial-gradient(ellipse,#d4a24c55,transparent 68%)}
.oval-ring{position:absolute;inset:0;width:100%;height:100%}
.oval-photo{position:absolute;inset:3.2mm;border-radius:50%;border:.45mm solid var(--gold);background:#e8d5b0;padding:.9mm}
.oval-clip{position:relative;width:100%;height:100%;border-radius:50%;overflow:hidden;border:.2mm solid #8a5a1466}
/* Ukuran & posisi foto dihitung di OvalPortrait (zoom ke wajah), supaya wajah mengisi bingkai, bukan latar belakang */
.oval-clip img{position:absolute;max-width:none;object-fit:cover}
.quote{font-size:8.5pt;font-style:italic;color:#4a3720;line-height:1.35;max-width:100mm}
.quote b{font-style:normal;color:var(--gold);display:block;margin-top:1mm;font-size:8pt;letter-spacing:.1em}

/* acara */
.bigdate{display:flex;align-items:center;gap:4mm;color:var(--ink)}
.bigdate b{font-family:var(--font-display),serif;font-size:60pt;font-weight:500;line-height:.9;color:var(--gold)}
.bigdate span{font-family:var(--font-label),serif;font-size:11pt;letter-spacing:.2em;text-transform:uppercase;text-align:left;line-height:1.5;border-left:.3mm solid var(--gold);padding-left:4mm}
.hari{font-family:var(--font-display),serif;font-size:13pt;letter-spacing:.2em;text-transform:uppercase;margin-top:-3mm}
.divider{width:38mm;height:3.8mm;color:var(--gold)}
.events{display:grid;grid-template-columns:1fr 1fr;gap:0;width:100%;border-top:.25mm solid var(--gold);border-bottom:.25mm solid var(--gold);padding:4mm 0}
.events div+div{border-left:.25mm solid var(--gold)}
.events h3{font-family:var(--font-label),serif;font-size:10pt;letter-spacing:.2em;text-transform:uppercase;color:var(--gold)}
.events p{font-size:11pt;margin-top:1mm}
.place h2{font-family:var(--font-display),serif;font-size:15pt;font-weight:600;margin:1mm 0}
.place p:last-child{font-size:9.5pt;line-height:1.3;color:#4a3720}
.direction{display:flex;align-items:center;gap:5mm;text-align:left;width:100%;background:#8a5a1412;border:.25mm solid var(--gold);border-radius:3mm;padding:4mm}
.qr{width:27mm;height:27mm;flex:none;background:var(--paper);padding:1.5mm;border-radius:1.5mm}
.qr svg{width:100%;height:100%;display:block}
.direction p{font-size:9pt;line-height:1.35;margin-top:1mm}
.direction .label{margin:0}
.coord{font-family:var(--font-label),serif;font-size:7pt!important;letter-spacing:.12em;color:var(--gold);margin-top:2mm!important}

/* galeri */
.grid{display:grid;width:100%;grid-template-columns:repeat(3,1fr);gap:2.2mm}
.grid img{display:block;width:100%;height:auto;aspect-ratio:2/3;object-fit:cover;border-radius:1.5mm;border:.25mm solid #d4a24c88}
.sign{font-family:var(--font-script),cursive;font-size:30pt;color:var(--snow);line-height:1}
.family{font-size:9pt;color:#d9c9a4}

@page{size:A5;margin:0}
@media print{
  html,body{background:none!important}
  .cetak{background:none;padding:0;gap:0;display:block}
  .toolbar{display:none}
  .sheet{box-shadow:none;margin:0}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;
