/**
 * Navigasi SPA, Inisialisasi Aplikasi, & Data Preview
 */
// ==========================================
// NAVIGATION (SPA Logic)
// ==========================================
function navigateTo(pageId) {
    // Update active section
    document.querySelectorAll('.page-section').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(pageId);
    if (target) target.classList.add('active');

    // Update active nav buttons
    document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach(btn => btn.classList.remove('active', 'bg-surface-container', 'dark:bg-slate-600', 'font-semibold', 'text-on-surface', 'dark:text-slate-100'));

    // Desktop Nav
    document.querySelectorAll(`.nav-btn[data-target="${pageId}"]`).forEach(btn => {
        btn.classList.add('active', 'bg-surface-container', 'dark:bg-slate-600', 'font-semibold', 'text-on-surface', 'dark:text-slate-100');
        btn.classList.remove('text-on-surface-variant', 'dark:text-slate-400');
    });

    // Mobile Nav
    document.querySelectorAll(`.mobile-nav-btn[data-target="${pageId}"]`).forEach(btn => {
        btn.classList.add('active', 'text-primary'); // Changed to primary for contrast
        btn.classList.remove('text-on-surface-variant', 'dark:text-slate-400');
    });

    // Update Mobile Title
    const titles = {
        'dashboard': 'Beranda',
        'transactions': 'Transaksi',
        'reports': 'Laporan',
        'wallets': 'Dompet',
        'categories': 'Kategori'
    };
    const titleEl = document.getElementById('mobile-page-title');
    if (titleEl) titleEl.textContent = titles[pageId] || 'FinTrack';

    // Refresh Data if needed
    if (pageId === 'dashboard') loadDashboard();
    if (pageId === 'transactions') loadTransactions();
    if (pageId === 'reports') loadReports();
    if (pageId === 'wallets') loadWallets();
    if (pageId === 'categories') loadCategories();

    // Scroll to top
    window.scrollTo(0, 0);
}

// Setup Listeners
document.querySelectorAll('.nav-btn, .mobile-nav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const target = e.currentTarget.getAttribute('data-target');
        navigateTo(target);
    });
});

// ==========================================
// INITIALIZATION & DATA LOADING
// ==========================================
async function init() {
    // Dummy Data if no URL provided (for preview)
    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        console.warn("API URL belum dikonfigurasi. Menggunakan data dummy.");
        setupDummyData();
    } else {
        // Prefetch data in background (doesn't block dashboard rendering)
        Promise.all([
            loadWalletsData(false),
            loadCategoriesData(false),
            loadTransactionsData(false)
        ]).then(() => {
            populateTxFilterOptions();
            renderFinancialReport();
        });
    }

    // Search and Filter Listeners for Transactions
    const searchTxEl = document.getElementById('search-tx');
    if (searchTxEl) {
        let searchTimeout;
        searchTxEl.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(renderTransactions, 250);
        });
    }

    // Setup format ribuan live
    setupCurrencyInputFormatter('tx-amount', 'tx-amount-preview');
    setupCurrencyInputFormatter('wallet-balance', 'wallet-balance-preview');

    const filterPeriodEl = document.getElementById('filter-period');
    if (filterPeriodEl) {
        filterPeriodEl.addEventListener('change', () => {
            toggleTxCustomDate();
            renderTransactions();
        });
    }

    const filterStartDateEl = document.getElementById('filter-start-date');
    if (filterStartDateEl) filterStartDateEl.addEventListener('change', renderTransactions);

    const filterEndDateEl = document.getElementById('filter-end-date');
    if (filterEndDateEl) filterEndDateEl.addEventListener('change', renderTransactions);

    const filterTypeEl = document.getElementById('filter-type');
    if (filterTypeEl) filterTypeEl.addEventListener('change', renderTransactions);

    const filterWalletEl = document.getElementById('filter-wallet');
    if (filterWalletEl) filterWalletEl.addEventListener('change', renderTransactions);

    const filterCatEl = document.getElementById('filter-category');
    if (filterCatEl) filterCatEl.addEventListener('change', renderTransactions);

    updatePrivacyIcons();

    // Initial load
    navigateTo('dashboard');
}

// MOCK DATA FOR PREVIEW
// ==========================================
function setupDummyData() {
    state.wallets = [
        { id: '1', name: 'BCA Utama', initialBalance: 15700000, balance: 15700000, active: true },
        { id: '2', name: 'Gopay', initialBalance: 250000, balance: 250000, active: true },
        { id: '3', name: 'Tunai', initialBalance: 500000, balance: 500000, active: true }
    ];
    state.categories = [
        { id: '1', name: 'Gaji', type: 'income' },
        { id: '2', name: 'Bonus', type: 'income' },
        { id: '3', name: 'Makan', type: 'expense' },
        { id: '4', name: 'Transportasi', type: 'expense' },
        { id: '5', name: 'Hiburan', type: 'expense' }
    ];
    state.transactions = [
        { id: '1', type: 'expense', amount: 50000, date: new Date().toISOString().split('T')[0], time: '12:30', dateTime: `${new Date().toISOString().split('T')[0]}T12:30:00`, walletId: '2', walletName: 'Gopay', categoryId: '3', category: 'Makan', note: 'Makan Siang' },
        { id: '2', type: 'expense', amount: 150000, date: new Date().toISOString().split('T')[0], time: '08:15', dateTime: `${new Date().toISOString().split('T')[0]}T08:15:00`, walletId: '1', walletName: 'BCA Utama', categoryId: '4', category: 'Transportasi', note: 'Isi Bensin' },
        { id: '3', type: 'income', amount: 5000000, date: new Date(Date.now() - 86400000).toISOString().split('T')[0], time: '09:00', dateTime: `${new Date(Date.now() - 86400000).toISOString().split('T')[0]}T09:00:00`, walletId: '1', walletName: 'BCA Utama', categoryId: '1', category: 'Gaji', note: 'Gaji Bulan Ini' },
        { id: '4', type: 'expense', amount: 300000, date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0], time: '19:45', dateTime: `${new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0]}T19:45:00`, walletId: '1', walletName: 'BCA Utama', categoryId: '5', category: 'Hiburan', note: 'Nonton Bioskop' }
    ];

    // Populate filter dropdowns
    populateTxFilterOptions();

    // Simulate dashboard values
    state.dashboardMetrics = { totalBalance: 16450000, totalIncome: 5000000, totalExpense: 500000 };
    document.getElementById('metric-balance').textContent = formatSensitiveIDR(16450000);
    document.getElementById('metric-income').textContent = formatSensitiveIDR(5000000);
    document.getElementById('metric-expense').textContent = formatSensitiveIDR(500000);
    renderFinancialReport(5000000, 500000);
}

// Start app
document.addEventListener('DOMContentLoaded', init);

