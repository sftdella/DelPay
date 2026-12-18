/* =========================================================
   DelPay — Riwayat, Detail Transaksi & Bukti Pembayaran
   Rute:
     #/riwayat?cat=..&status=..  → daftar transaksi + filter
     #/transaksi/:id             → detail transaksi
     #/bukti/:id[?print=1]       → struk digital (bisa dicetak)
   ========================================================= */
const Transactions = (() => {
  const { html, raw } = Utils;

  const CATEGORY_FILTERS = [
    { value: '', label: 'Semua Kategori' },
    { value: 'pln', label: 'Tagihan PLN' },
    { value: 'pdam', label: 'Tagihan PDAM' },
    { value: 'internet', label: 'Internet' },
    { value: 'event', label: 'Seminar / Event' },
    { value: 'education', label: 'Biaya Kuliah' },
    { value: 'pulsa', label: 'Pulsa & Data' },
  ];
  const STATUS_FILTERS = [
    { value: '', label: 'Semua Status' },
    { value: 'success', label: 'Berhasil' },
    { value: 'processing', label: 'Diproses' },
    { value: 'failed', label: 'Gagal' },
  ];

  const options = (list, current) => list.map((o) => html`<option value="${o.value}"${raw(o.value === current ? ' selected' : '')}>${o.label}</option>`);

  /* ---------- Riwayat ---------- */
  function txnCard(t) {
    let actions;
    if (t.status === 'success') {
      actions = html`<a href="#/transaksi/${t.id}" class="btn btn--outline btn--sm">${Icons.raw('eye')} Detail</a>
        <a href="#/bukti/${t.id}?print=1" class="btn btn--primary btn--sm">${Icons.raw('printer')} Cetak Bukti</a>`;
    } else if (t.status === 'processing') {
      actions = html`<a href="#/transaksi/${t.id}" class="btn btn--ghost btn--sm">Detail</a>
        <a href="#/status/${t.id}" class="btn btn--outline btn--sm">${Icons.raw('eye')} Lihat Status</a>`;
    } else {
      actions = html`<a href="#/transaksi/${t.id}" class="btn btn--outline btn--sm">${Icons.raw('eye')} Detail</a>`;
    }
    return html`<article class="card txn-card">
      <div class="txn-card__top">
        <div style="min-width:0">
          <div class="txn-card__id">${t.id}</div>
          <h3 class="txn-card__title">${t.title}</h3>
          <p class="txn-card__meta">${Utils.dateTime(Store.transactionTime(t))} • ${UI.categoryOf(t).historyLabel} • ${t.method.short}</p>
        </div>
        <div class="txn-card__right">
          <span class="txn-card__amount">${Utils.rupiah(t.total)}</span>
          ${raw(UI.badge(t.status))}
        </div>
      </div>
      <div class="txn-card__actions">${raw(actions)}</div>
    </article>`;
  }

  function historyPage({ query }) {
    const all = Store.getTransactions();
    const cat = CATEGORY_FILTERS.some((c) => c.value === query.cat) ? query.cat : '';
    const status = STATUS_FILTERS.some((s) => s.value === query.status) ? query.status : '';
    const filtered = all.filter((t) => (!cat || t.category === cat) && (!status || t.status === status));
    const s = Dashboard.monthlySummary();
    const now = new Date();

    const filterCard = html`<div class="card"><div class="filter-grid">
        <div><label class="field__label field__label--muted" for="filter-cat">Filter Kategori</label>
          <select class="select" id="filter-cat" data-filter="cat">${options(CATEGORY_FILTERS, cat)}</select></div>
        <div><label class="field__label field__label--muted" for="filter-status">Filter Status</label>
          <select class="select" id="filter-status" data-filter="status">${options(STATUS_FILTERS, status)}</select></div>
      </div></div>`;

    let body;
    if (!all.length) {
      body = html`${raw(filterCard)}${raw(UI.statePanel({
        icon: 'receipt', tone: 'icon-circle--muted',
        title: 'Belum Ada Transaksi',
        desc: 'Riwayat pembayaran tagihan, biaya kuliah, maupun pengisian pulsa Anda akan muncul di sini setelah transaksi dilakukan.',
        actionsHtml: html`<a href="#/tagihan" class="btn btn--primary btn--block">Mulai Bayar Tagihan</a>
          <a href="#/" class="btn btn--outline btn--block">Kembali ke Beranda</a>`,
      }))}`;
    } else {
      body = html`
        <div class="history-top">
          <div class="stat-grid">
            <div class="card stat-card"><div class="stat-card__label">Jumlah Transaksi</div>
              <div class="stat-card__value">${s.count}</div><div class="stat-card__note stat-card__note--green">${Utils.monthYear(now)}</div></div>
            <div class="card stat-card"><div class="stat-card__label">Total Pengeluaran</div>
              <div class="stat-card__value stat-card__value--green">${Utils.rupiah(s.spending)}</div><div class="stat-card__note">Simulasi aktif</div></div>
          </div>
          ${raw(filterCard)}
        </div>
        <p class="text-2" style="font-size:14px" aria-live="polite">Menampilkan ${filtered.length} dari ${all.length} transaksi</p>
        ${filtered.length
          ? raw(html`<div class="txn-list">${filtered.map(txnCard)}</div>`)
          : raw(UI.statePanel({
            icon: 'search-x', tone: 'icon-circle--muted',
            title: 'Tidak Ada Transaksi yang Cocok',
            desc: 'Coba ubah atau reset filter kategori dan status.',
            actionsHtml: '<a href="#/riwayat" class="btn btn--primary btn--block">Reset Filter</a>',
          }))}`;
    }

    return {
      header: { type: 'main', title: 'Riwayat Transaksi', bell: false },
      nav: 'riwayat',
      html: html`
        <section class="page-head">
          <h2 class="page-title">Riwayat Transaksi</h2>
          <p class="page-subtitle">${all.length ? 'Pantau pengeluaran dan unduh bukti pembayaran.' : 'Pantau seluruh catatan pembayaran Anda.'}</p>
        </section>
        ${raw(body)}`,
      mount(root) {
        const onChange = (e) => {
          const sel = e.target.closest('[data-filter]');
          if (!sel) return;
          const next = { cat, status, [sel.dataset.filter]: sel.value };
          const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
          Router.navigate(`#/riwayat${qs ? '?' + qs : ''}`, { replace: true });
        };
        root.addEventListener('change', onChange);
        return () => root.removeEventListener('change', onChange);
      },
    };
  }

  /* ---------- Detail ---------- */
  function partyRows(t) {
    return [
      { label: t.nameLabel || 'Nama Pelanggan', value: t.customerName },
      { label: t.customerLabel || 'Nomor Pelanggan', value: t.customerNumber, mono: true },
    ];
  }

  function notFoundTxn(title) {
    return {
      header: { type: 'sub', title, back: '#/riwayat' },
      nav: 'riwayat',
      narrow: true,
      html: UI.statePanel({
        icon: 'search-x', tone: 'icon-circle--muted', title: 'Transaksi Tidak Ditemukan',
        desc: 'ID transaksi tidak tersedia. Data mungkin telah direset.',
        actionsHtml: '<a href="#/riwayat" class="btn btn--primary btn--block">Kembali ke Riwayat</a>',
      }),
    };
  }

  function detailPage({ params }) {
    const t = Store.getTransaction(params.id);
    if (!t) return notFoundTxn('Detail Transaksi');

    const head = {
      success: { icon: 'check-solid', tone: '' },
      processing: { icon: 'clock', tone: 'icon-circle--warning' },
      failed: { icon: 'x-solid', tone: 'icon-circle--danger' },
    }[t.status];

    const alert = t.status === 'processing'
      ? html`<div class="alert alert--warning" style="margin-top:16px">${Icons.raw('info')}<span>${t.processingNote || 'Pembayaran sedang menunggu konfirmasi dari penyedia layanan. Anda dapat memantau status secara berkala.'}</span></div>`
      : t.status === 'failed'
        ? html`<div class="alert alert--danger" style="margin-top:16px">${Icons.raw('alert-circle')}<span>${t.failNote || t.failReason}</span></div>`
        : '';

    const rows = [
      { label: 'Kategori Layanan', value: UI.categoryOf(t).name },
      { label: 'Tanggal & Waktu', value: Utils.dateTime(Store.transactionTime(t)), small: true },
      ...partyRows(t),
      ...(t.details || []).filter((d) => d.label !== 'Provider' || t.category === 'pulsa'),
      { label: 'Metode Pembayaran', value: t.method.label },
      t.method.code ? { label: t.method.type === 'va' ? 'Nomor VA' : 'Kode Bayar', value: t.method.code, mono: true, small: true } : null,
      { label: 'Tagihan Pokok', value: Utils.rupiah(t.baseAmount) },
      t.penalty ? { label: 'Denda', value: Utils.rupiah(t.penalty), tone: 'danger' } : null,
      { label: 'Biaya Admin', value: Utils.fee(t.adminFee), tone: t.adminFee ? '' : 'green' },
      t.attempts > 1 ? { label: 'Percobaan Pembayaran', value: `${t.attempts}x` } : null,
    ];

    let actions;
    if (t.status === 'success') {
      actions = html`<a href="#/bukti/${t.id}?print=1" class="btn btn--primary btn--block">${Icons.raw('printer')} Cetak Bukti</a>
        <a href="#/bukti/${t.id}" class="btn btn--outline btn--block">${Icons.raw('receipt')} Lihat Bukti Pembayaran</a>`;
    } else if (t.status === 'processing') {
      actions = html`<a href="#/status/${t.id}" class="btn btn--primary btn--block">${Icons.raw('rotate-cw')} Periksa Status</a>`;
    } else {
      actions = html`<button type="button" class="btn btn--primary btn--block" data-retry>${Icons.raw('rotate-ccw')} Ulangi Pembayaran</button>`;
    }

    return {
      header: { type: 'sub', title: 'Detail Transaksi', back: '#/riwayat' },
      nav: 'riwayat',
      narrow: true,
      html: html`<section class="card narrow-block">
        <div class="detail-head">
          <span class="icon-circle icon-circle--lg ${head.tone}">${Icons.raw(head.icon)}</span>
          <div class="detail-head__body">
            <h2 class="detail-head__title">${t.title}</h2>
            <div class="detail-head__id">${t.id}</div>
          </div>
          ${raw(UI.badge(t.status))}
        </div>
        <hr class="card__divider">
        ${raw(alert)}
        <div class="kv" style="margin-top:${alert ? '18px' : '0'}">${raw(UI.kvRows(rows))}</div>
        ${t.token && t.status === 'success' ? raw(html`<div class="token-box" style="margin-top:16px"><div class="token-box__label">Nomor Token Listrik</div>
          <div class="token-box__value">${t.token}</div></div>`) : ''}
        <div class="total-box" style="margin-top:18px">
          <span class="total-box__label">${t.status === 'failed' ? 'Nominal Transaksi' : 'Total Pembayaran'}</span>
          <span class="total-box__value${t.status === 'failed' ? ' total-box__value--plain' : ''}">${Utils.rupiah(t.total)}</span>
        </div>
        <div class="btn-group" style="margin-top:18px">
          ${raw(actions)}
          <a href="#/riwayat" class="btn btn--outline btn--block">Kembali ke Riwayat</a>
        </div>
      </section>`,
      mount(root) {
        const onClick = (e) => { if (e.target.closest('[data-retry]')) Payment.retry(t.id); };
        root.addEventListener('click', onClick);
        return () => root.removeEventListener('click', onClick);
      },
    };
  }

  /* ---------- Bukti pembayaran ---------- */
  function receiptPage({ params, query }) {
    const t = Store.getTransaction(params.id);
    if (!t) return notFoundTxn('Bukti Pembayaran Digital');
    if (t.status !== 'success') {
      return {
        header: { type: 'sub', title: 'Bukti Pembayaran Digital', back: `#/transaksi/${t.id}` },
        nav: null, hideNav: true, narrow: true,
        html: UI.statePanel({
          icon: 'receipt', tone: 'icon-circle--warning',
          title: 'Bukti Pembayaran Belum Tersedia',
          desc: html`Bukti hanya diterbitkan untuk transaksi berhasil. Status transaksi <span class="mono">${t.id}</span> saat ini: ${t.status === 'processing' ? 'Sedang Diproses' : 'Gagal'}.`,
          actionsHtml: html`<a href="#/status/${t.id}" class="btn btn--primary btn--block">Lihat Status Pembayaran</a>
            <a href="#/riwayat" class="btn btn--outline btn--block">Kembali ke Riwayat</a>`,
        }),
      };
    }

    const extra = (t.details || []).filter((d) => !['Nominal Token'].includes(d.label));
    return {
      header: { type: 'sub', title: 'Bukti Pembayaran Digital', back: `#/transaksi/${t.id}` },
      nav: null,
      hideNav: true,
      narrow: true,
      html: html`
        <div class="narrow-block no-print">${raw(Payment.steps(4))}</div>
        <article class="card receipt print-area narrow-block" aria-label="Struk pembayaran ${t.id}">
          <div class="receipt__head">
            <img src="assets/logo-delpay-trim.png" alt="DelPay Smart Digital Payment" class="receipt__logo">
            <span class="badge badge--success" style="padding:6px 14px">Pembayaran Berhasil</span>
          </div>
          <hr class="card__divider">
          <div class="receipt__total">
            <div class="receipt__total-label">Total Pembayaran</div>
            <div class="receipt__total-value">${Utils.rupiah(t.total)}</div>
            <div class="receipt__id">ID Transaksi: ${t.id}</div>
          </div>
          <div class="kv" style="margin-top:18px">${raw(UI.kvRows([
            { label: 'Tanggal & Waktu', value: Utils.dateTime(Store.transactionTime(t)), small: true },
            { label: 'Jenis Layanan', value: t.serviceName },
            ...partyRows(t),
            ...extra,
            { label: 'Metode Pembayaran', value: t.method.label },
          ]))}</div>
          ${t.token ? raw(html`<div class="token-box" style="margin-top:16px"><div class="token-box__label">Nomor Token Listrik</div>
            <div class="token-box__value">${t.token}</div></div>`) : ''}
          <hr class="card__divider">
          <div class="kv">${raw(UI.kvRows([
            { label: 'Tagihan Pokok', value: Utils.rupiah(t.baseAmount) },
            { label: 'Denda', value: Utils.rupiah(t.penalty || 0) },
            { label: 'Biaya Administrasi', value: Utils.rupiah(t.adminFee || 0) },
          ]))}</div>
          <div class="total-line" style="margin-top:14px"><span class="total-line__label">Total Dibayar</span>
            <span class="total-line__value">${Utils.rupiah(t.total)}</span></div>
          <hr class="card__divider">
          <p class="receipt__foot">Struk ini merupakan bukti pembayaran digital yang diterbitkan oleh DelPay Smart Digital Payment.</p>
          <p class="receipt__sim">Dokumen simulasi untuk keperluan UAS Pemrograman Web 2 — bukan bukti pembayaran sungguhan.</p>
          <div class="btn-group no-print" style="margin-top:18px">
            <button type="button" class="btn btn--outline btn--block" data-print>${Icons.raw('printer')} Cetak Struk</button>
            <a href="#/" class="btn btn--primary btn--block">Kembali ke Beranda</a>
          </div>
        </article>`,
      mount(root) {
        const onClick = (e) => { if (e.target.closest('[data-print]')) window.print(); };
        root.addEventListener('click', onClick);
        let printTimer = null;
        if (query.print === '1') {
          // Hapus ?print=1 agar refresh tidak memicu dialog cetak lagi
          history.replaceState(null, '', `#/bukti/${t.id}`);
          printTimer = setTimeout(() => window.print(), 400);
        }
        return () => {
          clearTimeout(printTimer);
          root.removeEventListener('click', onClick);
        };
      },
    };
  }

  Router.add('/riwayat', historyPage);
  Router.add('/transaksi/:id', detailPage);
  Router.add('/bukti/:id', receiptPage);

  return { CATEGORY_FILTERS, STATUS_FILTERS };
})();
