(function (global) {
  const ns = global.KeuanganKu;
  const { CATEGORIES, CATEGORY_MAP, WISHLIST_ICONS, WISHLIST_ICON_MAP } = ns.constants;
  const {
    formatRupiah,
    parseRupiahInput,
    formatDigitsInput,
    toLocalISODate,
    formatDateID,
    escapeHTML
  } = ns.format;
  const {
    getAllExpenses,
    addExpense,
    updateExpense,
    deleteExpense,
    getAllWishlists,
    addWishlist,
    updateWishlist,
    deleteWishlist,
    getDepositsByWishlist,
    addWishlistDeposit,
    deleteWishlistDeposit,
    exportAllData,
    importAllData
  } = ns.db;
  const {
    summarizeTotals,
    filterExpensesByPeriod,
    computeImpulsiveBreakdown,
    computeCategoryBreakdown,
    computeWishlistProgress
  } = ns.analytics;
  const { renderImpulsiveDonutSVG } = ns.charts;

  const state = {
    expenses: [],
    wishlists: [],
    activeView: 'dashboard',
    dashboardPeriod: 'monthly',
    expenseTypeFilter: 'all',
    expenseCatFilter: 'all',
    selectedImpulsive: null,
    selectedCategory: 'Makan',
    selectedWishIcon: 'gadget',
    selectedWishPhoto: null,
    activeDepositWishlistId: null,
    deferredInstallPrompt: null
  };

  const els = {};

  function cacheElements() {
    els.headerStatus = document.getElementById('header-status');
    els.btnInstallBanner = document.getElementById('btn-install-banner');
    els.btnSettingsInstall = document.getElementById('btn-settings-install');
    els.sumDaily = document.getElementById('sum-daily');
    els.sumWeekly = document.getElementById('sum-weekly');
    els.sumMonthly = document.getElementById('sum-monthly');
    els.currentMonthLabel = document.getElementById('current-month-label');
    els.impulsiveInsight = document.getElementById('impulsive-insight');
    els.impulsiveChart = document.getElementById('impulsive-chart-container');
    els.ratioNeed = document.getElementById('ratio-need');
    els.ratioImpulse = document.getElementById('ratio-impulse');
    els.categoryList = document.getElementById('category-breakdown-list');
    els.dashboardWishPreview = document.getElementById('dashboard-wishlist-preview');

    els.expenseCountPill = document.getElementById('expense-count-pill');
    els.expenseList = document.getElementById('expense-list');

    els.wishlistSummaryStrip = document.getElementById('wishlist-summary-strip');
    els.wishlistList = document.getElementById('wishlist-list');

    els.modalExpense = document.getElementById('modal-expense');
    els.expenseModalTitle = document.getElementById('expense-modal-title');
    els.formExpense = document.getElementById('form-expense');
    els.expId = document.getElementById('exp-id');
    els.expAmount = document.getElementById('exp-amount');
    els.expDate = document.getElementById('exp-date');
    els.expNote = document.getElementById('exp-note');
    els.choiceNonImpulsive = document.getElementById('choice-non-impulsive');
    els.choiceImpulsive = document.getElementById('choice-impulsive');
    els.impulseHint = document.getElementById('impulse-hint');
    els.expCategoryPicker = document.getElementById('exp-category-picker');
    els.btnSaveExpense = document.getElementById('btn-save-expense');

    els.modalWishlist = document.getElementById('modal-wishlist');
    els.wishlistModalTitle = document.getElementById('wishlist-modal-title');
    els.formWishlist = document.getElementById('form-wishlist');
    els.wishId = document.getElementById('wish-id');
    els.wishName = document.getElementById('wish-name');
    els.wishTarget = document.getElementById('wish-target');
    els.wishPhotoInput = document.getElementById('wish-photo-input');
    els.wishPhotoPreviewWrap = document.getElementById('wish-photo-preview-wrap');
    els.wishPhotoPreview = document.getElementById('wish-photo-preview');
    els.btnRemoveWishPhoto = document.getElementById('btn-remove-wish-photo');
    els.wishIconPicker = document.getElementById('wish-icon-picker');

    els.modalDeposit = document.getElementById('modal-deposit');
    els.depositWishlistHeader = document.getElementById('deposit-wishlist-header');
    els.formDeposit = document.getElementById('form-deposit');
    els.depWishlistId = document.getElementById('dep-wishlist-id');
    els.depAmount = document.getElementById('dep-amount');
    els.depNote = document.getElementById('dep-note');
    els.btnDepFillRemaining = document.getElementById('btn-dep-fill-remaining');
    els.depositHistoryList = document.getElementById('deposit-history-list');

    els.modalSettings = document.getElementById('modal-settings');
    els.toast = document.getElementById('toast');
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 2600);
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${viewName}`).classList.add('active');
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
  }

  function updateNetworkStatus() {
    const online = navigator.onLine;
    els.headerStatus.textContent = online
      ? 'Offline-First • Tersimpan di HP'
      : 'Mode Offline • Data Tetap Aman';
  }

  function bindCurrencyInput(inputEl, onChange) {
    inputEl.addEventListener('input', () => {
      inputEl.value = formatDigitsInput(inputEl.value);
      if (onChange) onChange();
    });
  }

  function renderCategoryPicker() {
    els.expCategoryPicker.innerHTML = CATEGORIES.map(
      (cat) => `
        <button type="button" class="cat-pick-btn ${state.selectedCategory === cat.id ? 'active' : ''}" data-cat="${cat.id}">
          <span style="color:${cat.color};display:inline-flex">${cat.icon}</span>
          <span>${cat.label}</span>
        </button>
      `
    ).join('');
  }

  function renderWishlistIconPicker() {
    els.wishIconPicker.innerHTML = WISHLIST_ICONS.map(
      (item) => `
        <button type="button" class="icon-pick-btn ${state.selectedWishIcon === item.id ? 'active' : ''}" data-icon="${item.id}">
          ${item.icon}
          <span>${item.label}</span>
        </button>
      `
    ).join('');
  }

  function updateExpenseFormState() {
    const amount = parseRupiahInput(els.expAmount.value);
    const hasImpulseChoice = state.selectedImpulsive !== null;

    els.choiceNonImpulsive.classList.toggle('selected-need', state.selectedImpulsive === false);
    els.choiceNonImpulsive.setAttribute('aria-pressed', String(state.selectedImpulsive === false));

    els.choiceImpulsive.classList.toggle('selected-impulse', state.selectedImpulsive === true);
    els.choiceImpulsive.setAttribute('aria-pressed', String(state.selectedImpulsive === true));

    if (!hasImpulseChoice) {
      els.impulseHint.textContent = 'Ketuk salah satu pilihan di atas sebelum menyimpan.';
      els.impulseHint.classList.remove('error');
    } else if (state.selectedImpulsive === true) {
      els.impulseHint.textContent = 'Ditandai sebagai Pembelian Impulsif.';
      els.impulseHint.classList.remove('error');
    } else {
      els.impulseHint.textContent = 'Ditandai sebagai Kebutuhan (Non-Impulsif).';
      els.impulseHint.classList.remove('error');
    }

    els.btnSaveExpense.disabled = !(amount > 0 && hasImpulseChoice);
  }

  function openAddExpenseModal(expense = null) {
    if (expense) {
      els.expenseModalTitle.textContent = 'Edit Pengeluaran';
      els.expId.value = expense.id;
      els.expAmount.value = formatDigitsInput(expense.amount);
      els.expDate.value = expense.date;
      els.expNote.value = expense.note || '';
      state.selectedCategory = expense.category || 'Makan';
      state.selectedImpulsive = Boolean(expense.isImpulsive);
    } else {
      els.expenseModalTitle.textContent = 'Catat Pengeluaran';
      els.expId.value = '';
      els.expAmount.value = '';
      els.expDate.value = toLocalISODate();
      els.expNote.value = '';
      state.selectedCategory = 'Makan';
      state.selectedImpulsive = null;
    }

    renderCategoryPicker();
    updateExpenseFormState();
    openModal(els.modalExpense);
  }

  function openWishlistModal(wish = null) {
    if (wish) {
      els.wishlistModalTitle.textContent = 'Edit Barang Impian';
      els.wishId.value = wish.id;
      els.wishName.value = wish.name;
      els.wishTarget.value = formatDigitsInput(wish.targetAmount);
      state.selectedWishIcon = wish.iconKey || 'star';
      state.selectedWishPhoto = wish.imageData || null;
    } else {
      els.wishlistModalTitle.textContent = 'Tambah Barang Impian';
      els.wishId.value = '';
      els.wishName.value = '';
      els.wishTarget.value = '';
      state.selectedWishIcon = 'gadget';
      state.selectedWishPhoto = null;
    }

    els.wishPhotoInput.value = '';
    syncWishPhotoPreview();
    renderWishlistIconPicker();
    openModal(els.modalWishlist);
  }

  function syncWishPhotoPreview() {
    if (state.selectedWishPhoto) {
      els.wishPhotoPreview.src = state.selectedWishPhoto;
      els.wishPhotoPreviewWrap.classList.remove('hidden');
    } else {
      els.wishPhotoPreview.removeAttribute('src');
      els.wishPhotoPreviewWrap.classList.add('hidden');
    }
  }

  async function compressImageToDataURL(file, maxSize = 520) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });

    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.78);
  }

  async function openDepositModal(wishlistId) {
    const wish = state.wishlists.find((w) => w.id === wishlistId);
    if (!wish) return;
    state.activeDepositWishlistId = wishlistId;
    els.depWishlistId.value = wishlistId;
    els.depAmount.value = '';
    els.depNote.value = '';

    const prog = computeWishlistProgress(wish);
    const iconObj = WISHLIST_ICON_MAP[wish.iconKey] || WISHLIST_ICON_MAP.star;

    els.depositWishlistHeader.innerHTML = `
      <div class="wishlist-card-top">
        <div class="wish-thumb">
          ${wish.imageData ? `<img src="${wish.imageData}" alt="${escapeHTML(wish.name)}" />` : iconObj.icon}
        </div>
        <div class="wish-meta">
          <h3 class="wish-name">${escapeHTML(wish.name)}</h3>
          <div class="wish-target-text">Terkumpul ${formatRupiah(prog.saved)} / ${formatRupiah(prog.target)}</div>
        </div>
      </div>
      <div class="wish-progress-block" style="margin-top:10px">
        <div class="wish-progress-track">
          <div class="wish-progress-fill ${prog.isCompleted ? 'completed' : ''}" style="width:${prog.percentage}%"></div>
        </div>
        <div class="wish-remaining-row">
          <span><strong>${prog.percentage}%</strong> tercapai</span>
          <span>${prog.isCompleted ? 'Target tercapai!' : `Kurang ${formatRupiah(prog.remaining)}`}</span>
        </div>
      </div>
    `;

    els.btnDepFillRemaining.classList.toggle('hidden', prog.remaining <= 0);
    els.btnDepFillRemaining.dataset.remaining = String(prog.remaining);

    const deposits = await getDepositsByWishlist(wishlistId);
    if (deposits.length === 0) {
      els.depositHistoryList.innerHTML = `<p class="empty-state-desc">Belum ada setoran untuk barang ini.</p>`;
    } else {
      els.depositHistoryList.innerHTML = deposits
        .map(
          (dep) => `
            <div class="deposit-row">
              <div>
                <strong>+${formatRupiah(dep.amount)}</strong>
                <div class="expense-note">${formatDateID(dep.date)}${dep.note ? ' &bull; ' + escapeHTML(dep.note) : ''}</div>
              </div>
              <button type="button" class="mini-action-btn delete" data-del-deposit="${dep.id}">Hapus</button>
            </div>
          `
        )
        .join('');
    }

    openModal(els.modalDeposit);
  }

  function renderDashboard() {
    const todayISO = toLocalISODate();
    const totals = summarizeTotals(state.expenses, todayISO);
    els.sumDaily.textContent = formatRupiah(totals.dailyTotal);
    els.sumWeekly.textContent = formatRupiah(totals.weeklyTotal);
    els.sumMonthly.textContent = formatRupiah(totals.monthlyTotal);

    const now = new Date();
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    els.currentMonthLabel.textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

    const periodExpenses = filterExpensesByPeriod(state.expenses, state.dashboardPeriod, todayISO);
    const breakdown = computeImpulsiveBreakdown(periodExpenses);

    if (breakdown.total === 0) {
      els.impulsiveInsight.textContent = 'Belum ada pengeluaran pada periode ini.';
    } else if (breakdown.impulsivePct >= 40) {
      els.impulsiveInsight.textContent = `Waspada: ${breakdown.impulsivePct}% uangmu keluar untuk pembelian impulsif.`;
    } else if (breakdown.impulsivePct === 0) {
      els.impulsiveInsight.textContent = 'Mantap! 100% pengeluaranmu tercatat sebagai kebutuhan.';
    } else {
      els.impulsiveInsight.textContent = `${breakdown.impulsivePct}% impulsif (${breakdown.impulsiveCount}x) vs ${breakdown.nonImpulsivePct}% kebutuhan.`;
    }

    els.impulsiveChart.innerHTML = renderImpulsiveDonutSVG(breakdown);
    els.ratioNeed.style.width = `${breakdown.nonImpulsivePct}%`;
    els.ratioImpulse.style.width = `${breakdown.impulsivePct}%`;

    const catBreakdown = computeCategoryBreakdown(periodExpenses);
    if (catBreakdown.length === 0) {
      els.categoryList.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada rincian kategori</p>
          <p class="empty-state-desc">Tekan tombol <strong>+ Catat</strong> untuk mulai mencatat pengeluaran.</p>
        </div>
      `;
    } else {
      els.categoryList.innerHTML = catBreakdown
        .map(
          (item) => `
            <div class="cat-stat-row">
              <div class="cat-stat-top">
                <div class="cat-stat-left">
                  <span class="cat-badge-icon" style="background:${item.softBg};color:${item.color}">
                    ${item.icon}
                  </span>
                  <div>
                    <div class="cat-stat-name">${item.label}</div>
                    <div class="cat-stat-count">${item.count} transaksi</div>
                  </div>
                </div>
                <div class="cat-stat-right">
                  <div class="cat-stat-amount">${formatRupiah(item.total)}</div>
                  <div class="cat-stat-pct">${item.percentage}%</div>
                </div>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${item.percentage}%;background:${item.color}"></div>
              </div>
            </div>
          `
        )
        .join('');
    }

    if (state.wishlists.length === 0) {
      els.dashboardWishPreview.innerHTML = `
        <p class="empty-state-desc">Belum ada wishlist. Tambahkan barang impian di tab Wishlist.</p>
      `;
    } else {
      els.dashboardWishPreview.innerHTML = state.wishlists
        .slice(0, 2)
        .map((wish) => {
          const prog = computeWishlistProgress(wish);
          return `
            <div class="cat-stat-row" style="margin-bottom:10px">
              <div class="wish-progress-labels">
                <span>${escapeHTML(wish.name)}</span>
                <span class="wish-pct-badge">${prog.percentage}%</span>
              </div>
              <div class="wish-progress-track">
                <div class="wish-progress-fill ${prog.isCompleted ? 'completed' : ''}" style="width:${prog.percentage}%"></div>
              </div>
              <div class="wish-remaining-row">
                <span>Terkumpul ${formatRupiah(prog.saved)}</span>
                <span>${prog.isCompleted ? 'Tercapai!' : `Kurang ${formatRupiah(prog.remaining)}`}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  function renderExpenses() {
    const filtered = state.expenses.filter((exp) => {
      if (state.expenseTypeFilter === 'impulsive' && !exp.isImpulsive) return false;
      if (state.expenseTypeFilter === 'need' && exp.isImpulsive) return false;
      if (state.expenseCatFilter !== 'all' && exp.category !== state.expenseCatFilter) return false;
      return true;
    });

    els.expenseCountPill.textContent = `${filtered.length} catatan`;

    if (filtered.length === 0) {
      els.expenseList.innerHTML = `
        <div class="card empty-state">
          <p class="empty-state-title">Tidak ada transaksi ditemukan</p>
          <p class="empty-state-desc">Catat pengeluaran baru atau ubah filter di atas.</p>
        </div>
      `;
      return;
    }

    const todayISO = toLocalISODate();
    let lastDate = null;
    const htmlParts = [];

    for (const exp of filtered) {
      if (exp.date !== lastDate) {
        lastDate = exp.date;
        htmlParts.push(`<div class="date-group-header">${formatDateID(exp.date, todayISO)}</div>`);
      }
      const cat = CATEGORY_MAP[exp.category] || CATEGORY_MAP.Lainnya;
      htmlParts.push(`
        <article class="expense-item">
          <span class="cat-badge-icon" style="background:${cat.softBg};color:${cat.color}">
            ${cat.icon}
          </span>
          <div class="expense-info">
            <div class="expense-title-row">
              <span class="expense-cat">${cat.label}</span>
              <span class="tag-badge ${exp.isImpulsive ? 'tag-impulse' : 'tag-need'}">
                ${exp.isImpulsive ? 'Impulsif' : 'Kebutuhan'}
              </span>
            </div>
            <div class="expense-note">${exp.note ? escapeHTML(exp.note) : 'Tanpa catatan'}</div>
          </div>
          <div class="expense-right">
            <div class="expense-amount">${formatRupiah(exp.amount)}</div>
            <div class="expense-actions">
              <button type="button" class="mini-action-btn" data-edit-exp="${exp.id}">Edit</button>
              <button type="button" class="mini-action-btn delete" data-del-exp="${exp.id}">Hapus</button>
            </div>
          </div>
        </article>
      `);
    }

    els.expenseList.innerHTML = htmlParts.join('');
  }

  function renderWishlists() {
    if (state.wishlists.length === 0) {
      els.wishlistSummaryStrip.classList.add('hidden');
      els.wishlistList.innerHTML = `
        <div class="card empty-state">
          <p class="empty-state-title">Belum ada barang impian</p>
          <p class="empty-state-desc">Tambahkan barang yang ingin kamu beli dan pantau progres tabungannya di sini.</p>
        </div>
      `;
      return;
    }

    let totalSaved = 0;
    for (const w of state.wishlists) {
      totalSaved += Number(w.savedAmount) || 0;
    }
    els.wishlistSummaryStrip.classList.remove('hidden');
    els.wishlistSummaryStrip.innerHTML = `
      <span><strong>${state.wishlists.length}</strong> barang impian</span>
      <span>Total terkumpul: <strong>${formatRupiah(totalSaved)}</strong></span>
    `;

    els.wishlistList.innerHTML = state.wishlists
      .map((wish) => {
        const prog = computeWishlistProgress(wish);
        const iconObj = WISHLIST_ICON_MAP[wish.iconKey] || WISHLIST_ICON_MAP.star;
        return `
          <article class="wishlist-card">
            <div class="wishlist-card-top">
              <div class="wish-thumb">
                ${wish.imageData ? `<img src="${wish.imageData}" alt="${escapeHTML(wish.name)}" />` : iconObj.icon}
              </div>
              <div class="wish-meta">
                <h3 class="wish-name">${escapeHTML(wish.name)}</h3>
                <div class="wish-target-text">Target: ${formatRupiah(prog.target)}</div>
              </div>
              ${prog.isCompleted ? `<span class="wish-completed-pill">Tercapai!</span>` : ''}
            </div>

            <div class="wish-progress-block">
              <div class="wish-progress-labels">
                <span>Terkumpul ${formatRupiah(prog.saved)}</span>
                <span class="wish-pct-badge">${prog.percentage}%</span>
              </div>
              <div class="wish-progress-track">
                <div class="wish-progress-fill ${prog.isCompleted ? 'completed' : ''}" style="width:${prog.percentage}%"></div>
              </div>
              <div class="wish-remaining-row">
                <span>${prog.isCompleted ? 'Siap dibeli dengan tabunganmu!' : `Sisa dibutuhkan: <strong>${formatRupiah(prog.remaining)}</strong>`}</span>
              </div>
            </div>

            <div class="wish-card-actions">
              <button type="button" class="btn-deposit-main" data-open-deposit="${wish.id}">+ Setor Tabungan</button>
              <button type="button" class="btn-wish-secondary" data-edit-wish="${wish.id}">Edit</button>
              <button type="button" class="btn-wish-secondary" style="color:var(--danger)" data-del-wish="${wish.id}">Hapus</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderDashboard();
    renderExpenses();
    renderWishlists();
  }

  async function reloadData() {
    const [expenses, wishlists] = await Promise.all([
      getAllExpenses(),
      getAllWishlists()
    ]);
    state.expenses = expenses;
    state.wishlists = wishlists;
    renderAll();
  }

  function attachEvents() {
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      els.btnInstallBanner.classList.remove('hidden');
      els.btnSettingsInstall.classList.remove('hidden');
    });

    const triggerInstall = async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const result = await state.deferredInstallPrompt.userChoice;
      if (result.outcome === 'accepted') {
        showToast('Aplikasi berhasil diinstal!');
      }
      state.deferredInstallPrompt = null;
      els.btnInstallBanner.classList.add('hidden');
      els.btnSettingsInstall.classList.add('hidden');
    };

    els.btnInstallBanner.addEventListener('click', triggerInstall);
    els.btnSettingsInstall.addEventListener('click', triggerInstall);

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.getElementById('btn-goto-wishlist').addEventListener('click', () => switchView('wishlist'));

    document.getElementById('dashboard-period-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.dashboardPeriod = btn.dataset.period;
      document.querySelectorAll('#dashboard-period-tabs .seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderDashboard();
    });

    document.getElementById('expense-type-filter').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      state.expenseTypeFilter = btn.dataset.filter;
      document.querySelectorAll('#expense-type-filter .filter-chip').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderExpenses();
    });

    document.getElementById('expense-cat-filter').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-chip');
      if (!btn) return;
      state.expenseCatFilter = btn.dataset.cat;
      document.querySelectorAll('#expense-cat-filter .filter-chip').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderExpenses();
    });

    document.getElementById('fab-add-expense').addEventListener('click', () => openAddExpenseModal());
    document.getElementById('btn-add-wishlist').addEventListener('click', () => openWishlistModal());
    document.getElementById('btn-open-settings').addEventListener('click', () => openModal(els.modalSettings));

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(document.getElementById(btn.dataset.closeModal)));
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    bindCurrencyInput(els.expAmount, updateExpenseFormState);

    document.querySelectorAll('[data-add-amt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = parseRupiahInput(els.expAmount.value);
        const next = current + Number(btn.dataset.addAmt);
        els.expAmount.value = formatDigitsInput(next);
        updateExpenseFormState();
      });
    });

    [els.choiceNonImpulsive, els.choiceImpulsive].forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedImpulsive = btn.dataset.impulsive === 'true';
        updateExpenseFormState();
      });
    });

    els.expCategoryPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-pick-btn');
      if (!btn) return;
      state.selectedCategory = btn.dataset.cat;
      renderCategoryPicker();
    });

    els.formExpense.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = parseRupiahInput(els.expAmount.value);
      if (amount <= 0) {
        showToast('Masukkan nominal pengeluaran yang valid.');
        return;
      }
      if (state.selectedImpulsive === null) {
        els.impulseHint.textContent = 'Wajib pilih Kebutuhan atau Pembelian Impulsif terlebih dahulu!';
        els.impulseHint.classList.add('error');
        return;
      }

      const payload = {
        amount,
        category: state.selectedCategory,
        date: els.expDate.value || toLocalISODate(),
        note: els.expNote.value,
        isImpulsive: state.selectedImpulsive
      };

      const editId = els.expId.value ? Number(els.expId.value) : null;
      if (editId) {
        await updateExpense(editId, payload);
        showToast('Pengeluaran diperbarui.');
      } else {
        await addExpense(payload);
        showToast('Pengeluaran tercatat!');
      }

      closeModal(els.modalExpense);
      await reloadData();
    });

    els.expenseList.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-exp]');
      if (editBtn) {
        const exp = state.expenses.find((x) => x.id === Number(editBtn.dataset.editExp));
        if (exp) openAddExpenseModal(exp);
        return;
      }

      const delBtn = e.target.closest('[data-del-exp]');
      if (delBtn) {
        const id = Number(delBtn.dataset.delExp);
        if (confirm('Hapus catatan pengeluaran ini?')) {
          await deleteExpense(id);
          showToast('Pengeluaran dihapus.');
          await reloadData();
        }
      }
    });

    bindCurrencyInput(els.wishTarget);

    els.wishIconPicker.addEventListener('click', (e) => {
      const btn = e.target.closest('.icon-pick-btn');
      if (!btn) return;
      state.selectedWishIcon = btn.dataset.icon;
      renderWishlistIconPicker();
    });

    els.wishPhotoInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        state.selectedWishPhoto = await compressImageToDataURL(file);
        syncWishPhotoPreview();
      } catch {
        showToast('Gagal memproses foto.');
      }
    });

    els.btnRemoveWishPhoto.addEventListener('click', () => {
      state.selectedWishPhoto = null;
      els.wishPhotoInput.value = '';
      syncWishPhotoPreview();
    });

    els.formWishlist.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = els.wishName.value.trim();
      const targetAmount = parseRupiahInput(els.wishTarget.value);
      if (!name) {
        showToast('Isi nama barang impian.');
        return;
      }
      if (targetAmount <= 0) {
        showToast('Isi harga target yang valid.');
        return;
      }

      const editId = els.wishId.value ? Number(els.wishId.value) : null;
      const payload = {
        name,
        targetAmount,
        imageData: state.selectedWishPhoto,
        iconKey: state.selectedWishIcon
      };

      if (editId) {
        await updateWishlist(editId, payload);
        showToast('Wishlist diperbarui.');
      } else {
        await addWishlist(payload);
        showToast('Barang impian ditambahkan!');
      }

      closeModal(els.modalWishlist);
      await reloadData();
    });

    els.wishlistList.addEventListener('click', async (e) => {
      const depBtn = e.target.closest('[data-open-deposit]');
      if (depBtn) {
        await openDepositModal(Number(depBtn.dataset.openDeposit));
        return;
      }

      const editBtn = e.target.closest('[data-edit-wish]');
      if (editBtn) {
        const wish = state.wishlists.find((w) => w.id === Number(editBtn.dataset.editWish));
        if (wish) openWishlistModal(wish);
        return;
      }

      const delBtn = e.target.closest('[data-del-wish]');
      if (delBtn) {
        const id = Number(delBtn.dataset.delWish);
        if (confirm('Hapus barang wishlist ini beserta riwayat setorannya?')) {
          await deleteWishlist(id);
          showToast('Wishlist dihapus.');
          await reloadData();
        }
      }
    });

    bindCurrencyInput(els.depAmount);

    document.querySelectorAll('[data-dep-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = parseRupiahInput(els.depAmount.value);
        const next = current + Number(btn.dataset.depAdd);
        els.depAmount.value = formatDigitsInput(next);
      });
    });

    els.btnDepFillRemaining.addEventListener('click', () => {
      const remaining = Number(els.btnDepFillRemaining.dataset.remaining || 0);
      if (remaining > 0) {
        els.depAmount.value = formatDigitsInput(remaining);
      }
    });

    els.formDeposit.addEventListener('submit', async (e) => {
      e.preventDefault();
      const wishlistId = Number(els.depWishlistId.value);
      const amount = parseRupiahInput(els.depAmount.value);
      if (amount <= 0) {
        showToast('Masukkan nominal setoran.');
        return;
      }

      await addWishlistDeposit({
        wishlistId,
        amount,
        note: els.depNote.value,
        date: toLocalISODate()
      });

      showToast(`Tabungan +${formatRupiah(amount)} ditambahkan!`);
      await reloadData();
      await openDepositModal(wishlistId);
    });

    els.depositHistoryList.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-deposit]');
      if (!delBtn) return;
      const depositId = Number(delBtn.dataset.delDeposit);
      if (confirm('Hapus riwayat setoran ini?')) {
        await deleteWishlistDeposit(depositId);
        showToast('Setoran dihapus.');
        await reloadData();
        if (state.activeDepositWishlistId) {
          await openDepositModal(state.activeDepositWishlistId);
        }
      }
    });

    document.getElementById('btn-export-json').addEventListener('click', async () => {
      const data = await exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `keuanganku-backup-${toLocalISODate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup JSON berhasil diunduh.');
    });

    document.getElementById('input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const payload = JSON.parse(text);
        if (!confirm('Impor backup akan menggantikan data saat ini di HP. Lanjutkan?')) {
          e.target.value = '';
          return;
        }
        await importAllData(payload);
        await reloadData();
        closeModal(els.modalSettings);
        showToast('Data backup berhasil dipulihkan!');
      } catch (err) {
        showToast(err.message || 'File backup tidak valid.');
      } finally {
        e.target.value = '';
      }
    });
  }

  async function registerServiceWorker() {
    if (global.location.protocol === 'file:' || !('serviceWorker' in navigator)) return;
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
    } catch {
      // Ignore SW errors in unsupported contexts
    }
  }

  async function init() {
    cacheElements();
    updateNetworkStatus();
    attachEvents();
    renderAll();
    await reloadData();
    await registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
