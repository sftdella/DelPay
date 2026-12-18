/* =========================================================
   DelPay — UI helpers & shared components
   ========================================================= */
const UI = (() => {
  const { html, raw, escape } = Utils;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Navigasi ---------- */
  const NAV_ITEMS = [
    { key: 'home', label: 'Beranda', href: '#/', icon: 'home', sideLabel: 'Beranda' },
    { key: 'tagihan', label: 'Tagihan', href: '#/tagihan', icon: 'receipt', sideLabel: 'Bayar Tagihan' },
    { key: 'kuliah', label: 'Kuliah', href: '#/kuliah', icon: 'cap', sideLabel: 'Biaya Kuliah / SPP' },
    { key: 'pulsa', label: 'Pulsa', href: '#/pulsa', icon: 'phone', sideLabel: 'Pulsa & Paket Data' },
    { key: 'riwayat', label: 'Riwayat', href: '#/riwayat', icon: 'history', sideLabel: 'Riwayat Transaksi' },
  ];

  function renderNav(activeKey) {
    const bottom = $('#bottom-nav');
    bottom.innerHTML = NAV_ITEMS.map((item) => {
      const active = item.key === activeKey;
      return html`<a href="${item.href}" class="bottom-nav__item${active ? ' is-active' : ''}"${raw(active ? ' aria-current="page"' : '')}>
        ${Icons.raw(active ? `${item.icon}-fill` : item.icon)}<span>${item.label}</span></a>`;
    }).join('');

    const side = $('#sidebar-nav');
    side.innerHTML = '<div class="sidebar__section">Menu</div>' + NAV_ITEMS.map((item) => {
      const active = item.key === activeKey;
      return html`<a href="${item.href}" class="sidebar__link${active ? ' is-active' : ''}"${raw(active ? ' aria-current="page"' : '')}>
        ${Icons.raw(item.icon)}<span>${item.sideLabel}</span></a>`;
    }).join('');
  }

  /* ---------- Topbar ---------- */
  /**
   * header = { type: 'main' | 'sub', title, back: '#/route', icon: 'arrow-left' | 'x', bell: true }
   */
  function renderTopbar(header = { type: 'main' }) {
    const bar = $('#topbar');
    const user = Store.getUser();
    const hasUnread = Store.getNotifications().some((n) => n.unread);
    const bell = header.bell === false ? '' : html`
      <button type="button" class="icon-btn" data-action="open-notifications" aria-label="Notifikasi">
        ${Icons.raw('bell')}${hasUnread ? raw('<span class="icon-btn__dot"></span>') : ''}
      </button>`;
    const userBlock = html`
      <span class="topbar__divider"></span>
      <button type="button" class="topbar__user" data-action="open-profile" aria-label="Profil pengguna">
        <span class="avatar">${Utils.initials(user.name)}</span>
        <span class="topbar__user-text">
          <span class="topbar__user-name">${user.name}</span>
          <span class="topbar__user-sub">Akun Simulasi</span>
        </span>
      </button>`;

    if (header.type === 'sub') {
      bar.innerHTML = html`
        <a href="${header.back || '#/'}" class="icon-btn" data-action="back" aria-label="${header.icon === 'x' ? 'Tutup' : 'Kembali'}">
          ${Icons.raw(header.icon || 'arrow-left')}
        </a>
        <h1 class="topbar__title">${header.title || ''}</h1>
        <a href="#/" class="topbar__logo-right" aria-label="DelPay Beranda">
          <img src="assets/logo-delpay-trim.png" alt="DelPay">
        </a>
        <div class="topbar__actions topbar__actions--desktop">${raw(bell)}${raw(userBlock)}</div>`;
    } else {
      bar.innerHTML = html`
        <a href="#/" class="topbar__brand" aria-label="DelPay Beranda">
          <img src="assets/logo-delpay-trim.png" alt="DelPay Smart Digital Payment">
        </a>
        <h1 class="topbar__title topbar__title--desktop">${header.title || ''}</h1>
        <div class="topbar__spacer"></div>
        <div class="topbar__actions">${raw(bell)}${raw(userBlock)}</div>`;
    }
  }

  /* ---------- Badge status ---------- */
  const STATUS = {
    success: { label: 'Berhasil', cls: 'success' },
    processing: { label: 'Diproses', cls: 'warning' },
    failed: { label: 'Gagal', cls: 'danger' },
    paid: { label: 'Lunas', cls: 'success' },
    unpaid: { label: 'Belum Dibayar', cls: 'warning' },
    'unpaid-inst': { label: 'Belum Lunas', cls: 'warning' },
    waiting: { label: 'Menunggu Bayar', cls: 'warning' },
  };

  function badge(status, label) {
    const s = STATUS[status] || { label: status, cls: 'neutral' };
    return html`<span class="badge badge--${s.cls}">${label || s.label}</span>`;
  }

  /** Badge sisa waktu jatuh tempo ("3 hari lagi", "Terlambat 2 hari"), dihitung dari hari ini (WIB) */
  function dueBadge(dueDate) {
    const d = Utils.dueInfo(dueDate);
    const cls = d.overdue ? 'danger' : d.urgent ? 'warning' : 'neutral';
    return html`<span class="badge badge--${cls}" data-due-label>${d.label}</span>`;
  }

  /* ---------- Key-value rows ---------- */
  function kvRows(rows) {
    return rows.filter(Boolean).map((r) => {
      const cls = ['kv__value'];
      if (r.mono) cls.push('mono');
      if (r.tone === 'green') cls.push('kv__value--green');
      if (r.tone === 'danger') cls.push('kv__value--danger');
      if (r.small) cls.push('kv__value--sm');
      return html`<div class="kv__row"><span class="kv__label">${r.label}</span><span class="${cls.join(' ')}">${r.html ? raw(r.html) : r.value}</span></div>`;
    }).join('');
  }

  /* ---------- Tombol loading ---------- */
  function setLoading(btn, loading, text) {
    if (!btn) return;
    if (loading) {
      btn.dataset.originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML = html`<span class="spinner"></span><span>${text || 'Memproses...'}</span>`;
    } else {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      if (btn.dataset.originalHtml) btn.innerHTML = btn.dataset.originalHtml;
    }
  }

  /** Skeleton saat cek tagihan */
  function loadingCard(rows = 5) {
    const r = Array.from({ length: rows }, (_, i) => `<div class="loading-card__row"><span class="skeleton" style="width:${30 + (i % 3) * 8}%"></span><span class="skeleton" style="width:${22 + (i % 2) * 12}%"></span></div>`).join('');
    return `<div class="card loading-card" aria-busy="true" aria-label="Memuat data">
      <span class="skeleton skeleton--line" style="width:40%"></span>
      <span class="skeleton skeleton--title"></span>
      <hr class="card__divider" style="margin:4px 0">
      ${r}
      <span class="skeleton" style="height:56px;border-radius:16px"></span>
    </div>`;
  }

  /* ---------- Toast ---------- */
  function toast(message, type = 'info') {
    const root = $('#toast-root');
    const icon = type === 'success' ? 'circle-check' : type === 'error' ? 'alert-circle' : 'info';
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = html`${Icons.raw(icon)}<span>${message}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, 2600);
  }

  /* ---------- Overlay (popover & modal) ---------- */
  function closeOverlay() {
    $('#overlay-root').innerHTML = '';
    document.removeEventListener('keydown', escHandler);
  }
  function escHandler(e) { if (e.key === 'Escape') closeOverlay(); }

  function openOverlay(contentHtml, { clear = false } = {}) {
    const root = $('#overlay-root');
    root.innerHTML = `<div class="backdrop${clear ? ' backdrop--clear' : ''}" data-action="close-overlay"></div>${contentHtml}`;
    document.addEventListener('keydown', escHandler);
    const focusable = root.querySelector('button, a, [tabindex]');
    if (focusable) focusable.focus({ preventScroll: true });
    return root;
  }

  /** Dialog konfirmasi → Promise<boolean> */
  function confirm({ title, desc, confirmText = 'Ya, Lanjutkan', cancelText = 'Batal' }) {
    return new Promise((resolve) => {
      const root = openOverlay(html`
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <h2 class="modal__title" id="modal-title">${title}</h2>
          <p class="modal__desc">${desc}</p>
          <div class="modal__actions">
            <button type="button" class="btn btn--outline" data-modal="cancel">${cancelText}</button>
            <button type="button" class="btn btn--primary" data-modal="ok">${confirmText}</button>
          </div>
        </div>`);
      root.addEventListener('click', function onClick(e) {
        const btn = e.target.closest('[data-modal], [data-action="close-overlay"]');
        if (!btn) return;
        root.removeEventListener('click', onClick);
        closeOverlay();
        resolve(btn.dataset.modal === 'ok');
      });
    });
  }

  function openNotifications() {
    const items = Store.getNotifications();
    const body = items.length ? items.map(({ txn, unread }) => {
      const tone = txn.status === 'success' ? '' : txn.status === 'processing' ? ' icon-circle--warning' : ' icon-circle--danger';
      const icon = txn.status === 'success' ? 'check' : txn.status === 'processing' ? 'clock' : 'x';
      const word = txn.status === 'success' ? 'berhasil' : txn.status === 'processing' ? 'sedang diproses' : 'gagal';
      return html`<a class="popover__item" href="#/transaksi/${txn.id}" data-action="close-overlay-link">
        <span class="icon-circle${tone}">${Icons.raw(icon)}</span>
        <span style="flex:1;min-width:0">
          <span style="display:block;font-weight:${unread ? 700 : 500}">${txn.title}</span>
          <span style="display:block;color:var(--c-text-2);font-size:13px">Pembayaran ${word} • ${Utils.dateTime(txn.updatedAt)}</span>
        </span></a>`;
    }).join('') : '<div class="popover__empty">Belum ada notifikasi.</div>';

    openOverlay(html`<div class="popover" role="dialog" aria-label="Notifikasi">
      <div class="popover__head"><span>Notifikasi</span>
        <button type="button" class="icon-btn" data-action="close-overlay" aria-label="Tutup">${Icons.raw('x')}</button></div>
      ${raw(body)}
    </div>`, { clear: true });
    Store.markNotificationsRead();
  }

  function openProfile() {
    const user = Store.getUser();
    const all = Store.getTransactions();
    openOverlay(html`<div class="popover" role="dialog" aria-label="Profil">
      <div style="display:flex;gap:14px;align-items:center;padding:18px">
        <span class="avatar" style="width:48px;height:48px;font-size:16px">${Utils.initials(user.name)}</span>
        <div style="min-width:0">
          <div style="font-weight:700">${user.fullName}</div>
          <div class="text-2" style="font-size:13px">${user.email}</div>
          <span class="badge badge--success" style="margin-top:6px">Akun Simulasi</span>
        </div>
      </div>
      <a class="popover__item" href="#/riwayat" data-action="close-overlay-link">
        <span class="icon-circle icon-circle--muted">${Icons.raw('history')}</span>
        <span style="align-self:center">Riwayat transaksi (${all.length})</span></a>
      <button type="button" class="popover__item" data-action="reset-data">
        <span class="icon-circle icon-circle--danger">${Icons.raw('rotate-ccw')}</span>
        <span style="align-self:center;text-align:left"><span style="display:block;font-weight:600">Reset Data Simulasi</span>
        <span style="display:block;color:var(--c-text-2);font-size:13px">Kembalikan semua data ke kondisi awal</span></span></button>
    </div>`, { clear: true });
  }

  /* ---------- QR code SIMULASI (bukan QRIS asli) ---------- */
  function qrSvg(seedText, size = 25) {
    const rnd = Utils.seededRandom(Utils.hash(seedText));
    const cell = 10;
    const dim = size * cell;
    const parts = [];
    const finder = (x, y) => {
      parts.push(`<rect x="${x * cell + 5}" y="${y * cell + 5}" width="${6 * cell}" height="${6 * cell}" rx="6" fill="none" stroke="#172B29" stroke-width="10"/>`);
      parts.push(`<rect x="${(x + 2) * cell}" y="${(y + 2) * cell}" width="${3 * cell}" height="${3 * cell}" rx="3" fill="#064E4A"/>`);
    };
    const reserved = (x, y) => (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8) ||
      (x >= 10 && x <= 14 && y >= 10 && y <= 14);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (reserved(x, y) || rnd() < 0.52) continue;
        const accent = rnd() < 0.12;
        parts.push(`<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${accent ? '#079B70' : '#172B29'}"/>`);
      }
    }
    finder(0, 0);
    finder(size - 7, 0);
    finder(0, size - 7);
    // Logo tengah
    parts.push(`<rect x="${10 * cell}" y="${10 * cell}" width="${5 * cell}" height="${5 * cell}" rx="8" fill="#064E4A"/>`);
    parts.push(`<rect x="${11.3 * cell}" y="${11.3 * cell}" width="${2.4 * cell}" height="${2.4 * cell}" rx="2" fill="#fff"/>`);
    return `<svg viewBox="0 0 ${dim} ${dim}" role="img" aria-label="Kode QR simulasi DelPay — bukan QRIS asli" shape-rendering="crispEdges">${parts.join('')}</svg>`;
  }

  /* ---------- Error / empty state ---------- */
  function statePanel({ icon, tone = '', badgeHtml = '', title, desc = '', bodyHtml = '', actionsHtml = '' }) {
    return html`<section class="card card--pad-lg state">
      <span class="icon-circle icon-circle--xl ${tone}">${Icons.raw(icon)}</span>
      ${badgeHtml ? raw(`<div class="state__badge">${badgeHtml}</div>`) : ''}
      <h2 class="state__title">${title}</h2>
      ${desc ? raw(`<p class="state__desc">${desc}</p>`) : ''}
      ${bodyHtml ? raw(`<div class="state__body">${bodyHtml}</div>`) : ''}
      ${actionsHtml ? raw(`<div class="state__actions">${actionsHtml}</div>`) : ''}
    </section>`;
  }

  function categoryOf(txn) {
    return Data.CATEGORIES[txn.category] || { name: txn.category, icon: 'receipt', historyLabel: txn.category };
  }

  return {
    $, $$, NAV_ITEMS, renderNav, renderTopbar, badge, dueBadge, kvRows, setLoading, loadingCard, toast,
    openOverlay, closeOverlay, confirm, openNotifications, openProfile, qrSvg, statePanel, categoryOf,
    escape,
  };
})();
