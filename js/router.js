/* =========================================================
   DelPay — Hash Router
   Rute berbentuk "#/path/:param?query=1". Setiap rute mengembalikan
   objek halaman: { header, nav, html, mount(root) → cleanup? }
   ========================================================= */
const Router = (() => {
  const routes = [];
  let cleanup = null;
  let notFound = null;
  let current = null;

  /** Daftarkan rute. pattern contoh: "/transaksi/:id" */
  function add(pattern, handler) {
    const keys = [];
    const regex = new RegExp('^' + pattern
      .replace(/\/$/, '')
      .replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ pattern, regex, keys, handler });
  }

  function setNotFound(handler) { notFound = handler; }

  function parse(hash = location.hash) {
    const clean = hash.replace(/^#/, '') || '/';
    const [path, queryString = ''] = clean.split('?');
    const query = Object.fromEntries(new URLSearchParams(queryString));
    return { path: path || '/', query };
  }

  function match(path) {
    for (const r of routes) {
      const m = path.match(r.regex);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { route: r, params };
      }
    }
    return null;
  }

  function resolve() {
    const { path, query } = parse();
    const found = match(path === '' ? '/' : path);
    const handler = found ? found.route.handler : notFound;
    const params = found ? found.params : {};

    if (typeof cleanup === 'function') {
      try { cleanup(); } catch (err) { console.error(err); }
    }
    cleanup = null;
    UI.closeOverlay();

    let page;
    try {
      page = handler({ params, query, path });
    } catch (err) {
      console.error('[DelPay] Gagal merender halaman', err);
      page = App.errorPage(err);
    }
    // Handler boleh melakukan redirect dengan mengembalikan null
    if (!page) return;

    current = { path, params, query };
    App.renderPage(page, (root) => {
      if (typeof page.mount === 'function') cleanup = page.mount(root) || null;
    });
  }

  function navigate(to, { replace = false } = {}) {
    const target = to.startsWith('#') ? to : '#' + to;
    if (location.hash === target) {
      resolve();
      return;
    }
    if (replace) {
      history.replaceState(null, '', target);
      resolve();
    } else {
      location.hash = target;
    }
  }

  /** Render ulang halaman yang sedang aktif (mis. setelah data berubah) */
  const refresh = () => resolve();

  function start() {
    window.addEventListener('hashchange', resolve);
    if (!location.hash) history.replaceState(null, '', '#/');
    resolve();
  }

  return { add, setNotFound, navigate, refresh, start, parse, get current() { return current; } };
})();
