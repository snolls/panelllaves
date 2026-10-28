/* ========================================================
   KEYCONTROL PRO - CLIENT APPLICATION LOGIC
   ======================================================== */

// Global State
let keys = [];
let workers = [];
let movements = [];
let administrators = [];
let currentFilter = 'ALL';
let currentSearch = '';
let currentHistoryFilter = 'ALL';

let selectedKey = null;
let adminEnteredPin = '';
let isAuthenticatedAdmin = false;
let selectedAdminId = null;
let currentAdminUser = null;
let adminSearchTerm = '';

// Signature pads
let borrowCanvas, borrowCtx, hasBorrowSig = false;
let returnCanvas, returnCtx, hasReturnSig = false;

// Intervals
let clockInterval = null;
let elapsedUpdateInterval = null;

// Icons mapping by category
const CATEGORY_ICONS = {
  'IT / Servidores': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect><rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect><line x1="6" y1="6" x2="6.01" y2="6"></line><line x1="6" y1="18" x2="6.01" y2="18"></line></svg>`,
  'Almacén': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
  'Electricidad': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
  'Mantenimiento': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>`,
  'Administración': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>`,
  'Vehículos': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>`,
  'Servicios': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path></svg>`,
  'Seguridad': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`
};

function getCategoryIcon(cat) {
  return CATEGORY_ICONS[cat] || `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7.5" cy="15.5" r="5.5"></circle><path d="m11.5 11.5 8.5-8.5v4h4v4h-2v2h-2v2"></path></svg>`;
}

// Initializing
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initSignaturePads();
  initNavigation();
  initKeypad();
  initModals();
  loadAllData();

  elapsedUpdateInterval = setInterval(() => {
    updateElapsedTimers();
  }, 30000);
});

/* ========================================================
   CLOCK & DATE
   ======================================================== */
function initClock() {
  const clockEl = document.getElementById('liveClock');
  const dateEl = document.getElementById('liveDate');

  function update() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    if (clockEl) clockEl.textContent = `${h}:${m}:${s}`;

    if (dateEl) {
      const opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      dateEl.textContent = now.toLocaleDateString('es-ES', opts);
    }
  }

  update();
  clockInterval = setInterval(update, 1000);
}

/* ========================================================
   DATA LOADERS
   ======================================================== */
function hasBridge() {
  return typeof window.AndroidBridge !== 'undefined';
}

function loadAllData() {
  loadKeys();
  loadWorkers();
  loadMovements();
  loadSettings();
  loadAdministrators();
}

function loadKeys() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getKeys();
      keys = JSON.parse(json);
    } else {
      const local = localStorage.getItem('mock_keys');
      if (local) {
        keys = JSON.parse(local);
      } else {
        keys = getInitialMockKeys();
        saveMockKeys();
      }
    }
  } catch (e) {
    console.error('Error loading keys:', e);
    keys = [];
  }
  renderKeys();
  updateStats();
}

function loadWorkers() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getWorkers();
      workers = JSON.parse(json);
    } else {
      const local = localStorage.getItem('mock_workers');
      if (local) {
        workers = JSON.parse(local);
      } else {
        workers = getInitialMockWorkers();
        localStorage.setItem('mock_workers', JSON.stringify(workers));
      }
    }
  } catch (e) {
    console.error('Error loading workers:', e);
    workers = [];
  }
  renderAdminWorkers();
}

function loadMovements() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getMovements(100);
      movements = JSON.parse(json);
    } else {
      const local = localStorage.getItem('mock_movements');
      movements = local ? JSON.parse(local) : [];
    }
  } catch (e) {
    console.error('Error loading movements:', e);
    movements = [];
  }
  renderHistory();
}

function loadSettings() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getSettings();
      const s = JSON.parse(json);
      const chkScreen = document.getElementById('chkKeepScreenOn');
      const chkKiosk = document.getElementById('chkKioskMode');
      if (chkScreen && s.keep_screen_on) chkScreen.checked = (s.keep_screen_on === 'true');
      if (chkKiosk && s.kiosk_mode) chkKiosk.checked = (s.kiosk_mode === 'true');
    }
  } catch (e) {
    console.error('Error loading settings:', e);
  }
}

function loadAdministrators() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getAdministrators();
      administrators = JSON.parse(json);
    } else {
      const local = localStorage.getItem('mock_admins');
      if (local) {
        administrators = JSON.parse(local).filter(a => a.role !== 'Responsable de Seguridad');
        localStorage.setItem('mock_admins', JSON.stringify(administrators));
      } else {
        const defaultPin = localStorage.getItem('mock_admin_pin') || '1234';
        administrators = [
          { id: 1, name: 'Administrador Principal', pin: defaultPin, role: 'Administrador Total', created_at: Date.now() },
          { id: 2, name: 'Roberto Sánchez', pin: '2345', role: 'Supervisor de Turno', created_at: Date.now() }
        ];
        localStorage.setItem('mock_admins', JSON.stringify(administrators));
      }
    }
  } catch (e) {
    console.error('Error loading administrators:', e);
    administrators = [];
  }

  if (!selectedAdminId || !administrators.some(a => a.id === selectedAdminId)) {
    if (administrators.length > 0) {
      selectedAdminId = administrators[0].id;
    }
  }

  renderAdminUsers();
  renderAdminLoginChips();
}

/* ========================================================
   RENDER KEYS GRID
   ======================================================== */
function renderKeys() {
  const grid = document.getElementById('keysGrid');
  if (!grid) return;

  const filtered = keys.filter(k => {
    if (currentFilter === 'AVAILABLE' && k.status !== 'AVAILABLE') return false;
    if (currentFilter === 'IN_USE' && k.status !== 'IN_USE') return false;
    if (currentSearch) {
      const s = currentSearch.toLowerCase();
      const matchName = k.name && k.name.toLowerCase().includes(s);
      const matchCode = k.code && k.code.toLowerCase().includes(s);
      const matchLoc = k.location && k.location.toLowerCase().includes(s);
      const matchBorrower = k.current_borrower_name && k.current_borrower_name.toLowerCase().includes(s);
      return matchName || matchCode || matchLoc || matchBorrower;
    }
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 50px 20px; color: var(--text-tertiary);">
        <p style="font-size: 1.15rem; color: #FFFFFF; font-weight: 700; margin-bottom: 6px;">No se encontraron llaves</p>
        <span style="font-size: 0.88rem;">Intente limpiar el buscador o cambiar el filtro superior.</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map((k, index) => {
    const isAvail = (k.status === 'AVAILABLE');
    const slotClass = isAvail ? 'slot-available' : 'slot-in-use';
    const iconSvg = getCategoryIcon(k.category);

    let borrowerHtml = '';
    if (!isAvail) {
      const elapsedStr = getElapsedString(k.current_borrow_time);
      borrowerHtml = `
        <div class="borrower-info-panel">
          <div class="borrower-data-row">
            <span class="b-label">En posesión:</span>
            <span class="b-val-bold">${escapeHtml(k.current_borrower_name || '-')}</span>
          </div>
          <div class="borrower-data-row">
            <span class="b-label">Motivo:</span>
            <span>${escapeHtml(k.current_reason || 'Sin especificar')}</span>
          </div>
          <div class="borrower-data-row">
            <span class="b-label">Tiempo prestada:</span>
            <span class="b-timer">${elapsedStr}</span>
          </div>
        </div>
      `;
    }

    const actionButton = isAvail
      ? `<button class="btn-card-action btn-action-borrow" onclick="openBorrowModal(${k.id})">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
             <circle cx="7.5" cy="15.5" r="5.5"></circle>
             <path d="m11.5 11.5 8.5-8.5v4h4v4h-2v2h-2v2"></path>
           </svg>
           <span>RETIRAR LLAVE</span>
         </button>`
      : `<button class="btn-card-action btn-action-return" onclick="openReturnModal(${k.id})">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
             <polyline points="9 14 4 9 9 4"></polyline>
             <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
           </svg>
           <span>DEVOLVER LLAVE</span>
         </button>`;

    const statusChip = isAvail
      ? `<div class="status-chip chip-status-avail"><span class="live-pulse-dot"></span><span>DISPONIBLE</span></div>`
      : `<div class="status-chip chip-status-used"><span class="live-pulse-dot"></span><span>EN POSESIÓN</span></div>`;

    return `
      <div class="key-slot-card ${slotClass}" id="card-key-${k.id}">
        <div class="card-header-row">
          <span class="card-cat-badge">${escapeHtml(k.category || 'General')}</span>
          <span class="card-code-pill">${escapeHtml(k.code)}</span>
        </div>
        
        <div class="card-main-info">
          <div class="key-avatar-box">
            ${iconSvg}
          </div>
          <div class="key-text-wrap">
            <h3 class="key-card-title">${escapeHtml(k.name)}</h3>
            <div class="key-card-location">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              <span>${escapeHtml(k.location || 'Sin sala especificada')}</span>
            </div>
          </div>
        </div>

        ${borrowerHtml}

        <div class="card-bottom-bar">
          ${statusChip}
          ${actionButton}
        </div>
      </div>
    `;
  }).join('');
}

function updateStats() {
  const availCount = keys.filter(k => k.status === 'AVAILABLE').length;
  const inUseCount = keys.filter(k => k.status === 'IN_USE').length;
  const totalCount = keys.length;

  const statAvail = document.getElementById('statAvailable');
  const statInUse = document.getElementById('statInUse');
  const cntAll = document.getElementById('filterCountAll');
  const cntAvail = document.getElementById('filterCountAvail');
  const cntUsed = document.getElementById('filterCountUsed');

  if (statAvail) statAvail.textContent = availCount;
  if (statInUse) statInUse.textContent = inUseCount;
  if (cntAll) cntAll.textContent = totalCount;
  if (cntAvail) cntAvail.textContent = availCount;
  if (cntUsed) cntUsed.textContent = inUseCount;
}

function updateElapsedTimers() {
  if (keys.some(k => k.status === 'IN_USE')) {
    renderKeys();
  }
}

function getElapsedString(timestamp) {
  if (!timestamp) return '-';
  const diffMs = Date.now() - timestamp;
  if (diffMs < 0) return 'Ahora';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function getInitials(name) {
  if (!name) return '??';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

/* ========================================================
   RENDER HISTORY
   ======================================================== */
function renderHistory() {
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;

  const filtered = movements.filter(m => {
    if (currentHistoryFilter === 'ACTIVE' && m.status !== 'ACTIVE') return false;
    if (currentHistoryFilter === 'RETURNED' && m.status !== 'RETURNED') return false;
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 40px; color: var(--text-tertiary);">
          <div style="font-size: 1.05rem; color: #FFFFFF; font-weight: 700; margin-bottom: 4px;">Sin movimientos registrados</div>
          <span style="font-size: 0.84rem;">Los préstamos y devoluciones de llaves aparecerán aquí en tiempo real.</span>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map((m, idx) => {
    // Clean formatted ID: REG-001 instead of timestamp
    const regId = `REG-${String(filtered.length - idx).padStart(3, '0')}`;

    const borrowDate = m.borrow_time ? new Date(m.borrow_time).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    }) : '-';

    const returnDate = m.return_time ? new Date(m.return_time).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    }) : '<strong style="color:#FBBF24;">EN CURSO</strong>';

    let durationStr = 'En curso';
    if (m.return_time && m.borrow_time) {
      const min = Math.floor((m.return_time - m.borrow_time) / 60000);
      if (min < 60) durationStr = `${min} min`;
      else durationStr = `${Math.floor(min / 60)}h ${min % 60}m`;
    }

    const isDone = (m.status === 'RETURNED');
    const statusBadge = isDone
      ? `<span class="td-badge-done">Devuelta</span>`
      : `<span class="td-badge-active">En posesión</span>`;

    const initials = getInitials(m.borrower_name);

    return `
      <tr>
        <td><span class="td-id-badge">${regId}</span></td>
        <td>
          <div class="td-key-title">${escapeHtml(m.key_name)}</div>
          <span class="td-key-code">${escapeHtml(m.key_code)}</span>
        </td>
        <td>
          <div class="td-worker-cell">
            <div class="worker-avatar-circle">${initials}</div>
            <span class="td-worker-name">${escapeHtml(m.borrower_name)}</span>
          </div>
        </td>
        <td>
          <div style="color:#FFFFFF;font-weight:600;">${escapeHtml(m.borrower_dept || '-')}</div>
          <div style="font-size:0.8rem;color:var(--text-tertiary);">${escapeHtml(m.reason || '-')}</div>
        </td>
        <td style="font-variant-numeric: tabular-nums;">${borrowDate}</td>
        <td style="font-variant-numeric: tabular-nums;">${returnDate}</td>
        <td style="font-weight:700;color:#FFFFFF;">${durationStr}</td>
        <td>${statusBadge}</td>
        <td style="text-align: right;">
          <button class="btn-slip-view" onclick="openSlipModal(${m.id})">Justificante</button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ========================================================
   MODAL: RETIRAR LLAVE
   ======================================================== */
window.openBorrowModal = function(keyId) {
  selectedKey = keys.find(k => k.id === keyId);
  if (!selectedKey) return;

  vibrate(30);

  document.getElementById('borrowModalKeyName').textContent = selectedKey.name;
  document.getElementById('borrowModalKeyCode').textContent = selectedKey.code;
  const locEl = document.getElementById('borrowModalKeyLoc');
  if (locEl) locEl.textContent = selectedKey.location || 'Instalación General';

  document.getElementById('borrowInputName').value = '';
  document.getElementById('borrowInputDept').value = '';

  // Render quick chips for workers
  const chipsContainer = document.getElementById('quickWorkersBorrow');
  chipsContainer.innerHTML = workers.map(w => `
    <button type="button" class="chip-item" onclick="selectQuickWorker('${escapeHtml(w.name)}', '${escapeHtml(w.department || '')}')">
      👤 ${escapeHtml(w.name)}
    </button>
  `).join('');

  clearBorrowSignature();
  document.getElementById('modalBorrow').classList.remove('hidden');
};

window.selectQuickWorker = function(name, dept) {
  vibrate(20);
  document.getElementById('borrowInputName').value = name;
  document.getElementById('borrowInputDept').value = dept;

  const chips = document.querySelectorAll('#quickWorkersBorrow .chip-item');
  chips.forEach(c => {
    if (c.textContent.includes(name)) c.classList.add('selected');
    else c.classList.remove('selected');
  });
};

function confirmBorrow() {
  if (!selectedKey) return;

  const name = document.getElementById('borrowInputName').value.trim();
  const dept = document.getElementById('borrowInputDept').value.trim();
  const reason = 'Custodia autorizada';

  if (!name) {
    showToast('Por favor, indica el nombre del responsable', true);
    document.getElementById('borrowInputName').focus();
    return;
  }

  if (!hasBorrowSig) {
    showToast('La firma en pantalla es obligatoria', true);
    return;
  }

  const sigBase64 = borrowCanvas.toDataURL('image/png');

  if (hasBridge()) {
    const resStr = window.AndroidBridge.borrowKey(selectedKey.id, name, dept, reason, sigBase64);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'Error al retirar la llave', true);
      return;
    }
  } else {
    // Mock local save
    selectedKey.status = 'IN_USE';
    selectedKey.current_borrower_name = name;
    selectedKey.current_borrower_dept = dept;
    selectedKey.current_reason = reason;
    selectedKey.current_borrow_time = Date.now();
    selectedKey.current_movement_id = Date.now();

    movements.unshift({
      id: selectedKey.current_movement_id,
      key_id: selectedKey.id,
      key_name: selectedKey.name,
      key_code: selectedKey.code,
      borrower_name: name,
      borrower_dept: dept,
      reason: reason,
      borrow_time: selectedKey.current_borrow_time,
      borrow_signature: sigBase64,
      return_time: null,
      return_notes: null,
      status: 'ACTIVE'
    });
    saveMockKeys();
    localStorage.setItem('mock_movements', JSON.stringify(movements));
  }

  vibrate(50);
  showToast(`Llave ${selectedKey.code} entregada a ${name}`);
  closeModals();
  loadKeys();
  loadMovements();
}

/* ========================================================
   MODAL: DEVOLVER LLAVE
   ======================================================== */
window.openReturnModal = function(keyId) {
  selectedKey = keys.find(k => k.id === keyId);
  if (!selectedKey) return;

  vibrate(30);

  document.getElementById('returnModalKeyName').textContent = selectedKey.name;
  document.getElementById('returnModalKeyCode').textContent = selectedKey.code;

  document.getElementById('returnBorrowerName').textContent = selectedKey.current_borrower_name || '-';
  document.getElementById('returnBorrowerDept').textContent = selectedKey.current_borrower_dept || '-';
  document.getElementById('returnReason').textContent = selectedKey.current_reason || '-';

  const bTime = selectedKey.current_borrow_time ? new Date(selectedKey.current_borrow_time).toLocaleTimeString('es-ES', {
    hour: '2-digit', minute: '2-digit'
  }) : '-';
  document.getElementById('returnBorrowTime').textContent = bTime;
  document.getElementById('returnElapsed').textContent = getElapsedString(selectedKey.current_borrow_time);

  document.getElementById('returnInputNotes').value = '';
  clearReturnSignature();

  document.getElementById('modalReturn').classList.remove('hidden');
};

function confirmReturn() {
  if (!selectedKey) return;

  if (!hasReturnSig) {
    showToast('La firma en pantalla es obligatoria para devolver', true);
    return;
  }

  const notes = document.getElementById('returnInputNotes').value.trim();
  const returnSig = returnCanvas.toDataURL('image/png');

  if (hasBridge()) {
    const resStr = window.AndroidBridge.returnKey(selectedKey.id, notes, returnSig);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'Error al devolver la llave', true);
      return;
    }
  } else {
    const mov = movements.find(m => m.id === selectedKey.current_movement_id);
    if (mov) {
      mov.return_time = Date.now();
      mov.return_notes = notes;
      mov.return_signature = returnSig;
      mov.status = 'RETURNED';
    }
    selectedKey.status = 'AVAILABLE';
    selectedKey.current_borrower_name = null;
    selectedKey.current_borrower_dept = null;
    selectedKey.current_reason = null;
    selectedKey.current_borrow_time = null;
    selectedKey.current_movement_id = null;

    saveMockKeys();
    localStorage.setItem('mock_movements', JSON.stringify(movements));
  }

  vibrate(50);
  showToast(`Llave ${selectedKey.code} devuelta con éxito`);
  closeModals();
  loadKeys();
  loadMovements();
}

/* ========================================================
   MODAL: JUSTIFICANTE DE AUDITORIA
   ======================================================== */
window.openSlipModal = function(movementId) {
  const mov = movements.find(m => m.id === movementId);
  if (!mov) return;

  vibrate(20);

  document.getElementById('slipKeyName').textContent = mov.key_name;
  document.getElementById('slipCode').textContent = `${mov.key_code}`;

  const borrowDate = mov.borrow_time ? new Date(mov.borrow_time).toLocaleString('es-ES') : '-';
  const returnDate = mov.return_time ? new Date(mov.return_time).toLocaleString('es-ES') : 'EN USO ACTIVO';

  let durationMin = 'En curso';
  if (mov.return_time && mov.borrow_time) {
    const min = Math.floor((mov.return_time - mov.borrow_time) / 60000);
    durationMin = `${min} minutos`;
  }

  const sigHtml = mov.borrow_signature
    ? `<img src="${mov.borrow_signature}" style="max-width:100%; height:80px; border:1px solid rgba(56, 189, 248, 0.3); border-radius:6px; background:#0B1120; display:block; margin-top:6px; padding:4px;">`
    : `<span style="color:var(--text-tertiary);font-style:italic;">Sin firma registrada</span>`;

  document.getElementById('slipContent').innerHTML = `
    <div style="background:rgba(255,255,255,0.02); border-radius:12px; padding:18px; border:1px solid var(--border-subtle);">
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Código Llave:</span>
        <span style="color:#38BDF8; font-family:monospace; font-weight:700;">${escapeHtml(mov.key_code)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Responsable:</span>
        <strong style="color:#FFF;">${escapeHtml(mov.borrower_name)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Departamento:</span>
        <span>${escapeHtml(mov.borrower_dept || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Motivo:</span>
        <span>${escapeHtml(mov.reason || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Fecha Retirada:</span>
        <span style="font-variant-numeric:tabular-nums;">${borrowDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Fecha Devolución:</span>
        <span style="font-variant-numeric:tabular-nums;">${returnDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:14px;">
        <span style="color:var(--text-tertiary);">Tiempo total en uso:</span>
        <strong style="color:#34D399;">${durationMin}</strong>
      </div>
      ${mov.return_notes ? `
        <div style="margin-bottom:14px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px;">
          <span style="color:var(--text-tertiary);font-size:0.8rem;display:block;">Observaciones al devolver:</span>
          <p style="margin-top:2px;color:#FFF;">${escapeHtml(mov.return_notes)}</p>
        </div>` : ''}
      <div>
        <span style="color:var(--text-tertiary);font-size:0.82rem;display:block;">Firma capturada al retirar:</span>
        ${sigHtml}
      </div>
    </div>
  `;

  document.getElementById('modalSlip').classList.remove('hidden');
};

/* ========================================================
   CANVAS SIGNATURE
   ======================================================== */
function initSignaturePads() {
  borrowCanvas = document.getElementById('canvasBorrowSignature');
  if (borrowCanvas) {
    borrowCtx = borrowCanvas.getContext('2d');
    setupCanvas(borrowCanvas, borrowCtx, () => { hasBorrowSig = true; });
  }

  returnCanvas = document.getElementById('canvasReturnSignature');
  if (returnCanvas) {
    returnCtx = returnCanvas.getContext('2d');
    setupCanvas(returnCanvas, returnCtx, () => { hasReturnSig = true; });
  }

  document.getElementById('btnClearBorrowSig')?.addEventListener('click', clearBorrowSignature);
  document.getElementById('btnClearReturnSig')?.addEventListener('click', clearReturnSignature);
}

function setupCanvas(canvas, ctx, onDrawCallback) {
  let isDown = false;

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  function start(e) {
    e.preventDefault();
    isDown = true;
    const { x, y } = getPos(e);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (onDrawCallback) onDrawCallback();
  }

  function move(e) {
    if (!isDown) return;
    e.preventDefault();
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function end(e) {
    if (!isDown) return;
    e.preventDefault();
    isDown = false;
  }

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);

  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchmove', move, { passive: false });
  window.addEventListener('touchend', end, { passive: false });
}

function clearBorrowSignature() {
  if (!borrowCanvas || !borrowCtx) return;
  borrowCtx.clearRect(0, 0, borrowCanvas.width, borrowCanvas.height);
  hasBorrowSig = false;
}

function clearReturnSignature() {
  if (!returnCanvas || !returnCtx) return;
  returnCtx.clearRect(0, 0, returnCanvas.width, returnCanvas.height);
  hasReturnSig = false;
}

/* ========================================================
   KEYPAD & PIN
   ======================================================== */
function initKeypad() {
  const keypad = document.querySelector('.pin-keypad-grid');
  if (!keypad) return;

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.keypad-touch-btn');
    if (!btn) return;

    vibrate(25);
    const key = btn.dataset.key;
    if (key === 'C') {
      adminEnteredPin = '';
    } else if (key === 'BACK') {
      adminEnteredPin = adminEnteredPin.slice(0, -1);
    } else if (adminEnteredPin.length < 4) {
      adminEnteredPin += key;
    }

    updatePinDots();

    if (adminEnteredPin.length === 4) {
      setTimeout(verifyPin, 100);
    }
  });

  const searchInput = document.getElementById('inputSearchAdmin');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      adminSearchTerm = e.target.value.trim();
      renderAdminLoginChips();
    });
  }
}

function updatePinDots() {
  const dots = document.querySelectorAll('#pinDots .pin-dot');
  dots.forEach((dot, idx) => {
    if (idx < adminEnteredPin.length) dot.classList.add('filled');
    else dot.classList.remove('filled');
  });
  document.getElementById('pinErrorMessage').textContent = '';
}

function renderAdminLoginChips() {
  const container = document.getElementById('adminUserChips');
  if (!container) return;

  const countPill = document.getElementById('adminCountPill');
  if (countPill) countPill.textContent = `${administrators.length} usuario${administrators.length === 1 ? '' : 's'}`;

  if (administrators.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:24px;">No hay administradores registrados</div>`;
    updateLockActiveUser(null);
    return;
  }

  // Filtrado por buscador
  const filtered = administrators.filter(a => {
    if (!adminSearchTerm) return true;
    const s = adminSearchTerm.toLowerCase();
    return (a.name && a.name.toLowerCase().includes(s)) || (a.role && a.role.toLowerCase().includes(s));
  });

  if (filtered.length === 0) {
    container.innerHTML = `<div style="font-size:0.82rem;color:var(--text-muted);text-align:center;padding:24px;">Sin resultados para "${escapeHtml(adminSearchTerm)}"</div>`;
    return;
  }

  if (!selectedAdminId || !administrators.some(a => a.id === selectedAdminId)) {
    selectedAdminId = filtered[0].id;
  }

  const selectedAdmin = administrators.find(a => a.id === selectedAdminId);
  updateLockActiveUser(selectedAdmin);

  container.innerHTML = filtered.map(a => {
    const isSelected = (a.id === selectedAdminId);
    const initial = (a.name && a.name.trim().length > 0) ? a.name.trim().charAt(0).toUpperCase() : 'A';
    const roleClass = (a.role === 'Administrador Total') ? 'total' : 'supervisor';
    return `
      <div class="admin-card-item ${isSelected ? 'selected' : ''}" onclick="selectAdminUser(${a.id})">
        <div class="admin-card-avatar">${escapeHtml(initial)}</div>
        <div class="admin-card-meta">
          <strong>${escapeHtml(a.name)}</strong>
          <span class="role-tag ${roleClass}">${escapeHtml(a.role || 'Administrador')}</span>
        </div>
        ${isSelected ? '<span style="color:#38BDF8;font-size:1.15rem;font-weight:bold;">✓</span>' : ''}
      </div>
    `;
  }).join('');
}

function updateLockActiveUser(admin) {
  const nameEl = document.getElementById('lockSelectedAdminName');
  const roleEl = document.getElementById('lockSelectedAdminRole');
  const avatarEl = document.getElementById('lockSelectedAdminAvatar');

  if (admin) {
    if (nameEl) nameEl.textContent = admin.name;
    if (roleEl) {
      roleEl.textContent = admin.role || 'Administrador';
      roleEl.className = `role-tag ${admin.role === 'Administrador Total' ? 'total' : 'supervisor'}`;
    }
    if (avatarEl) {
      const initial = (admin.name && admin.name.trim().length > 0) ? admin.name.trim().charAt(0).toUpperCase() : '👤';
      avatarEl.textContent = initial;
    }
  } else {
    if (nameEl) nameEl.textContent = 'Selecciona un usuario';
    if (roleEl) roleEl.textContent = '-';
    if (avatarEl) avatarEl.textContent = '👤';
  }
}

window.selectAdminUser = function(id) {
  selectedAdminId = id;
  adminEnteredPin = '';
  updatePinDots();
  const errEl = document.getElementById('pinErrorMessage');
  if (errEl) errEl.textContent = '';
  renderAdminLoginChips();
};

function verifyPin() {
  if (!selectedAdminId) {
    const errEl = document.getElementById('pinErrorMessage');
    if (errEl) errEl.textContent = 'Selecciona un usuario administrador';
    adminEnteredPin = '';
    updatePinDots();
    return;
  }

  loadAdministrators();
  const targetAdmin = administrators.find(a => a.id === selectedAdminId);
  let ok = false;

  if (hasBridge()) {
    ok = window.AndroidBridge.verifyAdminUserPin(selectedAdminId, adminEnteredPin);
  } else {
    ok = targetAdmin && (String(targetAdmin.pin) === String(adminEnteredPin));
  }

  if (ok) {
    vibrate(40);
    isAuthenticatedAdmin = true;
    currentAdminUser = targetAdmin || { id: selectedAdminId, name: 'Administrador', role: 'Administrador Total' };
    adminEnteredPin = '';
    updatePinDots();

    // Actualizar datos de sesión en la barra superior
    const nameEl = document.getElementById('sessionAdminName');
    const roleEl = document.getElementById('sessionAdminRole');
    if (nameEl) nameEl.textContent = currentAdminUser.name;
    if (roleEl) roleEl.textContent = currentAdminUser.role || 'Administrador';

    document.getElementById('adminLockScreen').classList.add('hidden');
    document.getElementById('adminDashboard').classList.remove('hidden');

    applyRolePermissions(currentAdminUser.role);

    renderAdminKeys();
    renderAdminWorkers();
    renderAdminMovements();
    renderAdminUsers();
  } else {
    vibrate(100);
    const errEl = document.getElementById('pinErrorMessage');
    const adminName = targetAdmin ? targetAdmin.name : 'este usuario';
    if (errEl) errEl.textContent = `PIN incorrecto para ${adminName}`;
    adminEnteredPin = '';
    updatePinDots();
  }
}

function lockAdmin() {
  isAuthenticatedAdmin = false;
  currentAdminUser = null;
  adminEnteredPin = '';
  adminSearchTerm = '';
  const searchInput = document.getElementById('inputSearchAdmin');
  if (searchInput) searchInput.value = '';
  updatePinDots();
  document.getElementById('adminDashboard').classList.add('hidden');
  document.getElementById('adminLockScreen').classList.remove('hidden');
  loadAdministrators();
  renderAdminLoginChips();
}

function applyRolePermissions(role) {
  const isSuperAdmin = (role === 'Administrador Total');

  // Pestañas restringidas
  const kioskTabBtn = document.querySelector('.admin-tab-btn[data-subtab="adminKiosk"]');
  const usersTabBtn = document.querySelector('.admin-tab-btn[data-subtab="adminUsers"]');

  if (kioskTabBtn) kioskTabBtn.style.display = isSuperAdmin ? 'flex' : 'none';
  if (usersTabBtn) usersTabBtn.style.display = isSuperAdmin ? 'flex' : 'none';

  // Si la pestaña actual quedó oculta, cambiar a llaves
  const activeBtn = document.querySelector('.admin-tab-btn.active');
  if (activeBtn && activeBtn.style.display === 'none') {
    const fallbackTab = document.querySelector('.admin-tab-btn[data-subtab="adminKeys"]');
    if (fallbackTab) fallbackTab.click();
  }

  // Botón de vaciado masivo de historial (solo Administrador Total)
  const btnClearHistory = document.getElementById('btnAdminClearAllHistory');
  if (btnClearHistory) {
    btnClearHistory.style.display = isSuperAdmin ? 'inline-flex' : 'none';
  }

  // Botones de añadir
  const btnAddKey = document.getElementById('btnOpenAddKey');
  if (btnAddKey) btnAddKey.style.display = 'block';

  const btnAddWorker = document.getElementById('btnOpenAddWorker');
  if (btnAddWorker) btnAddWorker.style.display = 'block';
}

/* ========================================================
   ADMIN MANAGEMENT (KEYS & WORKERS)
   ======================================================== */
function renderAdminKeys() {
  const list = document.getElementById('adminKeysList');
  if (!list) return;

  list.innerHTML = keys.map(k => `
    <div class="admin-record-card">
      <div class="record-main">
        <h4>${escapeHtml(k.name)} <span class="card-code-pill">${escapeHtml(k.code)}</span></h4>
        <p>${escapeHtml(k.category || 'General')} • ${escapeHtml(k.location || 'Sin sala especificada')}</p>
      </div>
      <div class="record-actions">
        <button class="btn-action-outline" onclick="openEditKeyModal(${k.id})">Editar</button>
        <button class="btn-action-outline btn-action-delete" onclick="deleteKey(${k.id})">Eliminar</button>
      </div>
    </div>
  `).join('');
}

function renderAdminWorkers() {
  const list = document.getElementById('adminWorkersList');
  if (!list) return;

  list.innerHTML = workers.map(w => `
    <div class="admin-record-card">
      <div class="record-main">
        <h4>${escapeHtml(w.name)}</h4>
        <p>${escapeHtml(w.department || 'Sin Dpto.')} • ${escapeHtml(w.dni || 'Sin DNI')}</p>
      </div>
      <div class="record-actions">
        <button class="btn-action-outline btn-action-delete" onclick="deleteWorker(${w.id})">Eliminar</button>
      </div>
    </div>
  `).join('');
}

window.openEditKeyModal = function(keyId) {
  const k = keys.find(item => item.id === keyId);
  if (!k) return;
  document.getElementById('keyFormTitle').textContent = 'Editar Llave';
  document.getElementById('keyFormId').value = k.id;
  document.getElementById('keyFormName').value = k.name;
  document.getElementById('keyFormCode').value = k.code;
  document.getElementById('keyFormLoc').value = k.location || '';
  document.getElementById('keyFormCat').value = k.category || 'IT / Servidores';
  document.getElementById('modalKeyForm').classList.remove('hidden');
};

window.deleteKey = function(keyId) {
  if (!confirm('¿Seguro que deseas eliminar esta llave del catálogo?')) return;
  if (hasBridge()) {
    window.AndroidBridge.deleteKey(keyId);
  } else {
    keys = keys.filter(k => k.id !== keyId);
    saveMockKeys();
  }
  showToast('Llave eliminada');
  loadKeys();
  renderAdminKeys();
};

window.deleteWorker = function(workerId) {
  if (!confirm('¿Seguro que deseas eliminar este trabajador?')) return;
  if (hasBridge()) {
    window.AndroidBridge.deleteWorker(workerId);
  } else {
    workers = workers.filter(w => w.id !== workerId);
    localStorage.setItem('mock_workers', JSON.stringify(workers));
  }
  showToast('Personal eliminado');
  loadWorkers();
  renderAdminWorkers();
};

function renderAdminMovements() {
  const list = document.getElementById('adminMovementsList');
  if (!list) return;

  if (movements.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted);">No hay registros en el historial.</div>`;
    return;
  }

  const canDelete = (currentAdminUser && currentAdminUser.role === 'Administrador Total');

  list.innerHTML = movements.map((m, idx) => {
    const regId = `REG-${String(movements.length - idx).padStart(3, '0')}`;
    const dateStr = m.borrow_time ? new Date(m.borrow_time).toLocaleString('es-ES') : '-';
    return `
      <div class="admin-record-card">
        <div class="record-main">
          <h4>${escapeHtml(m.key_name)} <span class="card-code-pill">${escapeHtml(m.key_code)}</span> <span class="td-id-badge">${regId}</span></h4>
          <p>👤 <strong>${escapeHtml(m.borrower_name)}</strong> (${escapeHtml(m.borrower_dept || '-')}) • 📅 ${dateStr} • Estado: ${m.status === 'RETURNED' ? 'Devuelta' : 'En posesión'}</p>
        </div>
        ${canDelete ? `
        <div class="record-actions">
          <button class="btn-action-outline btn-action-delete" onclick="adminDeleteMovement(${m.id})">Eliminar</button>
        </div>` : ''}
      </div>
    `;
  }).join('');
}

window.adminDeleteMovement = function(movementId) {
  if (!confirm('¿Seguro que deseas eliminar este registro del historial?')) return;
  if (hasBridge()) {
    const resStr = window.AndroidBridge.deleteMovement(movementId);
    const res = JSON.parse(resStr);
    showToast(res.message, !res.success);
  } else {
    movements = movements.filter(m => m.id !== movementId);
    localStorage.setItem('mock_movements', JSON.stringify(movements));
    showToast('Registro eliminado');
  }
  loadMovements();
  renderAdminMovements();
};

window.adminClearAllHistory = function() {
  if (!confirm('⚠️ ATENCIÓN: ¿Seguro que deseas vaciar TODO el historial de movimientos? Esta acción no se puede deshacer.')) return;
  if (hasBridge()) {
    const resStr = window.AndroidBridge.clearAllMovements();
    const res = JSON.parse(resStr);
    showToast(res.message, !res.success);
  } else {
    movements = [];
    localStorage.setItem('mock_movements', JSON.stringify([]));
    showToast('Historial vaciado completamente');
  }
  loadMovements();
  renderAdminMovements();
};

function renderAdminUsers() {
  const list = document.getElementById('adminUsersList');
  if (!list) return;

  if (administrators.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted);">No hay administradores registrados.</div>`;
    return;
  }

  list.innerHTML = administrators.map(a => `
    <div class="admin-record-card">
      <div class="record-main">
        <h4>${escapeHtml(a.name)} <span class="role-pill">${escapeHtml(a.role || 'Administrador')}</span></h4>
        <p>🔑 Código PIN Personal: <strong>••••</strong> • Acceso total a gestión</p>
      </div>
      <div class="record-actions">
        ${administrators.length > 1 ? `
          <button class="btn-action-outline btn-action-delete" onclick="adminDeleteAdmin(${a.id})">Eliminar</button>
        ` : `
          <span style="font-size:0.8rem; color:var(--text-muted); padding:6px 10px;">Admin Principal</span>
        `}
      </div>
    </div>
  `).join('');
}

window.adminDeleteAdmin = function(adminId) {
  if (administrators.length <= 1) {
    showToast('No se puede eliminar el único administrador existente', true);
    return;
  }
  if (!confirm('¿Seguro que deseas eliminar los permisos de este administrador?')) return;

  if (hasBridge()) {
    const resStr = window.AndroidBridge.deleteAdministrator(adminId);
    const res = JSON.parse(resStr);
    showToast(res.message, !res.success);
  } else {
    administrators = administrators.filter(a => a.id !== adminId);
    localStorage.setItem('mock_admins', JSON.stringify(administrators));
    showToast('Administrador eliminado');
  }
  loadAdministrators();
};

/* ========================================================
   NAVIGATION & EVENTS
   ======================================================== */
function initNavigation() {
  const navTabs = document.querySelectorAll('.nav-segment-btn');
  const panes = document.querySelectorAll('.tab-view');

  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      vibrate(20);
      const targetId = tab.dataset.tab;
      navTabs.forEach(t => t.classList.remove('active'));
      panes.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      document.getElementById(targetId)?.classList.add('active');

      if (targetId === 'tabHistory') loadMovements();
      if (targetId === 'tabAdmin' && !isAuthenticatedAdmin) lockAdmin();
    });
  });

  // Category filter buttons
  document.querySelectorAll('#categoryFilters .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('#categoryFilters .pill-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderKeys();
    });
  });

  // History filter buttons
  document.querySelectorAll('.view-toolbar [data-hist-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('.view-toolbar [data-hist-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentHistoryFilter = btn.dataset.histFilter;
      renderHistory();
    });
  });

  // Search input
  const searchInput = document.getElementById('inputSearchKeys');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearch = e.target.value.trim();
      renderKeys();
    });
  }

  document.getElementById('btnClearSearch')?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      currentSearch = '';
      renderKeys();
    }
  });

  // Admin subtabs
  document.querySelectorAll('.admin-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-tab-content').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.subtab)?.classList.add('active');
    });
  });

  document.getElementById('btnExitAdmin')?.addEventListener('click', lockAdmin);

  // Quick reasons chips
  document.querySelectorAll('#quickReasons .chip-item').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.getElementById('borrowInputReason').value = btn.dataset.reason;
      document.querySelectorAll('#quickReasons .chip-item').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });
}

/* ========================================================
   MODALS EVENT LISTENERS
   ======================================================== */
function initModals() {
  document.getElementById('btnCloseBorrowModal')?.addEventListener('click', closeModals);
  document.getElementById('btnCancelBorrow')?.addEventListener('click', closeModals);
  document.getElementById('btnConfirmBorrow')?.addEventListener('click', confirmBorrow);

  document.getElementById('btnCloseReturnModal')?.addEventListener('click', closeModals);
  document.getElementById('btnCancelReturn')?.addEventListener('click', closeModals);
  document.getElementById('btnConfirmReturn')?.addEventListener('click', confirmReturn);

  document.getElementById('btnCloseSlipModal')?.addEventListener('click', closeModals);
  document.getElementById('btnCloseSlipBtn')?.addEventListener('click', closeModals);

  // Export CSV
  document.getElementById('btnExportCsv')?.addEventListener('click', () => {
    vibrate(30);
    if (hasBridge()) {
      const resStr = window.AndroidBridge.exportMovementsCsv();
      const res = JSON.parse(resStr);
      if (res.success) showToast(res.message);
      else showToast(res.message || 'Error exportando CSV', true);
    } else {
      exportCsvMock();
    }
  });

  // Refresh history
  document.getElementById('btnRefreshHistory')?.addEventListener('click', () => {
    vibrate(20);
    loadMovements();
    showToast('Historial actualizado');
  });

  // Admin clear all history
  document.getElementById('btnAdminClearAllHistory')?.addEventListener('click', adminClearAllHistory);

  // Add Key Form
  document.getElementById('btnOpenAddKey')?.addEventListener('click', () => {
    document.getElementById('keyFormTitle').textContent = 'Añadir Nueva Llave';
    document.getElementById('keyFormId').value = '0';
    document.getElementById('keyFormName').value = '';
    document.getElementById('keyFormCode').value = '';
    document.getElementById('keyFormLoc').value = '';
    document.getElementById('modalKeyForm').classList.remove('hidden');
  });

  document.getElementById('btnCloseKeyForm')?.addEventListener('click', () => {
    document.getElementById('modalKeyForm').classList.add('hidden');
  });
  document.getElementById('btnCancelKeyForm')?.addEventListener('click', () => {
    document.getElementById('modalKeyForm').classList.add('hidden');
  });

  document.getElementById('btnSaveKeyForm')?.addEventListener('click', () => {
    const id = parseInt(document.getElementById('keyFormId').value);
    const name = document.getElementById('keyFormName').value.trim();
    const code = document.getElementById('keyFormCode').value.trim();
    const loc = document.getElementById('keyFormLoc').value.trim();
    const cat = document.getElementById('keyFormCat').value;

    if (!name || !code) {
      showToast('Nombre y código son obligatorios', true);
      return;
    }

    if (id > 0) {
      if (hasBridge()) window.AndroidBridge.updateKey(id, name, code, loc, cat);
      else {
        const k = keys.find(item => item.id === id);
        if (k) { k.name = name; k.code = code; k.location = loc; k.category = cat; saveMockKeys(); }
      }
      showToast('Llave actualizada');
    } else {
      if (hasBridge()) window.AndroidBridge.addKey(name, code, loc, cat);
      else {
        keys.push({ id: Date.now(), name, code, location: loc, category: cat, status: 'AVAILABLE', is_active: 1 });
        saveMockKeys();
      }
      showToast('Nueva llave creada');
    }
    document.getElementById('modalKeyForm').classList.add('hidden');
    loadKeys();
    renderAdminKeys();
  });

  // Add Worker Form
  document.getElementById('btnOpenAddWorker')?.addEventListener('click', () => {
    document.getElementById('workerFormName').value = '';
    document.getElementById('workerFormDni').value = '';
    document.getElementById('workerFormDept').value = '';
    document.getElementById('modalWorkerForm').classList.remove('hidden');
  });

  document.getElementById('btnCloseWorkerForm')?.addEventListener('click', () => {
    document.getElementById('modalWorkerForm').classList.add('hidden');
  });
  document.getElementById('btnCancelWorkerForm')?.addEventListener('click', () => {
    document.getElementById('modalWorkerForm').classList.add('hidden');
  });

  document.getElementById('btnSaveWorkerForm')?.addEventListener('click', () => {
    const name = document.getElementById('workerFormName').value.trim();
    const dni = document.getElementById('workerFormDni').value.trim();
    const dept = document.getElementById('workerFormDept').value.trim();

    if (!name) {
      showToast('Nombre es obligatorio', true);
      return;
    }

    if (hasBridge()) {
      window.AndroidBridge.addWorker(name, dni, dept);
    } else {
      workers.push({ id: Date.now(), name, dni, department: dept, is_active: 1 });
      localStorage.setItem('mock_workers', JSON.stringify(workers));
    }
    showToast('Personal añadido');
    document.getElementById('modalWorkerForm').classList.add('hidden');
    loadWorkers();
    renderAdminWorkers();
  });

  // Kiosk settings switches
  document.getElementById('chkKeepScreenOn')?.addEventListener('change', (e) => {
    if (hasBridge()) window.AndroidBridge.setKeepScreenOn(e.target.checked);
  });

  document.getElementById('chkKioskMode')?.addEventListener('change', (e) => {
    if (hasBridge()) window.AndroidBridge.setKioskMode(e.target.checked);
  });

  // Change PIN
  document.getElementById('btnSaveNewPin')?.addEventListener('click', () => {
    const oldP = document.getElementById('inputCurrentPin').value.trim();
    const newP = document.getElementById('inputNewPin').value.trim();
    const confP = document.getElementById('inputConfirmPin').value.trim();

    if (!oldP) {
      showToast('Introduce tu PIN actual', true);
      return;
    }
    if (newP.length < 4) {
      showToast('El nuevo PIN debe tener al menos 4 dígitos', true);
      return;
    }
    if (newP !== confP) {
      showToast('Los nuevos PINs no coinciden', true);
      return;
    }

    if (hasBridge()) {
      const resStr = window.AndroidBridge.updateAdminPin(oldP, newP);
      const res = JSON.parse(resStr);
      showToast(res.message, !res.success);
      if (res.success) {
        document.getElementById('inputCurrentPin').value = '';
        document.getElementById('inputNewPin').value = '';
        document.getElementById('inputConfirmPin').value = '';
        loadAdministrators();
      }
    } else {
      loadAdministrators();
      const currentPin = localStorage.getItem('mock_admin_pin') || '1234';
      const validOld = (oldP === currentPin) || administrators.some(a => String(a.pin) === String(oldP));
      if (!validOld) {
        showToast('PIN actual incorrecto', true);
        return;
      }
      localStorage.setItem('mock_admin_pin', newP);
      if (administrators.length > 0) {
        const target = administrators.find(a => String(a.pin) === String(oldP)) || administrators[0];
        target.pin = newP;
        localStorage.setItem('mock_admins', JSON.stringify(administrators));
      }
      showToast('PIN actualizado correctamente');
      document.getElementById('inputCurrentPin').value = '';
      document.getElementById('inputNewPin').value = '';
      document.getElementById('inputConfirmPin').value = '';
      renderAdminUsers();
    }
  });

  // Multi-Admin Form Modal
  document.getElementById('btnOpenAddAdmin')?.addEventListener('click', () => {
    document.getElementById('adminUserName').value = '';
    document.getElementById('adminUserRole').value = 'Administrador Total';
    document.getElementById('adminUserPin').value = '';
    document.getElementById('adminUserPinConfirm').value = '';
    document.getElementById('modalAdminUser').classList.remove('hidden');
  });

  document.getElementById('btnCloseAdminUserModal')?.addEventListener('click', () => {
    document.getElementById('modalAdminUser').classList.add('hidden');
  });
  document.getElementById('btnCancelAdminUser')?.addEventListener('click', () => {
    document.getElementById('modalAdminUser').classList.add('hidden');
  });

  document.getElementById('btnSaveAdminUser')?.addEventListener('click', () => {
    const name = document.getElementById('adminUserName').value.trim();
    const role = document.getElementById('adminUserRole').value.trim();
    const pin = document.getElementById('adminUserPin').value.trim();
    const confirmPin = document.getElementById('adminUserPinConfirm').value.trim();

    if (!name) {
      showToast('El nombre del administrador es obligatorio', true);
      return;
    }
    if (!pin || pin.length < 4) {
      showToast('El PIN debe tener al menos 4 dígitos', true);
      return;
    }
    if (pin !== confirmPin) {
      showToast('Los PINs introducidos no coinciden', true);
      return;
    }

    if (hasBridge()) {
      const resStr = window.AndroidBridge.addAdministrator(name, pin, role);
      const res = JSON.parse(resStr);
      showToast(res.message, !res.success);
      if (res.success) {
        document.getElementById('modalAdminUser').classList.add('hidden');
        loadAdministrators();
      }
    } else {
      loadAdministrators();
      if (administrators.some(a => String(a.pin) === String(pin))) {
        showToast('Ese PIN ya está en uso por otro administrador', true);
        return;
      }
      administrators.push({
        id: Date.now(),
        name,
        pin,
        role,
        created_at: Date.now()
      });
      localStorage.setItem('mock_admins', JSON.stringify(administrators));
      showToast('Administrador añadido correctamente');
      document.getElementById('modalAdminUser').classList.add('hidden');
      renderAdminUsers();
    }
  });
}

function closeModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  selectedKey = null;
}

window.handleBackPress = function() {
  const visibleModal = document.querySelector('.modal-overlay:not(.hidden)');
  if (visibleModal) {
    visibleModal.classList.add('hidden');
    return true;
  }
  const adminTab = document.getElementById('tabAdmin');
  if (adminTab && adminTab.classList.contains('active')) {
    document.getElementById('btnNavKeys').click();
    return true;
  }
  return false;
};

/* ========================================================
   TOAST HELPER
   ======================================================== */
let toastTimeout = null;
function showToast(message, isError = false) {
  const toast = document.getElementById('toastNotification');
  const msgEl = document.getElementById('toastMessage');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.style.background = isError ? 'rgba(239, 68, 68, 0.95)' : 'rgba(16, 185, 129, 0.96)';
  toast.classList.remove('hidden');

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3200);
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function vibrate(ms) {
  if (hasBridge()) {
    try { window.AndroidBridge.vibrate(ms); } catch (e) {}
  } else if (navigator.vibrate) {
    try { navigator.vibrate(ms); } catch (e) {}
  }
}

/* ========================================================
   MOCK HELPERS FOR BROWSER PREVIEW
   ======================================================== */
function getInitialMockKeys() {
  return [
    { id: 1, name: 'CPD / Sala de Servidores Principal', code: 'LL-CPD-01', location: 'Planta 0 - Sala Técnica', category: 'IT / Servidores', status: 'AVAILABLE', is_active: 1 },
    { id: 2, name: 'Almacén Central / Stock', code: 'LL-ALM-01', location: 'Nave Principal - Muelle 2', category: 'Almacén', status: 'AVAILABLE', is_active: 1 },
    { id: 3, name: 'CPD Secundario / Telecomunicaciones', code: 'LL-CPD-02', location: 'Torre B - Planta 2', category: 'IT / Servidores', status: 'AVAILABLE', is_active: 1 },
    { id: 4, name: 'Cuadro Eléctrico General', code: 'LL-ELEC-01', location: 'Sótano -1 Técnico', category: 'Electricidad', status: 'AVAILABLE', is_active: 1 },
    { id: 5, name: 'Sala de Climatización y Racks', code: 'LL-CLIM-01', location: 'Azotea / Cubierta', category: 'Mantenimiento', status: 'AVAILABLE', is_active: 1 },
    { id: 6, name: 'Archivo Documental Confidencial', code: 'LL-ARCH-01', location: 'Edificio Central P1', category: 'Administración', status: 'AVAILABLE', is_active: 1 },
    { id: 7, name: 'Furgoneta Empresa (0482-KRT)', code: 'LL-VEH-01', location: 'Parking Exterior Plaza 12', category: 'Vehículos', status: 'AVAILABLE', is_active: 1 },
    { id: 8, name: 'Cuarto Limpieza y Químicos', code: 'LL-LIMP-01', location: 'Pasillo Lateral Servicios', category: 'Servicios', status: 'AVAILABLE', is_active: 1 }
  ];
}

function getInitialMockWorkers() {
  return [
    { id: 1, name: 'Carlos Ruiz', dni: '48123456A', department: 'IT / Infraestructuras', is_active: 1 },
    { id: 2, name: 'Laura Martín', dni: '52987654B', department: 'Logística y Almacén', is_active: 1 },
    { id: 3, name: 'Miguel Ángel Sanz', dni: '09876543C', department: 'Mantenimiento Técnico', is_active: 1 },
    { id: 4, name: 'Ana Gómez', dni: '71234567D', department: 'Administración', is_active: 1 },
    { id: 5, name: 'Javier Ortega', dni: '33445566E', department: 'Seguridad y Accesos', is_active: 1 }
  ];
}

function saveMockKeys() {
  localStorage.setItem('mock_keys', JSON.stringify(keys));
}

function exportCsvMock() {
  let csv = "\uFEFFID;LLAVE;CODIGO;RESPONSABLE;DEPARTAMENTO;MOTIVO;FECHA_RETIRADA;FECHA_DEVOLUCION;ESTADO\n";
  movements.forEach((m, idx) => {
    csv += `"REG-${String(movements.length - idx).padStart(3, '0')}";"${m.key_name}";"${m.key_code}";"${m.borrower_name}";"${m.borrower_dept || ''}";"${m.reason || ''}";"${m.borrow_time || ''}";"${m.return_time || ''}";"${m.status}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `registro_llaves_${Date.now()}.csv`;
  a.click();
  showToast('Archivo CSV descargado con éxito');
}
