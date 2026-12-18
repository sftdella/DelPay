/* =========================================================
   DelPay — Utils
   Fungsi umum: format rupiah/tanggal, escape HTML, delay, dsb.
   ========================================================= */
const Utils = (() => {
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const MONTHS_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  const pad = (n, len = 2) => String(n).padStart(len, '0');

  /** Format angka ke "Rp 1.250.000" */
  function rupiah(value) {
    const n = Math.round(Number(value) || 0);
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  /** Format angka tanpa "Rp": 50000 → "50.000" */
  function number(value) {
    return Math.round(Number(value) || 0).toLocaleString('id-ID');
  }

  /** Biaya admin: 0 → "Gratis" */
  function fee(value) {
    return Number(value) > 0 ? rupiah(value) : 'Gratis';
  }

  /* ---------------------------------------------------------
     Waktu — SELALU zona Asia/Jakarta (WIB, UTC+7), apa pun
     zona waktu perangkat. Sumber waktu: Date API (waktu aktual).
     --------------------------------------------------------- */
  const TIME_ZONE = 'Asia/Jakarta';
  const WIB_OFFSET_MS = 7 * 60 * 60 * 1000; // Indonesia tidak memakai daylight saving
  const DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const DAY_MS = 24 * 60 * 60 * 1000;

  /** Waktu aktual. Satu pintu agar mudah diuji. */
  const now = () => new Date();

  /**
   * Ubah ke Date. String "YYYY-MM-DD" (tanggal saja, mis. dueDate)
   * dianggap tengah malam WIB pada tanggal tersebut.
   */
  function toDate(value) {
    if (value instanceof Date) return value;
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T00:00:00+07:00`);
    return new Date(value);
  }

  /** Komponen tanggal/jam versi WIB: { y, m (0-11), d, h, mi, s, wd } */
  function wib(value) {
    const t = new Date(toDate(value).getTime() + WIB_OFFSET_MS);
    return {
      y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(),
      h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds(), wd: t.getUTCDay(),
    };
  }

  /** Date dari komponen WIB (bulan 0-11). Overflow tanggal/bulan otomatis ditangani (31 Des + 1 → 1 Jan). */
  const fromWib = (y, m, d, h = 0, mi = 0) => new Date(Date.UTC(y, m, d, h, mi) - WIB_OFFSET_MS);

  /** "YYYY-MM-DD" (kalender WIB) */
  function isoDate(value) {
    const p = wib(value);
    return `${p.y}-${pad(p.m + 1)}-${pad(p.d)}`;
  }

  /** Tambah hari pada tanggal kalender WIB → "YYYY-MM-DD" */
  function addDays(value, days) {
    const p = wib(value);
    return isoDate(fromWib(p.y, p.m, p.d + days));
  }

  /** Tambah bulan kalender; tanggal disesuaikan ke akhir bulan bila perlu (31 Jan + 1 bln → 28/29 Feb) */
  function addMonths(value, months) {
    const p = wib(value);
    const lastDay = new Date(Date.UTC(p.y, p.m + months + 1, 0)).getUTCDate();
    return isoDate(fromWib(p.y, p.m + months, Math.min(p.d, lastDay)));
  }

  /** Selisih hari kalender (b - a) menurut WIB, aman terhadap pergantian bulan/tahun */
  function daysBetween(a, b) {
    const x = wib(a);
    const y = wib(b);
    return Math.round((Date.UTC(y.y, y.m, y.d) - Date.UTC(x.y, x.m, x.d)) / DAY_MS);
  }

  /** "18 Des 2026" */
  function date(value) {
    const d = toDate(value);
    if (isNaN(d)) return '-';
    const p = wib(d);
    return `${pad(p.d)} ${MONTHS_SHORT[p.m]} ${p.y}`;
  }

  /** "18 Desember 2026" */
  function dateLong(value) {
    const d = toDate(value);
    if (isNaN(d)) return '-';
    const p = wib(d);
    return `${p.d} ${MONTHS_LONG[p.m]} ${p.y}`;
  }

  /** "Jumat, 18 Desember 2026" */
  function dayDateLong(value) {
    return `${DAYS_LONG[wib(value).wd]}, ${dateLong(value)}`;
  }

  /** "16.30" (24 jam, pemisah titik sesuai format Indonesia) */
  function time(value) {
    const p = wib(value);
    return `${pad(p.h)}.${pad(p.mi)}`;
  }

  /** "18 Des 2026, 16.30 WIB" */
  function dateTime(value) {
    const d = toDate(value);
    if (isNaN(d)) return '-';
    return `${date(d)}, ${time(d)} WIB`;
  }

  /** "20 Des" */
  function dayMonth(value) {
    const p = wib(value);
    return `${p.d} ${MONTHS_SHORT[p.m]}`;
  }

  /** "Desember 2026" */
  function monthYear(value) {
    const p = wib(value);
    return `${MONTHS_LONG[p.m]} ${p.y}`;
  }

  /** "20261218" untuk ID transaksi */
  function compactDate(value) {
    const p = wib(value);
    return `${p.y}${pad(p.m + 1)}${pad(p.d)}`;
  }

  function sameMonth(a, b) {
    const x = wib(a);
    const y = wib(b);
    return x.y === y.y && x.m === y.m;
  }

  /** Salam sesuai jam WIB: 05–10.59 pagi, 11–14.59 siang, 15–17.59 sore, 18–04.59 malam */
  function greeting(value = now()) {
    const h = wib(value).h;
    if (h >= 5 && h < 11) return 'Selamat pagi,';
    if (h >= 11 && h < 15) return 'Selamat siang,';
    if (h >= 15 && h < 18) return 'Selamat sore,';
    return 'Selamat malam,';
  }

  /**
   * Keterangan sisa waktu jatuh tempo, dihitung dari tanggal hari ini (WIB).
   * @returns {{ days:number, label:string, overdue:boolean, urgent:boolean }}
   */
  function dueInfo(dueDate, today = now()) {
    const days = daysBetween(today, dueDate);
    let label;
    if (days < 0) label = `Terlambat ${-days} hari`;
    else if (days === 0) label = 'Jatuh tempo hari ini';
    else if (days === 1) label = 'Besok';
    else if (days < 14) label = `${days} hari lagi`;
    else if (days < 28) label = `${Math.round(days / 7)} minggu lagi`;
    else label = `${Math.max(1, Math.round(days / 30))} bulan lagi`;
    return { days, label, overdue: days < 0, urgent: days <= 1 };
  }

  /** Escape teks sebelum dimasukkan ke template HTML (mencegah XSS dari input pengguna) */
  function escape(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Tagged template: nilai ${} otomatis di-escape, kecuali dibungkus Utils.raw().
   * Array (hasil list.map(x => html`...`)) dianggap HTML yang sudah aman.
   */
  function html(strings, ...values) {
    return strings.reduce((out, str, i) => {
      if (i >= values.length) return out + str;
      const v = values[i];
      let rendered;
      if (v && v.__raw) rendered = v.value;
      // Array = hasil .map() dari template html`` (sudah di-escape per item) → digabung apa adanya
      else if (Array.isArray(v)) rendered = v.map((item) => (item && item.__raw ? item.value : String(item ?? ''))).join('');
      else if (v === false || v === null || v === undefined) rendered = '';
      else rendered = escape(v);
      return out + str + rendered;
    }, '');
  }

  /** Tandai string HTML yang sudah aman agar tidak di-escape ulang */
  function raw(value) {
    return { __raw: true, value: String(value ?? '') };
  }

  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** Hanya digit */
  const digits = (value) => String(value ?? '').replace(/\D/g, '');

  /** Inisial nama: "Seftia Della" → "SD" */
  function initials(name) {
    return String(name || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');
  }

  /** Random integer [min, max] */
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  /** String hash sederhana (deterministik) untuk pola QR / nomor VA */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /** PRNG deterministik dari seed */
  function seededRandom(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  /** Salin ke clipboard, dengan fallback untuk file:// atau browser lama */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* lanjut ke fallback */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }

  /** Format countdown detik → "04:58" */
  function countdown(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  }

  /** Kelompokkan digit untuk keterbacaan: "8801 0538 4102 948" */
  function groupDigits(value, size = 4) {
    return String(value).replace(new RegExp(`(.{${size}})(?=.)`, 'g'), '$1 ');
  }

  return {
    MONTHS_SHORT, MONTHS_LONG, TIME_ZONE, pad, rupiah, number, fee, now, toDate, wib, fromWib, isoDate, addDays, addMonths,
    daysBetween, date, dateLong, dayDateLong, dateTime, time, dayMonth, monthYear, compactDate, sameMonth, greeting, dueInfo, escape, html, raw, delay, digits, initials, randInt, hash,
    seededRandom, copyText, uid, countdown, groupDigits,
  };
})();
