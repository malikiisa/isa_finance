// ==========================================
// MATERIAL ANALOG CLOCK PICKER LOGIC
// ==========================================
let clockState = {
    mode: 'hour',
    hour: 12,
    minute: 0,
    period: 'AM'
};

function openClockPicker() {
    const timeVal = document.getElementById('tx-time')?.value || '';
    if (timeVal && timeVal.includes(':')) {
        const [h, m] = timeVal.split(':').map(Number);
        clockState.period = h >= 12 ? 'PM' : 'AM';
        clockState.hour = h % 12 || 12;
        clockState.minute = m || 0;
    } else {
        const now = new Date();
        const curH = now.getHours();
        clockState.period = curH >= 12 ? 'PM' : 'AM';
        clockState.hour = curH % 12 || 12;
        clockState.minute = now.getMinutes();
    }

    clockState.mode = 'hour';
    const modal = document.getElementById('modal-clock-picker');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    renderClockPicker();
    setupClockFaceEvents();
}

function closeClockPicker() {
    const modal = document.getElementById('modal-clock-picker');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

function confirmClockPicker() {
    let h = clockState.hour;
    if (clockState.period === 'PM' && h < 12) h += 12;
    if (clockState.period === 'AM' && h === 12) h = 0;
    const timeStr = `${String(h).padStart(2, '0')}:${String(clockState.minute).padStart(2, '0')}`;
    
    const timeInput = document.getElementById('tx-time');
    if (timeInput) timeInput.value = timeStr;
    closeClockPicker();
}

function setClockMode(mode) {
    clockState.mode = mode;
    renderClockPicker();
}

function setClockPeriod(period) {
    clockState.period = period;
    renderClockHeader();
}

function setClockToNow() {
    const now = new Date();
    const curH = now.getHours();
    clockState.period = curH >= 12 ? 'PM' : 'AM';
    clockState.hour = curH % 12 || 12;
    clockState.minute = now.getMinutes();
    renderClockPicker();
}

function renderClockHeader() {
    const hourBtn = document.getElementById('clock-btn-hour');
    const minBtn = document.getElementById('clock-btn-minute');
    const amBtn = document.getElementById('clock-btn-am');
    const pmBtn = document.getElementById('clock-btn-pm');

    if (hourBtn) {
        hourBtn.textContent = String(clockState.hour).padStart(2, '0');
        if (clockState.mode === 'hour') {
            hourBtn.className = 'px-2.5 py-1 rounded-xl bg-secondary/15 text-secondary font-bold transition-all';
        } else {
            hourBtn.className = 'px-2.5 py-1 rounded-xl text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-low dark:hover:bg-slate-700 transition-all';
        }
    }

    if (minBtn) {
        minBtn.textContent = String(clockState.minute).padStart(2, '0');
        if (clockState.mode === 'minute') {
            minBtn.className = 'px-2.5 py-1 rounded-xl bg-secondary/15 text-secondary font-bold transition-all';
        } else {
            minBtn.className = 'px-2.5 py-1 rounded-xl text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-low dark:hover:bg-slate-700 transition-all';
        }
    }

    if (amBtn && pmBtn) {
        if (clockState.period === 'AM') {
            amBtn.className = 'px-3 py-1 bg-secondary text-white font-bold transition-colors';
            pmBtn.className = 'px-3 py-1 bg-surface-container-low dark:bg-slate-700 text-on-surface-variant dark:text-slate-400 font-semibold transition-colors';
        } else {
            pmBtn.className = 'px-3 py-1 bg-secondary text-white font-bold transition-colors';
            amBtn.className = 'px-3 py-1 bg-surface-container-low dark:bg-slate-700 text-on-surface-variant dark:text-slate-400 font-semibold transition-colors';
        }
    }
}

function renderClockPicker() {
    renderClockHeader();

    const numbersContainer = document.getElementById('clock-numbers');
    const hand = document.getElementById('clock-hand');
    if (!numbersContainer || !hand) return;

    numbersContainer.innerHTML = '';
    const radius = 80;
    const center = 110;

    if (clockState.mode === 'hour') {
        const angle = (clockState.hour % 12) * 30;
        hand.style.transform = `translateX(-50%) rotate(${angle + 180}deg)`;

        for (let h = 1; h <= 12; h++) {
            const rad = (h * 30 - 90) * (Math.PI / 180);
            const x = center + radius * Math.cos(rad);
            const y = center + radius * Math.sin(rad);
            const isSelected = h === clockState.hour;

            const el = document.createElement('div');
            el.className = `absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${isSelected ? 'text-secondary font-bold' : 'text-on-surface dark:text-slate-200'}`;
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
            el.textContent = h;
            numbersContainer.appendChild(el);
        }
    } else {
        const angle = clockState.minute * 6;
        hand.style.transform = `translateX(-50%) rotate(${angle + 180}deg)`;

        for (let m = 0; m < 60; m += 5) {
            const rad = (m * 6 - 90) * (Math.PI / 180);
            const x = center + radius * Math.cos(rad);
            const y = center + radius * Math.sin(rad);
            const isSelected = Math.abs(m - clockState.minute) <= 2;

            const el = document.createElement('div');
            el.className = `absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold transition-colors ${isSelected ? 'text-secondary font-bold' : 'text-on-surface dark:text-slate-200'}`;
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
            el.textContent = String(m).padStart(2, '0');
            numbersContainer.appendChild(el);
        }
    }
}

let clockEventsBound = false;
function setupClockFaceEvents() {
    if (clockEventsBound) return;
    const face = document.getElementById('clock-face');
    if (!face) return;
    clockEventsBound = true;

    const handlePointer = (e) => {
        const rect = face.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;

        let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
        if (deg < 0) deg += 360;

        if (clockState.mode === 'hour') {
            let h = Math.round(deg / 30);
            if (h === 0) h = 12;
            clockState.hour = h;
            renderClockPicker();

            // Auto-switch to minutes mode after selecting hour
            setTimeout(() => {
                if (clockState.mode === 'hour') {
                    clockState.mode = 'minute';
                    renderClockPicker();
                }
            }, 250);
        } else {
            let m = Math.round(deg / 6);
            if (m === 60) m = 0;
            clockState.minute = m;
            renderClockPicker();
        }
    };

    face.addEventListener('click', handlePointer);
    face.addEventListener('touchmove', (e) => {
        e.preventDefault();
        handlePointer(e);
    }, { passive: false });
}
