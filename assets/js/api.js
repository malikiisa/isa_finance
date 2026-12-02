/**
 * State Global, Cache, Mapper, & API Client
 */
let state = {
    wallets: [],
    categories: [],
    transactions: [],
    currentPeriod: 'month',
    dashboardMetrics: { totalBalance: 0, totalIncome: 0, totalExpense: 0 },
    activeDetailWalletId: null
};

let cache = {
    transactions: null,
    wallets: null,
    categories: null,
    dashboard: {}
};

// ==========================================
// API CLIENT
// ==========================================
async function apiGet(action, params = {}) {
    showLoading(true);
    try {
        const url = new URL(API_BASE_URL);
        url.searchParams.append('action', action);
        for (const [key, value] of Object.entries(params)) {
            url.searchParams.append(key, value);
        }

        const response = await fetch(url);
        const result = await response.json();
        return result;
    } catch (error) {
        console.error(`Error GET ${action}:`, error);
        showToast(`Gagal memuat data.`, 'error');
        return null;
    } finally {
        showLoading(false);
    }
}

async function apiPost(data) {
    showLoading(true);
    try {
        const response = await fetch(API_BASE_URL, {
            method: 'POST',
            body: JSON.stringify(data)
        });
        const result = await response.json();
        if (result.success === true) {
            const msg = result.data && result.data.message ? result.data.message : (result.message || 'Berhasil disimpan');
            showToast(msg, 'success');
        } else {
            showToast(result.message || 'Terjadi kesalahan', 'error');
        }
        return result;
    } catch (error) {
        console.error('Error POST:', error);
        showToast(`Gagal menyimpan data.`, 'error');
        return null;
    } finally {
        showLoading(false);
    }
}

// ==========================================
// MAPPERS (Backend to Frontend)
// ==========================================
function mapTx(tx) {
    let dateStr = '';
    let timeStr = '';

    if (tx.dateTime) {
        const dtStr = String(tx.dateTime).trim();
        const hasTimezone = /Z$|[+-]\d{2}:?\d{2}$/i.test(dtStr);
        if (hasTimezone) {
            const d = new Date(dtStr);
            if (!isNaN(d.getTime())) {
                dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            }
        }
        if (!dateStr) {
            if (dtStr.includes('T')) {
                const parts = dtStr.split('T');
                dateStr = parts[0];
                timeStr = (parts[1] || '').slice(0, 5);
            } else if (dtStr.includes(' ')) {
                const parts = dtStr.split(' ');
                dateStr = parts[0];
                timeStr = (parts[1] || '').slice(0, 5);
            } else {
                dateStr = dtStr;
            }
        }
    } else if (tx.date) {
        dateStr = tx.date;
        timeStr = tx.time || '';
    }

    if (!timeStr && tx.time) timeStr = tx.time;

    return {
        id: tx.id,
        type: tx.type,
        amount: Number(tx.amount) || 0,
        date: dateStr,
        time: timeStr,
        dateTime: tx.dateTime || (dateStr ? `${dateStr}T${timeStr || '00:00'}:00` : ''),
        walletId: tx.type === 'income' ? tx.toWallet : tx.fromWallet,
        walletName: tx.type === 'income' ? tx.toWalletName : tx.fromWalletName,
        fromWallet: tx.fromWallet,
        toWallet: tx.toWallet,
        fromWalletName: tx.fromWalletName,
        toWalletName: tx.toWalletName,
        categoryId: tx.category,
        category: tx.categoryName,
        note: tx.note || ''
    };
}

function mapWallet(w) {
    if (w.active !== undefined) return w; // Local dummy
    return {
        id: w.id,
        name: w.name,
        initialBalance: w.initialBalance !== undefined ? w.initialBalance : 0,
        balance: w.balance !== undefined ? w.balance : (w.initialBalance || 0),
        active: w.status === 'Active'
    };
}

function mapCategory(c) {
    if (c.active !== undefined) return c; // Local dummy
    return {
        id: c.id,
        type: c.type,
        name: c.name,
        active: c.status === 'Active'
    };
}

async function loadTransactionsData(forceRefresh = false) {
    if (!forceRefresh && cache.transactions && (Date.now() - cache.transactions < CACHE_DURATION)) return;
    const res = await apiGet('getTransactions');
    if (res && res.data) {
        state.transactions = res.data.map(mapTx);
        cache.transactions = Date.now();
    }
}

async function loadWalletsData(forceRefresh = false) {
    if (!forceRefresh && cache.wallets && (Date.now() - cache.wallets < CACHE_DURATION)) return;
    const res = await apiGet('getWallets');
    if (res && res.data) {
        state.wallets = res.data.map(mapWallet);
        cache.wallets = Date.now();
        populateTxFilterOptions();
    }
}

async function loadCategoriesData(forceRefresh = false) {
    if (!forceRefresh && cache.categories && (Date.now() - cache.categories < CACHE_DURATION)) return;
    const res = await apiGet('getCategories');
    if (res && res.data) {
        state.categories = res.data.map(mapCategory);
        cache.categories = Date.now();
        populateTxFilterOptions();
    }
}
