/* =========================================================
   DelPay — App bootstrap
   ========================================================= */
const App = (() => {
  const view = document.getElementById('view');
  const main = document.querySelector('.main');
  const bottomNav = document.getElementById('bottom-nav');

  /** Render objek halaman dari router */
  function renderPage(page, onMounted) {
    UI.renderTopbar(page.header);
    UI.renderNav(page.nav || null);

    const hideNav = Boolean(page.hideNav);
    bottomNav.hidden = hideNav;
    main.classList.toggle('main--no-nav', hideNav);
    document.body.classList.toggle('no-bottom-nav', hideNav);

    view.className = 'view view-enter' + (page.narrow ? ' view--narrow' : '');
    view.innerHTML = page.html;
    document.title = page.header?.title && page.header.title !== 'Beranda'
      ? `${page.header.title} — DelPay`
      : 'DelPay — Smart Digital Payment';

    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    onMounted(view);
  }

  function errorPage(err) {
    return {
      header: { type: 'sub', title: 'Terjadi Kesalahan', back: '#/' },
      nav: null,
      html: UI.statePanel({
        icon: 'alert-circle', tone: 'icon-circle--danger',
        title: 'Halaman gagal dimuat',
        desc: Utils.escape(err?.message || 'Terjadi kesalahan tak terduga.'),
        actionsHtml: '<a href="#/" class="btn btn--primary btn--block">Kembali ke Beranda</a>',
      }),
    };
  }

  function notFoundPage() {
    return {
      header: { type: 'sub', title: 'Halaman Tidak Ditemukan', back: '#/' },
      nav: null,
      html: UI.statePanel({
        icon: 'search-x', tone: 'icon-circle--muted',
        title: 'Halaman tidak ditemukan',
        desc: 'Alamat yang Anda buka tidak tersedia di DelPay.',
        actionsHtml: '<a href="#/" class="btn btn--primary btn--block">Kembali ke Beranda</a>',
      }),
    };
  }

  async function resetData() {
    UI.closeOverlay();
    const ok = await UI.confirm({
      title: 'Reset data simulasi?',
      desc: 'Semua transaksi baru, status tagihan, dan cicilan akan dikembalikan ke data awal. Tindakan ini tidak dapat dibatalkan.',
      confirmText: 'Ya, Reset',
    });
    if (!ok) return;
    Store.reset();
    UI.toast('Data simulasi berhasil direset.', 'success');
    Router.navigate('#/', { replace: true });
  }

  /** Event delegation global */
  function bindGlobalEvents() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      switch (el.dataset.action) {
        case 'reset-data':
          e.preventDefault();
          resetData();
          break;
        case 'open-notifications':
          UI.openNotifications();
          UI.renderTopbar(currentHeader());
          break;
        case 'open-profile':
          UI.openProfile();
          break;
        case 'close-overlay':
          UI.closeOverlay();
          break;
        case 'close-overlay-link':
          UI.closeOverlay();
          break;
        default:
          break;
      }
    });

    // Sinkronkan antar-tab browser: jika data diubah di tab lain, render ulang
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.startsWith('delpay:') && e.key !== 'delpay:checkout') Router.refresh();
    });
  }

  let lastHeader = { type: 'main' };
  const currentHeader = () => lastHeader;

  function start() {
    Store.init(); // seed baru, atau migrasi aman dari skema lama (data tidak dihapus)
    document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = Utils.wib(new Date()).y; });
    Icons.hydrate(document);
    bindGlobalEvents();
    Router.setNotFound(notFoundPage);

    // Simpan header terakhir agar titik notifikasi dapat diperbarui tanpa render ulang halaman
    const originalRender = UI.renderTopbar;
    UI.renderTopbar = (header) => {
      lastHeader = header || { type: 'main' };
      originalRender(lastHeader);
    };
    Store.onChange((type) => {
      if (type === 'transactions' || type === 'notifications') originalRender(lastHeader);
    });

    Router.start();
  }

  return { start, renderPage, errorPage, notFoundPage };
})();

document.addEventListener('DOMContentLoaded', App.start);
