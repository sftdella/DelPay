/* =========================================================
   DelPay — Storage (LocalStorage)
   Semua baca/tulis data aplikasi lewat modul ini.
   Kunci disimpan dengan prefix "delpay:" agar tidak bentrok.
   ========================================================= */
const Store = (() => {
  const PREFIX = 'delpay:';
  const SCHEMA_VERSION = 5;
  const KEYS = {
    version: 'version',
    user: 'user',
    bills: 'bills',
    plnMeters: 'plnMeters',
    students: 'students',
    products: 'products',
    transactions: 'transactions',
    counter: 'counter',
    checkout: 'checkout',
    prefs: 'prefs',
    seenNotif: 'seenNotif',
    dueAnchor: 'dueAnchor',
  };

  const listeners = new Set();
  let memoryFallback = null; // dipakai jika LocalStorage diblokir browser

  /* ---------- Low level ---------- */
  function storageAvailable() {
    try {
      const k = PREFIX + '__test';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (_) {
      return false;
    }
  }

  function read(key, fallback = null) {
    try {
      if (memoryFallback) return key in memoryFallback ? structuredClone(memoryFallback[key]) : fallback;
      const rawValue = localStorage.getItem(PREFIX + key);
      return rawValue === null ? fallback : JSON.parse(rawValue);
    } catch (err) {
      console.warn('[DelPay] Gagal membaca data', key, err);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      if (memoryFallback) memoryFallback[key] = structuredClone(value);
      else localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (err) {
      console.error('[DelPay] Gagal menyimpan data', key, err);
    }
  }

  function remove(key) {
    if (memoryFallback) delete memoryFallback[key];
    else localStorage.removeItem(PREFIX + key);
  }

  function emit(type) {
    listeners.forEach((fn) => {
      try { fn(type); } catch (err) { console.error(err); }
    });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------- Init / seed / reset ---------- */
  function seed() {
    const s = Data.buildSeed(new Date());
    write(KEYS.user, s.user);
    write(KEYS.bills, s.bills);
    write(KEYS.plnMeters, s.plnMeters);
    write(KEYS.students, s.students);
    write(KEYS.products, s.products);
    write(KEYS.transactions, s.transactions);
    write(KEYS.counter, s.counter);
    write(KEYS.prefs, { lastPhone: '', lastProvider: '' });
    write(KEYS.seenNotif, []);
    remove(KEYS.checkout);
    write(KEYS.dueAnchor, Utils.isoDate(new Date()));
    write(KEYS.version, SCHEMA_VERSION);
  }

  /**
   * Perbarui jatuh tempo tagihan & cicilan simulasi yang BELUM DIBAYAR
   * agar relatif terhadap tanggal hari ini (WIB). Yang lunas, transaksi,
   * nominal, ID, dan tanggal historis tidak disentuh.
   */
  function refreshDeadlines(now = new Date()) {
    const plan = Data.schedule(now);
    // Tagihan dengan transaksi "Diproses" tetap memakai periode yang tercatat di transaksinya
    const inProcess = new Set(read(KEYS.transactions, [])
      .filter((t) => t.status === 'processing' && t.ref && t.ref.type === 'bill')
      .map((t) => t.ref.billId));

    const bills = read(KEYS.bills, []).map((b) => {
      const p = plan.bills[b.id];
      if (!p || b.status === 'paid') return b;
      return inProcess.has(b.id) ? { ...b, dueDate: p.dueDate } : { ...b, ...p };
    });
    write(KEYS.bills, bills);

    const students = read(KEYS.students, []).map((s) => {
      let hasUnpaid = false;
      const installments = s.installments.map((i) => {
        if (i.status === 'paid' || !plan.installments[i.invoice]) return i;
        hasUnpaid = true;
        return { ...i, dueDate: plan.installments[i.invoice] };
      });
      return hasUnpaid ? { ...s, academicYear: plan.academicYear, installments } : s;
    });
    write(KEYS.students, students);
    write(KEYS.dueAnchor, Utils.isoDate(now));
  }

  /**
   * Pastikan mahasiswa utama = pemilik akun (Data.MAIN_STUDENT). Idempoten, aman dijalankan setiap init.
   * - Record NIM lama (Data.LEGACY_MAIN_NIM) diubah menjadi identitas baru; status cicilan dipertahankan.
   * - Jika NIM lama & NIM baru sama-sama ada, keduanya digabung (status lunas tidak hilang) → tidak ada mahasiswa ganda.
   * - Invoice mahasiswa utama hanya dimiliki satu mahasiswa → tidak ada invoice ganda.
   * - Mahasiswa lain (Rizky, Salsabila) tidak disentuh.
   * NIM lama dicatat di `legacyNims` hanya sebagai alias internal (bukan untuk pencarian).
   */
  function ensureMainStudent() {
    const main = Data.MAIN_STUDENT;
    const legacy = Data.LEGACY_MAIN_NIM;
    const original = read(KEYS.students, []);
    let students = structuredClone(original);

    const legacyRecs = students.filter((s) => s.nim === legacy);
    let current = students.find((s) => s.nim === main.nim);
    if (!current && legacyRecs.length) current = legacyRecs.shift();
    if (!current) {
      current = structuredClone(Data.buildSeed(new Date()).students.find((s) => s.nim === main.nim));
      students.unshift(current);
    }
    // Gabungkan sisa record NIM lama ke mahasiswa utama, lalu hapus duplikatnya
    legacyRecs.forEach((old) => old.installments.forEach((oi) => {
      const ni = current.installments.find((i) => i.invoice === oi.invoice);
      if (!ni) current.installments.push(oi);
      else if (oi.status === 'paid' && ni.status !== 'paid') Object.assign(ni, { status: 'paid', paidAt: oi.paidAt, txnId: oi.txnId });
    }));
    students = students.filter((s) => !legacyRecs.includes(s));

    const hadLegacy = current.nim === legacy || legacyRecs.length > 0 || (current.legacyNims || []).includes(legacy);
    Object.assign(current, main);
    if (hadLegacy) current.legacyNims = [legacy];

    // Invoice mahasiswa utama tidak boleh juga tercatat milik mahasiswa lain
    const owned = new Set(current.installments.map((i) => i.invoice));
    students.forEach((s) => {
      if (s !== current) s.installments = s.installments.filter((i) => !owned.has(i.invoice));
    });

    if (JSON.stringify(students) !== JSON.stringify(original)) write(KEYS.students, students);
  }

  /**
   * Perbarui relasi transaksi SPP yang masih menunjuk NIM lama mahasiswa utama:
   * hanya field identitas (nama, NIM, ref.nim, program studi, universitas) yang disesuaikan.
   * ID, status, nominal, metode, dan seluruh tanggal tidak diubah. Identitas sebelumnya
   * disimpan di `migratedFrom` sebagai jejak audit. Idempoten.
   */
  function migrateStudentTransactions() {
    const main = Data.MAIN_STUDENT;
    const legacy = Data.LEGACY_MAIN_NIM;
    const fix = (t) => {
      if (!t || !t.ref || t.ref.type !== 'installments' || t.ref.nim !== legacy) return false;
      t.migratedFrom = t.migratedFrom || { nim: t.ref.nim, customerName: t.customerName, customerNumber: t.customerNumber };
      t.ref = { ...t.ref, nim: main.nim };
      t.customerName = main.name;
      t.customerNumber = main.nim;
      const details = (t.details || []).map((d) => (d.label === 'Program Studi' ? { ...d, value: main.program } : d));
      if (!details.some((d) => d.label === 'Universitas')) details.unshift({ label: 'Universitas', value: main.university });
      t.details = details;
      return true;
    };
    const txns = read(KEYS.transactions, []);
    if (txns.map(fix).some(Boolean)) write(KEYS.transactions, txns);
    const checkout = read(KEYS.checkout);
    if (fix(checkout)) write(KEYS.checkout, checkout);
  }

  /**
   * Tagihan, meter PLN, & transaksi milik akun utama yang masih memakai nama pemilik lama
   * (Data.LEGACY_OWNER_NAMES) → nama lengkap pemilik akun. Hanya field nama yang berubah;
   * nomor pelanggan/HP, invoice, nominal, status, tanggal, dan metode tetap.
   * Nama sebelumnya disimpan di `migratedFrom`. Pelanggan lain tidak disentuh. Idempoten.
   */
  function ensureOwnerRecords() {
    const owner = Data.OWNER_NAME;
    const fix = (r) => {
      if (!r || !Data.isLegacyOwnerName(r.customerName)) return false;
      r.migratedFrom = r.migratedFrom || { customerName: r.customerName };
      r.customerName = owner;
      return true;
    };
    const bills = read(KEYS.bills, []);
    if (bills.map(fix).some(Boolean)) write(KEYS.bills, bills);
    const meters = read(KEYS.plnMeters, []);
    if (meters.map(fix).some(Boolean)) write(KEYS.plnMeters, meters);
    const txns = read(KEYS.transactions, []);
    if (txns.map(fix).some(Boolean)) write(KEYS.transactions, txns);
    const checkout = read(KEYS.checkout);
    if (fix(checkout)) write(KEYS.checkout, checkout);
  }

  /** Identitas akun: ganti nama akun lama (Data.LEGACY_USER_NAME) → Seftia Della; saldo dipertahankan. Idempoten. */
  function ensureUser() {
    const user = read(KEYS.user);
    if (!user) return;
    if (Data.isLegacyOwnerName(user.name) && user.name !== Data.USER.name) {
      const { balanceUpdatedAt, ...rest } = user;
      write(KEYS.user, { ...rest, name: Data.USER.name, fullName: Data.USER.fullName, email: Data.USER.email });
    } else if (user.name === Data.USER.name && user.fullName !== Data.USER.fullName) {
      write(KEYS.user, { ...user, fullName: Data.USER.fullName });
    }
  }

  /** Migrasi aman dari skema lama: tidak menghapus data pengguna */
  function migrate(now = new Date()) {
    refreshDeadlines(now);
    write(KEYS.version, SCHEMA_VERSION);
  }

  /** Jadwal simulasi diperbarui bila data terakhir dijadwalkan lebih dari N hari lalu */
  const DEADLINE_REFRESH_DAYS = 7;

  function init() {
    if (!storageAvailable()) {
      console.warn('[DelPay] LocalStorage tidak tersedia, data hanya disimpan di memori sementara.');
      memoryFallback = {};
    }
    const version = read(KEYS.version);
    const hasData = Array.isArray(read(KEYS.transactions)) && Array.isArray(read(KEYS.students)) && read(KEYS.user);
    // Seed hanya bila belum ada data sama sekali — data pengguna tidak pernah dihapus karena beda versi
    if (!hasData) { seed(); return; }
    if (version !== SCHEMA_VERSION) {
      migrate();
    } else {
      const anchor = read(KEYS.dueAnchor);
      if (!anchor || Utils.daysBetween(anchor, new Date()) > DEADLINE_REFRESH_DAYS) refreshDeadlines();
    }
    // Perbaikan identitas mahasiswa utama: idempoten, dijalankan setiap aplikasi dibuka
    ensureUser();
    ensureMainStudent();
    migrateStudentTransactions(); // SPP lama: relasi NIM dulu (jejak audit menyimpan NIM lama)
    ensureOwnerRecords();
  }

  function reset() {
    Object.values(KEYS).forEach(remove);
    seed();
    emit('reset');
  }

  /* ---------- User ---------- */
  const getUser = () => read(KEYS.user, { ...Data.USER });

  /* ---------- Bills ---------- */
  const getBills = () => read(KEYS.bills, []);

  function findBill(category, number) {
    const id = `${category}:${String(number).trim()}`;
    return getBills().find((b) => b.id === id) || null;
  }

  function updateBill(id, patch) {
    const bills = getBills();
    const idx = bills.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    bills[idx] = { ...bills[idx], ...patch };
    write(KEYS.bills, bills);
    return bills[idx];
  }

  const findMeter = (number) => read(KEYS.plnMeters, []).find((m) => m.number === number) || null;

  /* ---------- Students ---------- */
  const getStudents = () => read(KEYS.students, []);
  const findStudent = (nim) => getStudents().find((s) => s.nim === String(nim).trim()) || null;
  /** Cocokkan NIM transaksi, termasuk NIM lama hasil migrasi (alias) — bukan untuk pencarian */
  const nimMatches = (s, nim) => s.nim === nim || (s.legacyNims || []).includes(nim);
  const findStudentForRef = (nim) => getStudents().find((s) => nimMatches(s, String(nim).trim())) || null;
  const canonicalNim = (nim) => (findStudentForRef(nim) || { nim }).nim;

  function findInvoice(invoice) {
    const code = String(invoice).trim().toUpperCase();
    for (const student of getStudents()) {
      const inst = student.installments.find((i) => i.invoice === code);
      if (inst) return { student, installment: inst };
    }
    return null;
  }

  function updateInstallments(nim, invoices, patch) {
    const students = getStudents();
    const student = students.find((s) => nimMatches(s, nim));
    if (!student) return;
    student.installments.forEach((inst) => {
      if (invoices.includes(inst.invoice)) Object.assign(inst, patch);
    });
    write(KEYS.students, students);
  }

  /* ---------- Products ---------- */
  const getProducts = () => read(KEYS.products, { providers: Data.PROVIDERS, pulsa: Data.PULSA_PRODUCTS, data: Data.DATA_PACKAGES });
  const getPrefs = () => read(KEYS.prefs, {});
  const setPrefs = (patch) => write(KEYS.prefs, { ...getPrefs(), ...patch });

  /* ---------- Transactions ---------- */
  /** Waktu transaksi tunggal untuk Riwayat, Detail, dan Bukti: waktu lunas bila ada, selain itu waktu dibuat */
  const transactionTime = (t) => (t && (t.paidAt || t.createdAt)) || null;

  function getTransactions() {
    return read(KEYS.transactions, []).sort((a, b) => new Date(transactionTime(b)) - new Date(transactionTime(a)));
  }

  const getTransaction = (id) => read(KEYS.transactions, []).find((t) => t.id === id) || null;

  /** ID unik: TRX-YYYYMMDD-NNNN, counter disimpan agar tidak pernah berulang */
  function nextTransactionId(date = new Date()) {
    const existing = new Set(read(KEYS.transactions, []).map((t) => t.id));
    let counter = Number(read(KEYS.counter, 100)) || 100;
    let id;
    do {
      counter += 1;
      id = `TRX-${Utils.compactDate(date)}-${String(counter).padStart(4, '0')}`;
    } while (existing.has(id));
    write(KEYS.counter, counter);
    return id;
  }

  function saveTransaction(txn) {
    const list = read(KEYS.transactions, []);
    const idx = list.findIndex((t) => t.id === txn.id);
    if (idx === -1) list.push(txn);
    else list[idx] = txn;
    write(KEYS.transactions, list);
    emit('transactions');
    return txn;
  }

  /** Transaksi yang sedang diproses untuk tagihan / cicilan tertentu */
  function findOpenTransactionForRef(ref) {
    return read(KEYS.transactions, []).find((t) => {
      if (t.status !== 'processing' || !t.ref || !ref) return false;
      if (ref.type === 'bill') return t.ref.type === 'bill' && t.ref.billId === ref.billId;
      if (ref.type === 'installments') {
        return t.ref.type === 'installments' && canonicalNim(t.ref.nim) === canonicalNim(ref.nim) && t.ref.invoices.some((i) => ref.invoices.includes(i));
      }
      return false;
    }) || null;
  }

  /**
   * Membuat transaksi dari checkout. Idempoten: jika checkout yang sama
   * (draftId) sudah punya transaksi, transaksi itu yang diperbarui → tidak ada duplikasi.
   */
  function createTransactionFromCheckout(checkout, method, status = 'processing', extra = {}) {
    const list = read(KEYS.transactions, []);
    const now = new Date().toISOString();
    let txn = list.find((t) => t.draftId === checkout.draftId) || (checkout.txnId ? list.find((t) => t.id === checkout.txnId) : null);

    const base = {
      draftId: checkout.draftId,
      category: checkout.category,
      subtype: checkout.subtype || null,
      title: checkout.title,
      serviceName: checkout.serviceName,
      customerName: checkout.customerName,
      customerNumber: checkout.customerNumber,
      customerLabel: checkout.customerLabel,
      nameLabel: checkout.nameLabel || 'Nama Pelanggan',
      details: checkout.details || [],
      baseAmount: checkout.baseAmount,
      penalty: checkout.penalty || 0,
      adminFee: checkout.adminFee || 0,
      total: checkout.total,
      ref: checkout.ref,
      method,
      status,
      failReason: null,
      failNote: null,
      updatedAt: now,
      ...extra,
    };

    // Transaksi yang sudah berhasil bersifat final: draft lama tidak boleh menimpanya
    if (txn && txn.status === 'success') return txn;

    if (txn) {
      // Percobaan ulang transaksi gagal memakai ID yang sama (tidak ada duplikasi), waktu diperbarui
      txn = {
        ...txn,
        ...base,
        createdAt: txn.status === 'failed' ? now : txn.createdAt,
        attempts: (txn.attempts || 1) + (txn.status === 'failed' ? 1 : 0),
      };
    } else {
      txn = { id: nextTransactionId(new Date()), createdAt: now, paidAt: null, attempts: 1, ...base };
    }
    saveTransaction(txn);
    return txn;
  }

  /**
   * Mengubah status + efek samping (tagihan / cicilan menjadi lunas).
   * Hanya transisi yang sah yang diterima: Diproses → Berhasil / Gagal.
   * (Gagal → Diproses terjadi lewat createTransactionFromCheckout saat "Coba Lagi".)
   * Mengembalikan null bila transisi ditolak, mis. halaman status usang di tab lain.
   */
  function setTransactionStatus(id, status, extra = {}) {
    const txn = getTransaction(id);
    if (!txn) return null;
    if (txn.status !== 'processing' || !['success', 'failed'].includes(status)) return null;
    const now = new Date().toISOString();
    const updated = { ...txn, ...extra, status, updatedAt: now };

    if (status === 'success') {
      updated.paidAt = now;
      updated.failReason = null;
      updated.failNote = null;
      if (txn.ref?.type === 'bill') {
        updateBill(txn.ref.billId, { status: 'paid', paidAt: now, txnId: txn.id });
      }
      if (txn.ref?.type === 'installments') {
        updateInstallments(txn.ref.nim, txn.ref.invoices, { status: 'paid', paidAt: now, txnId: txn.id });
      }
      if (txn.ref?.type === 'token' && !txn.token) {
        updated.token = Array.from({ length: 5 }, () => String(Utils.randInt(0, 9999)).padStart(4, '0')).join(' ');
      }
    }
    saveTransaction(updated);
    return updated;
  }

  /* ---------- Checkout (draft pembayaran yang sedang berjalan) ---------- */
  const getCheckout = () => read(KEYS.checkout, null);
  function setCheckout(checkout) {
    write(KEYS.checkout, checkout);
    return checkout;
  }
  const patchCheckout = (patch) => {
    const current = getCheckout();
    if (!current) return null;
    return setCheckout({ ...current, ...patch });
  };
  const clearCheckout = () => remove(KEYS.checkout);

  /* ---------- Notifikasi (diturunkan dari transaksi) ---------- */
  function getNotifications() {
    const seen = new Set(read(KEYS.seenNotif, []));
    return getTransactions().slice(0, 6).map((t) => {
      const key = `${t.id}:${t.status}`;
      return { key, txn: t, unread: !seen.has(key) };
    });
  }
  function markNotificationsRead() {
    write(KEYS.seenNotif, getNotifications().map((n) => n.key));
    emit('notifications');
  }

  return {
    init, reset, onChange, getUser,
    getBills, findBill, updateBill, findMeter,
    getStudents, findStudent, findStudentForRef, findInvoice, updateInstallments,
    getProducts, getPrefs, setPrefs,
    getTransactions, getTransaction, saveTransaction, nextTransactionId, transactionTime,
    migrate, refreshDeadlines,
    createTransactionFromCheckout, setTransactionStatus, findOpenTransactionForRef,
    getCheckout, setCheckout, patchCheckout, clearCheckout,
    getNotifications, markNotificationsRead,
  };
})();
