/* =========================================================
   DelPay — Dashboard (Beranda)
   Semua angka dihitung dari data LocalStorage.
   ========================================================= */
const Dashboard = (() => {
  const { html, raw } = Utils;

  const SERVICES = [
    { label: 'Listrik PLN', icon: 'zap', href: '#/tagihan/pln' },
    { label: 'Air PDAM', icon: 'droplet', href: '#/tagihan/pdam' },
    { label: 'Internet', icon: 'wifi', href: '#/tagihan/internet' },
    { label: 'Pendidikan', icon: 'cap', href: '#/kuliah' },
    { label: 'Pulsa & Data', icon: 'phone', href: '#/pulsa' },
  ];

  /** Ringkasan transaksi bulan berjalan */
  function monthlySummary(now = new Date()) {
    const month = Store.getTransactions().filter((t) => Utils.sameMonth(Store.transactionTime(t), now));
    const success = month.filter((t) => t.status === 'success');
    return {
      count: month.length,
      success: success.length,
      processing: month.filter((t) => t.status === 'processing').length,
      failed: month.filter((t) => t.status === 'failed').length,
      spending: success.reduce((sum, t) => sum + t.total, 0),
    };
  }

  /** Tagihan / cicilan belum lunas dengan jatuh tempo terdekat (≥ hari ini, jika tidak ada ambil yang paling lama terlewat) */
  function nearestDue(now = new Date()) {
    const items = [];
    Store.getBills()
      .filter((b) => b.status === 'unpaid' && !Store.findOpenTransactionForRef({ type: 'bill', billId: b.id }))
      .forEach((b) => items.push({
        label: Data.CATEGORIES[b.category].short, dueDate: b.dueDate, days: Utils.daysBetween(now, b.dueDate),
        href: `#/tagihan/${b.category}?no=${encodeURIComponent(b.number)}${b.region ? `&region=${b.region}` : ''}${b.provider ? `&provider=${b.provider}` : ''}`,
      }));
    Store.getStudents().forEach((s) => s.installments
      .filter((i) => i.status === 'unpaid')
      .forEach((i) => items.push({ label: 'SPP', dueDate: i.dueDate, days: Utils.daysBetween(now, i.dueDate), href: `#/kuliah?nim=${s.nim}` })));
    if (!items.length) return null;
    const upcoming = items.filter((i) => i.days >= 0).sort((a, b) => a.days - b.days);
    const item = upcoming[0] || items.sort((a, b) => a.days - b.days)[0];
    return { ...item, overdueCount: items.filter((i) => i.days < 0).length };
  }

  function summaryBadge(s) {
    if (!s.count) return html`<span class="badge badge--neutral">Belum ada transaksi</span>`;
    if (s.processing) return html`<span class="badge badge--warning">${s.processing} sedang diproses</span>`;
    if (s.failed) return html`<span class="badge badge--danger">${s.failed} gagal</span>`;
    return html`<span class="badge badge--success">Semua berhasil</span>`;
  }

  function recentList(txns) {
    if (!txns.length) {
      return html`<div class="card state" style="padding:28px 20px">
        <span class="icon-circle icon-circle--lg icon-circle--muted" style="margin-bottom:12px">${Icons.raw('receipt')}</span>
        <div class="fw-600">Belum ada transaksi</div>
        <p class="text-2" style="font-size:14px;margin-top:4px">Transaksi Anda akan tampil di sini.</p>
      </div>`;
    }
    return html`<div class="card card--flush">${txns.map((t) => html`
      <a class="list-row" href="#/transaksi/${t.id}">
        <span class="icon-circle icon-circle--muted">${Icons.raw(UI.categoryOf(t).icon)}</span>
        <span class="list-row__body">
          <span class="list-row__title" style="display:block">${t.title}</span>
          <span class="list-row__meta" style="display:block">${Utils.date(Store.transactionTime(t))} • ${t.method.short}</span>
        </span>
        <span class="list-row__right">
          <span class="list-row__amount">${Utils.rupiah(t.total)}</span>
          ${raw(UI.badge(t.status))}
        </span>
      </a>`)}</div>`;
  }

  /** "Jumat, 18 Desember 2026 • 16.30 WIB" */
  const clockText = (d) => `${Utils.dayDateLong(d)} • ${Utils.time(d)} WIB`;

  /** Jam & sapaan diperbarui otomatis tanpa refresh; pergantian hari merender ulang label jatuh tempo */
  function mountClock(root) {
    const day = Utils.isoDate(new Date());
    let last = '';
    const tick = () => {
      const now = new Date();
      if (Utils.isoDate(now) !== day) { Router.refresh(); return; }
      const text = clockText(now);
      if (text === last) return;
      last = text;
      const clock = root.querySelector('[data-clock]');
      const greet = root.querySelector('[data-greeting]');
      if (clock) clock.textContent = text;
      if (greet) greet.textContent = Utils.greeting(now);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }

  function page() {
    const user = Store.getUser();
    const s = monthlySummary();
    const due = nearestDue();
    const recent = Store.getTransactions().slice(0, 3);
    const now = new Date();

    const content = html`
      <section class="page-head">
        <p class="text-2" style="font-size:17px" data-greeting>${Utils.greeting(now)}</p>
        <h2 class="page-title" style="margin-top:2px">${user.name}</h2>
        <p class="dash-clock" data-clock>${clockText(now)}</p>
      </section>

      <div class="dash-grid">
        <section class="dash-balance">
          <div class="balance-card">
            <div class="balance-card__head">
              <span class="balance-card__label">${Icons.raw('wallet')} Saldo DelPay (Simulasi)</span>
              <span class="badge badge--glass"><span class="badge__dot"></span>Aktif</span>
            </div>
            <div class="balance-card__amount">${Utils.rupiah(user.balance)}</div>
            <div class="balance-card__updated">Diperbarui ${Utils.dateTime(now)}</div>
            <div class="balance-card__actions">
              <a href="#/tagihan" class="btn btn--light">${Icons.raw('qr')} Bayar Cepat</a>
              <a href="#/riwayat" class="btn btn--soft-dark">${Icons.raw('receipt')} Cek Mutasi</a>
            </div>
          </div>
        </section>

        <section class="dash-summary">
          <div class="card">
            <div class="row-between">
              <h3 style="font-size:15px;font-weight:600;color:var(--c-text-2)">Ringkasan Bulan Ini</h3>
              <span style="color:var(--c-primary)">${Icons.raw('trending-up', { size: 22 })}</span>
            </div>
            <div class="grid-2" style="margin-top:14px;gap:16px">
              <div>
                <div class="text-2" style="font-size:14px">Total Transaksi</div>
                <div style="font-size:30px;font-weight:700;line-height:1.3">${s.count}</div>
                <div style="margin-top:4px">${raw(summaryBadge(s))}</div>
              </div>
              <div>
                <div class="text-2" style="font-size:14px">Pengeluaran</div>
                <div style="font-size:clamp(18px,5vw,22px);font-weight:700;line-height:1.5">${Utils.rupiah(s.spending)}</div>
                <div class="text-2" style="font-size:14px;margin-top:2px">${Utils.monthYear(now)}</div>
              </div>
            </div>
            <hr class="card__divider">
            <div class="row-between" style="font-size:14px">
              <span class="text-2">Tagihan jatuh tempo terdekat</span>
              ${due
                ? raw(html`<span class="dash-due"><a href="${due.href}" class="fw-600 text-dark" style="white-space:nowrap">${due.label} • ${Utils.dayMonth(due.dueDate)}</a>${raw(UI.dueBadge(due.dueDate))}</span>`)
                : raw('<span class="fw-600 text-dark">Tidak ada</span>')}
            </div>
          </div>
        </section>

        <section class="dash-services">
          <div class="section-head">
            <h3 class="section-title">Layanan Pembayaran</h3>
            <a href="#/tagihan" class="section-head__link">Lihat semua</a>
          </div>
          <div class="services-grid">
            ${SERVICES.map((sv) => html`<a href="${sv.href}" class="service-tile">
              <span class="icon-circle">${Icons.raw(sv.icon)}</span><span>${sv.label}</span></a>`)}
          </div>
        </section>

        <section class="dash-promo">
          <div class="card">
            <div class="promo">
              <span class="icon-square">${Icons.raw('tag')}</span>
              <div class="promo__body">
                <div class="promo__eyebrow">Promo Akhir Tahun</div>
                <div class="promo__title">Bebas Biaya Admin Bayar SPP &amp; Tagihan PLN</div>
                <p class="promo__desc">Berlaku hingga 31 Des ${Utils.wib(now).y} untuk pembayaran via Virtual Account &amp; QRIS.</p>
              </div>
            </div>
            <a href="#/kuliah" class="btn btn--primary btn--sm" style="margin-top:16px;margin-left:56px">Gunakan Sekarang</a>
          </div>
        </section>

        <section class="dash-recent">
          <div class="section-head">
            <h3 class="section-title">Transaksi Terbaru</h3>
            <a href="#/riwayat" class="section-head__link">Lihat riwayat</a>
          </div>
          ${raw(recentList(recent))}
        </section>

        <section class="dash-info">
          <h3 class="section-title" style="margin-bottom:12px">Informasi Layanan</h3>
          <div class="card">
            <div class="info-item">${Icons.raw('shield-check')}
              <div><div class="info-item__title">Keamanan Transaksi 24/7</div>
              <p class="info-item__desc">Setiap pembayaran dilindungi verifikasi otomatis dan bukti transaksi resmi.</p></div></div>
            <div class="info-item">${Icons.raw('headset')}
              <div><div class="info-item__title">Bantuan Pelanggan</div>
              <p class="info-item__desc">Hubungi DelPay Care di 1500-842 jika transaksi tertunda lebih dari 5 menit.</p></div></div>
          </div>
        </section>
      </div>`;

    return {
      header: { type: 'main', title: 'Beranda' },
      nav: 'home',
      html: content,
      mount: mountClock,
    };
  }

  Router.add('/', page);

  return { monthlySummary, nearestDue };
})();
