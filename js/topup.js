/* =========================================================
   DelPay — Pulsa & Paket Data
   Rute:
     #/pulsa            → halaman utama (tab Pulsa Reguler)
     #/pulsa?tab=data   → tab Paket Data
     #/pulsa/reguler    → sub-halaman Pulsa Reguler (desain hal. 14)
     #/pulsa/data       → sub-halaman Paket Data (desain hal. 15)
   ========================================================= */
const Topup = (() => {
  const { html, raw } = Utils;
  const PHONE_PATTERN = /^08\d{8,11}$/; // 10–13 digit diawali 08
  const SHORT_NAME = { telkomsel: 'Telkomsel', xl: 'XL', indosat: 'Indosat', tri: 'Tri', smartfren: 'Smartfren', axis: 'Axis' };

  /** "+62 812-3456-7890" / "62812..." → "08123456789" */
  function normalizePhone(value) {
    let v = String(value || '').trim().replace(/[\s.-]/g, '');
    if (v.startsWith('+62')) v = '0' + v.slice(3);
    else if (v.startsWith('62')) v = '0' + v.slice(2);
    else if (v.startsWith('8')) v = '0' + v;
    return v;
  }

  function detectProvider(phone) {
    if (!/^08\d{2}/.test(phone)) return null;
    const prefix = phone.slice(0, 4);
    return Store.getProducts().providers.find((p) => p.prefixes.includes(prefix)) || null;
  }

  function validatePhone(phone) {
    if (!phone) return 'Nomor HP tujuan wajib diisi.';
    if (!PHONE_PATTERN.test(phone)) return 'Format nomor HP tidak valid. Gunakan 10–13 digit angka yang diawali 08.';
    if (!detectProvider(phone)) return 'Prefix nomor tidak dikenali sebagai operator Indonesia yang didukung.';
    return '';
  }

  function quotaOf(name) {
    const m = name.match(/\d+GB/);
    return m ? m[0] : name;
  }

  /* ---------- Templates ---------- */
  function phoneCard(state) {
    const detected = detectProvider(state.phone);
    let help;
    if (state.error) {
      help = html`<p class="field__error" role="alert">${Icons.raw('alert-circle')}<span>${state.error}</span></p>
        <div class="alert alert--danger-soft" style="margin-top:14px">
          <strong>Contoh Format yang Benar</strong>
          <span class="mono">081234567890 (Telkomsel) • 081809445512 (XL)</span>
        </div>
        <div class="btn-group" style="margin-top:16px">
          <button type="button" class="btn btn--primary btn--block" data-phone-fix>Perbaiki Nomor HP</button>
          <button type="button" class="btn btn--outline btn--block" data-phone-reset>Kembali</button>
        </div>`;
    } else if (detected) {
      help = html`<p class="field__hint" style="color:var(--c-dark)">${Icons.raw('circle-check', { size: 14, cls: 'inline-icon' })} Operator terdeteksi: <strong>${detected.fullName}</strong></p>`;
    } else if (state.phone.length >= 4) {
      help = html`<p class="field__hint">Operator belum terdeteksi. Periksa kembali prefix nomor atau pilih langsung di bawah.</p>`;
    } else {
      help = html`<p class="field__hint">Operator terdeteksi otomatis atau pilih langsung di bawah.</p>`;
    }
    return html`<section class="card${state.error ? ' card--danger' : ''}" id="phone-card">
      <label class="field__label" for="phone-input">${state.variant === 'sub' ? 'Nomor HP Tujuan' : 'Nomor Handphone'}</label>
      <div class="input-group">
        <span class="input-group__prefix" aria-hidden="true">+62</span>
        <input class="input input--mono${state.error ? ' is-invalid' : ''}" id="phone-input" type="tel" inputmode="tel"
          autocomplete="tel" maxlength="16" placeholder="081234567890" value="${state.rawPhone}"
          aria-describedby="phone-help" ${raw(state.error ? 'aria-invalid="true"' : '')}>
      </div>
      <div id="phone-help">${raw(help)}</div>
    </section>`;
  }

  function providerGrid(state) {
    return Store.getProducts().providers.map((p) => {
      const active = p.id === state.provider;
      return html`<button type="button" class="tile provider-tile${active ? ' is-selected' : ''}" data-provider="${p.id}" aria-pressed="${active}">
        <span class="provider-logo provider-logo--${p.id}">${p.code}</span>
        <span class="tile__title">${p.name}</span></button>`;
    });
  }

  function pulsaGrid(state) {
    return html`<div class="nominal-grid" role="radiogroup" aria-label="Nominal pulsa">
      ${Store.getProducts().pulsa.map((p) => {
        const active = p.id === state.productId;
        return html`<button type="button" class="tile${active ? ' is-selected' : ''}" role="radio" aria-checked="${active}" data-product="${p.id}">
          <span class="tile__title">Rp ${Utils.number(p.nominal)}</span>
          <span class="tile__sub">Masa aktif +${p.validity} hari</span>
          <span class="tile__price" style="margin-top:2px">Bayar ${Utils.rupiah(p.price)}</span></button>`;
      })}</div>`;
  }

  function dataList(state) {
    if (!state.provider) {
      return html`<div class="note-box text-center">Masukkan nomor HP atau pilih provider untuk melihat daftar paket data.</div>`;
    }
    const provider = Store.getProducts().providers.find((p) => p.id === state.provider);
    const packages = Store.getProducts().data[state.provider] || [];
    return html`<h3 class="section-title" style="font-size:17px;margin-bottom:12px">Daftar Paket Data ${provider.fullName}</h3>
      <div class="stack-sm" role="radiogroup" aria-label="Paket data">
        ${packages.map((p) => {
          const active = p.id === state.productId;
          return html`<button type="button" class="tile package-tile${active ? ' is-selected' : ''}" role="radio" aria-checked="${active}" data-product="${p.id}">
            <span style="min-width:0"><span class="tile__title" style="display:block">${p.name}</span>
            <span class="tile__sub" style="display:block">${p.desc} • Masa aktif ${p.validity} hari</span></span>
            <span class="package-tile__price">${Utils.rupiah(p.price)}</span></button>`;
        })}
      </div>`;
  }

  function selectedProduct(state) {
    const products = Store.getProducts();
    if (state.tab === 'pulsa') return products.pulsa.find((p) => p.id === state.productId) || null;
    return (products.data[state.provider] || []).find((p) => p.id === state.productId) || null;
  }

  function previewCard(state) {
    const provider = Store.getProducts().providers.find((p) => p.id === state.provider);
    const product = selectedProduct(state);
    const detected = detectProvider(state.phone);
    const mismatch = detected && provider && detected.id !== provider.id;
    const phoneValid = PHONE_PATTERN.test(state.phone);
    const ready = provider && product && phoneValid && !mismatch;

    const rows = [
      { label: 'Provider', value: provider ? provider.fullName : '-' },
      { label: state.variant === 'sub' ? 'Nomor HP' : 'Nomor Tujuan', value: state.phone || '-', mono: true },
      state.tab === 'pulsa'
        ? { label: 'Produk', value: product ? `Pulsa ${Utils.number(product.nominal)}` : '-' }
        : { label: 'Paket', value: product ? product.name : '-' },
      product && { label: 'Masa Aktif', value: state.tab === 'pulsa' ? `+${product.validity} hari` : `${product.validity} Hari` },
      { label: 'Biaya Admin', value: 'Gratis', tone: 'green' },
    ];
    const btnLabel = state.tab === 'pulsa' ? (state.variant === 'sub' ? 'Beli Pulsa Sekarang' : 'Beli Sekarang') : 'Beli Paket Data';
    let reason = '';
    if (!phoneValid) reason = 'Masukkan nomor HP yang valid';
    else if (!provider) reason = 'Pilih provider';
    else if (mismatch) reason = 'Provider tidak sesuai nomor';
    else if (!product) reason = state.tab === 'pulsa' ? 'Pilih nominal pulsa' : 'Pilih paket data';

    return html`<section class="card" id="topup-preview">
      <h3 class="card__title">Preview Transaksi</h3>
      <div class="kv" style="margin-top:14px">${raw(UI.kvRows(rows))}</div>
      ${mismatch ? raw(html`<div class="alert alert--warning" style="margin-top:14px">${Icons.raw('alert-circle')}
        <span>Nomor <span class="mono">${state.phone}</span> terdeteksi sebagai <strong>${detected.fullName}</strong>. Pilih provider yang sesuai.</span></div>`) : ''}
      <hr class="card__divider">
      <div class="total-line"><span class="total-line__label">Total Harga</span>
        <span class="total-line__value">${product ? Utils.rupiah(product.price) : 'Rp 0'}</span></div>
      <button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-topup-buy ${raw(ready ? '' : 'aria-disabled="true"')}
        ${raw(ready ? '' : 'data-not-ready="1"')}>
        ${ready ? btnLabel : reason} ${Icons.raw('arrow-right')}</button>
    </section>`;
  }

  function checkoutFor(state) {
    const provider = Store.getProducts().providers.find((p) => p.id === state.provider);
    const product = selectedProduct(state);
    const user = Store.getUser();
    const short = SHORT_NAME[provider.id];
    const isPulsa = state.tab === 'pulsa';
    return {
      category: 'pulsa',
      subtype: isPulsa ? 'pulsa' : 'data',
      title: isPulsa ? `Pulsa ${short} ${Utils.number(product.nominal)}` : `Paket Data ${short} ${quotaOf(product.name)}`,
      serviceName: isPulsa ? `Pulsa Reguler ${provider.fullName}` : `Paket Data ${provider.fullName}`,
      customerName: user.fullName || user.name,
      customerNumber: state.phone,
      customerLabel: 'Nomor HP',
      details: isPulsa
        ? [{ label: 'Provider', value: provider.fullName }, { label: 'Nominal Pulsa', value: Utils.rupiah(product.nominal) }, { label: 'Masa Aktif', value: `+${product.validity} hari` }]
        : [{ label: 'Provider', value: provider.fullName }, { label: 'Paket', value: product.name }, { label: 'Masa Aktif', value: `${product.validity} Hari` }],
      baseAmount: product.price,
      penalty: 0,
      adminFee: 0,
      total: product.price,
      ref: { type: 'topup' },
      returnTo: isPulsa ? '#/pulsa' : '#/pulsa?tab=data',
    };
  }

  /* ---------- Page ---------- */
  function makePage({ tab, variant, title }) {
    return ({ query }) => {
      const prefs = Store.getPrefs();
      const initialPhone = normalizePhone(query.no || prefs.lastPhone || '081234567890');
      const state = {
        variant,
        tab: query.tab === 'data' ? 'data' : tab,
        rawPhone: initialPhone,
        phone: initialPhone,
        provider: (detectProvider(initialPhone) || {}).id || prefs.lastProvider || null,
        productId: null,
        error: '',
      };
      if (state.tab === 'pulsa') state.productId = 'p50';

      const isSub = variant === 'sub';
      const header = isSub
        ? { type: 'sub', title, back: '#/pulsa' }
        : { type: 'main', title: 'Pulsa & Paket Data' };

      return {
        header,
        nav: 'pulsa',
        html: html`
          ${isSub ? '' : raw(html`<section class="page-head">
            <h2 class="page-title">Pulsa &amp; Paket Data</h2>
            <p class="page-subtitle">Pilih operator dan masukkan nomor HP tujuan.</p></section>`)}
          <div class="layout-split layout-split--wide-left">
            <div class="stack">
              <div data-slot="phone"></div>
              <section>
                <h3 class="section-title" style="margin-bottom:12px">Pilih Provider</h3>
                <div class="provider-grid" data-slot="providers"></div>
              </section>
              <div class="segmented" role="tablist" aria-label="Jenis produk" data-slot="tabs"></div>
              <div data-slot="products"></div>
            </div>
            <div class="layout-split__aside" data-slot="preview"></div>
          </div>`,
        mount(root) {
          const slot = (name) => root.querySelector(`[data-slot="${name}"]`);

          const renderPhone = () => { slot('phone').innerHTML = phoneCard(state); };
          const renderProviders = () => { slot('providers').innerHTML = providerGrid(state).join(''); };
          const renderTabs = () => {
            slot('tabs').innerHTML = html`
              <button type="button" class="segmented__btn${state.tab === 'pulsa' ? ' is-active' : ''}" role="tab" aria-selected="${state.tab === 'pulsa'}" data-tab="pulsa">Pulsa Reguler</button>
              <button type="button" class="segmented__btn${state.tab === 'data' ? ' is-active' : ''}" role="tab" aria-selected="${state.tab === 'data'}" data-tab="data">Paket Data</button>`;
          };
          const renderProducts = () => {
            slot('products').innerHTML = state.tab === 'pulsa'
              ? html`${isSub ? raw('<h3 class="section-title" style="margin-bottom:12px">Pilih Nominal Pulsa Reguler</h3>') : ''}${raw(pulsaGrid(state))}`
              : dataList(state);
          };
          const renderPreview = () => { slot('preview').innerHTML = previewCard(state); };
          const renderAll = () => { renderPhone(); renderProviders(); renderTabs(); renderProducts(); renderPreview(); };

          /** Update help text tanpa merender ulang input (agar fokus & kursor tidak hilang) */
          function updatePhoneHelp() {
            const card = slot('phone');
            const tmp = document.createElement('div');
            tmp.innerHTML = phoneCard(state);
            const help = card.querySelector('#phone-help');
            const next = tmp.querySelector('#phone-help').innerHTML;
            if (help.innerHTML !== next) help.innerHTML = next;
            card.querySelector('#phone-card').classList.toggle('card--danger', Boolean(state.error));
            const input = card.querySelector('#phone-input');
            input.classList.toggle('is-invalid', Boolean(state.error));
            if (state.error) input.setAttribute('aria-invalid', 'true');
            else input.removeAttribute('aria-invalid');
          }

          function showPhoneError() {
            state.error = validatePhone(state.phone);
            updatePhoneHelp();
            return Boolean(state.error);
          }

          function onInput(e) {
            if (e.target.id !== 'phone-input') return;
            state.rawPhone = e.target.value;
            state.phone = normalizePhone(e.target.value);
            const detected = detectProvider(state.phone);
            if (detected && detected.id !== state.provider) {
              state.provider = detected.id;
              if (state.tab === 'data') state.productId = null;
              renderProviders();
              renderProducts();
            }
            if (state.error && !validatePhone(state.phone)) state.error = '';
            updatePhoneHelp();
            renderPreview();
          }

          function onBlur(e) {
            const insideCard = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#phone-card');
            if (e.target.id === 'phone-input' && state.rawPhone.trim() && !insideCard) {
              showPhoneError();
              renderPreview();
            }
          }

          function onClick(e) {
            const t = e.target;
            const providerBtn = t.closest('[data-provider]');
            if (providerBtn) {
              state.provider = providerBtn.dataset.provider;
              if (state.tab === 'data') state.productId = null;
              renderProviders(); renderProducts(); renderPreview();
              return;
            }
            const tabBtn = t.closest('[data-tab]');
            if (tabBtn) {
              state.tab = tabBtn.dataset.tab;
              state.productId = state.tab === 'pulsa' ? 'p50' : null;
              renderTabs(); renderProducts(); renderPreview();
              return;
            }
            const productBtn = t.closest('[data-product]');
            if (productBtn) {
              state.productId = productBtn.dataset.product;
              renderProducts(); renderPreview();
              if (window.innerWidth < 1024 && state.tab === 'data') slot('preview').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              return;
            }
            if (t.closest('[data-phone-fix]')) {
              const input = root.querySelector('#phone-input');
              input.focus();
              input.select();
              return;
            }
            if (t.closest('[data-phone-reset]')) {
              state.rawPhone = '';
              state.phone = '';
              state.error = '';
              renderPhone(); renderPreview();
              root.querySelector('#phone-input').focus();
              return;
            }
            if (t.closest('[data-topup-buy]')) {
              if (showPhoneError()) {
                renderPreview();
                slot('phone').scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
              }
              const detected = detectProvider(state.phone);
              if (!state.provider) { UI.toast('Pilih provider terlebih dahulu.', 'error'); return; }
              if (detected && detected.id !== state.provider) { UI.toast(`Nomor terdeteksi sebagai ${detected.fullName}.`, 'error'); return; }
              if (!selectedProduct(state)) {
                UI.toast(state.tab === 'pulsa' ? 'Pilih nominal pulsa terlebih dahulu.' : 'Pilih paket data terlebih dahulu.', 'error');
                return;
              }
              Store.setPrefs({ lastPhone: state.phone, lastProvider: state.provider });
              Payment.start(checkoutFor(state));
            }
          }

          renderAll();
          root.addEventListener('input', onInput);
          root.addEventListener('focusout', onBlur);
          root.addEventListener('click', onClick);
          return () => {
            root.removeEventListener('input', onInput);
            root.removeEventListener('focusout', onBlur);
            root.removeEventListener('click', onClick);
          };
        },
      };
    };
  }

  Router.add('/pulsa', makePage({ tab: 'pulsa', variant: 'main' }));
  Router.add('/pulsa/reguler', makePage({ tab: 'pulsa', variant: 'sub', title: 'Pulsa Reguler' }));
  Router.add('/pulsa/data', makePage({ tab: 'data', variant: 'sub', title: 'Paket Data Internet' }));

  return { normalizePhone, detectProvider, validatePhone };
})();
