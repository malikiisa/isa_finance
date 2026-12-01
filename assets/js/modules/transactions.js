/**
 * Modul Halaman & CRUD Transaksi
 */
function populateTxFilterOptions() {
    const walletSelect = document.getElementById('filter-wallet');
    const catSelect = document.getElementById('filter-category');

    if (walletSelect) {
        const curWallet = walletSelect.value;
        walletSelect.innerHTML = `<option value="">Semua Dompet</option>` +
            state.wallets.filter(w => w.active !== false).map(w => `<option value="${w.id}">${w.name}</option>`).join('');
        walletSelect.value = curWallet;
    }

    if (catSelect) {
        const curCat = catSelect.value;
        catSelect.innerHTML = `<option value="">Semua Kategori</option>` +
            state.categories.map(c => `<option value="${c.id}">${c.name} (${c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'})</option>`).join('');
        catSelect.value = curCat;
    }
}

function toggleTxCustomDate() {
    const period = document.getElementById('filter-period')?.value;
    const customDiv = document.getElementById('tx-custom-date-container');
    if (!customDiv) return;
    if (period === 'custom') {
        customDiv.classList.remove('hidden');
    } else {
        customDiv.classList.add('hidden');
    }
}

function getTxFilterDateRange() {
    const period = document.getElementById('filter-period')?.value || 'this_month';
    const now = new Date();

    if (period === 'all') return null;

    if (period === 'today') {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const todayStr = `${y}-${m}-${d}`;
        return { startStr: todayStr, endStr: todayStr };
    }

    if (period === '7days') {
        const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const yPast = past.getFullYear();
        const mPast = String(past.getMonth() + 1).padStart(2, '0');
        const dPast = String(past.getDate()).padStart(2, '0');
        const pastStr = `${yPast}-${mPast}-${dPast}`;

        const yNow = now.getFullYear();
        const mNow = String(now.getMonth() + 1).padStart(2, '0');
        const dNow = String(now.getDate()).padStart(2, '0');
        const nowStr = `${yNow}-${mNow}-${dNow}`;
        return { startStr: pastStr, endStr: nowStr };
    }

    if (period === 'this_month') {
        const y = now.getFullYear();
        const m = now.getMonth();
        const start = new Date(y, m, 1);
        const end = new Date(y, m + 1, 0);

        const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;
        const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
        return { startStr, endStr };
    }

    if (period === 'last_month') {
        const y = now.getFullYear();
        const m = now.getMonth();
        const start = new Date(y, m - 1, 1);
        const end = new Date(y, m, 0);

        const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;
        const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
        return { startStr, endStr };
    }

    if (period === 'this_year') {
        const y = now.getFullYear();
        return {
            startStr: `${y}-01-01`,
            endStr: `${y}-12-31`
        };
    }

    if (period === 'custom') {
        const startInput = document.getElementById('filter-start-date')?.value;
        const endInput = document.getElementById('filter-end-date')?.value;
        if (!startInput && !endInput) return null;
        return {
            startStr: startInput || '1970-01-01',
            endStr: endInput || '2099-12-31'
        };
    }

    return null;
}

function resetTxFilters() {
    const searchEl = document.getElementById('search-tx');
    if (searchEl) searchEl.value = '';

    const periodEl = document.getElementById('filter-period');
    if (periodEl) periodEl.value = 'this_month';

    const typeEl = document.getElementById('filter-type');
    if (typeEl) typeEl.value = '';

    const walletEl = document.getElementById('filter-wallet');
    if (walletEl) walletEl.value = '';

    const catEl = document.getElementById('filter-category');
    if (catEl) catEl.value = '';

    const startEl = document.getElementById('filter-start-date');
    if (startEl) startEl.value = '';

    const endEl = document.getElementById('filter-end-date');
    if (endEl) endEl.value = '';

    const customDiv = document.getElementById('tx-custom-date-container');
    if (customDiv) customDiv.classList.add('hidden');

    renderTransactions();
}

async function loadTransactions(forceRefresh = false) {
    if (!API_BASE_URL.includes("MASUKKAN_URL")) {
        const isStale = !cache.transactions || (Date.now() - cache.transactions >= CACHE_DURATION);
        if (state.transactions.length === 0 && (forceRefresh || isStale)) {
            document.getElementById('tx-list').innerHTML = renderTxSkeleton(5);
        }
        await loadTransactionsData(forceRefresh);
    }
    renderTransactions();
}

function renderTransactions() {
    const container = document.getElementById('tx-list');
    if (!container) return;

    populateTxFilterOptions();

    const search = (document.getElementById('search-tx')?.value || '').toLowerCase().trim();
    const typeFilter = document.getElementById('filter-type')?.value || '';
    const walletFilter = document.getElementById('filter-wallet')?.value || '';
    const catFilter = document.getElementById('filter-category')?.value || '';
    const dateRange = getTxFilterDateRange();

    let filtered = state.transactions.filter(tx => {
        // 1. Search (note, category, wallet name)
        if (search) {
            const matchNote = (tx.note || '').toLowerCase().includes(search);
            const matchCat = (tx.category || '').toLowerCase().includes(search);
            const matchWallet = (tx.walletName || '').toLowerCase().includes(search) ||
                (tx.fromWalletName || '').toLowerCase().includes(search) ||
                (tx.toWalletName || '').toLowerCase().includes(search);
            if (!matchNote && !matchCat && !matchWallet) return false;
        }

        // 2. Type filter
        if (typeFilter && tx.type !== typeFilter) return false;

        // 3. Wallet filter
        if (walletFilter) {
            const matchWallet = String(tx.walletId) === walletFilter ||
                String(tx.fromWallet) === walletFilter ||
                String(tx.toWallet) === walletFilter;
            if (!matchWallet) return false;
        }

        // 4. Category filter
        if (catFilter) {
            if (String(tx.categoryId) !== catFilter) return false;
        }

        // 5. Date Range
        if (dateRange && tx.date) {
            if (tx.date < dateRange.startStr || tx.date > dateRange.endStr) {
                return false;
            }
        }

        return true;
    }).sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));

    // Update Mini Summary Bar
    let sumIncome = 0;
    let sumExpense = 0;
    filtered.forEach(tx => {
        if (tx.type === 'income') sumIncome += (Number(tx.amount) || 0);
        if (tx.type === 'expense') sumExpense += (Number(tx.amount) || 0);
    });
    const net = sumIncome - sumExpense;

    const countEl = document.getElementById('tx-summary-count');
    if (countEl) countEl.textContent = `${filtered.length} Transaksi`;

    const incomeEl = document.getElementById('tx-summary-income');
    if (incomeEl) incomeEl.textContent = `+${formatIDR(sumIncome)}`;

    const expenseEl = document.getElementById('tx-summary-expense');
    if (expenseEl) expenseEl.textContent = `-${formatIDR(sumExpense)}`;

    const netEl = document.getElementById('tx-summary-net');
    if (netEl) {
        netEl.textContent = (net > 0 ? '+' : '') + formatIDR(net);
        if (net > 0) {
            netEl.className = 'font-heading font-semibold text-secondary';
        } else if (net < 0) {
            netEl.className = 'font-heading font-semibold text-error';
        } else {
            netEl.className = 'font-heading font-semibold text-on-surface dark:text-slate-100';
        }
    }

    if (filtered.length === 0) {
        container.innerHTML = `<div class="p-8 text-center text-sm text-on-surface-variant dark:text-slate-400 bg-surface-container-lowest dark:bg-slate-800 rounded-xl border border-outline/5 dark:border-slate-700">Tidak ada data transaksi yang sesuai dengan filter.</div>`;
        return;
    }

    container.innerHTML = filtered.map(tx => {
        const isIncome = tx.type === 'income';
        const isTransfer = tx.type === 'transfer';
        let color = isIncome ? 'text-secondary' : 'text-error';
        let icon = isIncome ? 'arrow_downward' : 'arrow_upward';
        let bgIcon = isIncome ? 'bg-secondary/10 text-secondary' : 'bg-error/10 text-error';

        if (isTransfer) {
            color = 'text-primary dark:text-slate-200';
            icon = 'sync_alt';
            bgIcon = 'bg-primary/10 text-primary dark:bg-slate-700 dark:text-slate-200';
        }

        const title = tx.note ? tx.note : (isTransfer ? 'Transfer Saldo' : tx.category);
        const subtitle = isTransfer
            ? `${formatDateTime(tx.date, tx.time)} &bull; ${tx.fromWalletName} &rarr; ${tx.toWalletName}`
            : `${formatDateTime(tx.date, tx.time)} &bull; ${tx.walletName || 'Dompet'} &bull; ${tx.category || '-'}`;

        const sign = isTransfer ? '' : (isIncome ? '+' : '-');

        return `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl bg-surface-container-lowest dark:bg-slate-800 hover:bg-surface-container-low dark:bg-slate-700 transition-colors group">
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${bgIcon}">
                    <span class="material-symbols-outlined text-lg">${icon}</span>
                </div>
                <div class="min-w-0">
                    <p class="font-medium text-sm line-clamp-1 text-on-surface dark:text-slate-100">${title}</p>
                    <p class="text-[11px] text-on-surface-variant dark:text-slate-400 truncate mt-0.5">${subtitle}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0 ml-2">
                <div class="text-right">
                    <p class="font-semibold text-sm font-heading tracking-wide ${color}">${sign}${formatIDR(tx.amount)}</p>
                </div>
                <div class="flex flex-col gap-1 md:flex-row md:opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onclick="editTransaction('${tx.id}')" class="p-1 text-on-surface-variant dark:text-slate-400 hover:text-secondary rounded"><span class="material-symbols-outlined text-[16px]">edit</span></button>
                    <button onclick="deleteTransaction('${tx.id}')" class="p-1 text-on-surface-variant dark:text-slate-400 hover:text-error rounded"><span class="material-symbols-outlined text-[16px]">delete</span></button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function updateCategoryOptions() {
    const type = document.querySelector('input[name="tx-type"]:checked').value;

    // Toggle UI fields based on type
    const toWalletContainer = document.getElementById('container-tx-to-wallet');
    const categoryContainer = document.getElementById('container-tx-category');
    const labelTxWallet = document.getElementById('label-tx-wallet');

    if (type === 'transfer') {
        toWalletContainer.classList.remove('hidden');
        categoryContainer.classList.add('hidden');
        if (labelTxWallet) labelTxWallet.textContent = 'Dompet Sumber';

        // Populate to-wallet if not populated
        const toWalletSelect = document.getElementById('tx-to-wallet');
        toWalletSelect.innerHTML = state.wallets.filter(w => w.active !== false).map(w => `<option value="${w.id}">${w.name}</option>`).join('');

        // Remove 'required' from category so HTML5 form validation doesn't block submission
        document.getElementById('tx-category').removeAttribute('required');
    } else {
        toWalletContainer.classList.add('hidden');
        categoryContainer.classList.remove('hidden');
        if (labelTxWallet) labelTxWallet.textContent = 'Dompet';
        document.getElementById('tx-category').setAttribute('required', 'true');

        // Update categories
        const catSelect = document.getElementById('tx-category');
        const filteredCats = state.categories.filter(c => c.type === type);

        catSelect.innerHTML = filteredCats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        if (filteredCats.length === 0) {
            catSelect.innerHTML = `<option value="">-- Tambah Kategori Dulu --</option>`;
        }
    }
}

function openTransactionModal(txId = null) {
    const modal = document.getElementById('modal-transaction');
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    // Populate Wallet Options
    const walletSelect = document.getElementById('tx-wallet');
    walletSelect.innerHTML = state.wallets.filter(w => w.active !== false).map(w => `<option value="${w.id}">${w.name}</option>`).join('');
    if (state.wallets.length === 0) {
        walletSelect.innerHTML = `<option value="">-- Tambah Dompet Dulu --</option>`;
    }

    const title = document.getElementById('tx-modal-title');
    const form = document.getElementById('form-transaction');
    form.reset();
    document.getElementById('tx-id').value = '';
    const txPrevReset = document.getElementById('tx-amount-preview');
    if (txPrevReset) txPrevReset.textContent = '';

    // Set default date to today and current time
    const now = new Date();
    const curHours = String(now.getHours()).padStart(2, '0');
    const curMinutes = String(now.getMinutes()).padStart(2, '0');
    const curTime = `${curHours}:${curMinutes}`;

    document.getElementById('tx-date').valueAsDate = now;
    const timeInput = document.getElementById('tx-time');
    if (timeInput) timeInput.value = curTime;

    if (txId) {
        title.textContent = 'Edit Transaksi';
        const tx = state.transactions.find(t => t.id == txId);
        if (tx) {
            document.getElementById('tx-id').value = tx.id;
            document.querySelector(`input[name="tx-type"][value="${tx.type}"]`).checked = true;
            document.getElementById('tx-amount').value = tx.amount ? formatThousandInput(tx.amount) : '';
            const txPrev = document.getElementById('tx-amount-preview');
            if (txPrev) txPrev.textContent = tx.amount ? `Rp ${formatThousandInput(tx.amount)}` : '';
            document.getElementById('tx-date').value = tx.date;
            if (timeInput) timeInput.value = tx.time || curTime;
            updateCategoryOptions();

            if (tx.type === 'transfer') {
                document.getElementById('tx-wallet').value = tx.fromWallet;
                document.getElementById('tx-to-wallet').value = tx.toWallet;
            } else {
                document.getElementById('tx-wallet').value = tx.walletId;
                document.getElementById('tx-category').value = tx.categoryId;
            }

            document.getElementById('tx-note').value = tx.note || '';
        }
    } else {
        title.textContent = 'Catat Transaksi';
        const lastWallet = localStorage.getItem('lastUsedWallet');
        if (lastWallet && state.wallets.some(w => w.id == lastWallet && w.active !== false)) {
            walletSelect.value = lastWallet;
        }
        updateCategoryOptions();
    }
}

async function saveTransaction() {
    const id = document.getElementById('tx-id').value;
    const type = document.querySelector('input[name="tx-type"]:checked').value;
    const rawAmount = document.getElementById('tx-amount').value.replace(/\D/g, '');
    const amount = rawAmount ? Number(rawAmount) : 0;
    const date = document.getElementById('tx-date').value;
    const time = document.getElementById('tx-time')?.value || '00:00';
    const walletId = document.getElementById('tx-wallet').value;
    const toWalletId = document.getElementById('tx-to-wallet').value;
    const categoryId = type === 'transfer' ? '' : document.getElementById('tx-category').value;
    const note = document.getElementById('tx-note').value;

    if (!amount || !date || !walletId || (type !== 'transfer' && !categoryId) || (type === 'transfer' && !toWalletId)) {
        showToast('Mohon lengkapi semua field wajib.', 'error');
        return;
    }

    if (type === 'transfer' && walletId === toWalletId) {
        showToast('Dompet sumber dan tujuan tidak boleh sama.', 'error');
        return;
    }

    const fullDateTime = `${date}T${time}:00`;

    const data = {
        type,
        amount: Number(amount),
        dateTime: fullDateTime,
        category: categoryId,
        note
    };

    if (type === 'income') {
        data.toWallet = walletId;
    } else if (type === 'expense') {
        data.fromWallet = walletId;
    } else if (type === 'transfer') {
        data.fromWallet = walletId;
        data.toWallet = toWalletId;
    }

    // For local dummy mode
    const localData = {
        type, amount: Number(amount), date, time, dateTime: fullDateTime, walletId, categoryId, note,
        fromWallet: type === 'transfer' ? walletId : '',
        toWallet: type === 'transfer' ? toWalletId : '',
        walletName: state.wallets.find(w => w.id == walletId)?.name,
        fromWalletName: state.wallets.find(w => w.id == walletId)?.name,
        toWalletName: state.wallets.find(w => w.id == toWalletId)?.name,
        category: type === 'transfer' ? 'Transfer' : state.categories.find(c => c.id == categoryId)?.name
    };

    const action = id ? 'updateTransaction' : 'addTransaction';
    const payload = { action, data };
    if (id) payload.id = id;

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        // Dummy save
        if (id) {
            const idx = state.transactions.findIndex(t => t.id == id);
            if (idx >= 0) {
                applyTxWalletEffect(state.transactions[idx], -1);
                state.transactions[idx] = { id, ...localData };
            }
        } else {
            state.transactions.unshift({ id: Date.now().toString(), ...localData });
        }
        applyTxWalletEffect(localData, 1);

        localStorage.setItem('lastUsedWallet', walletId);
        showToast('Berhasil disimpan (Mode Preview Lokal)', 'success');
        closeModals();

        // Simulasikan ulang metrics
        const dummyBal = state.wallets.reduce((acc, w) => acc + w.balance, 0);
        state.dashboardMetrics.totalBalance = dummyBal;
        document.getElementById('metric-balance').textContent = formatSensitiveIDR(dummyBal);

        loadDashboard();
        renderTransactions();
        return;
    }

    const res = await apiPost(payload);
    if (res && res.success) {
        localStorage.setItem('lastUsedWallet', walletId);
        cache.dashboard = {}; // Invalidasi cache dashboard
        closeModals();

        // Optimistic update local state
        if (id) {
            const idx = state.transactions.findIndex(t => t.id == id);
            if (idx >= 0) {
                applyTxWalletEffect(state.transactions[idx], -1);
                state.transactions[idx] = { ...state.transactions[idx], ...localData };
            }
        } else {
            const newId = res.data && res.data.id ? res.data.id : Date.now().toString();
            state.transactions.unshift({ id: newId, ...localData });
        }
        applyTxWalletEffect(localData, 1);

        renderTransactions();
        renderDashboardWallets();

        // Fetch background
        loadTransactions(true);
        loadDashboard(true);
    }
}

/**
 * Terapkan (multiplier = 1) atau batalkan (multiplier = -1) efek transaksi ke saldo dompet lokal
 */
function applyTxWalletEffect(tx, multiplier = 1) {
    if (!tx) return;
    const amt = Number(tx.amount) || 0;
    if (!amt) return;

    const adjustWallet = (wId, delta) => {
        if (!wId) return;
        const w = state.wallets.find(item => item.id == wId);
        if (w) w.balance = (Number(w.balance) || 0) + delta;
    };

    if (tx.type === 'income') {
        adjustWallet(tx.toWallet || tx.walletId, multiplier * amt);
    } else if (tx.type === 'expense') {
        adjustWallet(tx.fromWallet || tx.walletId, -multiplier * amt);
    } else if (tx.type === 'transfer') {
        adjustWallet(tx.fromWallet || tx.walletId, -multiplier * amt);
        adjustWallet(tx.toWallet, multiplier * amt);
    }
}

function editTransaction(id) { openTransactionModal(id); }

async function deleteTransaction(id) {
    const tx = state.transactions.find(t => t.id == id);
    const txLabel = tx
        ? `"${tx.note || (tx.type === 'transfer' ? 'Transfer Saldo' : tx.category || 'Transaksi')}" (${formatIDR(tx.amount)})`
        : 'transaksi ini';
    const confirmed = await showConfirmModal({
        title: 'Hapus Transaksi?',
        message: `Apakah Anda yakin ingin menghapus ${txLabel}? Tindakan ini tidak dapat dibatalkan.`,
        confirmText: 'Hapus'
    });
    if (!confirmed) return;

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        if (tx) applyTxWalletEffect(tx, -1);
        state.transactions = state.transactions.filter(t => t.id != id);
        showToast('Berhasil dihapus (Mode Preview Lokal)', 'success');
        loadDashboard();
        renderTransactions();
        return;
    }

    const res = await apiPost({ action: 'deleteTransaction', id });
    if (res && res.success) {
        cache.dashboard = {}; // Invalidasi
        if (tx) applyTxWalletEffect(tx, -1);
        state.transactions = state.transactions.filter(t => t.id != id);
        renderTransactions();
        renderDashboardWallets();

        loadTransactions(true);
        loadDashboard(true);
    }
}

