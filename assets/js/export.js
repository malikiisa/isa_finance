/**
 * Ekspor Laporan Keuangan (CSV & PDF)
 */
function openExportModal() {
    const modal = document.getElementById('modal-export');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.getElementById('export-period').value = 'this_month';
        toggleCustomDateExport();
    }
}

function toggleCustomDateExport() {
    const period = document.getElementById('export-period').value;
    const customDiv = document.getElementById('export-custom-date');
    if (period === 'custom') {
        customDiv.classList.remove('hidden');
    } else {
        customDiv.classList.add('hidden');
    }
}

function getExportDateRange() {
    const period = document.getElementById('export-period').value;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let start = new Date(today);
    let end = new Date(today);
    end.setHours(23, 59, 59, 999);

    if (period === 'this_week') {
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        start.setDate(diff);
    } else if (period === 'this_month') {
        start = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (period === 'this_year') {
        start = new Date(today.getFullYear(), 0, 1);
    } else if (period === 'custom') {
        const customStart = document.getElementById('export-start').value;
        const customEnd = document.getElementById('export-end').value;
        if (!customStart || !customEnd) return null;
        start = new Date(customStart);
        start.setHours(0, 0, 0, 0);
        end = new Date(customEnd);
        end.setHours(23, 59, 59, 999);
    }

    return { start, end };
}

function exportData(format) {
    let filteredTx = [];
    let start = null;
    let end = null;

    const isModalOpen = !document.getElementById('modal-export')?.classList.contains('hidden');
    const modalRange = getExportDateRange();

    if (isModalOpen && modalRange) {
        start = modalRange.start;
        end = modalRange.end;
        filteredTx = state.transactions.filter(tx => {
            if (!tx.date) return false;
            const txDate = new Date(tx.date);
            return txDate >= start && txDate <= end;
        }).sort((a, b) => getTxTimestamp(a) - getTxTimestamp(b));
    } else if (reportsState.cachedTxList && reportsState.cachedTxList.length > 0) {
        filteredTx = reportsState.cachedTxList.slice().sort((a, b) => getTxTimestamp(a) - getTxTimestamp(b));
        const reportRange = getReportsDateRange();
        start = reportRange ? new Date(reportRange.startStr) : new Date(filteredTx[0]?.date || Date.now());
        end = reportRange ? new Date(reportRange.endStr) : new Date();
    } else {
        const reportRange = getReportsDateRange();
        filteredTx = state.transactions.filter(tx => {
            if (!tx.date) return false;
            if (reportRange) {
                if (tx.date < reportRange.startStr || tx.date > reportRange.endStr) return false;
            }
            return true;
        }).sort((a, b) => getTxTimestamp(a) - getTxTimestamp(b));
        start = reportRange ? new Date(reportRange.startStr) : new Date(filteredTx[0]?.date || Date.now());
        end = reportRange ? new Date(reportRange.endStr) : new Date();
    }

    if (filteredTx.length === 0) {
        showToast('Tidak ada transaksi pada periode yang dipilih.', 'error');
        return;
    }

    let totalIncome = 0;
    let totalExpense = 0;
    filteredTx.forEach(tx => {
        if (tx.type === 'income') totalIncome += (Number(tx.amount) || 0);
        if (tx.type === 'expense') totalExpense += (Number(tx.amount) || 0);
    });

    const startFormatted = start ? start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const endFormatted = end ? end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const periodStr = startFormatted === endFormatted ? startFormatted : `${startFormatted} - ${endFormatted}`;

    if (format === 'csv') {
        let csv = 'Tanggal & Waktu,Tipe,Kategori,Dompet,Jumlah,Catatan\n';
        filteredTx.forEach(tx => {
            const dateStr = formatDateTime(tx.date, tx.time);
            const typeStr = tx.type === 'income' ? 'Pemasukan' : (tx.type === 'expense' ? 'Pengeluaran' : 'Transfer');
            const catStr = tx.category || '';
            const walletStr = tx.type === 'transfer' ? `${tx.fromWalletName} -> ${tx.toWalletName}` : tx.walletName;
            const amountStr = tx.amount;
            const noteStr = (tx.note || '').replace(/,/g, ' ');
            csv += `"${dateStr}","${typeStr}","${catStr}","${walletStr}","${amountStr}","${noteStr}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `Laporan_Keuangan_${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        closeModals();
        showToast('Laporan CSV berhasil diunduh.', 'success');
    } else if (format === 'pdf') {
        const jsPDFClass = window.jspdf ? (window.jspdf.jsPDF || window.jspdf) : window.jsPDF;
        if (!jsPDFClass) {
            showToast('Library PDF belum termuat. Periksa koneksi internet Anda.', 'error');
            return;
        }

        const doc = new jsPDFClass();

        doc.setFontSize(16);
        doc.setFont("helvetica", "bold");
        doc.text("Laporan Keuangan", 14, 20);

        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.text(`Periode: ${periodStr}`, 14, 28);

        doc.text(`Total Pemasukan: ${formatIDR(totalIncome)}`, 14, 35);
        doc.text(`Total Pengeluaran: ${formatIDR(totalExpense)}`, 14, 41);
        doc.text(`Surplus/Defisit: ${formatIDR(totalIncome - totalExpense)}`, 14, 47);

        const tableColumn = ["Tanggal & Waktu", "Tipe", "Kategori", "Dompet", "Jumlah", "Catatan"];
        const tableRows = [];

        filteredTx.forEach(tx => {
            const dateStr = formatDateTime(tx.date, tx.time);
            const typeStr = tx.type === 'income' ? 'Pemasukan' : (tx.type === 'expense' ? 'Pengeluaran' : 'Transfer');
            const catStr = tx.category || '-';
            const walletStr = tx.type === 'transfer' ? `${tx.fromWalletName} -> ${tx.toWalletName}` : (tx.walletName || '-');
            const amountStr = formatIDR(tx.amount);
            const noteStr = tx.note || '-';

            tableRows.push([dateStr, typeStr, catStr, walletStr, amountStr, noteStr]);
        });

        if (typeof doc.autoTable === 'function') {
            doc.autoTable({
                startY: 55,
                head: [tableColumn],
                body: tableRows,
                theme: 'grid',
                headStyles: { fillColor: [0, 108, 73] },
                styles: { fontSize: 8 }
            });
        }

        doc.save(`Laporan_Keuangan_${Date.now()}.pdf`);
        closeModals();
        showToast('Laporan PDF berhasil diunduh.', 'success');
    }
}
