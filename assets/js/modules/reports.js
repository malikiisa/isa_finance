// ==========================================
// REPORTS & ANALYTICS MODULE
// ==========================================
let reportsState = {
    period: 'this_month',
    catType: 'expense',
    cachedTxList: []
};

async function loadReports(forceRefresh = false) {
    if (!API_BASE_URL.includes("MASUKKAN_URL")) {
        const isStale = !cache.transactions || (Date.now() - cache.transactions >= CACHE_DURATION);
        if (state.transactions.length === 0 && (forceRefresh || isStale)) {
            await loadTransactionsData(forceRefresh);
        }
        if (state.wallets.length === 0) {
            await loadWalletsData(forceRefresh);
        }
    }
    renderReportsTab();
}

function handleReportsPeriodChange() {
    const val = document.getElementById('reports-period-select')?.value || 'this_month';
    reportsState.period = val;
    const customDiv = document.getElementById('reports-custom-dates');
    if (customDiv) {
        if (val === 'custom') {
            customDiv.classList.remove('hidden');
        } else {
            customDiv.classList.add('hidden');
        }
    }
    renderReportsTab();
}

function switchReportsCatType(type) {
    reportsState.catType = type;
    const btnExp = document.getElementById('reports-cat-btn-expense');
    const btnInc = document.getElementById('reports-cat-btn-income');

    if (btnExp && btnInc) {
        if (type === 'expense') {
            btnExp.className = 'px-3 py-1 text-xs font-semibold rounded-md bg-surface-container-lowest dark:bg-slate-800 text-error shadow-sm transition-all';
            btnInc.className = 'px-3 py-1 text-xs font-medium rounded-md text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-slate-100 transition-all';
        } else {
            btnInc.className = 'px-3 py-1 text-xs font-semibold rounded-md bg-surface-container-lowest dark:bg-slate-800 text-secondary shadow-sm transition-all';
            btnExp.className = 'px-3 py-1 text-xs font-medium rounded-md text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-slate-100 transition-all';
        }
    }
    renderReportsCategoryBreakdown();
}

function getReportsDateRange() {
    const period = reportsState.period;
    const now = new Date();

    if (period === 'all') return null;

    if (period === 'this_month') {
        const y = now.getFullYear();
        const m = now.getMonth();
        const start = new Date(y, m, 1);
        const end = new Date(y, m + 1, 0);
        return {
            startStr: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`,
            endStr: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`,
            days: now.getDate()
        };
    }

    if (period === 'last_month') {
        const y = now.getFullYear();
        const m = now.getMonth();
        const start = new Date(y, m - 1, 1);
        const end = new Date(y, m, 0);
        return {
            startStr: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`,
            endStr: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`,
            days: end.getDate()
        };
    }

    if (period === 'quarter') {
        const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        const yPast = past.getFullYear();
        const mPast = String(past.getMonth() + 1).padStart(2, '0');
        const dPast = String(past.getDate()).padStart(2, '0');

        const yNow = now.getFullYear();
        const mNow = String(now.getMonth() + 1).padStart(2, '0');
        const dNow = String(now.getDate()).padStart(2, '0');
        return {
            startStr: `${yPast}-${mPast}-${dPast}`,
            endStr: `${yNow}-${mNow}-${dNow}`,
            days: 90
        };
    }

    if (period === 'this_year') {
        const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
        return {
            startStr: `${now.getFullYear()}-01-01`,
            endStr: `${now.getFullYear()}-12-31`,
            days: Math.max(1, dayOfYear)
        };
    }

    if (period === 'custom') {
        const startInput = document.getElementById('reports-start-date')?.value;
        const endInput = document.getElementById('reports-end-date')?.value;
        if (!startInput && !endInput) return null;
        const s = startInput ? new Date(startInput) : new Date('1970-01-01');
        const e = endInput ? new Date(endInput) : new Date();
        const diffDays = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);
        return {
            startStr: startInput || '1970-01-01',
            endStr: endInput || '2099-12-31',
            days: diffDays
        };
    }

    return null;
}

function renderReportsTab() {
    const range = getReportsDateRange();

    const filteredTx = state.transactions.filter(tx => {
        if (!tx.date) return false;
        if (range) {
            if (tx.date < range.startStr || tx.date > range.endStr) return false;
        }
        return true;
    }).sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));

    reportsState.cachedTxList = filteredTx;

    let totalIncome = 0;
    let countIncome = 0;
    let totalExpense = 0;
    let countExpense = 0;

    filteredTx.forEach(tx => {
        if (tx.type === 'income') {
            totalIncome += (Number(tx.amount) || 0);
            countIncome++;
        } else if (tx.type === 'expense') {
            totalExpense += (Number(tx.amount) || 0);
            countExpense++;
        }
    });

    const net = totalIncome - totalExpense;
    let savingsRate = 0;
    if (totalIncome > 0) {
        savingsRate = Math.max(0, Math.min(100, Math.round((net / totalIncome) * 100)));
    }

    const days = (range && range.days) ? range.days : Math.max(1, new Date().getDate());
    const burnRate = Math.round(totalExpense / days);

    // 1. Update Executive Metrics
    const incEl = document.getElementById('reports-total-income');
    const incCntEl = document.getElementById('reports-income-count');
    const expEl = document.getElementById('reports-total-expense');
    const expCntEl = document.getElementById('reports-expense-count');
    const netEl = document.getElementById('reports-net-cashflow');
    const rateEl = document.getElementById('reports-savings-rate');
    const burnEl = document.getElementById('reports-burn-rate');
    const badgeEl = document.getElementById('reports-health-badge');

    if (incEl) incEl.textContent = formatSensitiveIDR(totalIncome);
    if (incCntEl) incCntEl.textContent = `${countIncome} transaksi masuk`;
    if (expEl) expEl.textContent = formatSensitiveIDR(totalExpense);
    if (expCntEl) expCntEl.textContent = `${countExpense} transaksi keluar`;

    if (netEl) {
        netEl.textContent = isPrivacyMode() ? 'Rp ••••••••' : ((net >= 0 ? '+' : '') + formatIDR(net));
        if (net > 0 && savingsRate >= 20) {
            netEl.className = 'text-xl font-bold font-heading text-secondary mt-1';
            if (badgeEl) {
                badgeEl.textContent = 'Surplus Sehat';
                badgeEl.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary';
            }
        } else if (net > 0 && savingsRate < 20) {
            netEl.className = 'text-xl font-bold font-heading text-amber-600 dark:text-amber-400 mt-1';
            if (badgeEl) {
                badgeEl.textContent = 'Surplus Tipis';
                badgeEl.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400';
            }
        } else if (net === 0) {
            netEl.className = 'text-xl font-bold font-heading text-on-surface dark:text-slate-200 mt-1';
            if (badgeEl) {
                badgeEl.textContent = 'Seimbang';
                badgeEl.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-container text-on-surface-variant dark:text-slate-300';
            }
        } else {
            netEl.className = 'text-xl font-bold font-heading text-error mt-1';
            if (badgeEl) {
                badgeEl.textContent = 'Defisit';
                badgeEl.className = 'px-2 py-0.5 rounded text-[10px] font-semibold bg-error/10 text-error';
            }
        }
    }

    if (rateEl) rateEl.textContent = `${savingsRate}% rasio tabungan`;
    if (burnEl) burnEl.textContent = formatSensitiveIDR(burnRate);

    // 2. Render Categories & Wallets
    renderReportsCategoryBreakdown();
    renderReportsWalletReconciliation();
}

function renderReportsCategoryBreakdown() {
    const container = document.getElementById('reports-category-list');
    if (!container) return;

    const currentType = reportsState.catType;
    const txList = reportsState.cachedTxList.filter(t => t.type === currentType);

    if (txList.length === 0) {
        container.innerHTML = `
            <div class="p-8 text-center text-xs text-on-surface-variant dark:text-slate-400 bg-surface-container-low dark:bg-slate-700/30 rounded-xl">
                Tidak ada data ${currentType === 'expense' ? 'pengeluaran' : 'pemasukan'} pada periode ini.
            </div>`;
        return;
    }

    const catMap = {};
    let totalAmount = 0;

    txList.forEach(t => {
        const name = t.category || 'Lain-lain';
        const amt = Number(t.amount) || 0;
        totalAmount += amt;

        if (!catMap[name]) {
            catMap[name] = { name, amount: 0, count: 0 };
        }
        catMap[name].amount += amt;
        catMap[name].count += 1;
    });

    const sorted = Object.values(catMap).sort((a, b) => b.amount - a.amount);
    const colorPalette = currentType === 'expense'
        ? ['bg-error', 'bg-amber-500', 'bg-blue-500', 'bg-purple-500', 'bg-rose-500', 'bg-indigo-500']
        : ['bg-secondary', 'bg-emerald-500', 'bg-teal-500', 'bg-cyan-500', 'bg-blue-500'];

    container.innerHTML = sorted.map((cat, idx) => {
        const pct = totalAmount > 0 ? Math.round((cat.amount / totalAmount) * 100) : 0;
        const color = colorPalette[idx % colorPalette.length];

        return `
        <div class="p-3 border border-outline/10 dark:border-slate-700 rounded-xl bg-surface-container-low/40 dark:bg-slate-700/20 hover:bg-surface-container-low dark:hover:bg-slate-700 transition-colors">
            <div class="flex items-center justify-between mb-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="w-3 h-3 rounded-full flex-shrink-0 ${color}"></span>
                    <span class="font-medium text-sm text-on-surface dark:text-slate-100 truncate">${cat.name}</span>
                    <span class="text-[11px] font-medium text-on-surface-variant dark:text-slate-400 bg-surface-container dark:bg-slate-600 px-2 py-0.5 rounded-full">${cat.count}x</span>
                </div>
                <div class="text-right flex-shrink-0">
                    <span class="font-semibold text-sm font-heading ${currentType === 'expense' ? 'text-error' : 'text-secondary'}">${formatIDR(cat.amount)}</span>
                    <span class="text-xs text-on-surface-variant dark:text-slate-400 font-medium ml-1">(${pct}%)</span>
                </div>
            </div>
            <div class="w-full h-2 rounded-full bg-surface-container dark:bg-slate-700 overflow-hidden">
                <div class="h-full ${color} rounded-full transition-all duration-500" style="width: ${pct}%"></div>
            </div>
        </div>`;
    }).join('');
}

function renderReportsWalletReconciliation() {
    const container = document.getElementById('reports-wallet-reconciliation');
    if (!container) return;

    if (state.wallets.length === 0) {
        container.innerHTML = `
            <div class="p-8 text-center text-xs text-on-surface-variant dark:text-slate-400 bg-surface-container-low dark:bg-slate-700/30 rounded-xl">
                Belum ada dompet terdaftar.
            </div>`;
        return;
    }

    const txList = reportsState.cachedTxList;

    container.innerHTML = state.wallets.filter(w => w.active !== false).map(w => {
        let inflow = 0;
        let outflow = 0;

        txList.forEach(t => {
            const amt = Number(t.amount) || 0;
            if (t.type === 'income' && (t.walletId == w.id || t.toWallet == w.id)) {
                inflow += amt;
            } else if (t.type === 'expense' && (t.walletId == w.id || t.fromWallet == w.id)) {
                outflow += amt;
            } else if (t.type === 'transfer') {
                if (t.toWallet == w.id) inflow += amt;
                if (t.fromWallet == w.id) outflow += amt;
            }
        });

        const net = inflow - outflow;
        const netColor = net > 0 ? 'text-secondary' : (net < 0 ? 'text-error' : 'text-on-surface-variant dark:text-slate-400');

        return `
        <div class="p-3 border border-outline/10 dark:border-slate-700 rounded-xl bg-surface-container-low/40 dark:bg-slate-700/20 hover:bg-surface-container-low dark:hover:bg-slate-700 transition-colors">
            <div class="flex items-center justify-between mb-2">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-base text-secondary">account_balance_wallet</span>
                    <span class="font-medium text-sm text-on-surface dark:text-slate-100">${w.name}</span>
                </div>
                <div class="text-right">
                    <span class="text-xs text-on-surface-variant dark:text-slate-400">Saldo Riil: </span>
                    <span class="font-semibold text-sm font-heading">${formatSensitiveIDR(w.balance)}</span>
                </div>
            </div>
            <div class="grid grid-cols-3 gap-2 pt-2 border-t border-outline/5 dark:border-slate-700 text-xs">
                <div>
                    <span class="text-[10px] text-on-surface-variant dark:text-slate-400 uppercase block">Masuk</span>
                    <strong class="text-secondary font-heading font-medium">${isPrivacyMode() ? "Rp ••••••••" : "+" + formatIDR(inflow)}</strong>
                </div>
                <div>
                    <span class="text-[10px] text-on-surface-variant dark:text-slate-400 uppercase block">Keluar</span>
                    <strong class="text-error font-heading font-medium">${isPrivacyMode() ? "Rp ••••••••" : "-" + formatIDR(outflow)}</strong>
                </div>
                <div class="text-right">
                    <span class="text-[10px] text-on-surface-variant dark:text-slate-400 uppercase block">Perubahan Net</span>
                    <strong class="${netColor} font-heading font-semibold">${isPrivacyMode() ? "Rp ••••••••" : ((net > 0 ? '+' : '') + formatIDR(net))}</strong>
                </div>
            </div>
        </div>`;
    }).join('');
}
