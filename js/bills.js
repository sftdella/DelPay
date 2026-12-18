/* =========================================================
   DelPay — Bayar Tagihan (PLN, PDAM, Internet, Seminar/Event)
   Rute:
     #/tagihan               → hub kategori + form ringkas (desain hal. 2)
     #/tagihan/:cat          → halaman form khusus (desain hal. 7–10)
       ?no=..&region=..&provider=..  → isi otomatis & langsung cek
   ========================================================= */
const Bills = (() => {
  const { html, raw } = Utils;
  const CHECK_DELAY = 900;

  const FORM_META = {
    pln: { title: 'Form Tagihan PLN', button: 'Cek Tagihan PLN', sub: 'Pascabayar & Token Prabayar' },
    pdam: { title: 'Form Tagihan PDAM', button: 'Cek Tagihan PDAM', sub: 'Pilih wilayah & masukkan nomor sambungan' },
    internet: { title: 'Form Tagihan Internet', button: 'Cek Tagihan Internet', sub: 'Pilih penyedia layanan internet Anda' },
    event: { title: 'Form Seminar / Event', button: 'Cek Tagihan Event', sub: 'Masukkan kode registrasi peserta' },
  };

  const tokenLabel = (n) => (n >= 1000000 ? `${n / 1000000}jt` : `${n / 1000}rb`);

  /* ---------------------------------------------------------
     Lookup data (simulasi "API" lokal)
     --------------------------------------------------------- */
  function normalizeNumber(cat, value) {
    const v = String(value || '').trim();
    return cat === 'event' ? v.toUpperCase().replace(/\s+/g, '') : v.replace(/\s+/g, '');
  }

  /** @returns {{status:'invalid'|'notfound'|'paid'|'processing'|'unpaid'|'meter', ...}} */
  function lookup(state) {
    const { cat, number, region, provider, plnType } = state;
    const rule = Data.BILL_RULES[cat];
    if (!number) return { status: 'invalid', message: `${rule.label} wajib diisi.` };
    if (!rule.pattern.test(number)) return { status: 'invalid', message: rule.error };

    if (cat === 'pln' && plnType === 'token') {
      const meter = Store.findMeter(number);
      return meter ? { status: 'meter', meter } : { status: 'notfound' };
    }

    const bill = Store.findBill(cat, number);
    if (!bill) return { status: 'notfound' };
    if (cat === 'pdam' && bill.region !== region) return { status: 'notfound', mismatch: 'wilayah' };
    if (cat === 'internet' && bill.provider !== provider) return { status: 'notfound', mismatch: 'penyedia' };
    if (bill.status === 'paid') return { status: 'paid', bill };
    const openTxn = Store.findOpenTransactionForRef({ type: 'bill', billId: bill.id });
    if (openTxn) return { status: 'processing', bill, txn: openTxn };
    return { status: 'unpaid', bill };
  }

  /** Status jatuh tempo relatif terhadap hari ini (WIB) */
  const dueOf = (bill) => Utils.dueInfo(bill.dueDate);

  /** Data checkout dari tagihan */
  function billCheckout(bill) {
    const titles = {
      pln: 'Listrik PLN Pascabayar',
      pdam: `Tagihan Air ${bill.serviceName}`,
      internet: bill.serviceName,
      event: bill.serviceName,
    };
    const details = [{ label: bill.periodLabel || 'Periode Tagihan', value: bill.period }];
    if (bill.tariff) details.push({ label: 'Tarif / Daya', value: bill.tariff });
    return {
      category: bill.category,
      title: titles[bill.category],
      serviceName: bill.serviceName,
      customerName: bill.customerName,
      customerNumber: bill.number,
      customerLabel: bill.category === 'event' ? 'Kode Registrasi' : 'Nomor Pelanggan',
      details,
      baseAmount: bill.amount,
      penalty: bill.penalty,
      adminFee: bill.adminFee,
      total: bill.amount + bill.penalty + bill.adminFee,
      ref: { type: 'bill', billId: bill.id },
      returnTo: `#/tagihan/${bill.category}`,
    };
  }

  function tokenCheckout(meter, nominal) {
    return {
      category: 'pln',
      subtype: 'token',
      title: `Token Listrik PLN ${tokenLabel(nominal)}`,
      serviceName: 'Token Listrik PLN Prabayar',
      customerName: meter.customerName,
      customerNumber: meter.number,
      customerLabel: 'Nomor Meter',
      details: [{ label: 'Tarif / Daya', value: meter.tariff }, { label: 'Nominal Token', value: Utils.rupiah(nominal) }],
      baseAmount: nominal,
      penalty: 0,
      adminFee: Data.PLN_TOKEN_ADMIN,
      total: nominal + Data.PLN_TOKEN_ADMIN,
      ref: { type: 'token' },
      returnTo: '#/tagihan/pln?type=token',
    };
  }

  /* ---------------------------------------------------------
     Templates
     --------------------------------------------------------- */
  function selectField(state) {
    if (state.cat === 'pdam') {
      return html`<div class="field">
        <label class="field__label" for="bill-region">Wilayah PDAM</label>
        <select class="select" id="bill-region" name="region">
          ${Data.PDAM_REGIONS.map((r) => html`<option value="${r.id}"${raw(r.id === state.region ? ' selected' : '')}>${r.name}</option>`)}
        </select></div>`;
    }
    if (state.cat === 'internet') {
      return html`<div class="field">
        <label class="field__label" for="bill-provider">Penyedia Layanan</label>
        <select class="select" id="bill-provider" name="provider">
          ${Data.INTERNET_PROVIDERS.map((p) => html`<option value="${p.id}"${raw(p.id === state.provider ? ' selected' : '')}>${p.name}</option>`)}
        </select></div>`;
    }
    return '';
  }

  function formFields(state) {
    const rule = Data.BILL_RULES[state.cat];
    const isToken = state.cat === 'pln' && state.plnType === 'token';
    const hint = state.variant === 'hub' && !isToken
      ? 'Gunakan ID contoh di atas atau ketik nomor pelanggan Anda.'
      : isToken ? 'Masukkan 11–12 digit nomor meter / ID pelanggan prabayar.' : rule.hint;
    const label = state.variant === 'hub' && state.cat === 'pln' ? 'Nomor Pelanggan / ID Pelanggan' : rule.label;
    const plnTabs = state.cat === 'pln' ? html`
      <div class="segmented segmented--muted" role="tablist" aria-label="Jenis layanan PLN" style="margin-bottom:16px">
        <button type="button" class="segmented__btn${state.plnType !== 'token' ? ' is-active' : ''}" role="tab" aria-selected="${state.plnType !== 'token'}" data-pln-type="postpaid">Pascabayar</button>
        <button type="button" class="segmented__btn${isToken ? ' is-active' : ''}" role="tab" aria-selected="${isToken}" data-pln-type="token">Token Prabayar</button>
      </div>` : '';

    return html`
      ${raw(plnTabs)}
      ${raw(selectField(state))}
      <div class="field">
        <label class="field__label" for="bill-number">${label}</label>
        <input class="input input--mono${state.error ? ' is-invalid' : ''}" id="bill-number" name="number" type="text"
          inputmode="${rule.inputmode}" autocomplete="off" spellcheck="false" maxlength="${state.cat === 'event' ? 13 : 13}"
          placeholder="Contoh: ${isToken ? '14234567890' : rule.sample}" value="${state.number || ''}"
          aria-describedby="bill-number-help" ${raw(state.error ? 'aria-invalid="true"' : '')}>
        <div id="bill-number-help">
          ${state.error
            ? raw(html`<p class="field__error" role="alert">${Icons.raw('alert-circle')}<span>${state.error}</span></p>`)
            : raw(html`<p class="field__hint">${hint}</p>`)}
        </div>
      </div>
      <button type="submit" class="btn btn--primary btn--block" style="margin-top:18px" id="bill-submit">
        ${Icons.raw('search')} <span>${isToken ? 'Cek Nomor Meter' : (state.variant === 'hub' ? 'Cek Tagihan' : FORM_META[state.cat].button)}</span>
      </button>`;
  }

  function formCard(state) {
    const cat = Data.CATEGORIES[state.cat];
    const meta = FORM_META[state.cat];
    if (state.variant === 'hub') {
      return html`<form class="card" id="bill-form" novalidate>
        <div class="card__head" style="margin-bottom:16px;align-items:center">
          <h3 class="card__title">Tagihan ${cat.name}</h3>
          <span class="badge badge--success">Otomatis</span>
        </div>
        ${raw(formFields(state))}
      </form>`;
    }
    const sub = state.cat === 'pln'
      ? (state.plnType === 'token' ? 'Token Prabayar • Isi ulang listrik' : 'Pascabayar • Tagihan bulanan')
      : meta.sub;
    return html`<form class="card" id="bill-form" novalidate>
      <div class="profile-head" style="margin-bottom:18px">
        <span class="icon-circle icon-circle--lg">${Icons.raw(cat.icon)}</span>
        <div><h2 class="profile-head__name" style="font-size:20px">${meta.title}</h2>
        <p class="profile-head__meta">${sub}</p></div>
      </div>
      ${raw(formFields(state))}
    </form>`;
  }

  function resultPlaceholder() {
    return html`<div class="card state" style="padding:36px 20px">
      <span class="icon-circle icon-circle--lg icon-circle--muted" style="margin-bottom:14px">${Icons.raw('receipt')}</span>
      <div class="fw-600">Hasil pengecekan tagihan</div>
      <p class="text-2" style="font-size:14px;margin-top:4px;max-width:300px">Masukkan nomor pelanggan lalu tekan tombol cek untuk melihat rincian tagihan.</p>
    </div>`;
  }

  /** Kartu hasil: tagihan belum dibayar / sedang diproses */
  function unpaidCard(bill, state, openTxn) {
    const due = dueOf(bill);
    const overdue = due.overdue;
    const total = bill.amount + bill.penalty + bill.adminFee;
    const badgeHtml = openTxn ? UI.badge('processing', 'Sedang Diproses')
      : bill.category === 'event' ? UI.badge('waiting') : UI.badge('unpaid');
    const hub = state.variant === 'hub';

    const rows = [
      { label: 'Nama Pelanggan', value: bill.customerName },
      !hub && { label: bill.category === 'event' ? 'Kode Registrasi' : 'Nomor Pelanggan', value: bill.number, mono: true },
      { label: bill.periodLabel || 'Periode Tagihan', value: bill.period },
      { label: hub ? 'Jumlah Tagihan' : 'Tagihan Pokok', value: Utils.rupiah(bill.amount) },
      { label: hub ? 'Denda Keterlambatan' : 'Denda', value: Utils.rupiah(bill.penalty), tone: bill.penalty > 0 ? 'danger' : '' },
      { label: 'Biaya Administrasi', value: Utils.fee(bill.adminFee), tone: bill.adminFee ? '' : 'green' },
      { label: 'Jatuh Tempo', html: html`<span class="due-line">${Utils.date(bill.dueDate)} ${raw(UI.dueBadge(bill.dueDate))}</span>`, tone: overdue || hub ? 'danger' : '' },
    ].filter(Boolean);

    const body = hub
      ? html`<div class="kv-stack">${rows.map((r) => html`<div><div class="kv-stack__label">${r.label}</div>
          <div class="kv-stack__value"${raw(r.tone === 'danger' ? ' style="color:var(--c-danger)"' : r.tone === 'green' ? ' style="color:var(--c-dark)"' : '')}>${r.html ? raw(r.html) : r.value}</div></div>`)}</div>`
      : html`<div class="kv">${raw(UI.kvRows(rows))}</div>`;

    const action = openTxn
      ? html`<div class="alert alert--warning" style="margin-top:16px">${Icons.raw('info')}
          <span>Pembayaran tagihan ini sedang diproses (<span class="mono">${openTxn.id}</span>). Tunggu konfirmasi sebelum membayar ulang.</span></div>
          <a href="#/status/${openTxn.id}" class="btn btn--primary btn--block" style="margin-top:16px">${Icons.raw('clock')} Lihat Status Pembayaran</a>`
      : html`<button type="button" class="btn btn--primary btn--block" style="margin-top:20px" data-bill-pay="${bill.id}">
          Lanjutkan Pembayaran ${Icons.raw('arrow-right')}</button>`;

    return html`<section class="card" aria-live="polite">
      <div class="card__head">
        <div><p class="eyebrow">Hasil Pengecekan Tagihan</p>
          <h3 class="card__title card__title--lg" style="font-weight:600">${bill.serviceName}</h3></div>
        ${raw(badgeHtml)}
      </div>
      <hr class="card__divider">
      ${raw(body)}
      ${overdue ? raw(html`<div class="alert alert--danger" style="margin-top:16px" data-overdue>${Icons.raw('alert-circle')}<span>${due.label} dari jatuh tempo ${Utils.dateLong(bill.dueDate)}${bill.penalty > 0 ? ` sehingga dikenakan denda ${Utils.rupiah(bill.penalty)}` : ''}. Tagihan tetap dapat dibayar.</span></div>`) : ''}
      <div class="total-box" style="margin-top:18px">
        <span class="total-box__label">Total Pembayaran</span>
        <span class="total-box__value">${Utils.rupiah(total)}</span>
      </div>
      ${raw(action)}
    </section>`;
  }

  function tokenCard(meter, state) {
    const nominal = state.tokenNominal;
    return html`<section class="card" aria-live="polite">
      <div class="card__head">
        <div><p class="eyebrow">Hasil Pengecekan Meter</p>
          <h3 class="card__title card__title--lg" style="font-weight:600">Token Listrik PLN</h3></div>
        <span class="badge badge--success">Meter Aktif</span>
      </div>
      <hr class="card__divider">
      <div class="kv">${raw(UI.kvRows([
        { label: 'Nama Pelanggan', value: meter.customerName },
        { label: 'Nomor Meter', value: meter.number, mono: true },
        { label: 'Tarif / Daya', value: meter.tariff },
      ]))}</div>
      <p class="field__label" style="margin:20px 0 10px">Pilih Nominal Token</p>
      <div class="nominal-grid" role="radiogroup" aria-label="Nominal token">
        ${Data.PLN_TOKEN_NOMINALS.map((n) => html`<button type="button" class="tile${n === nominal ? ' is-selected' : ''}" role="radio" aria-checked="${n === nominal}" data-token-nominal="${n}">
          <span class="tile__title">${Utils.rupiah(n)}</span>
          <span class="tile__sub">Bayar ${Utils.rupiah(n + Data.PLN_TOKEN_ADMIN)}</span></button>`)}
      </div>
      ${nominal ? raw(html`<div class="kv" style="margin-top:18px">${raw(UI.kvRows([
          { label: 'Nominal Token', value: Utils.rupiah(nominal) },
          { label: 'Biaya Administrasi', value: Utils.rupiah(Data.PLN_TOKEN_ADMIN) },
        ]))}</div>
        <div class="total-box" style="margin-top:14px"><span class="total-box__label">Total Pembayaran</span>
          <span class="total-box__value">${Utils.rupiah(nominal + Data.PLN_TOKEN_ADMIN)}</span></div>`) : ''}
      <button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-token-pay ${raw(nominal ? '' : 'disabled')}>
        ${nominal ? 'Lanjutkan Pembayaran' : 'Pilih nominal terlebih dahulu'} ${Icons.raw('arrow-right')}</button>
    </section>`;
  }

  function notFoundPanel(state, result) {
    const rule = Data.BILL_RULES[state.cat];
    const cat = Data.CATEGORIES[state.cat];
    const extra = result.mismatch
      ? `<li>Nomor terdaftar pada ${result.mismatch} lain. Periksa kembali ${result.mismatch} yang dipilih.</li>` : '';
    return UI.statePanel({
      icon: 'search-x', tone: 'icon-circle--danger',
      title: state.plnType === 'token' && state.cat === 'pln' ? 'Nomor Meter Tidak Ditemukan' : 'Nomor Pelanggan Tidak Ditemukan',
      desc: html`Kami tidak menemukan tagihan aktif untuk nomor pelanggan <span class="mono" style="color:var(--c-text)">${state.number}</span> pada layanan ${cat.name}.`,
      bodyHtml: html`<div class="note-box"><div class="note-box__title">Hal yang dapat diperiksa:</div>
        <ul>${rule.tips.map((t) => html`<li>${t}</li>`)}${raw(extra)}</ul></div>`,
      actionsHtml: html`<button type="button" class="btn btn--primary btn--block" data-bill-edit>${Icons.raw('pencil')} Ubah Nomor Pelanggan</button>
        <a href="#/tagihan" class="btn btn--outline btn--block">Pilih Layanan Lain</a>`,
    });
  }

  function paidPanel(bill) {
    return UI.statePanel({
      icon: 'badge-check',
      badgeHtml: UI.badge('paid'),
      title: 'Tagihan Periode Ini Sudah Lunas',
      desc: html`Tidak ada tagihan yang perlu dibayar untuk nomor pelanggan di bawah ini pada periode ${bill.period.replace(/\s*\(.*\)$/, '')}.`,
      bodyHtml: html`<div class="kv-box"><div class="kv">${raw(UI.kvRows([
        { label: 'Layanan', value: bill.serviceName },
        { label: 'Nama Pelanggan', value: bill.customerName },
        { label: bill.category === 'event' ? 'Kode Registrasi' : 'Nomor Pelanggan', value: bill.number, mono: true },
        { label: 'Tanggal Pelunasan', value: Utils.date(bill.paidAt) },
      ]))}</div></div>`,
      actionsHtml: html`${bill.txnId ? raw(html`<a href="#/bukti/${bill.txnId}" class="btn btn--primary btn--block">${Icons.raw('receipt')} Lihat Bukti Bayar</a>`) : ''}
        <button type="button" class="btn btn--outline btn--block" data-bill-edit="clear">Cek Tagihan Lain</button>`,
    });
  }

  /* ---------------------------------------------------------
     Controller (dipakai oleh hub & halaman khusus)
     --------------------------------------------------------- */
  function createController(root, state) {
    const formSlot = root.querySelector('[data-slot="form"]');
    const resultSlot = root.querySelector('[data-slot="result"]');
    const fullSlot = root.querySelector('[data-slot="full"]');
    let busy = false;
    let lastResult = null;

    function syncInputs() {
      const form = formSlot.querySelector('#bill-form');
      if (!form) return;
      state.number = normalizeNumber(state.cat, form.number.value);
      if (form.region) state.region = form.region.value;
      if (form.provider) state.provider = form.provider.value;
    }

    function renderForm() {
      formSlot.innerHTML = formCard(state);
    }

    function setHeader(title) {
      if (state.variant === 'hub') return;
      UI.renderTopbar({ type: 'sub', title, back: '#/tagihan' });
    }

    /** Tampilan penuh (tidak ditemukan / lunas) di halaman khusus, inline di hub */
    function renderFull(markup, title) {
      if (state.variant === 'hub') {
        resultSlot.innerHTML = markup;
        resultSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      setHeader(title);
      root.querySelector('[data-slot="split"]').hidden = true;
      fullSlot.hidden = false;
      fullSlot.innerHTML = markup;
      window.scrollTo({ top: 0 });
    }

    function backToForm(clear) {
      if (clear) state.number = '';
      state.error = '';
      lastResult = null;
      if (state.variant !== 'hub') {
        setHeader(Data.CATEGORIES[state.cat].pageTitle);
        root.querySelector('[data-slot="split"]').hidden = false;
        fullSlot.hidden = true;
        fullSlot.innerHTML = '';
      }
      renderForm();
      resultSlot.innerHTML = state.variant === 'hub' ? '' : resultPlaceholder();
      const input = formSlot.querySelector('#bill-number');
      input.focus();
      input.select();
    }

    function renderResult(result) {
      lastResult = result;
      switch (result.status) {
        case 'unpaid':
          resultSlot.innerHTML = unpaidCard(result.bill, state, null);
          break;
        case 'processing':
          resultSlot.innerHTML = unpaidCard(result.bill, state, result.txn);
          break;
        case 'meter':
          resultSlot.innerHTML = tokenCard(result.meter, state);
          break;
        case 'paid':
          renderFull(paidPanel(result.bill), 'Status Tagihan');
          break;
        case 'notfound':
          renderFull(notFoundPanel(state, result), 'Cek Tagihan');
          break;
        default:
          break;
      }
      if (['unpaid', 'processing', 'meter'].includes(result.status) && window.innerWidth < 1024) {
        resultSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    async function check() {
      if (busy) return;
      syncInputs();
      const result = lookup(state);
      if (result.status === 'invalid') {
        state.error = result.message;
        renderForm();
        resultSlot.innerHTML = state.variant === 'hub' ? '' : resultPlaceholder();
        formSlot.querySelector('#bill-number').focus();
        return;
      }
      state.error = '';
      renderForm();
      busy = true;
      const btn = formSlot.querySelector('#bill-submit');
      UI.setLoading(btn, true, 'Mengecek tagihan...');
      resultSlot.innerHTML = UI.loadingCard(6);
      await Utils.delay(CHECK_DELAY);
      busy = false;
      if (!root.isConnected) return; // pengguna sudah pindah halaman
      UI.setLoading(btn, false);
      state.tokenNominal = null;
      renderResult(result);
    }

    function onSubmit(e) {
      if (e.target.id !== 'bill-form') return;
      e.preventDefault();
      check();
    }

    function onInput(e) {
      if (e.target.id === 'bill-number' && state.error) {
        // Hapus pesan error begitu pengguna mulai memperbaiki input
        state.error = '';
        e.target.classList.remove('is-invalid');
        e.target.removeAttribute('aria-invalid');
        const help = formSlot.querySelector('#bill-number-help');
        const isToken = state.cat === 'pln' && state.plnType === 'token';
        help.innerHTML = html`<p class="field__hint">${isToken ? 'Masukkan 11–12 digit nomor meter / ID pelanggan prabayar.' : Data.BILL_RULES[state.cat].hint}</p>`;
      }
    }

    function onChange(e) {
      if (e.target.matches('#bill-region, #bill-provider')) {
        syncInputs();
        if (lastResult) resultSlot.innerHTML = state.variant === 'hub' ? '' : resultPlaceholder();
        lastResult = null;
      }
    }

    function onClick(e) {
      const typeBtn = e.target.closest('[data-pln-type]');
      if (typeBtn) {
        syncInputs();
        state.plnType = typeBtn.dataset.plnType;
        state.error = '';
        lastResult = null;
        renderForm();
        resultSlot.innerHTML = state.variant === 'hub' ? '' : resultPlaceholder();
        return;
      }
      const nominalBtn = e.target.closest('[data-token-nominal]');
      if (nominalBtn && lastResult?.status === 'meter') {
        state.tokenNominal = Number(nominalBtn.dataset.tokenNominal);
        resultSlot.innerHTML = tokenCard(lastResult.meter, state);
        return;
      }
      if (e.target.closest('[data-token-pay]') && lastResult?.status === 'meter' && state.tokenNominal) {
        Payment.start(tokenCheckout(lastResult.meter, state.tokenNominal));
        return;
      }
      const payBtn = e.target.closest('[data-bill-pay]');
      if (payBtn) {
        // Selalu cek ulang dari storage (mencegah bayar tagihan yang barusan lunas di tab lain)
        const fresh = lookup(state);
        if (fresh.status !== 'unpaid') {
          UI.toast('Status tagihan berubah. Data diperbarui.', 'info');
          renderResult(fresh);
          return;
        }
        Payment.start(billCheckout(fresh.bill));
        return;
      }
      const editBtn = e.target.closest('[data-bill-edit]');
      if (editBtn) backToForm(editBtn.dataset.billEdit === 'clear');
    }

    root.addEventListener('submit', onSubmit);
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);

    renderForm();
    resultSlot.innerHTML = state.variant === 'hub' ? '' : resultPlaceholder();
    if (state.autoCheck && state.number) check();

    return () => {
      root.removeEventListener('submit', onSubmit);
      root.removeEventListener('click', onClick);
      root.removeEventListener('input', onInput);
      root.removeEventListener('change', onChange);
    };
  }

  function initialState(cat, query, variant) {
    return {
      cat,
      variant,
      plnType: query.type === 'token' ? 'token' : 'postpaid',
      number: query.no ? normalizeNumber(cat, query.no) : (variant === 'hub' ? Data.BILL_RULES[cat].sample : ''),
      region: query.region || Data.PDAM_REGIONS[0].id,
      provider: query.provider || Data.INTERNET_PROVIDERS[0].id,
      error: '',
      tokenNominal: null,
      autoCheck: Boolean(query.no),
    };
  }

  /* ---------------------------------------------------------
     Pages
     --------------------------------------------------------- */
  function hubPage({ query }) {
    const cat = Data.BILL_CATEGORIES.includes(query.cat) ? query.cat : 'pln';
    const grid = Data.BILL_CATEGORIES.map((key) => {
      const c = Data.CATEGORIES[key];
      const active = key === cat;
      return html`<button type="button" class="tile category-tile${active ? ' is-selected' : ''}" data-category="${key}" aria-pressed="${active}">
        <span class="icon-circle icon-circle--lg${active ? '' : ' icon-circle--muted'}">${Icons.raw(c.icon)}</span>
        <span class="tile__title">${c.name}</span><span class="tile__sub">${c.sub}</span></button>`;
    });

    return {
      header: { type: 'main', title: 'Bayar Tagihan' },
      nav: 'tagihan',
      html: html`
        <section class="page-head">
          <h2 class="page-title">Bayar Tagihan</h2>
          <p class="page-subtitle">Pilih kategori layanan dan masukkan nomor pelanggan.</p>
        </section>
        <div class="category-grid" role="group" aria-label="Kategori tagihan">${grid}</div>
        <div class="layout-split" id="bill-root">
          <div data-slot="form"></div>
          <div data-slot="result" class="layout-split__aside"></div>
        </div>`,
      mount(root) {
        const billRoot = root.querySelector('#bill-root');
        const stop = createController(billRoot, initialState(cat, query, 'hub'));
        const onCat = (e) => {
          const btn = e.target.closest('[data-category]');
          if (btn) Router.navigate(`#/tagihan?cat=${btn.dataset.category}`, { replace: true });
        };
        root.addEventListener('click', onCat);
        return () => { stop(); root.removeEventListener('click', onCat); };
      },
    };
  }

  function categoryPage({ params, query }) {
    const cat = params.cat;
    if (!Data.BILL_CATEGORIES.includes(cat)) return App.notFoundPage();
    return {
      header: { type: 'sub', title: Data.CATEGORIES[cat].pageTitle, back: '#/tagihan' },
      nav: 'tagihan',
      html: html`
        <div class="layout-split" data-slot="split" id="bill-root-split">
          <div data-slot="form"></div>
          <div data-slot="result" class="layout-split__aside"></div>
        </div>
        <div data-slot="full" class="narrow-block" hidden></div>`,
      mount(root) {
        return createController(root, initialState(cat, query, 'page'));
      },
    };
  }

  Router.add('/tagihan', hubPage);
  Router.add('/tagihan/:cat', categoryPage);

  return { lookup, billCheckout, tokenCheckout };
})();
