/**
 * Modul Halaman & CRUD Dompet
 */
async function loadWallets(forceRefresh = false) {
    if (!API_BASE_URL.includes("MASUKKAN_URL")) {
        const isStale = !cache.wallets || (Date.now() - cache.wallets >= CACHE_DURATION);
        if (state.wallets.length === 0 && (forceRefresh || isStale)) {
            document.getElementById('wallets-grid').innerHTML = renderWalletSkeleton(3);
        }
        await loadWalletsData(forceRefresh);
    }
    renderWalletsGrid();
}

function renderWalletsGrid() {
    const container = document.getElementById('wallets-grid');
    if (state.wallets.length === 0) {
        container.innerHTML = `<div class="col-span-full p-8 text-center bg-surface-container-lowest dark:bg-slate-800 rounded-xl border border-outline/10 dark:border-slate-700"><p class="text-sm text-on-surface-variant dark:text-slate-400">Belum ada dompet terdaftar.</p></div>`;
        return;
    }

    container.innerHTML = state.wallets.map(w => `
        <div class="bg-surface-container-lowest dark:bg-slate-800 border border-outline/10 dark:border-slate-700 rounded-xl p-5 shadow-sm relative group overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow cursor-pointer" onclick="showWalletDetail('${w.id}')">
            <div class="absolute -right-4 -top-4 w-20 h-20 bg-primary/5 rounded-full pointer-events-none group-hover:scale-150 transition-transform duration-500"></div>
            <div class="flex items-start justify-between mb-6">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-lg bg-surface-container dark:bg-slate-600 flex items-center justify-center text-on-surface dark:text-slate-100">
                        <span class="material-symbols-outlined">account_balance_wallet</span>
                    </div>
                    <div>
                        <h3 class="font-heading font-semibold text-base">${w.name}</h3>
                        <span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${w.active !== false ? 'bg-secondary/10 text-secondary' : 'bg-outline/10 text-on-surface-variant dark:text-slate-400'} font-bold">
                            ${w.active !== false ? 'Aktif' : 'Nonaktif'}
                        </span>
                    </div>
                </div>
                <div class="flex gap-1 relative z-10" onclick="event.stopPropagation()">
                    <button onclick="editWallet('${w.id}')" title="Edit Dompet" aria-label="Edit Dompet" class="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-secondary rounded-lg hover:bg-surface-container dark:bg-slate-600 transition-colors"><span class="material-symbols-outlined text-sm">edit</span></button>
                    <button onclick="deleteWallet('${w.id}')" title="Hapus Dompet" aria-label="Hapus Dompet" class="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-error rounded-lg hover:bg-error/10 transition-colors"><span class="material-symbols-outlined text-sm">delete</span></button>
                </div>
            </div>
            <div>
                <p class="text-sm text-on-surface-variant dark:text-slate-400 mb-1">Total Saldo</p>
                <p class="text-2xl font-bold font-heading">${formatSensitiveIDR(w.balance)}</p>
            </div>
        </div>
    `).join('');
}

function showWalletDetail(walletId) {
    const wallet = state.wallets.find(w => w.id == walletId);
    if (!wallet) return;

    state.activeDetailWalletId = walletId;
    document.getElementById('detail-wallet-name').textContent = `Riwayat: ${wallet.name} (${formatSensitiveIDR(wallet.balance)})`;
    const detailContainer = document.getElementById('wallet-detail');
    detailContainer.classList.remove('hidden');

    const txContainer = document.getElementById('wallet-detail-tx');
    const filteredTx = state.transactions
        .filter(tx => tx.fromWallet == walletId || tx.toWallet == walletId)
        .sort((a, b) => getTxTimestamp(b) - getTxTimestamp(a));

    if (filteredTx.length === 0) {
        txContainer.innerHTML = `<p class="text-sm text-on-surface-variant dark:text-slate-400 py-8 text-center bg-surface-container-low dark:bg-slate-700/50 rounded-xl">Belum ada transaksi di dompet ini.</p>`;
    } else {
        txContainer.innerHTML = filteredTx.map(tx => {
            let isIncome = tx.type === 'income';
            const isTransfer = tx.type === 'transfer';

            let color = isIncome ? 'text-secondary' : 'text-error';
            let sign = isIncome ? '+' : '-';
            let title = tx.note ? tx.note : tx.category;
            let subtitle = `${formatDateTime(tx.date, tx.time)} &bull; ${tx.category}`;

            if (isTransfer) {
                if (tx.toWallet == walletId) {
                    // Masuk dari transfer
                    color = 'text-primary';
                    sign = '+';
                    title = tx.note || 'Terima Transfer';
                    subtitle = `${formatDateTime(tx.date, tx.time)} &bull; Dari ${tx.fromWalletName}`;
                } else {
                    // Keluar karena transfer
                    color = 'text-on-surface-variant dark:text-slate-400';
                    sign = '-';
                    title = tx.note || 'Kirim Transfer';
                    subtitle = `${formatDateTime(tx.date, tx.time)} &bull; Ke ${tx.toWalletName}`;
                }
            }

            return `
            <div class="flex items-center justify-between py-3 px-2 hover:bg-surface-container-low dark:bg-slate-700 transition-colors rounded-lg">
                <div>
                    <p class="font-medium text-sm">${title}</p>
                    <p class="text-xs text-on-surface-variant dark:text-slate-400">${subtitle}</p>
                </div>
                <p class="font-semibold text-sm font-heading ${color}">${sign}${formatIDR(tx.amount)}</p>
            </div>`;
        }).join('');
    }

    // Scroll to detail smoothly
    setTimeout(() => {
        detailContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
}

function closeWalletDetail() {
    state.activeDetailWalletId = null;
    document.getElementById('wallet-detail').classList.add('hidden');
}

function openWalletModal(id = null) {
    const modal = document.getElementById('modal-wallet');
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const title = document.getElementById('wallet-modal-title');
    const form = document.getElementById('form-wallet');
    form.reset();
    document.getElementById('wallet-id').value = '';
    const wPrevReset = document.getElementById('wallet-balance-preview');
    if (wPrevReset) wPrevReset.textContent = '';

    if (id) {
        title.textContent = 'Edit Dompet';
        const w = state.wallets.find(w => w.id == id);
        if (w) {
            document.getElementById('wallet-id').value = w.id;
            document.getElementById('wallet-name').value = w.name;
            const currentBal = w.initialBalance !== undefined ? w.initialBalance : w.balance;
            document.getElementById('wallet-balance').value = formatThousandInput(currentBal);
            const wPrev = document.getElementById('wallet-balance-preview');
            if (wPrev) wPrev.textContent = currentBal !== undefined && currentBal !== '' ? `Rp ${formatThousandInput(currentBal)}` : '';
        }
    } else {
        title.textContent = 'Tambah Dompet';
    }
}

async function saveWallet() {
    const id = document.getElementById('wallet-id').value;
    const name = document.getElementById('wallet-name').value;
    const rawBalance = document.getElementById('wallet-balance').value.replace(/\D/g, '');
    const balance = rawBalance !== '' ? Number(rawBalance) : '';

    if (!name || balance === '') {
        showToast('Mohon lengkapi semua field wajib.', 'error');
        return;
    }

    const data = { name, initialBalance: Number(balance) };
    const localData = { name, initialBalance: Number(balance), balance: Number(balance) };
    const action = id ? 'updateWallet' : 'addWallet';
    const payload = { action, data };
    if (id) payload.id = id;

    const applyWalletUpdate = (newId = null) => {
        if (id) {
            const idx = state.wallets.findIndex(t => t.id == id);
            if (idx >= 0) {
                const oldInit = Number(state.wallets[idx].initialBalance) || 0;
                const oldBal = Number(state.wallets[idx].balance) || 0;
                const diff = Number(balance) - oldInit;
                state.wallets[idx] = {
                    ...state.wallets[idx],
                    name,
                    initialBalance: Number(balance),
                    balance: oldBal + diff
                };
            }
        } else {
            state.wallets.push({ id: newId || Date.now().toString(), active: true, ...localData });
        }
    };

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        applyWalletUpdate();
        showToast('Berhasil disimpan (Mode Preview Lokal)', 'success');
        closeModals();
        renderWalletsGrid();
        return;
    }

    const res = await apiPost(payload);
    if (res && res.success) {
        cache.dashboard = {};
        closeModals();

        applyWalletUpdate(res.data && res.data.id ? res.data.id : null);
        renderWalletsGrid();

        loadWallets(true);
    }
}
function editWallet(id) { openWalletModal(id); }

async function deleteWallet(id) {
    const wallet = state.wallets.find(w => w.id == id);
    const walletLabel = wallet ? `"${wallet.name}" (${formatSensitiveIDR(wallet.balance)})` : 'dompet ini';
    const confirmed = await showConfirmModal({
        title: 'Hapus Dompet?',
        message: `Apakah Anda yakin ingin menghapus dompet ${walletLabel}? Dompet yang masih memiliki riwayat transaksi tidak dapat dihapus.`,
        confirmText: 'Hapus'
    });
    if (!confirmed) return;

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        const hasTx = state.transactions.some(t => t.fromWallet == id || t.toWallet == id || t.walletId == id);
        if (hasTx) {
            showToast('Dompet tidak dapat dihapus karena masih digunakan oleh transaksi.', 'error');
            return;
        }
        state.wallets = state.wallets.filter(w => w.id != id);
        if (state.activeDetailWalletId == id) closeWalletDetail();
        showToast('Berhasil dihapus (Mode Preview Lokal)', 'success');
        renderWalletsGrid();
        renderDashboardWallets();
        populateTxFilterOptions();
        return;
    }

    const res = await apiPost({ action: 'deactivateWallet', id });
    if (res && res.success) {
        cache.dashboard = {};
        cache.wallets = null;
        if (state.activeDetailWalletId == id) closeWalletDetail();
        state.wallets = state.wallets.filter(w => w.id != id);
        renderWalletsGrid();
        renderDashboardWallets();
        populateTxFilterOptions();

        loadWallets(true);
        loadDashboard(true);
    }
}

