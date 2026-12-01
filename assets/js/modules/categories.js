/**
 * Modul Halaman & CRUD Kategori
 */
async function loadCategories(forceRefresh = false) {
    if (!API_BASE_URL.includes("MASUKKAN_URL")) {
        const isStale = !cache.categories || (Date.now() - cache.categories >= CACHE_DURATION);
        if (state.categories.length === 0 && (forceRefresh || isStale)) {
            const skeleton = `<div class="flex flex-col gap-3">${renderCategorySkeleton(3)}</div>`;
            document.getElementById('cat-income-list').innerHTML = skeleton;
            document.getElementById('cat-expense-list').innerHTML = skeleton;
        }
        await loadCategoriesData(forceRefresh);
    }
    renderCategories();
}

function renderCategories() {
    const incContainer = document.getElementById('cat-income-list');
    const expContainer = document.getElementById('cat-expense-list');

    const incomeCats = state.categories.filter(c => c.type === 'income');
    const expenseCats = state.categories.filter(c => c.type === 'expense');

    const renderItem = (cat) => `
        <div class="flex items-center justify-between p-3 border border-outline/10 dark:border-slate-700 rounded-xl hover:bg-surface-container-low dark:bg-slate-700 transition-colors group">
            <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full ${cat.type === 'income' ? 'bg-secondary' : 'bg-error'}"></span>
                <span class="font-medium text-sm">${cat.name}</span>
            </div>
            <div class="flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                <button onclick="editCategory('${cat.id}')" class="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-secondary rounded-lg hover:bg-surface-container dark:bg-slate-600"><span class="material-symbols-outlined text-sm">edit</span></button>
                <button onclick="deleteCategory('${cat.id}')" class="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-error rounded-lg hover:bg-error/10"><span class="material-symbols-outlined text-sm">delete</span></button>
            </div>
        </div>
    `;

    incContainer.innerHTML = incomeCats.length ? incomeCats.map(renderItem).join('') : `<p class="text-sm text-on-surface-variant dark:text-slate-400 p-4 text-center bg-surface-container-low dark:bg-slate-700/50 rounded-xl">Belum ada kategori pemasukan.</p>`;
    expContainer.innerHTML = expenseCats.length ? expenseCats.map(renderItem).join('') : `<p class="text-sm text-on-surface-variant dark:text-slate-400 p-4 text-center bg-surface-container-low dark:bg-slate-700/50 rounded-xl">Belum ada kategori pengeluaran.</p>`;
}

function openCategoryModal(id = null) {
    const modal = document.getElementById('modal-category');
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const title = document.getElementById('cat-modal-title');
    const form = document.getElementById('form-category');
    form.reset();
    document.getElementById('cat-id').value = '';

    if (id) {
        title.textContent = 'Edit Kategori';
        const c = state.categories.find(c => c.id == id);
        if (c) {
            document.getElementById('cat-id').value = c.id;
            document.getElementById('cat-name').value = c.name;
            document.getElementById('cat-type').value = c.type;
        }
    } else {
        title.textContent = 'Tambah Kategori';
    }
}

async function saveCategory() {
    const id = document.getElementById('cat-id').value;
    const name = document.getElementById('cat-name').value;
    const type = document.getElementById('cat-type').value;

    if (!name || !type) {
        showToast('Mohon lengkapi semua field wajib.', 'error');
        return;
    }

    const data = { name, type };
    const action = id ? 'updateCategory' : 'addCategory';
    const payload = { action, data };
    if (id) payload.id = id;

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        if (id) {
            const idx = state.categories.findIndex(t => t.id == id);
            state.categories[idx] = { id, ...data };
        } else {
            state.categories.push({ id: Date.now().toString(), ...data });
        }
        showToast('Berhasil disimpan (Mode Preview Lokal)', 'success');
        closeModals();
        renderCategories();
        return;
    }

    const res = await apiPost(payload);
    if (res && res.success) {
        closeModals();

        if (id) {
            const idx = state.categories.findIndex(t => t.id == id);
            if (idx >= 0) state.categories[idx] = { id, ...data };
        } else {
            const newId = res.data && res.data.id ? res.data.id : Date.now().toString();
            state.categories.push({ id: newId, ...data });
        }
        renderCategories();

        loadCategories(true);
    }
}
function editCategory(id) { openCategoryModal(id); }

async function deleteCategory(id) {
    const cat = state.categories.find(c => c.id == id);
    const catLabel = cat ? `"${cat.name}"` : 'kategori ini';
    const confirmed = await showConfirmModal({
        title: 'Hapus Kategori?',
        message: `Apakah Anda yakin ingin menghapus kategori ${catLabel}?`,
        confirmText: 'Hapus'
    });
    if (!confirmed) return;

    if (API_BASE_URL.includes("MASUKKAN_URL")) {
        state.categories = state.categories.filter(t => t.id != id);
        showToast('Berhasil dihapus (Mode Preview Lokal)', 'success');
        renderCategories();
        return;
    }

    const res = await apiPost({ action: 'deleteCategory', id });
    if (res && res.success) {
        state.categories = state.categories.filter(t => t.id != id);
        renderCategories();

        loadCategories(true);
    }
}

