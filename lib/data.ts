// Ubah semua data undangan di sini.
export type WeddingEvent = {
  title: string;
  /** Tanggal "YYYY-MM-DD" (WIB). Kosongkan bila acara berlangsung pada `wedding.date`. */
  date?: string;
  /** Jam acara; boleh dikosongkan, barisnya tidak ditampilkan. */
  time?: string;
  place: string;
  address: string;
  /** Tautan Google Maps untuk tombol "Lihat Peta" (dan kode QR pada /cetak). */
  map: string;
  /** Koordinat untuk peta sematan; bila kosong, peta dicari dari `query`. */
  lat?: number;
  lng?: number;
  query?: string;
};

const events: WeddingEvent[] = [
  {
    title: "Akad Nikah",
    time: "10.00 – 12.00 WIB",
    place: "Desa Bingkeng",
    address: "Desa Bingkeng, Kabupaten Cilacap, Jawa Tengah 53266",
    map: "https://maps.app.goo.gl/tEGunduwkf743Gem8",
    lat: -7.238223,
    lng: 108.594551,
  },
  {
    title: "Resepsi",
    time: "13.00 WIB – selesai",
    place: "Desa Bingkeng",
    address: "Desa Bingkeng, Kabupaten Cilacap, Jawa Tengah 53266",
    map: "https://maps.app.goo.gl/tEGunduwkf743Gem8",
    lat: -7.238223,
    lng: 108.594551,
  },
  {
    title: "Ngunduh Mantu",
    date: "2026-12-28",
    // time: "…",  // isi bila jam acara sudah pasti
    place: "Srimulyo Timur",
    address: "Srimulyo Timur, Kecamatan Bekri, Kabupaten Lampung Tengah, Lampung",
    // Koordinat diambil dari peta (Google My Maps) yang diberikan; tautan edit My Maps tidak dipakai karena bersifat pribadi.
    map: "https://www.google.com/maps/search/?api=1&query=-5.0647222%2C105.1519722",
    lat: -5.0647222,
    lng: 105.1519722,
  },
];

export const wedding = {
  groom: {
    name: "Imam",
    full: "Imam Sodikin, S.Kom.",
    photo: "/photos/groom-wid07269.jpg",
    // Posisi pusat wajah pada foto (0–1, dari kiri/atas); dipakai /cetak agar wajah terpusat di bingkai oval.
    face: { x: 0.52, y: 0.26 },
    parents: "Putra pertama dari Bapak Suradi, S.Pd. dan Ibu Hartini",
  },
  bride: {
    name: "Widia",
    full: "Widia Syifa Nur Kamila, A.Md.Kep.",
    photo: "/photos/bride-wid07258.jpg",
    face: { x: 0.47, y: 0.29 },
    parents: "Putri pertama dari Bapak Rasko dan Ibu Salsih",
  },
  // Format ISO dengan zona waktu WIB
  date: "2026-12-10T10:00:00+07:00",
  events,
  gifts: [
    { bank: "Permata", logo: "/banks/permata.svg", ratio: 512 / 126.56, number: "009939456632", holder: "Imam Sodikin" },
    { bank: "Mandiri", logo: "/banks/mandiri.svg", ratio: 60 / 17.51, number: "700010510092", holder: "Widia Syifa Nur Kamila" },
  ],
  story: [
    { year: "2021", title: "Pertemuan Pertama", text: "Dua insan dipertemukan oleh takdir, berawal dari sebuah sapaan sederhana." },
    { year: "2023", title: "Tumbuhnya Kepercayaan", text: "Di tengah kesibukan dan jadwal kerja masing-masing, kebersamaan menumbuhkan kasih sayang dan keyakinan." },
    { year: "2026", title: "Ikatan Suci", text: "Dengan ridho Allah SWT, kami memantapkan hati untuk membangun rumah tangga bersama." },
  ],
};
