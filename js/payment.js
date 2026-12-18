/* =========================================================
   DelPay — Sistem Pembayaran (SIMULASI)
   Tidak terhubung ke bank, QRIS, atau payment gateway mana pun.
   Rute:
     #/bayar                  → Langkah 1: konfirmasi
     #/bayar/metode?m=va|qris|teller → Langkah 2: metode
     #/status/:id             → Langkah 3: status (diproses / berhasil / gagal)
   ========================================================= */
const Payment = (() => {
  const { html, raw } = Utils;
  const VERIFY_DELAY = 1500;

  const METHOD_TITLES = { va: 'Virtual Account', qris: 'Pembayaran QRIS', teller: 'Teller / Kasir' };

  /* ---------------------------------------------------------
     Validasi referensi: tagihan/cicilan masih boleh dibayar?
     --------------------------------------------------------- */
  /**
   * Integritas nominal: checkout disimpan di LocalStorage sehingga bisa diubah dari luar aplikasi.
   * Nominal dihitung ulang dari sumber datanya (tagihan, cicilan, nominal token, katalog produk).
   * @returns {boolean} true bila nominal TIDAK sah
   */
  function invalidAmount(c) {
    const penalty = c.penalty || 0;
    const admin = c.adminFee || 0;
    const nums = [c.baseAmount, penalty, admin, c.total];
    if (!nums.every((n) => Number.isInteger(n) && n >= 0) || c.total <= 0) return true;
    if (c.baseAmount + penalty + admin !== c.total) return true;
    const ref = c.ref || {};
    if (ref.type === 'bill') {
      const bill = Store.getBills().find((b) => b.id === ref.billId);
      return !bill || bill.amount !== c.baseAmount || bill.penalty !== penalty || bill.adminFee !== admin;
    }
    if (ref.type === 'installments') {
      const student = Store.findStudentForRef(ref.nim);
      const invoices = Array.isArray(ref.invoices) ? ref.invoices : [];
      const items = student ? student.installments.filter((i) => invoices.includes(i.invoice)) : [];
      return !invoices.length || items.length !== invoices.length
        || items.reduce((s, i) => s + i.amount, 0) !== c.baseAmount || penalty !== 0 || admin !== Education.ADMIN_FEE;
    }
    if (ref.type === 'token') {
      return !Data.PLN_TOKEN_NOMINALS.includes(c.baseAmount) || admin !== Data.PLN_TOKEN_ADMIN || penalty !== 0;
    }
    if (ref.type === 'topup') {
      const products = Store.getProducts();
      const list = c.subtype === 'data' ? Object.values(products.data || {}).flat() : (products.pulsa || []);
      return !list.some((p) => p.price === c.baseAmount) || admin !== 0 || penalty !== 0;
    }
    return true;
  }

  function checkRef(checkout, ignoreTxnId = null) {
    const ref = checkout.ref || {};
    const open = Store.findOpenTransactionForRef(ref);
    if (open && open.id !== ignoreTxnId) return { ok: false, openTxn: open, message: 'Pembayaran untuk tagihan ini sedang diproses.' };
    if (ref.type === 'bill') {
      const bill = Store.getBills().find((b) => b.id === ref.billId);
      if (!bill) return { ok: false, message: 'Data tagihan tidak ditemukan.' };
      if (bill.status === 'paid') return { ok: false, paidTxnId: bill.txnId, message: 'Tagihan ini sudah lunas.' };
    }
    if (ref.type === 'installments') {
      const student = Store.findStudentForRef(ref.nim);
      const paid = student ? student.installments.filter((i) => ref.invoices.includes(i.invoice) && i.status === 'paid') : [];
      if (!student) return { ok: false, message: 'Data mahasiswa tidak ditemukan.' };
      if (paid.length) return { ok: false, message: `Cicilan ${paid.map((p) => p.invoice).join(', ')} sudah lunas dan tidak dapat dibayar kembali.` };
    }
    if (invalidAmount(checkout)) return { ok: false, message: 'Nominal pembayaran tidak sesuai dengan data tagihan. Silakan ulangi dari halaman layanan.' };
    return { ok: true };
  }

  /** Mulai alur pembayaran dari modul layanan */
  function start(data) {
    const check = checkRef(data);
    if (!check.ok) {
      UI.toast(check.message, 'error');
      if (check.openTxn) Router.navigate(`#/status/${check.openTxn.id}`);
      return;
    }
    Store.setCheckout({
      ...data,
      draftId: Utils.uid('draft'),
      createdAt: new Date().toISOString(),
      method: { tab: 'va', bank: 'bca' },
    });
    Router.navigate('#/bayar');
  }

  /** Ulangi transaksi gagal: ID transaksi tetap sama */
  function retry(txnId) {
    const txn = Store.getTransaction(txnId);
    if (!txn || txn.status !== 'failed') return;
    const checkout = {
      category: txn.category, subtype: txn.subtype, title: txn.title, serviceName: txn.serviceName,
      customerName: txn.customerName, customerNumber: txn.customerNumber, customerLabel: txn.customerLabel,
      nameLabel: txn.nameLabel, details: txn.details, baseAmount: txn.baseAmount, penalty: txn.penalty,
      adminFee: txn.adminFee, total: txn.total, ref: txn.ref, returnTo: `#/transaksi/${txn.id}`,
    };
    const check = checkRef(checkout, txn.id);
    if (!check.ok) {
      UI.toast(check.message, 'error');
      return;
    }
    Store.setCheckout({
      ...checkout,
      draftId: txn.draftId,
      txnId: txn.id,
      createdAt: new Date().toISOString(),
      method: { tab: txn.method?.type || 'va', bank: (txn.method?.bank || 'BCA').toLowerCase() },
    });
    Router.navigate('#/bayar');
  }

  /* ---------------------------------------------------------
     Kode pembayaran simulasi
     --------------------------------------------------------- */
  function vaNumber(checkout, bankId) {
    const bank = Data.BANKS.find((b) => b.id === bankId) || Data.BANKS[0];
    let body = Utils.digits(checkout.customerNumber);
    if (body.length < 11) body = (body + String(Utils.hash(checkout.draftId))).slice(0, 11);
    return bank.prefix + body.slice(0, 11);
  }

  function tellerCode(checkout) {
    const h = String(Utils.hash(checkout.draftId + 'teller')).padStart(8, '0');
    return `DLP-${h.slice(0, 4)}-${h.slice(4, 8)}`;
  }

  function methodInfo(checkout, tab) {
    if (tab === 'va') {
      const bank = Data.BANKS.find((b) => b.id === checkout.method.bank) || Data.BANKS[0];
      return { type: 'va', bank: bank.name, label: `${bank.name} Virtual Account`, short: `${bank.name} VA`, code: vaNumber(checkout, bank.id) };
    }
    if (tab === 'qris') return { type: 'qris', label: 'QRIS', short: 'QRIS', code: null };
    return { type: 'teller', label: 'Teller / Kasir', short: 'Teller', code: tellerCode(checkout) };
  }

  /* ---------------------------------------------------------
     Shared templates
     --------------------------------------------------------- */
  function steps(active) {
    const labels = ['1. Konfirmasi', '2. Metode', '3. Status', '4. Bukti'];
    return html`<nav class="steps" aria-label="Langkah pembayaran">${labels.map((l, i) => {
      const n = i + 1;
      const cls = n === active ? ' is-active' : n < active ? ' is-done' : '';
      return html`<span class="steps__item${cls}"${raw(n === active ? ' aria-current="step"' : '')}>${l}</span>`;
    })}</nav>`;
  }

  function noCheckoutPage() {
    return {
      header: { type: 'sub', title: 'Pembayaran DelPay', back: '#/' },
      nav: null,
      hideNav: true,
      narrow: true,
      html: UI.statePanel({
        icon: 'receipt', tone: 'icon-circle--muted',
        title: 'Tidak Ada Pembayaran Aktif',
        desc: 'Pilih layanan dan tagihan yang ingin dibayar terlebih dahulu.',
        actionsHtml: html`<a href="#/tagihan" class="btn btn--primary btn--block">Mulai Bayar Tagihan</a>
          <a href="#/riwayat" class="btn btn--outline btn--block">Lihat Riwayat Transaksi</a>`,
      }),
    };
  }

  function amountRows(c) {
    return [
      { label: 'Tagihan Pokok', value: Utils.rupiah(c.baseAmount) },
      c.penalty ? { label: 'Denda', value: Utils.rupiah(c.penalty), tone: 'danger' } : null,
      { label: 'Biaya Administrasi', value: Utils.fee(c.adminFee), tone: c.adminFee ? '' : 'green' },
    ];
  }

  /* ---------------------------------------------------------
     Langkah 1 — Konfirmasi
     --------------------------------------------------------- */
  function confirmPage() {
    const c = Store.getCheckout();
    if (!c) return noCheckoutPage();
    const rows = [
      { label: 'Nama Layanan', value: c.serviceName },
      { label: c.customerLabel, value: c.customerNumber, mono: true },
      { label: c.nameLabel || 'Nama Pelanggan', value: c.customerName },
      ...(c.details || []).filter((d) => d.label !== 'Program Studi' || c.category === 'education'),
      { label: 'Tanggal & Waktu', value: Utils.dateTime(new Date()), small: true },
      ...amountRows(c),
    ];
    return {
      header: { type: 'sub', title: 'Pembayaran DelPay', back: c.returnTo || '#/' },
      nav: null,
      hideNav: true,
      narrow: true,
      html: html`
        ${raw(steps(1))}
        <section class="card">
          <p class="eyebrow eyebrow--dark">Langkah 1 dari 4</p>
          <h2 class="card__title card__title--lg">Konfirmasi Pembayaran</h2>
          <hr class="card__divider">
          <div class="kv">${raw(UI.kvRows(rows))}</div>
          <div class="total-box" style="margin-top:18px"><span class="total-box__label">Total Pembayaran</span>
            <span class="total-box__value">${Utils.rupiah(c.total)}</span></div>
          ${c.txnId ? raw(html`<div class="alert alert--info" style="margin-top:16px">${Icons.raw('info')}
            <span>Anda mengulang transaksi <span class="mono">${c.txnId}</span> yang sebelumnya gagal. ID transaksi tetap sama.</span></div>`) : ''}
          <button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-pay-confirm>
            Konfirmasi &amp; Pilih Metode ${Icons.raw('arrow-right')}</button>
          <button type="button" class="btn btn--ghost btn--block" style="margin-top:8px" data-pay-cancel>Batalkan Pembayaran</button>
        </section>
        <p class="text-center text-3" style="font-size:12px">Simulasi UAS — tidak ada dana sungguhan yang ditarik.</p>`,
      mount(root) {
        const onClick = async (e) => {
          if (e.target.closest('[data-pay-confirm]')) {
            const check = checkRef(c, c.txnId);
            if (!check.ok) {
              UI.toast(check.message, 'error');
              Store.clearCheckout();
              Router.navigate(check.openTxn ? `#/status/${check.openTxn.id}` : (c.returnTo || '#/'));
              return;
            }
            Router.navigate(`#/bayar/metode?m=${c.method?.tab || 'va'}`);
          }
          if (e.target.closest('[data-pay-cancel]')) {
            const ok = await UI.confirm({ title: 'Batalkan pembayaran?', desc: 'Pembayaran belum diproses dan tidak akan tercatat di riwayat.', confirmText: 'Ya, Batalkan' });
            if (!ok) return;
            Store.clearCheckout();
            UI.toast('Pembayaran dibatalkan.');
            Router.navigate(c.returnTo || '#/');
          }
        };
        root.addEventListener('click', onClick);
        return () => root.removeEventListener('click', onClick);
      },
    };
  }

  /* ---------------------------------------------------------
     Langkah 2 — Metode
     --------------------------------------------------------- */
  function vaPanel(c) {
    const info = methodInfo(c, 'va');
    const expires = new Date(new Date(c.createdAt).getTime() + Data.VA_DURATION_HOURS * 3600 * 1000);
    return html`<section class="card">
      <div class="card__head" style="align-items:flex-end">
        <div><p class="eyebrow eyebrow--dark">Transfer Bank Otomatis</p>
          <h2 class="card__title card__title--lg">Pembayaran Virtual Account</h2></div>
        <span class="total-line__value">${Utils.rupiah(c.total)}</span>
      </div>
      <hr class="card__divider">
      <p class="field__label">Pilih Bank Tujuan</p>
      <div class="bank-grid" role="radiogroup" aria-label="Bank tujuan">
        ${Data.BANKS.map((b) => {
          const active = b.id === c.method.bank;
          return html`<button type="button" class="tile${active ? ' is-selected' : ''}" role="radio" aria-checked="${active}" data-bank="${b.id}">
            <span class="tile__title" style="font-size:18px">${b.name}</span><span class="tile__sub">Dicek otomatis</span></button>`;
        })}
      </div>
      <div class="copy-box" style="margin-top:16px">
        <div style="min-width:0"><div class="copy-box__label">${info.label}</div>
          <div class="copy-box__value" id="va-number">${info.code}</div></div>
        <button type="button" class="btn btn--outline btn--sm" data-copy="${info.code}" aria-label="Salin nomor Virtual Account">${Icons.raw('copy')} Salin</button>
      </div>
      <p class="text-2" style="font-size:13px;margin-top:8px">Berlaku hingga ${Utils.dateTime(expires)} • Nomor VA simulasi</p>
      <p class="field__label" style="margin-top:18px">Instruksi Pembayaran</p>
      <ol class="instructions">
        <li>Buka aplikasi mobile banking atau ATM ${info.bank} yang dipilih.</li>
        <li>Pilih menu <strong>Transfer &gt; Virtual Account Billing</strong>.</li>
        <li>Masukkan nomor Virtual Account di atas dan pastikan nominal sesuai (${Utils.rupiah(c.total)}).</li>
        <li>Konfirmasi pembayaran dengan PIN Anda. Status akan terverifikasi otomatis.</li>
      </ol>
      <button type="button" class="btn btn--primary btn--block" style="margin-top:20px" data-pay-submit="va">
        Saya Sudah Transfer ${Icons.raw('arrow-right')}</button>
    </section>`;
  }

  function qrisPanel(c, remaining) {
    const expired = remaining <= 0;
    const until = new Date(c.method.qrisExpiresAt);
    return html`<section class="card text-center">
      <p class="eyebrow eyebrow--dark">Scan dari E-Wallet atau Mobile Banking</p>
      <h2 class="card__title card__title--lg">QRIS DelPay</h2>
      <div class="timer-box" style="margin-top:16px;text-align:left">
        <span class="text-2">Batas Waktu</span>
        <span class="timer-box__value${expired ? ' is-expired' : ''}" id="qris-timer" aria-live="off">${Utils.countdown(remaining)}</span>
      </div>
      <div class="qr-frame${expired ? ' is-expired' : ''}" style="margin-top:18px">
        ${raw(UI.qrSvg(c.draftId + c.total))}
        ${expired ? raw('<span class="qr-frame__expired">Kedaluwarsa</span>') : ''}
      </div>
      <span class="qr-sim-label">${Icons.raw('info', { size: 14 })} SIMULASI — bukan QRIS pembayaran sungguhan</span>
      <p class="text-2" style="margin-top:14px">Nominal Pembayaran</p>
      <p style="font-size:30px;font-weight:700;color:var(--c-dark);line-height:1.2">${Utils.rupiah(c.total)}</p>
      <div class="alert alert--info" style="margin-top:16px;text-align:left">${Icons.raw('info')}
        <span>Kode QR berlaku selama <strong>5 menit</strong> (hingga ${Utils.time(until)} WIB). Mendukung GoPay, OVO, DANA, ShopeePay, dan seluruh aplikasi mobile banking berlogo QRIS.</span></div>
      <button type="button" class="btn btn--primary btn--block" style="margin-top:18px" data-pay-submit="qris" ${raw(expired ? 'disabled' : '')}>
        Cek Status Pembayaran ${Icons.raw('arrow-right')}</button>
      <button type="button" class="btn btn--danger-link" style="margin-top:6px" data-qris-expire>Simulasikan waktu habis</button>
    </section>`;
  }

  function tellerPanel(c) {
    const info = methodInfo(c, 'teller');
    return html`<section class="card">
      <div class="card__head" style="align-items:flex-end">
        <div><p class="eyebrow eyebrow--dark">Pembayaran Tunai di Gerai Mitra</p>
          <h2 class="card__title card__title--lg">Kode Bayar Teller / Kasir</h2></div>
        <span class="total-line__value">${Utils.rupiah(c.total)}</span>
      </div>
      <hr class="card__divider">
      <div class="copy-box">
        <div style="min-width:0"><div class="copy-box__label">Kode Pembayaran DelPay</div>
          <div class="copy-box__value">${info.code}</div></div>
        <button type="button" class="btn btn--outline btn--sm" data-copy="${info.code}" aria-label="Salin kode pembayaran">${Icons.raw('copy')} Salin</button>
      </div>
      <div class="kv-box" style="margin-top:14px;display:flex;gap:14px">
        <span class="icon-circle">${Icons.raw('store')}</span>
        <div>
          <div class="fw-600" style="font-size:16px">Loket Resmi DelPay &amp; Mitra Gerai</div>
          <p class="text-2" style="font-size:14px;margin-top:4px">Kantor Layanan DelPay Pusat (simulasi) — Jl. Jend. Sudirman Kav. 52, Jakarta Selatan, atau gerai Indomaret, Alfamart, dan Kantor Pos terdekat.</p>
          <p class="text-dark fw-600" style="font-size:13px;margin-top:4px">Buka setiap hari • 07:00 – 22:00 WIB</p>
        </div>
      </div>
      <p class="field__label" style="margin-top:18px">Instruksi Pembayaran</p>
      <ol class="instructions">
        <li>Datangi loket teller atau kasir mitra resmi DelPay terdekat.</li>
        <li>Sampaikan ingin melakukan pembayaran tagihan DelPay dan tunjukkan kode <strong class="mono">${info.code}</strong>.</li>
        <li>Lakukan pembayaran tunai sesuai nominal (${Utils.rupiah(c.total)}) dan simpan struk fisik dari kasir.</li>
      </ol>
      <button type="button" class="btn btn--primary btn--block" style="margin-top:20px" data-pay-submit="teller">
        Cek Status Pembayaran ${Icons.raw('arrow-right')}</button>
    </section>`;
  }

  function orderSummary(c) {
    return html`<aside class="card">
      <h3 class="card__title" style="font-size:16px">Ringkasan Pesanan</h3>
      <div class="kv" style="margin-top:12px">${raw(UI.kvRows([
        { label: 'Layanan', value: c.serviceName },
        { label: c.customerLabel, value: c.customerNumber, mono: true },
        { label: c.nameLabel || 'Nama Pelanggan', value: c.customerName },
        ...amountRows(c),
        { label: 'Total', value: Utils.rupiah(c.total), tone: 'green' },
      ]))}</div>
    </aside>`;
  }

  function methodPage({ query }) {
    const c = Store.getCheckout();
    if (!c) return noCheckoutPage();
    const tab = ['va', 'qris', 'teller'].includes(query.m) ? query.m : 'va';
    if (c.method.tab !== tab) Store.patchCheckout({ method: { ...c.method, tab } });

    return {
      header: { type: 'sub', title: METHOD_TITLES[tab], back: '#/bayar' },
      nav: null,
      hideNav: true,
      html: html`
        <div class="narrow-block stack">
          ${raw(steps(2))}
          <div class="segmented" role="tablist" aria-label="Metode pembayaran">
            ${['va', 'qris', 'teller'].map((m) => html`<button type="button" class="segmented__btn${m === tab ? ' is-active' : ''}" role="tab"
              aria-selected="${m === tab}" data-method="${m}">${{ va: 'Virtual Account', qris: 'QRIS', teller: 'Teller / Kasir' }[m]}</button>`)}
          </div>
          <div data-slot="method"></div>
          <div class="desktop-only">${raw(orderSummary(c))}</div>
        </div>`,
      mount(root) {
        const slot = root.querySelector('[data-slot="method"]');
        let timer = null;
        let submitting = false;

        const current = () => Store.getCheckout();

        function remainingSec() {
          const exp = current()?.method?.qrisExpiresAt;
          return exp ? Math.ceil((new Date(exp) - Date.now()) / 1000) : Data.QRIS_DURATION_SEC;
        }

        function expireQris(reasonNote) {
          clearInterval(timer);
          const co = current();
          if (!co) return;
          const txn = Store.createTransactionFromCheckout(co, methodInfo(co, 'qris'), 'failed', {
            failReason: 'Waktu pembayaran habis',
            failNote: reasonNote || 'Kode QRIS kedaluwarsa sebelum pembayaran diterima. Tidak ada dana yang terpotong.',
          });
          Store.clearCheckout();
          UI.toast('Waktu pembayaran QRIS habis.', 'error');
          Router.navigate(`#/status/${txn.id}`, { replace: true });
        }

        function render() {
          const co = current();
          if (!co) return;
          if (tab === 'va') slot.innerHTML = vaPanel(co);
          if (tab === 'teller') slot.innerHTML = tellerPanel(co);
          if (tab === 'qris') {
            // QR dibuat saat tab QRIS pertama kali dibuka; batas waktu disimpan agar tetap berlaku setelah refresh
            if (!co.method.qrisExpiresAt) {
              Store.patchCheckout({ method: { ...co.method, qrisExpiresAt: new Date(Date.now() + Data.QRIS_DURATION_SEC * 1000).toISOString() } });
            }
            const left = remainingSec();
            slot.innerHTML = qrisPanel(current(), left);
            if (left <= 0) { expireQris(); return; }
            timer = setInterval(() => {
              const sec = remainingSec();
              const el = root.querySelector('#qris-timer');
              if (el) el.textContent = Utils.countdown(sec);
              if (sec <= 0) expireQris();
            }, 1000);
          }
        }

        async function submit(type, btn) {
          if (submitting) return;
          const co = current();
          if (!co) { Router.navigate('#/bayar'); return; }
          const check = checkRef(co, co.txnId);
          if (!check.ok) {
            UI.toast(check.message, 'error');
            Store.clearCheckout();
            Router.navigate(check.openTxn ? `#/status/${check.openTxn.id}` : '#/');
            return;
          }
          if (type === 'qris' && remainingSec() <= 0) { expireQris(); return; }
          submitting = true;
          clearInterval(timer);
          UI.setLoading(btn, true, 'Memproses...');
          await Utils.delay(700);
          const txn = Store.createTransactionFromCheckout(co, methodInfo(co, type), 'processing', {
            processingNote: type === 'teller'
              ? 'Pembayaran sedang menunggu konfirmasi dari loket mitra. Anda dapat memantau status secara berkala.'
              : 'Sistem sedang mengonfirmasi pembayaran Anda ke penyedia layanan.',
          });
          Store.clearCheckout();
          Router.navigate(`#/status/${txn.id}`, { replace: true });
        }

        async function onClick(e) {
          const t = e.target;
          const methodBtn = t.closest('[data-method]');
          if (methodBtn && methodBtn.dataset.method !== tab) {
            Router.navigate(`#/bayar/metode?m=${methodBtn.dataset.method}`, { replace: true });
            return;
          }
          const bankBtn = t.closest('[data-bank]');
          if (bankBtn) {
            const co = current();
            Store.patchCheckout({ method: { ...co.method, bank: bankBtn.dataset.bank } });
            render();
            return;
          }
          const copyBtn = t.closest('[data-copy]');
          if (copyBtn) {
            const ok = await Utils.copyText(copyBtn.dataset.copy);
            UI.toast(ok ? 'Berhasil disalin ke clipboard.' : 'Gagal menyalin. Salin secara manual.', ok ? 'success' : 'error');
            return;
          }
          if (t.closest('[data-qris-expire]')) {
            const ok = await UI.confirm({ title: 'Simulasikan QRIS kedaluwarsa?', desc: 'Transaksi akan dicatat sebagai GAGAL karena waktu pembayaran habis.', confirmText: 'Ya, Simulasikan' });
            if (ok) expireQris();
            return;
          }
          const submitBtn = t.closest('[data-pay-submit]');
          if (submitBtn) submit(submitBtn.dataset.paySubmit, submitBtn);
        }

        render();
        root.addEventListener('click', onClick);
        return () => {
          clearInterval(timer);
          root.removeEventListener('click', onClick);
        };
      },
    };
  }

  /* ---------------------------------------------------------
     Langkah 3 — Status
     --------------------------------------------------------- */
  function statusPage({ params }) {
    const txn = Store.getTransaction(params.id);
    if (!txn) {
      return {
        header: { type: 'sub', title: 'Status Pembayaran', back: '#/riwayat', icon: 'x' },
        nav: null, hideNav: true, narrow: true,
        html: UI.statePanel({
          icon: 'search-x', tone: 'icon-circle--muted', title: 'Transaksi Tidak Ditemukan',
          desc: 'ID transaksi tidak tersedia. Data mungkin telah direset.',
          actionsHtml: '<a href="#/riwayat" class="btn btn--primary btn--block">Lihat Riwayat Transaksi</a>',
        }),
      };
    }

    const box = (rows) => html`<div class="kv-box"><div class="kv">${raw(UI.kvRows(rows))}</div></div>`;
    const methodCode = txn.method?.code ? { label: txn.method.type === 'va' ? 'Nomor VA' : 'Kode Bayar', value: txn.method.code, mono: true, small: true } : null;
    let panel;

    if (txn.status === 'processing') {
      panel = UI.statePanel({
        icon: 'loader', tone: 'icon-circle--warning status-spin',
        badgeHtml: UI.badge('processing', 'Sedang Diproses'),
        title: 'Pembayaran Sedang Diverifikasi',
        desc: 'Sistem kami sedang mengonfirmasi pembayaran Anda ke penyedia layanan. Proses ini umumnya berlangsung kurang dari 1 menit.',
        bodyHtml: box([
          { label: 'ID Transaksi', value: txn.id, mono: true },
          { label: 'Waktu Transaksi', value: Utils.dateTime(Store.transactionTime(txn)), small: true },
          { label: 'Layanan', value: txn.serviceName },
          { label: 'Metode', value: txn.method.label },
          methodCode,
          { label: 'Total Pembayaran', value: Utils.rupiah(txn.total), tone: 'green' },
        ]),
        actionsHtml: html`<button type="button" class="btn btn--primary btn--block" data-status-refresh>${Icons.raw('rotate-cw')} Perbarui Status</button>
          <a href="#/" class="btn btn--outline btn--block">Kembali ke Beranda</a>
          <button type="button" class="btn btn--danger-link" data-status-fail>Simulasikan pembayaran gagal</button>`,
      });
    } else if (txn.status === 'success') {
      panel = UI.statePanel({
        icon: 'check-solid',
        badgeHtml: UI.badge('success'),
        title: 'Pembayaran Berhasil Diterima',
        desc: 'Transaksi Anda telah selesai dan tagihan langsung tercatat lunas pada sistem penyedia layanan.',
        bodyHtml: box([
          { label: 'ID Transaksi', value: txn.id, mono: true },
          { label: 'Waktu Transaksi', value: Utils.dateTime(Store.transactionTime(txn)), small: true },
          { label: 'Layanan', value: txn.serviceName },
          { label: 'Total Pembayaran', value: Utils.rupiah(txn.total), tone: 'green' },
        ]),
        actionsHtml: html`<a href="#/bukti/${txn.id}" class="btn btn--primary btn--block">${Icons.raw('receipt')} Lihat Bukti Pembayaran</a>
          <a href="#/" class="btn btn--outline btn--block">Kembali ke Beranda</a>`,
      });
    } else {
      panel = UI.statePanel({
        icon: 'x-solid', tone: 'icon-circle--danger',
        badgeHtml: UI.badge('failed'),
        title: 'Pembayaran Tidak Dapat Diproses',
        desc: txn.failNote ? Utils.escape(txn.failNote) : 'Batas waktu pembayaran telah berakhir atau koneksi ke penyedia layanan terputus. Tidak ada dana yang terpotong.',
        bodyHtml: box([
          { label: 'ID Transaksi', value: txn.id, mono: true },
          { label: 'Waktu Transaksi', value: Utils.dateTime(Store.transactionTime(txn)), small: true },
          { label: 'Layanan', value: txn.serviceName },
          { label: 'Alasan', value: txn.failReason || 'Waktu pembayaran habis', tone: 'danger', small: true },
          { label: 'Nominal', value: Utils.rupiah(txn.total) },
        ]),
        actionsHtml: html`<button type="button" class="btn btn--primary btn--block" data-status-retry>${Icons.raw('rotate-ccw')} Coba Lagi</button>
          <a href="#/" class="btn btn--outline btn--block">Kembali ke Beranda</a>`,
      });
    }

    return {
      header: { type: 'sub', title: 'Status Pembayaran', back: '#/', icon: 'x' },
      nav: null,
      hideNav: true,
      narrow: true,
      html: html`<div class="narrow-block stack">${raw(steps(3))}${raw(panel)}</div>`,
      mount(root) {
        let busy = false;
        const onClick = async (e) => {
          const refreshBtn = e.target.closest('[data-status-refresh]');
          if (refreshBtn && !busy) {
            busy = true;
            UI.setLoading(refreshBtn, true, 'Memeriksa status...');
            await Utils.delay(VERIFY_DELAY);
            if (!root.isConnected) return;
            const fresh = Store.getTransaction(txn.id);
            if (fresh.status === 'processing') {
              // Simulasi: penyedia layanan mengonfirmasi pembayaran
              Store.setTransactionStatus(txn.id, 'success');
              UI.toast('Pembayaran berhasil dikonfirmasi.', 'success');
            }
            Router.refresh();
            return;
          }
          if (e.target.closest('[data-status-fail]')) {
            const ok = await UI.confirm({ title: 'Simulasikan pembayaran gagal?', desc: 'Status transaksi akan diubah menjadi GAGAL (koneksi ke penyedia layanan terputus).', confirmText: 'Ya, Gagalkan' });
            if (!ok) return;
            const changed = Store.setTransactionStatus(txn.id, 'failed', {
              failReason: 'Koneksi penyedia terputus',
              failNote: 'Koneksi ke penyedia layanan terputus sebelum pembayaran terverifikasi. Tidak ada dana yang terpotong.',
            });
            // Ditolak bila status sudah berubah (mis. dikonfirmasi dari tab lain)
            UI.toast(changed ? 'Status transaksi diubah menjadi gagal.' : 'Status transaksi sudah berubah dan tidak dapat digagalkan.', 'error');
            Router.refresh();
            return;
          }
          if (e.target.closest('[data-status-retry]')) retry(txn.id);
        };
        root.addEventListener('click', onClick);
        return () => root.removeEventListener('click', onClick);
      },
    };
  }

  Router.add('/bayar', confirmPage);
  Router.add('/bayar/metode', methodPage);
  Router.add('/status/:id', statusPage);

  return { start, retry, checkRef, steps };
})();
