/* =========================================================
   DelPay — Biaya Kuliah / SPP
   Rute:
     #/kuliah               → form pencarian NIM (+ invoice opsional)
     #/kuliah?nim=...       → form + hasil (profil, cicilan, ringkasan)
     #/kuliah/invoice?no=.. → cari berdasarkan nomor invoice
   ========================================================= */
const Education = (() => {
  const { html, raw } = Utils;
  const SEARCH_DELAY = 800;
  const ADMIN_FEE = 0; // Promo: biaya admin SPP gratis
  const NIM_PATTERN = /^\d{10,12}$/;
  const INVOICE_PATTERN = /^INV-\d{4}-\d{2,3}$/;

  /* ---------- Helpers ---------- */
  function installmentState(student, inst) {
    if (inst.status === 'paid') return 'paid';
    const open = Store.findOpenTransactionForRef({ type: 'installments', nim: student.nim, invoices: [inst.invoice] });
    return open ? 'processing' : 'unpaid';
  }

  function outstanding(student) {
    return student.installments.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amount, 0);
  }

  function checkoutFor(student, invoices) {
    const items = student.installments.filter((i) => invoices.includes(i.invoice));
    const base = items.reduce((s, i) => s + i.amount, 0);
    const semester = student.academicYear.split(' ')[0];
    const year = (student.academicYear.match(/\d{4}/) || [''])[0];
    const title = items.length === 1
      ? items[0].title.replace(/^Cicilan (\d+) —/, 'Cicilan $1 —')
      : `UKT Semester ${semester} ${year} (${items.length} cicilan)`;
    return {
      category: 'education',
      title,
      serviceName: 'Biaya Kuliah / SPP',
      customerName: student.name,
      customerNumber: student.nim,
      customerLabel: 'NIM',
      nameLabel: 'Nama Mahasiswa',
      details: [
        ...(student.university ? [{ label: 'Universitas', value: student.university }] : []),
        { label: 'Program Studi', value: student.program },
        { label: 'Semester', value: student.academicYear },
        { label: 'Invoice', value: items.map((i) => i.invoice).join(', '), mono: true },
      ],
      baseAmount: base,
      penalty: 0,
      adminFee: ADMIN_FEE,
      total: base + ADMIN_FEE,
      ref: { type: 'installments', nim: student.nim, invoices: items.map((i) => i.invoice) },
      returnTo: `#/kuliah?nim=${student.nim}`,
    };
  }

  function instMeta(inst, state) {
    if (state === 'paid') return `${inst.invoice} • Lunas ${Utils.date(inst.paidAt)}`;
    return `${inst.invoice} • Jatuh tempo ${Utils.date(inst.dueDate)} • ${Utils.dueInfo(inst.dueDate).label}`;
  }

  function instBadge(state) {
    if (state === 'paid') return UI.badge('paid');
    if (state === 'processing') return UI.badge('processing');
    return UI.badge('unpaid-inst');
  }

  /* ---------- Templates ---------- */
  function searchForm({ nim = '', invoice = '', error = '', invoiceError = '' }) {
    return html`<form class="card" id="edu-form" novalidate>
      <div class="field">
        <label class="field__label" for="edu-nim">NIM Mahasiswa</label>
        <input class="input input--mono${error ? ' is-invalid' : ''}" id="edu-nim" name="nim" type="text" inputmode="numeric"
          autocomplete="off" maxlength="12" placeholder="Contoh: 231011401012" value="${nim}" ${raw(error ? 'aria-invalid="true"' : '')}>
        ${error ? raw(html`<p class="field__error" role="alert">${Icons.raw('alert-circle')}<span>${error}</span></p>`) : ''}
      </div>
      <div class="field">
        <label class="field__label" for="edu-invoice">Cari Nomor Tagihan (Opsional)</label>
        <input class="input input--mono${invoiceError ? ' is-invalid' : ''}" id="edu-invoice" name="invoice" type="text"
          autocomplete="off" maxlength="12" placeholder="Contoh: INV-2026-02" value="${invoice}">
        ${invoiceError ? raw(html`<p class="field__error" role="alert">${Icons.raw('alert-circle')}<span>${invoiceError}</span></p>`) : ''}
      </div>
      <button type="submit" class="btn btn--primary btn--block" style="margin-top:18px" id="edu-submit">
        ${Icons.raw('search')} <span>Lihat Tagihan Semester</span></button>
    </form>`;
  }

  function profileCard(student) {
    return html`<section class="card">
      <div class="profile-head">
        <span class="icon-circle icon-circle--lg">${Icons.raw('user')}</span>
        <div style="min-width:0">
          <h3 class="profile-head__name">${student.name}</h3>
          <p class="profile-head__meta mono">NIM ${student.nim}</p>
          ${student.university ? raw(html`<p class="profile-head__meta">${student.university}</p>`) : ''}
        </div>
      </div>
      <span class="badge badge--success" style="margin-top:14px">${student.status}</span>
      <hr class="card__divider">
      <div class="info-grid">
        <div><div class="info-grid__label">Program Studi</div><div class="info-grid__value">${student.program}</div></div>
        <div><div class="info-grid__label">Fakultas</div><div class="info-grid__value">${student.faculty}</div></div>
        <div><div class="info-grid__label">Tahun Akademik</div><div class="info-grid__value text-dark">${student.academicYear}</div></div>
        <div><div class="info-grid__label">Total Tunggakan</div><div class="info-grid__value">${Utils.rupiah(outstanding(student))}</div></div>
      </div>
    </section>`;
  }

  function installmentList(student, selected) {
    return student.installments.map((inst) => {
      const st = installmentState(student, inst);
      const locked = st !== 'unpaid';
      const isSel = !locked && selected.has(inst.invoice);
      return html`<label class="installment${locked ? ' is-paid' : ''}${isSel ? ' is-selected' : ''}"
          ${raw(locked ? `title="${st === 'paid' ? 'Cicilan sudah lunas' : 'Pembayaran sedang diproses'}"` : '')}>
        <input type="checkbox" name="inst" value="${inst.invoice}" ${raw(isSel ? 'checked' : '')} ${raw(locked ? 'disabled' : '')}
          aria-label="${inst.title}">
        <span class="installment__check">${Icons.raw('check')}</span>
        <span class="installment__body">
          <span class="installment__title" style="display:block">${inst.title}</span>
          <span class="installment__meta" style="display:block">${instMeta(inst, st)}</span>
        </span>
        <span class="installment__right">
          <span class="installment__amount">${Utils.rupiah(inst.amount)}</span>
          ${raw(instBadge(st))}
        </span>
      </label>`;
    });
  }

  function summaryCard(student, selected) {
    const items = student.installments.filter((i) => selected.has(i.invoice));
    const total = items.reduce((s, i) => s + i.amount, 0) + ADMIN_FEE;
    return html`<section class="card" id="edu-summary">
      <h3 class="card__title">Ringkasan Pembayaran</h3>
      <div class="kv" style="margin-top:14px">${raw(UI.kvRows([
        { label: 'Cicilan dipilih', value: `${items.length} item` },
        { label: 'Biaya Admin', value: Utils.fee(ADMIN_FEE), tone: 'green' },
      ]))}</div>
      <hr class="card__divider">
      <div class="total-line"><span class="total-line__label">Total Bayar</span>
        <span class="total-line__value">${Utils.rupiah(total)}</span></div>
      <button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-edu-pay ${raw(items.length ? '' : 'disabled')}>
        ${items.length ? 'Lanjutkan Pembayaran' : 'Pilih minimal satu cicilan'} ${Icons.raw('arrow-right')}</button>
    </section>`;
  }

  function resultView(student, selected) {
    return html`
      ${raw(profileCard(student))}
      <div class="layout-split layout-split--wide-left">
        <section>
          <div class="section-head">
            <h3 class="section-title">Daftar Cicilan Semester</h3>
            <span class="section-head__aside">Centang satu atau lebih cicilan</span>
          </div>
          <div role="group" aria-label="Daftar cicilan">${installmentList(student, selected)}</div>
        </section>
        <div class="layout-split__aside">${raw(summaryCard(student, selected))}</div>
      </div>`;
  }

  function allPaidView(student) {
    const lastTxn = student.installments.map((i) => i.txnId).filter(Boolean).pop();
    return html`
      ${raw(UI.statePanel({
        icon: 'circle-check',
        title: 'Semua Cicilan Semester Sudah Lunas',
        desc: html`Seluruh kewajiban biaya kuliah ${student.name} (NIM ${student.nim}) untuk Semester ${student.academicYear} telah dilunasi.`,
      }))}
      <section>
        <h3 class="section-title" style="margin-bottom:12px">Riwayat Cicilan Semester ${student.academicYear}</h3>
        ${student.installments.map((inst) => html`<div class="installment" style="cursor:default">
          <span class="installment__body"><span class="installment__title" style="display:block">${inst.title}</span>
          <span class="installment__meta" style="display:block">${instMeta(inst, 'paid')}</span></span>
          <span class="installment__right"><span class="installment__amount">${Utils.rupiah(inst.amount)}</span>${raw(UI.badge('paid'))}</span>
        </div>`)}
      </section>
      <div class="btn-group">
        ${lastTxn ? raw(html`<a href="#/bukti/${lastTxn}" class="btn btn--primary btn--block">${Icons.raw('receipt')} Lihat Bukti Pelunasan</a>`) : ''}
        <a href="#/" class="btn btn--outline btn--block">Kembali ke Beranda</a>
      </div>`;
  }

  function nimNotFound(nim) {
    return UI.statePanel({
      icon: 'user-x', tone: 'icon-circle--danger',
      title: 'NIM Mahasiswa Tidak Ditemukan',
      desc: html`Data mahasiswa dengan NIM <span class="mono" style="color:var(--c-text)">${nim}</span> tidak terdaftar pada sistem akademik kampus.`,
      bodyHtml: html`<div class="note-box"><div class="note-box__title">Tips Pencarian:</div>
        Pastikan angka NIM ditulis tanpa spasi atau tanda hubung. Anda juga dapat mencari menggunakan nomor invoice resmi.</div>`,
      actionsHtml: html`<button type="button" class="btn btn--primary btn--block" data-edu-retry="${nim}">${Icons.raw('search')} Cari Ulang NIM</button>
        <a href="#/kuliah/invoice" class="btn btn--outline btn--block">Cari Nomor Tagihan</a>`,
    });
  }

  /* ---------- Halaman NIM ---------- */
  function nimPage({ query }) {
    const nim = Utils.digits(query.nim || '');
    return {
      header: { type: 'main', title: 'Biaya Kuliah / SPP' },
      nav: 'kuliah',
      html: html`
        <div id="edu-main">
          <section class="page-head">
            <h2 class="page-title">Biaya Kuliah / SPP</h2>
            <p class="page-subtitle">Masukkan NIM atau nomor tagihan untuk melihat rincian cicilan.</p>
          </section>
          <div class="layout-split layout-split--wide-left" style="margin-top:20px">
            <div data-slot="form">${raw(searchForm({ nim: nim || (query.nim === undefined ? Data.MAIN_STUDENT.nim : '') }))}</div>
            <div class="layout-split__aside desktop-only" data-slot="tips">
              <div class="note-box">
                <div class="note-box__title">Data uji simulasi</div>
                <ul>
                  <li><span class="mono">231011401012</span> — ada cicilan belum lunas</li>
                  <li><span class="mono">202210301077</span> — semua cicilan belum lunas</li>
                  <li><span class="mono">202310401045</span> — semua cicilan lunas</li>
                  <li><span class="mono">INV-2026-02</span> — cari via nomor invoice</li>
                </ul>
              </div>
            </div>
          </div>
          <div data-slot="result" class="stack" style="margin-top:20px"></div>
        </div>
        <div data-slot="full" class="narrow-block" hidden></div>`,
      mount(root) {
        const formSlot = root.querySelector('[data-slot="form"]');
        const resultSlot = root.querySelector('[data-slot="result"]');
        const mainEl = root.querySelector('#edu-main');
        const fullSlot = root.querySelector('[data-slot="full"]');
        let student = null;
        let selected = new Set();
        let busy = false;

        function renderResult() {
          if (student.installments.every((i) => i.status === 'paid')) {
            UI.renderTopbar({ type: 'sub', title: 'Status Cicilan Semester', back: '#/kuliah' });
            mainEl.hidden = true;
            fullSlot.hidden = false;
            fullSlot.innerHTML = `<div class="stack">${allPaidView(student)}</div>`;
            return;
          }
          resultSlot.innerHTML = resultView(student, selected);
        }

        async function search(nimValue) {
          if (busy) return;
          if (!NIM_PATTERN.test(nimValue)) {
            formSlot.innerHTML = searchForm({ nim: nimValue, error: nimValue ? 'NIM harus berupa 10–12 digit angka tanpa spasi atau tanda hubung.' : 'NIM mahasiswa wajib diisi.' });
            resultSlot.innerHTML = '';
            formSlot.querySelector('#edu-nim').focus();
            return;
          }
          busy = true;
          formSlot.innerHTML = searchForm({ nim: nimValue });
          UI.setLoading(formSlot.querySelector('#edu-submit'), true, 'Mencari data mahasiswa...');
          resultSlot.innerHTML = UI.loadingCard(4);
          await Utils.delay(SEARCH_DELAY);
          busy = false;
          if (!root.isConnected) return;
          UI.setLoading(formSlot.querySelector('#edu-submit'), false);

          student = Store.findStudent(nimValue);
          if (!student) {
            UI.renderTopbar({ type: 'sub', title: 'Biaya Kuliah / SPP', back: '#/kuliah' });
            mainEl.hidden = true;
            fullSlot.hidden = false;
            fullSlot.innerHTML = nimNotFound(nimValue);
            window.scrollTo({ top: 0 });
            return;
          }
          // Default: pilih cicilan belum lunas pertama (seperti desain)
          const firstOpen = student.installments.find((i) => installmentState(student, i) === 'unpaid');
          selected = new Set(firstOpen ? [firstOpen.invoice] : []);
          if (location.hash !== `#/kuliah?nim=${nimValue}`) history.replaceState(null, '', `#/kuliah?nim=${nimValue}`);
          renderResult();
          if (window.innerWidth < 1024 && !mainEl.hidden) resultSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function onSubmit(e) {
          if (e.target.id !== 'edu-form') return;
          e.preventDefault();
          const nimValue = e.target.nim.value.trim();
          const invoice = e.target.invoice.value.trim().toUpperCase();
          if (invoice) {
            if (!INVOICE_PATTERN.test(invoice)) {
              formSlot.innerHTML = searchForm({ nim: nimValue, invoice, invoiceError: 'Format nomor tagihan tidak valid. Contoh: INV-2026-02.' });
              formSlot.querySelector('#edu-invoice').focus();
              return;
            }
            Router.navigate(`#/kuliah/invoice?no=${encodeURIComponent(invoice)}`);
            return;
          }
          search(nimValue);
        }

        function onChange(e) {
          if (e.target.name !== 'inst' || !student) return;
          if (e.target.checked) selected.add(e.target.value);
          else selected.delete(e.target.value);
          // Render ulang daftar & ringkasan (kalkulasi otomatis)
          const label = e.target.closest('.installment');
          label.classList.toggle('is-selected', e.target.checked);
          root.querySelector('#edu-summary').outerHTML = summaryCard(student, selected);
        }

        function onClick(e) {
          const retry = e.target.closest('[data-edu-retry]');
          if (retry) {
            UI.renderTopbar({ type: 'main', title: 'Biaya Kuliah / SPP' });
            fullSlot.hidden = true;
            fullSlot.innerHTML = '';
            mainEl.hidden = false;
            formSlot.innerHTML = searchForm({ nim: retry.dataset.eduRetry });
            resultSlot.innerHTML = '';
            const input = formSlot.querySelector('#edu-nim');
            input.focus();
            input.select();
            return;
          }
          if (e.target.closest('[data-edu-pay]') && student) {
            // Validasi ulang dari storage: cicilan lunas / diproses tidak boleh dibayar lagi
            const fresh = Store.findStudent(student.nim);
            const invalid = [...selected].filter((inv) => {
              const inst = fresh.installments.find((i) => i.invoice === inv);
              return !inst || installmentState(fresh, inst) !== 'unpaid';
            });
            if (invalid.length) {
              UI.toast('Sebagian cicilan sudah lunas atau sedang diproses. Data diperbarui.', 'error');
              student = fresh;
              invalid.forEach((inv) => selected.delete(inv));
              renderResult();
              return;
            }
            if (!selected.size) return;
            Payment.start(checkoutFor(fresh, [...selected]));
          }
        }

        root.addEventListener('submit', onSubmit);
        root.addEventListener('change', onChange);
        root.addEventListener('click', onClick);
        if (nim) search(nim);
        return () => {
          root.removeEventListener('submit', onSubmit);
          root.removeEventListener('change', onChange);
          root.removeEventListener('click', onClick);
        };
      },
    };
  }

  /* ---------- Halaman invoice ---------- */
  function invoiceForm(value = '', error = '') {
    return html`<form class="card" id="inv-form" novalidate>
      <div class="field">
        <label class="field__label" for="inv-no">Nomor Tagihan / Invoice</label>
        <input class="input input--mono${error ? ' is-invalid' : ''}" id="inv-no" name="invoice" type="text" autocomplete="off"
          maxlength="12" placeholder="Contoh: INV-2026-02" value="${value}" ${raw(error ? 'aria-invalid="true"' : '')}>
        ${error ? raw(html`<p class="field__error" role="alert">${Icons.raw('alert-circle')}<span>${error}</span></p>`)
          : raw('<p class="field__hint">Nomor invoice tercantum pada surat tagihan dari bagian keuangan kampus.</p>')}
      </div>
      <button type="submit" class="btn btn--primary btn--block" style="margin-top:18px" id="inv-submit">
        ${Icons.raw('search')} <span>Cari Tagihan</span></button>
    </form>`;
  }

  function invoiceCard(student, inst) {
    const st = installmentState(student, inst);
    const openTxn = st === 'processing'
      ? Store.findOpenTransactionForRef({ type: 'installments', nim: student.nim, invoices: [inst.invoice] }) : null;
    let action;
    if (st === 'paid') {
      action = inst.txnId
        ? html`<a href="#/bukti/${inst.txnId}" class="btn btn--primary btn--block" style="margin-top:18px">${Icons.raw('receipt')} Lihat Bukti Bayar</a>`
        : html`<div class="alert alert--success" style="margin-top:18px">${Icons.raw('circle-check')}<span>Cicilan ini sudah lunas pada ${Utils.date(inst.paidAt)} dan tidak dapat dibayar kembali.</span></div>`;
    } else if (openTxn) {
      action = html`<a href="#/status/${openTxn.id}" class="btn btn--primary btn--block" style="margin-top:18px">${Icons.raw('clock')} Lihat Status Pembayaran</a>`;
    } else {
      action = html`<button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-inv-pay>Bayar Tagihan Ini ${Icons.raw('arrow-right')}</button>`;
    }
    return html`<section class="card" aria-live="polite">
      <div class="card__head">
        <div><p class="mono text-2" style="font-size:13px">${inst.invoice}</p>
          <h3 class="card__title card__title--lg" style="font-weight:600">${inst.title}</h3></div>
        ${raw(instBadge(st))}
      </div>
      <hr class="card__divider">
      <div class="kv">${raw(UI.kvRows([
        { label: 'Nama Mahasiswa', value: student.name },
        { label: 'NIM', value: student.nim, mono: true },
        student.university ? { label: 'Universitas', value: student.university } : null,
        { label: 'Program Studi', value: student.program },
        { label: 'Semester', value: student.academicYear },
        st === 'paid' ? { label: 'Tanggal Lunas', value: Utils.date(inst.paidAt) } : { label: 'Jatuh Tempo', html: html`<span class="due-line">${Utils.date(inst.dueDate)} ${raw(UI.dueBadge(inst.dueDate))}</span>`, tone: Utils.dueInfo(inst.dueDate).overdue ? 'danger' : '' },
        { label: 'Biaya Admin', value: Utils.fee(ADMIN_FEE), tone: 'green' },
      ]))}</div>
      <div class="total-box" style="margin-top:18px"><span class="total-box__label">Total Pembayaran</span>
        <span class="total-box__value">${Utils.rupiah(inst.amount + ADMIN_FEE)}</span></div>
      ${raw(action)}
      <a href="#/kuliah?nim=${student.nim}" class="btn btn--ghost btn--block" style="margin-top:8px">Lihat semua cicilan mahasiswa ini</a>
    </section>`;
  }

  function invoicePage({ query }) {
    const initial = (query.no || '').toUpperCase();
    return {
      header: { type: 'sub', title: 'Cari Nomor Tagihan', back: '#/kuliah' },
      nav: 'kuliah',
      html: html`<div class="layout-split">
        <div data-slot="form">${raw(invoiceForm(initial))}</div>
        <div data-slot="result" class="layout-split__aside"></div></div>`,
      mount(root) {
        const formSlot = root.querySelector('[data-slot="form"]');
        const resultSlot = root.querySelector('[data-slot="result"]');
        let found = null;
        let busy = false;

        async function search(value) {
          if (busy) return;
          const invoice = value.trim().toUpperCase();
          if (!INVOICE_PATTERN.test(invoice)) {
            formSlot.innerHTML = invoiceForm(invoice, invoice ? 'Format nomor tagihan tidak valid. Contoh: INV-2026-02.' : 'Nomor tagihan wajib diisi.');
            resultSlot.innerHTML = '';
            formSlot.querySelector('#inv-no').focus();
            return;
          }
          busy = true;
          formSlot.innerHTML = invoiceForm(invoice);
          UI.setLoading(formSlot.querySelector('#inv-submit'), true, 'Mencari tagihan...');
          resultSlot.innerHTML = UI.loadingCard(5);
          await Utils.delay(SEARCH_DELAY);
          busy = false;
          if (!root.isConnected) return;
          UI.setLoading(formSlot.querySelector('#inv-submit'), false);
          found = Store.findInvoice(invoice);
          if (!found) {
            resultSlot.innerHTML = UI.statePanel({
              icon: 'search-x', tone: 'icon-circle--danger',
              title: 'Nomor Tagihan Tidak Ditemukan',
              desc: html`Invoice <span class="mono" style="color:var(--c-text)">${invoice}</span> tidak terdaftar pada sistem keuangan kampus.`,
              actionsHtml: html`<button type="button" class="btn btn--primary btn--block" data-inv-retry>${Icons.raw('pencil')} Ubah Nomor Tagihan</button>
                <a href="#/kuliah" class="btn btn--outline btn--block">Cari dengan NIM</a>`,
            });
          } else {
            resultSlot.innerHTML = invoiceCard(found.student, found.installment);
          }
          history.replaceState(null, '', `#/kuliah/invoice?no=${encodeURIComponent(invoice)}`);
          if (window.innerWidth < 1024) resultSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        const onSubmit = (e) => {
          if (e.target.id !== 'inv-form') return;
          e.preventDefault();
          search(e.target.invoice.value);
        };
        const onClick = (e) => {
          if (e.target.closest('[data-inv-retry]')) {
            resultSlot.innerHTML = '';
            const input = formSlot.querySelector('#inv-no');
            input.focus();
            input.select();
          }
          if (e.target.closest('[data-inv-pay]') && found) {
            const fresh = Store.findInvoice(found.installment.invoice);
            if (installmentState(fresh.student, fresh.installment) !== 'unpaid') {
              UI.toast('Cicilan ini sudah lunas atau sedang diproses.', 'error');
              resultSlot.innerHTML = invoiceCard(fresh.student, fresh.installment);
              return;
            }
            Payment.start(checkoutFor(fresh.student, [fresh.installment.invoice]));
          }
        };
        root.addEventListener('submit', onSubmit);
        root.addEventListener('click', onClick);
        if (initial) search(initial);
        return () => {
          root.removeEventListener('submit', onSubmit);
          root.removeEventListener('click', onClick);
        };
      },
    };
  }

  Router.add('/kuliah', nimPage);
  Router.add('/kuliah/invoice', invoicePage);

  return { checkoutFor, ADMIN_FEE };
})();
