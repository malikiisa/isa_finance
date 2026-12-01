/**
 * Utilitas Tampilan, Privasi Saldo, Toast, Skeleton, & Modal Konfirmasi
 */
function formatIDR(amount) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
}

function isPrivacyMode() {
    return sessionStorage.getItem('privacyMode') !== 'false';
}

function formatSensitiveIDR(amount) {
    if (isPrivacyMode()) return 'Rp ••••••••';
    return formatIDR(amount);
}

function updatePrivacyIcons() {
    const hidden = isPrivacyMode();
    document.querySelectorAll('.privacy-toggle-icon').forEach(icon => {
        icon.textContent = hidden ? 'visibility_off' : 'visibility';
    });
}

function refreshSensitiveDisplays() {
    const m = state.dashboardMetrics || { totalBalance: 0, totalIncome: 0, totalExpense: 0 };
    const balEl = document.getElementById('metric-balance');
    const incEl = document.getElementById('metric-income');
    const expEl = document.getElementById('metric-expense');

    if (balEl) balEl.textContent = formatSensitiveIDR(m.totalBalance);
    if (incEl) incEl.textContent = formatSensitiveIDR(m.totalIncome);
    if (expEl) expEl.textContent = formatSensitiveIDR(m.totalExpense);

    renderDashboardWallets();
    renderFinancialReport(m.totalIncome, m.totalExpense);
    renderWalletsGrid();
    renderReportsTab();

    const walletDetailEl = document.getElementById('wallet-detail');
    if (state.activeDetailWalletId && walletDetailEl && !walletDetailEl.classList.contains('hidden')) {
        const w = state.wallets.find(item => item.id == state.activeDetailWalletId);
        const detailNameEl = document.getElementById('detail-wallet-name');
        if (w && detailNameEl) {
            detailNameEl.textContent = `Riwayat: ${w.name} (${formatSensitiveIDR(w.balance)})`;
        }
    }
}

function togglePrivacyMode() {
    const next = !isPrivacyMode();
    sessionStorage.setItem('privacyMode', String(next));
    localStorage.removeItem('privacyMode');
    updatePrivacyIcons();
    refreshSensitiveDisplays();
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateTime(dateStr, timeStr = null) {
    if (!dateStr) return '';
    let d = dateStr;
    let t = timeStr;
    if (typeof d === 'string' && d.includes('T')) {
        const parts = d.split('T');
        d = parts[0];
        if (!t && parts[1]) t = parts[1].slice(0, 5);
    }
    const [year, month, day] = d.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const dateFormatted = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    if (t) {
        return `${dateFormatted}, ${t.slice(0, 5)}`;
    }
    return dateFormatted;
}

function getTxTimestamp(tx) {
    if (!tx) return 0;
    if (tx.dateTime) {
        const t = new Date(tx.dateTime).getTime();
        if (!isNaN(t)) return t;
    }
    if (tx.date) {
        const timePart = tx.time ? (tx.time.length === 5 ? `${tx.time}:00` : tx.time) : '00:00:00';
        const t = new Date(`${tx.date}T${timePart}`).getTime();
        if (!isNaN(t)) return t;
        return new Date(tx.date).getTime() || 0;
    }
    return 0;
}

let activeLoadingRequests = 0;
function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (!overlay) return;
    if (show) {
        activeLoadingRequests++;
        overlay.classList.remove('hidden');
        overlay.classList.add('flex');
    } else {
        activeLoadingRequests = Math.max(0, activeLoadingRequests - 1);
        if (activeLoadingRequests === 0) {
            overlay.classList.add('hidden');
            overlay.classList.remove('flex');
        }
    }
}

function formatThousandInput(val) {
    if (val === undefined || val === null || val === '') return '';
    const num = String(val).replace(/\D/g, '');
    if (!num) return '';
    return new Intl.NumberFormat('id-ID').format(Number(num));
}

function setupCurrencyInputFormatter(inputId, previewId = null) {
    const el = document.getElementById(inputId);
    if (!el) return;
    const update = () => {
        const raw = el.value.replace(/\D/g, '');
        if (!raw) {
            el.value = '';
            if (previewId) {
                const prev = document.getElementById(previewId);
                if (prev) prev.textContent = '';
            }
            return;
        }
        const formatted = new Intl.NumberFormat('id-ID').format(Number(raw));
        el.value = formatted;
        if (previewId) {
            const prev = document.getElementById(previewId);
            if (prev) prev.textContent = `Rp ${formatted}`;
        }
    };
    el.addEventListener('input', update);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `p-3 rounded-xl shadow-xl text-sm font-medium text-white flex items-center gap-2 transform transition-all duration-300 translate-x-full opacity-0 pointer-events-auto`;
    toast.style.backgroundColor = type === 'success' ? '#006c49' : '#ba1a1a';
    toast.innerHTML = `<span class="material-symbols-outlined text-base">${type === 'success' ? 'check_circle' : 'error'}</span> ${message}`;

    container.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
        setTimeout(() => {
            toast.classList.remove('translate-x-full', 'opacity-0');
        }, 10);
    });

    // Animate out & remove
    setTimeout(() => {
        toast.classList.add('translate-x-full', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function renderTxSkeleton(count = 3) {
    return Array(count).fill(0).map(() => `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl bg-surface-container-lowest dark:bg-slate-800 animate-pulse">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-outline/10"></div>
                <div>
                    <div class="w-24 h-4 bg-outline/10 rounded mb-2"></div>
                    <div class="w-32 h-3 bg-outline/10 rounded"></div>
                </div>
            </div>
            <div class="w-20 h-5 bg-outline/10 rounded"></div>
        </div>`).join('');
}

function renderWalletSkeleton(count = 3) {
    return Array(count).fill(0).map(() => `
        <div class="bg-surface-container-lowest dark:bg-slate-800 border border-outline/10 dark:border-slate-700 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col justify-between animate-pulse">
            <div class="flex items-start justify-between mb-6">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-outline/10"></div>
                    <div>
                        <div class="w-24 h-4 bg-outline/10 rounded mb-2"></div>
                        <div class="w-12 h-3 bg-outline/10 rounded"></div>
                    </div>
                </div>
            </div>
            <div>
                <div class="w-20 h-3 bg-outline/10 rounded mb-2"></div>
                <div class="w-32 h-6 bg-outline/10 rounded"></div>
            </div>
        </div>`).join('');
}

function renderDashboardWalletSkeleton(count = 2) {
    return Array(count).fill(0).map(() => `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl animate-pulse">
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-lg bg-outline/10"></div>
                <div class="w-24 h-4 bg-outline/10 rounded"></div>
            </div>
            <div class="w-20 h-4 bg-outline/10 rounded"></div>
        </div>`).join('');
}

function renderCategorySkeleton(count = 3) {
    return Array(count).fill(0).map(() => `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl animate-pulse">
            <div class="flex items-center gap-2">
                <div class="w-3 h-3 rounded-full bg-outline/10"></div>
                <div class="w-24 h-4 bg-outline/10 rounded"></div>
            </div>
            <div class="w-16 h-4 bg-outline/10 rounded"></div>
        </div>`).join('');
}

// ==========================================
// MODAL & FORMS LOGIC
// ==========================================
let confirmModalResolver = null;

function showConfirmModal({ title = 'Konfirmasi', message = 'Apakah Anda yakin?', confirmText = 'Hapus' } = {}) {
    const modal = document.getElementById('modal-confirm');
    if (!modal) return Promise.resolve(false);

    if (confirmModalResolver) {
        confirmModalResolver(false);
        confirmModalResolver = null;
    }

    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');
    const okBtn = document.getElementById('confirm-modal-ok');

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (okBtn) okBtn.textContent = confirmText;

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    return new Promise((resolve) => {
        confirmModalResolver = resolve;
    });
}

function resolveConfirmModal(result) {
    const modal = document.getElementById('modal-confirm');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
    if (confirmModalResolver) {
        const resolve = confirmModalResolver;
        confirmModalResolver = null;
        resolve(result);
    }
}

function closeModals() {
    ['modal-transaction', 'modal-wallet', 'modal-category', 'modal-export', 'modal-clock-picker'].forEach(id => {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
    });
    resolveConfirmModal(false);
}

// Close modal on click outside
window.addEventListener('click', (e) => {
    if (e.target.id === 'modal-confirm') {
        resolveConfirmModal(false);
        return;
    }
    if (e.target.id === 'modal-clock-picker') {
        closeClockPicker();
        return;
    }
    if (e.target.classList.contains('fixed') && e.target.classList.contains('bg-black/50')) {
        closeModals();
    }
});
