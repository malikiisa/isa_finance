/**
 * Modul Halaman Dashboard
 */
async function loadDashboard(forceRefresh = false) {
    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        renderDashboardTransactions(state.transactions.slice(0, 5));
        renderDashboardWallets();
        renderFinancialReport(5000000, 500000);
        return;
    }

    const cacheKey = state.currentPeriod;
    const isStale = !cache.dashboard[cacheKey] || (Date.now() - cache.dashboard[cacheKey].timestamp >= CACHE_DURATION);

    if (!forceRefresh && !isStale) {
        updateDashboardUI(cache.dashboard[cacheKey].data);
        return;
    }

    if (!cache.dashboard[cacheKey]) {
        document.getElementById('dashboard-transactions').innerHTML = renderTxSkeleton(3);
        document.getElementById('dashboard-wallets').innerHTML = renderDashboardWalletSkeleton(2);
    }

    const res = await apiGet('getDashboard', { period: state.currentPeriod });
    if (res && res.data) {
        cache.dashboard[cacheKey] = { timestamp: Date.now(), data: res.data };
        updateDashboardUI(res.data);
    }
}

function updateDashboardUI(data) {
    const totalBalance = data.totalBalance || 0;
    const totalIncome = data.totalIncome || 0;
    const totalExpense = data.totalExpense || 0;
    state.dashboardMetrics = { totalBalance, totalIncome, totalExpense };

    document.getElementById('metric-balance').textContent = formatSensitiveIDR(totalBalance);
    document.getElementById('metric-income').textContent = formatSensitiveIDR(totalIncome);
    document.getElementById('metric-expense').textContent = formatSensitiveIDR(totalExpense);

    const recentTx = (data.recentTransactions || []).map(mapTx);
    renderDashboardTransactions(recentTx);

    if (data.wallets) {
        state.wallets = data.wallets.map(mapWallet);
        cache.wallets = Date.now();
    }
    renderDashboardWallets();

    renderFinancialReport(totalIncome, totalExpense);
}

function renderFinancialReport(passedIncome = null, passedExpense = null) {
    const netEl = document.getElementById('report-net-cashflow');
    if (!netEl) return;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentDay = now.getDate();

    // Saring transaksi bulan berjalan
    const monthTx = state.transactions.filter(tx => {
        if (!tx.date) return false;
        const [y, m] = tx.date.split('-').map(Number);
        return y === currentYear && (m - 1) === currentMonth;
    });

    let income = passedIncome !== null ? passedIncome : 0;
    let expense = passedExpense !== null ? passedExpense : 0;

    if (passedIncome === null || passedExpense === null) {
        income = 0;
        expense = 0;
        monthTx.forEach(tx => {
            if (tx.type === 'income') income += (Number(tx.amount) || 0);
            if (tx.type === 'expense') expense += (Number(tx.amount) || 0);
        });
    }

    const net = income - expense;
    let savingsRate = 0;
    if (income > 0) {
        savingsRate = Math.max(0, Math.min(100, Math.round((net / income) * 100)));
    }

    // 1. Arus Kas Bersih & Badge Evaluasi
    netEl.textContent = isPrivacyMode() ? 'Rp ••••••••' : ((net >= 0 ? '+' : '') + formatIDR(net));
    const healthBadge = document.getElementById('health-badge');

    if (net > 0 && savingsRate >= 20) {
        netEl.className = 'text-3xl font-bold font-heading text-secondary';
        if (healthBadge) {
            healthBadge.textContent = 'Surplus Sehat';
            healthBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary/10 text-secondary';
        }
    } else if (net > 0 && savingsRate < 20) {
        netEl.className = 'text-3xl font-bold font-heading text-amber-600 dark:text-amber-400';
        if (healthBadge) {
            healthBadge.textContent = 'Surplus Tipis';
            healthBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400';
        }
    } else if (net === 0) {
        netEl.className = 'text-3xl font-bold font-heading text-on-surface dark:text-slate-200';
        if (healthBadge) {
            healthBadge.textContent = 'Seimbang';
            healthBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-on-surface-variant dark:text-slate-300';
        }
    } else {
        netEl.className = 'text-3xl font-bold font-heading text-error';
        if (healthBadge) {
            healthBadge.textContent = 'Defisit';
            healthBadge.className = 'px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-error/10 text-error';
        }
    }

    // 2. Tingkat Tabungan (Savings Rate)
    const savingsRateEl = document.getElementById('report-savings-rate');
    const savingsTextEl = document.getElementById('report-savings-text');
    const savingsBarEl = document.getElementById('report-savings-bar');

    if (savingsRateEl) savingsRateEl.textContent = `${savingsRate}%`;
    if (savingsTextEl) savingsTextEl.textContent = `${savingsRate}% tersimpan`;
    if (savingsBarEl) {
        savingsBarEl.style.width = `${savingsRate}%`;
        savingsBarEl.className = `h-full rounded-full transition-all duration-500 ${net >= 0 ? 'bg-secondary' : 'bg-error'}`;
    }

    // 3. Rata-Rata Belanja Harian (Daily Burn Rate)
    const dailyBurn = Math.round(expense / currentDay);
    const dailyBurnEl = document.getElementById('report-daily-burn');
    const daysCountEl = document.getElementById('report-days-count');

    if (dailyBurnEl) dailyBurnEl.textContent = isPrivacyMode() ? 'Rp ••••••••' : `${formatIDR(dailyBurn)} / hari`;
    if (daysCountEl) daysCountEl.textContent = `${currentDay} Hari`;

    // 4. Pos Pengeluaran Terbesar (Top Spending Categories)
    const breakdownContainer = document.getElementById('report-spending-breakdown');
    if (!breakdownContainer) return;

    const catMap = {};
    monthTx.filter(t => t.type === 'expense').forEach(t => {
        const catName = t.category || 'Lain-lain';
        catMap[catName] = (catMap[catName] || 0) + (Number(t.amount) || 0);
    });

    const sortedCats = Object.entries(catMap)
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount);

    if (sortedCats.length === 0) {
        breakdownContainer.innerHTML = `
            <div class="p-6 text-center text-xs text-on-surface-variant dark:text-slate-400 bg-surface-container-low dark:bg-slate-700/30 rounded-xl">
                Belum ada data pengeluaran tercatat di bulan ini.
            </div>`;
        return;
    }

    const colorPalette = [
        'bg-error',
        'bg-amber-500',
        'bg-blue-500',
        'bg-purple-500',
        'bg-emerald-500'
    ];

    const totalMonthExp = expense > 0 ? expense : sortedCats.reduce((acc, c) => acc + c.amount, 0);

    breakdownContainer.innerHTML = sortedCats.slice(0, 4).map((cat, index) => {
        const pct = totalMonthExp > 0 ? Math.round((cat.amount / totalMonthExp) * 100) : 0;
        const color = colorPalette[index % colorPalette.length];

        return `
        <div class="space-y-1.5">
            <div class="flex justify-between items-center text-xs">
                <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full ${color}"></span>
                    <span class="font-medium text-on-surface dark:text-slate-200">${cat.name}</span>
                </div>
                <div class="text-right font-heading">
                    <span class="font-semibold text-on-surface dark:text-slate-100">${formatIDR(cat.amount)}</span>
                    <span class="text-on-surface-variant dark:text-slate-400 text-[11px] ml-1">(${pct}%)</span>
                </div>
            </div>
            <div class="w-full h-2 rounded-full bg-surface-container-low dark:bg-slate-700/80 overflow-hidden">
                <div class="h-full ${color} rounded-full transition-all duration-500" style="width: ${pct}%"></div>
            </div>
        </div>`;
    }).join('');
}

function renderDashboardTransactions(txList) {
    const container = document.getElementById('dashboard-transactions');
    if (txList.length === 0) {
        container.innerHTML = `<div class="p-4 text-center bg-surface-container-low dark:bg-slate-700/50 rounded-xl"><p class="text-sm text-on-surface-variant dark:text-slate-400">Belum ada transaksi.</p></div>`;
        return;
    }
    container.innerHTML = txList.map(tx => {
        const isIncome = tx.type === 'income';
        const isTransfer = tx.type === 'transfer';
        let color = isIncome ? 'text-secondary' : 'text-error';
        let icon = isIncome ? 'arrow_downward' : 'arrow_upward';
        let bgIcon = isIncome ? 'bg-secondary/10 text-secondary' : 'bg-error/10 text-error';

        if (isTransfer) {
            color = 'text-primary';
            icon = 'sync_alt';
            bgIcon = 'bg-primary/10 text-primary';
        }

        const title = tx.note ? tx.note : (isTransfer ? 'Transfer Saldo' : tx.category);
        const subtitle = isTransfer
            ? `${formatDateTime(tx.date, tx.time)} &bull; ${tx.fromWalletName} &rarr; ${tx.toWalletName}`
            : `${formatDateTime(tx.date, tx.time)} &bull; ${tx.walletName || 'Dompet'}`;

        const sign = isTransfer ? '' : (isIncome ? '+' : '-');

        return `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl bg-surface-container-low dark:bg-slate-700/30 hover:bg-surface-container-low dark:bg-slate-700 transition-colors cursor-pointer" onclick="navigateTo('transactions')">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full flex items-center justify-center ${bgIcon}">
                    <span class="material-symbols-outlined text-lg">${icon}</span>
                </div>
                <div>
                    <p class="font-medium text-sm line-clamp-1">${title}</p>
                    <p class="text-xs text-on-surface-variant dark:text-slate-400">${subtitle}</p>
                </div>
            </div>
            <div class="text-right">
                <p class="font-semibold text-sm font-heading tracking-wide ${color}">${sign}${formatIDR(tx.amount)}</p>
            </div>
        </div>`;
    }).join('');
}

function renderDashboardWallets() {
    const container = document.getElementById('dashboard-wallets');
    if (state.wallets.length === 0) {
        container.innerHTML = `<div class="p-4 text-center bg-surface-container-low dark:bg-slate-700/50 rounded-xl"><p class="text-sm text-on-surface-variant dark:text-slate-400">Belum ada dompet.</p></div>`;
        return;
    }
    container.innerHTML = state.wallets.map(w => `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-surface-container-low dark:bg-slate-700 transition-colors group" onclick="navigateTo('wallets'); setTimeout(()=>showWalletDetail('${w.id}'), 100)">
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <span class="material-symbols-outlined text-sm text-on-surface-variant dark:text-slate-400">account_balance_wallet</span>
                </div>
                <p class="font-medium text-sm">${w.name}</p>
            </div>
            <p class="font-medium text-sm font-heading">${formatSensitiveIDR(w.balance)}</p>
        </div>
    `).join('');
}
