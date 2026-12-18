/* =========================================================
   DelPay — Data master & seed data simulasi
   Seluruh data di sini FIKTIF dan hanya dipakai untuk simulasi UAS.
   Data ini disalin ke LocalStorage saat aplikasi pertama kali dibuka
   (atau saat "Reset Data Simulasi").
   ========================================================= */
const Data = (() => {
  /* ---------- Kategori layanan ---------- */
  const CATEGORIES = {
    pln: {
      key: 'pln', name: 'Listrik PLN', sub: 'Pascabayar & Token', icon: 'zap',
      pageTitle: 'Listrik PLN', historyLabel: 'Tagihan PLN', short: 'PLN',
    },
    pdam: {
      key: 'pdam', name: 'Air PDAM', sub: 'Wilayah Indonesia', icon: 'droplet',
      pageTitle: 'Air PDAM', historyLabel: 'Tagihan PDAM', short: 'PDAM',
    },
    internet: {
      key: 'internet', name: 'Internet', sub: 'IndiHome, Biznet, CBN', icon: 'wifi',
      pageTitle: 'Internet & TV Kabel', historyLabel: 'Internet', short: 'Internet',
    },
    event: {
      key: 'event', name: 'Seminar / Event', sub: 'Tiket & Registrasi', icon: 'ticket',
      pageTitle: 'Seminar & Event', historyLabel: 'Seminar / Event', short: 'Event',
    },
    education: {
      key: 'education', name: 'Biaya Kuliah / SPP', sub: 'UKT & Cicilan', icon: 'cap',
      pageTitle: 'Biaya Kuliah / SPP', historyLabel: 'Biaya Kuliah', short: 'Kuliah',
    },
    pulsa: {
      key: 'pulsa', name: 'Pulsa & Data', sub: 'Semua operator', icon: 'phone',
      pageTitle: 'Pulsa & Paket Data', historyLabel: 'Pulsa & Data', short: 'Pulsa',
    },
  };

  const BILL_CATEGORIES = ['pln', 'pdam', 'internet', 'event'];

  /* ---------- Aturan validasi nomor pelanggan ---------- */
  const BILL_RULES = {
    pln: {
      label: 'ID Pelanggan / Nomor Meter',
      hint: 'Masukkan 11–12 digit ID Pelanggan PLN Anda.',
      pattern: /^\d{11,12}$/,
      error: 'ID Pelanggan PLN harus berupa 11–12 digit angka.',
      tips: ['Pastikan 11–12 digit nomor pelanggan sudah sesuai kartu atau struk lama.', 'Periksa kembali kategori layanan (Pascabayar / Token Prabayar).'],
      sample: '538410294812',
      inputmode: 'numeric',
    },
    pdam: {
      label: 'Nomor Pelanggan PDAM',
      hint: 'Masukkan 8–12 digit nomor sambungan sesuai rekening air.',
      pattern: /^\d{8,12}$/,
      error: 'Nomor pelanggan PDAM harus berupa 8–12 digit angka.',
      tips: ['Pastikan nomor sambungan sesuai rekening atau struk lama.', 'Periksa kembali wilayah PDAM yang dipilih.'],
      sample: '8820194401',
      inputmode: 'numeric',
    },
    internet: {
      label: 'Nomor Pelanggan / ID Internet',
      hint: 'Masukkan 10–13 digit nomor pelanggan internet Anda.',
      pattern: /^\d{10,13}$/,
      error: 'Nomor pelanggan internet harus berupa 10–13 digit angka.',
      tips: ['Pastikan nomor pelanggan sesuai tagihan bulanan penyedia.', 'Periksa kembali penyedia layanan internet yang dipilih.'],
      sample: '122809114502',
      inputmode: 'numeric',
    },
    event: {
      label: 'Kode Registrasi / ID Peserta',
      hint: 'Kode dikirim melalui email konfirmasi penyelenggara.',
      pattern: /^EVT-\d{4}-\d{4}$/,
      error: 'Format kode registrasi tidak valid. Contoh: EVT-2026-9941.',
      tips: ['Pastikan kode ditulis lengkap dengan format EVT-TAHUN-NOMOR.', 'Periksa kembali email konfirmasi dari penyelenggara.'],
      sample: 'EVT-2026-9941',
      inputmode: 'text',
    },
  };

  const PDAM_REGIONS = [
    { id: 'tirta-jaya', name: 'PDAM Tirta Jaya (DKI Jakarta)', short: 'PDAM Tirta Jaya' },
    { id: 'tirtawening', name: 'PDAM Tirtawening (Kota Bandung)', short: 'PDAM Tirtawening' },
    { id: 'surya-sembada', name: 'PDAM Surya Sembada (Kota Surabaya)', short: 'PDAM Surya Sembada' },
    { id: 'tirta-nadi', name: 'PDAM Tirtanadi (Kota Medan)', short: 'PDAM Tirtanadi' },
  ];

  const INTERNET_PROVIDERS = [
    { id: 'indihome', name: 'IndiHome Fiber' },
    { id: 'biznet', name: 'Biznet Home' },
    { id: 'cbn', name: 'CBN Fiber' },
    { id: 'myrepublic', name: 'MyRepublic' },
    { id: 'firstmedia', name: 'First Media' },
  ];

  /* ---------- PLN token prabayar ---------- */
  const PLN_TOKEN_NOMINALS = [20000, 50000, 100000, 200000, 500000, 1000000];
  const PLN_TOKEN_ADMIN = 2500;

  /* ---------- Pulsa & paket data ---------- */
  const PROVIDERS = [
    { id: 'telkomsel', name: 'Telkomsel', fullName: 'Telkomsel', code: 'T', prefixes: ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'] },
    { id: 'xl', name: 'XL Axiata', fullName: 'XL Axiata', code: 'XL', prefixes: ['0817', '0818', '0819', '0859', '0877', '0878'] },
    { id: 'indosat', name: 'Indosat', fullName: 'Indosat Ooredoo', code: 'IM3', prefixes: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'] },
    { id: 'tri', name: 'Tri (3)', fullName: 'Tri (3)', code: '3', prefixes: ['0895', '0896', '0897', '0898', '0899'] },
    { id: 'smartfren', name: 'Smartfren', fullName: 'Smartfren', code: 'SF', prefixes: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'] },
    { id: 'axis', name: 'Axis', fullName: 'Axis', code: 'AX', prefixes: ['0831', '0832', '0833', '0838'] },
  ];

  /** Harga jual pulsa sudah termasuk margin; biaya admin Gratis (sesuai desain). */
  const PULSA_PRODUCTS = [
    { id: 'p10', nominal: 10000, validity: 15, price: 11500 },
    { id: 'p25', nominal: 25000, validity: 30, price: 26500 },
    { id: 'p50', nominal: 50000, validity: 45, price: 51500 },
    { id: 'p100', nominal: 100000, validity: 60, price: 101000 },
    { id: 'p150', nominal: 150000, validity: 90, price: 150500 },
    { id: 'p200', nominal: 200000, validity: 120, price: 200000 },
    { id: 'p300', nominal: 300000, validity: 150, price: 299000 },
    { id: 'p500', nominal: 500000, validity: 180, price: 498000 },
  ];

  const DATA_PACKAGES = {
    telkomsel: [
      { id: 'tsel-12', name: 'Combo Sakti 12GB', desc: '10GB Utama + 2GB Lokal', validity: 30, price: 65000 },
      { id: 'tsel-25', name: 'Internet OMG! 25GB', desc: '20GB Utama + 5GB OMG!', validity: 30, price: 115000 },
      { id: 'tsel-50', name: 'Internet Max 50GB', desc: '45GB Utama + 5GB Malam', validity: 30, price: 175000 },
    ],
    xl: [
      { id: 'xl-8', name: 'Xtra Combo Mini 8GB', desc: '6GB Utama + 2GB Kuota Area', validity: 30, price: 42000 },
      { id: 'xl-24', name: 'Xtra Combo Flex 24GB', desc: '20GB Utama + 4GB Aplikasi', validity: 30, price: 78000 },
      { id: 'xl-50', name: 'Xtra Combo VIP 50GB', desc: '45GB Utama + 5GB Rollover', validity: 30, price: 135000 },
    ],
    indosat: [
      { id: 'isat-9', name: 'Freedom Internet 9GB', desc: '9GB Kuota Utama 24 jam', validity: 30, price: 40000 },
      { id: 'isat-25', name: 'Freedom Internet 25GB', desc: '25GB Kuota Utama 24 jam', validity: 30, price: 85000 },
      { id: 'isat-50', name: 'Freedom Internet 50GB', desc: '50GB Utama + Unlimited Apps', validity: 30, price: 130000 },
    ],
    tri: [
      { id: 'tri-10', name: 'Happy 10GB', desc: '10GB Kuota Utama', validity: 30, price: 35000 },
      { id: 'tri-30', name: 'AlwaysOn 30GB', desc: '30GB tanpa batas masa aktif kuota', validity: 30, price: 80000 },
      { id: 'tri-60', name: 'Happy 60GB', desc: '50GB Utama + 10GB Malam', validity: 30, price: 120000 },
    ],
    smartfren: [
      { id: 'sf-30', name: 'Kuota 30GB', desc: '15GB Utama + 15GB Malam', validity: 30, price: 70000 },
      { id: 'sf-unl', name: 'Unlimited Harian 1GB', desc: '1GB/hari, lanjut kecepatan rendah', validity: 30, price: 75000 },
      { id: 'sf-60', name: 'Kuota 60GB', desc: '30GB Utama + 30GB Malam', validity: 30, price: 110000 },
    ],
    axis: [
      { id: 'ax-8', name: 'Bronet 8GB', desc: '8GB Kuota 24 jam', validity: 30, price: 32000 },
      { id: 'ax-24', name: 'Bronet 24GB', desc: '24GB Kuota 24 jam', validity: 30, price: 69000 },
      { id: 'ax-40', name: 'Owsem 40GB', desc: '16GB Utama + 24GB Game & Sosmed', validity: 30, price: 99000 },
    ],
  };

  /* ---------- Metode pembayaran ---------- */
  const BANKS = [
    { id: 'bca', name: 'BCA', prefix: '88010' },
    { id: 'bni', name: 'BNI', prefix: '98820' },
    { id: 'mandiri', name: 'Mandiri', prefix: '89608' },
    { id: 'bri', name: 'BRI', prefix: '26215' },
  ];

  const QRIS_DURATION_SEC = 5 * 60;
  const VA_DURATION_HOURS = 24;

  /* ---------- User simulasi ---------- */
  const USER = {
    name: 'Seftia Della',
    fullName: 'Seftia Della Fiisyatir Rodhiah',
    email: 'seftia.della@contoh.id',
    phone: '081234567890',
    balance: 3450000,
  };
  /** Nama pemilik akun pada tagihan & transaksi milik akun utama */
  const OWNER_NAME = USER.fullName;
  /** Nama pengguna lama (skema v3) — dipakai migrasi untuk mengganti identitas akun saja */
  const LEGACY_USER_NAME = 'Nadia Putri';
  /**
   * Nama pemilik lama pada data milik akun utama — HANYA untuk migrasi, tidak pernah ditampilkan.
   * Mencakup nama akun lama, nama mahasiswa lama, pemilik meter/tagihan PLN lama, pemilik PDAM 8820194401 lama, dan
   * nama tampilan singkat yang sempat dipakai sebagai nama pelanggan transaksi pulsa.
   */
  const LEGACY_OWNER_NAMES = [LEGACY_USER_NAME, 'Nadia Putri Maharani', 'Nadia', 'Budi Santoso', 'Siti Aminah', USER.name];
  const normName = (n) => String(n || '').normalize('NFKC').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const LEGACY_OWNER_SET = new Set(LEGACY_OWNER_NAMES.map(normName));
  /** true bila nama adalah identitas lama pemilik akun (abaikan huruf besar/kecil, spasi ganda, tanda baca) */
  const isLegacyOwnerName = (n) => normName(n) !== normName(OWNER_NAME) && LEGACY_OWNER_SET.has(normName(n));

  /** Mahasiswa utama fitur Biaya Kuliah / SPP (identitas pemilik akun) */
  const MAIN_STUDENT = {
    nim: '231011401012',
    name: 'Seftia Della Fiisyatir Rodhiah',
    university: 'Universitas Pamulang',
    program: 'Teknik Informatika',
    faculty: 'Ilmu Komputer',
  };
  /** NIM mahasiswa utama versi lama (skema ≤ 4) — dipakai migrasi */
  const LEGACY_MAIN_NIM = '202310401128';

  /* =========================================================
     JADWAL JATUH TEMPO DINAMIS
     Satu sumber kebenaran untuk seed baru dan migrasi data lama.
     Semua tanggal dihitung relatif terhadap tanggal aktual (WIB),
     sehingga pergantian bulan/tahun tertangani otomatis.
     ========================================================= */
  function academicYear(now = new Date()) {
    const { y, m } = Utils.wib(now); // m: 0 = Januari
    if (m >= 7) return `Ganjil ${y}/${y + 1}`;       // Agustus–Desember
    if (m === 0) return `Ganjil ${y - 1}/${y}`;      // Januari
    return `Genap ${y - 1}/${y}`;                    // Februari–Juli
  }

  function schedule(now = new Date()) {
    const due = (days) => Utils.addDays(now, days);
    const dueM = (months) => Utils.addMonths(now, months);
    // Periode tagihan = bulan pemakaian sebelum jatuh tempo
    const bill = (dueDate, suffix = '') => ({ dueDate, period: Utils.monthYear(Utils.addDays(dueDate, -20)) + suffix });
    // Event: batas registrasi beberapa hari sebelum tanggal acara
    const event = (dueDate, eventInDays) => ({ dueDate, period: Utils.date(Utils.addDays(dueDate, eventInDays)) });
    return {
      bills: {
        'pln:538410294812': bill(due(7)),               // 7 hari lagi
        'pln:538410551203': bill(due(-3)),              // terlambat 3 hari
        'pln:53841077889': bill(due(7)),                // lunas
        'pdam:8820194401': bill(due(3), ' (24 m³)'),    // 3 hari lagi
        'pdam:8820194402': bill(due(14), ' (24 m³)'),   // 2 minggu lagi (sedang diproses)
        'pdam:8820194403': bill(due(4), ' (17 m³)'),    // lunas
        'pdam:7710023456': bill(due(-10), ' (19 m³)'),  // terlambat 10 hari
        'internet:122809114502': bill(due(0)),          // jatuh tempo hari ini
        'internet:8800112233': bill(due(3)),            // lunas
        'internet:131100224466': bill(dueM(1)),         // 1 bulan lagi
        'event:EVT-2026-9941': event(due(1), 5),        // besok
        'event:EVT-2026-7720': event(due(14), 5),       // 2 minggu lagi
        'event:EVT-2026-1205': event(due(-1), 1),       // lunas
      },
      installments: {
        'INV-2026-01': dueM(-4),
        'INV-2026-02': due(14),
        'INV-2026-03': dueM(1),
        'INV-2026-11': dueM(-4),
        'INV-2026-12': due(14),
        'INV-2026-13': dueM(1),
        'INV-2026-21': due(3),
        'INV-2026-22': dueM(1),
        'INV-2026-23': dueM(2),
      },
      academicYear: academicYear(now),
    };
  }

  /* =========================================================
     SEED — dibuat relatif terhadap waktu sekarang agar ringkasan
     "bulan ini" dan transaksi terbaru selalu relevan saat demo.
     ========================================================= */
  function buildSeed(now = new Date()) {
    const today = Utils.wib(now);
    // Jam dinding WIB, `daysAgo` hari sebelum hari ini
    const at = (daysAgo, h, m) => {
      const d = Utils.fromWib(today.y, today.m, today.d - daysAgo, h, m);
      // Jika hasilnya di masa depan (mis. jam demo masih pagi), mundurkan satu jam dari sekarang
      if (d > now) return new Date(now.getTime() - 60 * 60 * 1000).toISOString();
      return d.toISOString();
    };
    // Jam WIB pada tanggal "YYYY-MM-DD" tertentu
    const onDate = (iso, h, m) => { const p = Utils.wib(iso); return Utils.fromWib(p.y, p.m, p.d, h, m).toISOString(); };
    const txnId = (iso, seq) => `TRX-${Utils.compactDate(iso)}-${String(seq).padStart(4, '0')}`;
    const plan = schedule(now);
    const B = (id) => plan.bills[id];
    const I = (inv) => plan.installments[inv];
    const year = academicYear(now);

    /* ---------- Tagihan (PLN, PDAM, Internet, Event) ---------- */
    const bills = [
      // PLN Pascabayar
      { id: 'pln:538410294812', ...B('pln:538410294812'), category: 'pln', type: 'postpaid', number: '538410294812', customerName: OWNER_NAME,
        serviceName: 'Listrik PLN Pascabayar', tariff: 'R1/1300VA',
        amount: 342500, penalty: 0, adminFee: 2500, status: 'unpaid' },
      { id: 'pln:538410551203', ...B('pln:538410551203'), category: 'pln', type: 'postpaid', number: '538410551203', customerName: 'Rina Kartika',
        serviceName: 'Listrik PLN Pascabayar', tariff: 'R1/2200VA',
        amount: 518000, penalty: 5000, adminFee: 2500, status: 'unpaid' },
      { id: 'pln:53841077889', ...B('pln:53841077889'), category: 'pln', type: 'postpaid', number: '53841077889', customerName: 'Ahmad Fauzi',
        serviceName: 'Listrik PLN Pascabayar', tariff: 'R1/900VA',
        amount: 215000, penalty: 0, adminFee: 2500, status: 'paid' },

      // PDAM
      { id: 'pdam:8820194401', ...B('pdam:8820194401'), category: 'pdam', region: 'tirta-jaya', number: '8820194401', customerName: OWNER_NAME,
        serviceName: 'PDAM Tirta Jaya',
        amount: 118000, penalty: 0, adminFee: 2500, status: 'unpaid' },
      { id: 'pdam:8820194402', ...B('pdam:8820194402'), category: 'pdam', region: 'tirta-jaya', number: '8820194402', customerName: 'Joko Prasetyo',
        serviceName: 'PDAM Tirta Jaya',
        amount: 118000, penalty: 0, adminFee: 2500, status: 'unpaid' },
      { id: 'pdam:8820194403', ...B('pdam:8820194403'), category: 'pdam', region: 'tirta-jaya', number: '8820194403', customerName: 'Lina Marlina',
        serviceName: 'PDAM Tirta Jaya',
        amount: 87500, penalty: 0, adminFee: 2500, status: 'paid' },
      { id: 'pdam:7710023456', ...B('pdam:7710023456'), category: 'pdam', region: 'tirtawening', number: '7710023456', customerName: 'Hendra Wijaya',
        serviceName: 'PDAM Tirtawening',
        amount: 96500, penalty: 10000, adminFee: 2500, status: 'unpaid' },

      // Internet
      { id: 'internet:122809114502', ...B('internet:122809114502'), category: 'internet', provider: 'indihome', number: '122809114502', customerName: OWNER_NAME,
        serviceName: 'IndiHome Fiber 50 Mbps',
        amount: 375000, penalty: 0, adminFee: 2500, status: 'unpaid' },
      { id: 'internet:8800112233', ...B('internet:8800112233'), category: 'internet', provider: 'biznet', number: '8800112233', customerName: 'Rahmat Hidayat',
        serviceName: 'Biznet Home 100 Mbps',
        amount: 385000, penalty: 0, adminFee: 2500, status: 'paid' },
      { id: 'internet:131100224466', ...B('internet:131100224466'), category: 'internet', provider: 'cbn', number: '131100224466', customerName: 'Maya Sari',
        serviceName: 'CBN Fiber 30 Mbps',
        amount: 299000, penalty: 0, adminFee: 2500, status: 'unpaid' },

      // Seminar / Event
      { id: 'event:EVT-2026-9941', ...B('event:EVT-2026-9941'), category: 'event', number: 'EVT-2026-9941', customerName: OWNER_NAME,
        serviceName: 'Indonesia Fintech Summit 2026', periodLabel: 'Tanggal Acara',
        amount: 250000, penalty: 0, adminFee: 0, status: 'unpaid' },
      { id: 'event:EVT-2026-7720', ...B('event:EVT-2026-7720'), category: 'event', number: 'EVT-2026-7720', customerName: 'Bima Aditya',
        serviceName: 'Workshop UI/UX Design Sprint', periodLabel: 'Tanggal Acara',
        amount: 175000, penalty: 0, adminFee: 0, status: 'unpaid' },
      { id: 'event:EVT-2026-1205', ...B('event:EVT-2026-1205'), category: 'event', number: 'EVT-2026-1205', customerName: OWNER_NAME,
        serviceName: 'Seminar Nasional AI & Cyber Security', periodLabel: 'Tanggal Acara',
        amount: 150000, penalty: 0, adminFee: 0, status: 'paid' },
    ];

    /* ---------- Meter PLN prabayar (token) ---------- */
    const plnMeters = [
      { number: '14234567890', customerName: OWNER_NAME, tariff: 'R1/900VA' },
      { number: '32109876543', customerName: 'Dewi Lestari', tariff: 'R1/1300VA' },
      { number: '538410294812', customerName: OWNER_NAME, tariff: 'R1/1300VA' },
    ];

    /* ---------- Mahasiswa & cicilan ---------- */
    const students = [
      {
        ...MAIN_STUDENT, academicYear: year, status: 'Mahasiswa Aktif',
        installments: [
          { invoice: 'INV-2026-01', title: 'Cicilan 1 — Her-Registrasi & SKS', amount: 2500000, dueDate: I('INV-2026-01'), status: 'paid', paidAt: onDate(Utils.addDays(I('INV-2026-01'), -3), 10, 0) },
          { invoice: 'INV-2026-02', title: 'Cicilan 2 — Biaya Kuliah Pokok', amount: 1750000, dueDate: I('INV-2026-02'), status: 'unpaid' },
          { invoice: 'INV-2026-03', title: 'Cicilan 3 — Praktikum & UAS', amount: 1500000, dueDate: I('INV-2026-03'), status: 'unpaid' },
        ],
      },
      {
        nim: '202310401045', name: 'Rizky Pratama', program: 'S1 Teknik Informatika',
        faculty: 'Informatika & Elektro', academicYear: year, status: 'Mahasiswa Aktif',
        installments: [
          { invoice: 'INV-2026-11', title: 'Cicilan 1 — Her-Registrasi & SKS', amount: 2000000, dueDate: I('INV-2026-11'), status: 'paid', paidAt: onDate(Utils.addDays(I('INV-2026-11'), -5), 9, 0) },
          { invoice: 'INV-2026-12', title: 'Cicilan 2 — Biaya Kuliah Pokok', amount: 1750000, dueDate: I('INV-2026-12'), status: 'paid' },
          { invoice: 'INV-2026-13', title: 'Cicilan 3 — Praktikum & UAS', amount: 1500000, dueDate: I('INV-2026-13'), status: 'paid' },
        ],
      },
      {
        nim: '202210301077', name: 'Salsabila Rahma', program: 'S1 Sistem Informasi',
        faculty: 'Ekonomi & Bisnis Digital', academicYear: year, status: 'Mahasiswa Aktif',
        installments: [
          { invoice: 'INV-2026-21', title: 'Cicilan 1 — Her-Registrasi & SKS', amount: 2250000, dueDate: I('INV-2026-21'), status: 'unpaid' },
          { invoice: 'INV-2026-22', title: 'Cicilan 2 — Biaya Kuliah Pokok', amount: 1500000, dueDate: I('INV-2026-22'), status: 'unpaid' },
          { invoice: 'INV-2026-23', title: 'Cicilan 3 — Praktikum & UAS', amount: 1250000, dueDate: I('INV-2026-23'), status: 'unpaid' },
        ],
      },
    ];

    /* ---------- Transaksi awal ---------- */
    const method = {
      va: (bank, code) => ({ type: 'va', bank, label: `${bank} Virtual Account`, short: `${bank} VA`, code }),
      qris: () => ({ type: 'qris', label: 'QRIS', short: 'QRIS' }),
      teller: (code) => ({ type: 'teller', label: 'Teller / Kasir', short: 'Teller', code }),
    };

    const raw = [
      {
        seq: 41, date: at(2, 14, 18), category: 'education', title: `UKT Semester ${year.replace(/\/\d+$/, '')}`,
        serviceName: 'Biaya Kuliah / SPP', customerName: 'Rizky Pratama', customerNumber: '202310401045', customerLabel: 'NIM',
        nameLabel: 'Nama Mahasiswa',
        details: [{ label: 'Program Studi', value: 'S1 Teknik Informatika' }, { label: 'Invoice', value: 'INV-2026-12, INV-2026-13', mono: true }],
        baseAmount: 3250000, penalty: 0, adminFee: 0, method: method.qris(), status: 'success',
        ref: { type: 'installments', nim: '202310401045', invoices: ['INV-2026-12', 'INV-2026-13'] },
      },
      {
        seq: 33, date: at(1, 20, 10), category: 'pulsa', subtype: 'pulsa', title: 'Pulsa Telkomsel 50.000',
        serviceName: 'Pulsa Reguler Telkomsel', customerName: OWNER_NAME, customerNumber: '081234567890', customerLabel: 'Nomor HP',
        details: [{ label: 'Provider', value: 'Telkomsel' }, { label: 'Masa Aktif', value: '+45 hari' }],
        baseAmount: 51500, penalty: 0, adminFee: 0, method: method.va('Mandiri', '8960800812345678'), status: 'success',
        ref: { type: 'topup' },
      },
      {
        seq: 28, date: at(4, 19, 40), category: 'pln', subtype: 'token', title: 'Token Listrik PLN 500rb',
        serviceName: 'Token Listrik PLN Prabayar', customerName: OWNER_NAME, customerNumber: '14234567890', customerLabel: 'Nomor Meter',
        details: [{ label: 'Tarif / Daya', value: 'R1/900VA' }, { label: 'Nominal Token', value: 'Rp 500.000' }],
        token: '4821 0937 5512 8046 3371',
        baseAmount: 500000, penalty: 0, adminFee: 2500, method: method.va('BCA', '8801014234567890'), status: 'success',
        ref: { type: 'token' },
      },
      {
        seq: 24, date: at(3, 9, 5), category: 'pln', title: 'Listrik PLN Pascabayar',
        serviceName: 'Listrik PLN Pascabayar', customerName: 'Ahmad Fauzi', customerNumber: '53841077889', customerLabel: 'Nomor Pelanggan',
        details: [{ label: 'Periode Tagihan', value: B('pln:53841077889').period }, { label: 'Tarif / Daya', value: 'R1/900VA' }],
        baseAmount: 215000, penalty: 0, adminFee: 2500, method: method.qris(), status: 'success',
        ref: { type: 'bill', billId: 'pln:53841077889' },
      },
      {
        seq: 21, date: at(6, 8, 12), category: 'pulsa', subtype: 'data', title: 'Paket Data Telkomsel 25GB',
        serviceName: 'Paket Data Telkomsel', customerName: OWNER_NAME, customerNumber: '081234567890', customerLabel: 'Nomor HP',
        details: [{ label: 'Provider', value: 'Telkomsel' }, { label: 'Paket', value: 'Internet OMG! 25GB' }, { label: 'Masa Aktif', value: '30 Hari' }],
        baseAmount: 115000, penalty: 0, adminFee: 0, method: method.qris(), status: 'success',
        ref: { type: 'topup' },
      },
      {
        seq: 19, date: at(5, 16, 45), category: 'pdam', title: 'Tagihan Air PDAM Tirta Jaya',
        serviceName: 'PDAM Tirta Jaya', customerName: 'Lina Marlina', customerNumber: '8820194403', customerLabel: 'Nomor Pelanggan',
        details: [{ label: 'Periode Tagihan', value: B('pdam:8820194403').period }],
        baseAmount: 87500, penalty: 0, adminFee: 2500, method: method.va('BRI', '2621508820194403'), status: 'success',
        ref: { type: 'bill', billId: 'pdam:8820194403' },
      },
      {
        seq: 29, date: at(7, 10, 5), category: 'pdam', title: 'Tagihan Air PDAM Tirta Jaya',
        serviceName: 'PDAM Tirta Jaya', customerName: 'Joko Prasetyo', customerNumber: '8820194402', customerLabel: 'Nomor Pelanggan',
        details: [{ label: 'Periode Tagihan', value: B('pdam:8820194402').period }],
        baseAmount: 118000, penalty: 0, adminFee: 2500, method: method.teller('DLP-8820-4402'), status: 'processing',
        processingNote: 'Pembayaran sedang menunggu konfirmasi dari loket PDAM. Anda dapat memantau status secara berkala.',
        ref: { type: 'bill', billId: 'pdam:8820194402' },
      },
      {
        seq: 15, date: at(8, 11, 20), category: 'internet', title: 'Biznet Home 100 Mbps',
        serviceName: 'Biznet Home 100 Mbps', customerName: 'Rahmat Hidayat', customerNumber: '8800112233', customerLabel: 'Nomor Pelanggan',
        details: [{ label: 'Periode Tagihan', value: B('internet:8800112233').period }],
        baseAmount: 385000, penalty: 0, adminFee: 2500, method: method.va('BCA', '8801008800112233'), status: 'success',
        ref: { type: 'bill', billId: 'internet:8800112233' },
      },
      {
        seq: 12, date: at(9, 21, 40), category: 'internet', title: 'IndiHome Fiber 50 Mbps',
        serviceName: 'IndiHome Fiber 50 Mbps', customerName: OWNER_NAME, customerNumber: '122809114502', customerLabel: 'Nomor Pelanggan',
        details: [{ label: 'Periode Tagihan', value: B('internet:122809114502').period }],
        baseAmount: 375000, penalty: 0, adminFee: 2500, method: method.va('BNI', '9882012280911450'), status: 'failed',
        failReason: 'Waktu pembayaran habis',
        failNote: 'Batas waktu pembayaran BNI Virtual Account telah berakhir sebelum dana diterima. Tidak ada saldo yang terpotong.',
        ref: { type: 'bill', billId: 'internet:122809114502' },
      },
      {
        seq: 8, date: at(10, 13, 30), category: 'event', title: 'Seminar Nasional AI & Cyber Security',
        serviceName: 'Seminar Nasional AI & Cyber Security', customerName: OWNER_NAME, customerNumber: 'EVT-2026-1205', customerLabel: 'Kode Registrasi',
        details: [{ label: 'Tanggal Acara', value: B('event:EVT-2026-1205').period }],
        baseAmount: 150000, penalty: 0, adminFee: 0, method: method.qris(), status: 'success',
        ref: { type: 'bill', billId: 'event:EVT-2026-1205' },
      },
    ];

    const transactions = raw.map((t) => {
      const id = txnId(t.date, t.seq);
      const { seq, date, ...rest } = t;
      return {
        ...rest,
        id,
        draftId: `seed-${id}`,
        total: t.baseAmount + t.penalty + t.adminFee,
        createdAt: date,
        updatedAt: date,
        paidAt: t.status === 'success' ? date : null,
      };
    });

    // Sinkronkan status tagihan & cicilan yang lunas dengan transaksinya
    transactions.filter((t) => t.status === 'success').forEach((t) => {
      if (t.ref.type === 'bill') {
        const bill = bills.find((b) => b.id === t.ref.billId);
        if (bill) Object.assign(bill, { status: 'paid', paidAt: t.paidAt, txnId: t.id });
      }
      if (t.ref.type === 'installments') {
        const student = students.find((s) => s.nim === t.ref.nim);
        student.installments
          .filter((i) => t.ref.invoices.includes(i.invoice))
          .forEach((i) => Object.assign(i, { status: 'paid', paidAt: t.paidAt, txnId: t.id }));
      }
    });

    return {
      user: { ...USER },
      bills,
      plnMeters,
      students,
      products: { providers: PROVIDERS, pulsa: PULSA_PRODUCTS, data: DATA_PACKAGES },
      transactions,
      counter: 100,
    };
  }

  return {
    CATEGORIES, BILL_CATEGORIES, BILL_RULES, PDAM_REGIONS, INTERNET_PROVIDERS,
    PLN_TOKEN_NOMINALS, PLN_TOKEN_ADMIN, PROVIDERS, PULSA_PRODUCTS, DATA_PACKAGES,
    BANKS, QRIS_DURATION_SEC, VA_DURATION_HOURS, USER, OWNER_NAME, LEGACY_USER_NAME, LEGACY_OWNER_NAMES, isLegacyOwnerName, MAIN_STUDENT, LEGACY_MAIN_NIM, academicYear, schedule, buildSeed,
  };
})();
