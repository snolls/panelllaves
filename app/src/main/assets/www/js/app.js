// ES5-compatible DOM helpers
function safeOn(id, event, handler) {
  var el = typeof id === 'string' ? document.getElementById(id) : id;
  if (el) el.addEventListener(event, handler);
}
function safeClass(id, action, className) {
  var el = typeof id === 'string' ? document.getElementById(id) : id;
  if (el) el.classList[action](className);
}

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
  'Seguridad': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>`,
  'Pendrives / USB': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="7" width="10" height="14" rx="2"></rect><path d="M9 7V3h6v4"></path><line x1="11" y1="5" x2="11" y2="5.01"></line><line x1="13" y1="5" x2="13" y2="5.01"></line><line x1="10" y1="12" x2="14" y2="12"></line></svg>`,
  'Discos Duros': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"></rect><circle cx="12" cy="11" r="3"></circle><circle cx="12" cy="11" r="0.5"></circle><line x1="7" y1="17" x2="7.01" y2="17"></line><line x1="11" y1="17" x2="17" y2="17"></line></svg>`
};

function isStorageDevice(cat) {
  return cat === 'Pendrives / USB' || cat === 'Discos Duros';
}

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
  initPinAutoDismiss();
  loadAllData();

  elapsedUpdateInterval = setInterval(() => {
    updateElapsedTimers();
  }, 30000);
});

function initPinAutoDismiss() {
  const pinInputs = document.querySelectorAll('#borrowInputPin, #returnInputPin, #inputCurrentPin, #inputNewPin, #inputConfirmPin, #changePinCurrent, #changePinNew, #changePinConfirm, #adminUserPin, #adminUserPinConfirm, .pin-numeric-masked, input[type="tel"]');
  pinInputs.forEach(input => {
    if (input.dataset.pinDismissSetup) return;
    input.dataset.pinDismissSetup = 'true';

    const onPinChanged = () => {
      const numericVal = input.value.replace(/\D/g, '');
      if (numericVal !== input.value) {
        input.value = numericVal;
      }
      if (numericVal.length >= 4) {
        input.blur();
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
          window.AndroidBridge.hideKeyboard();
        }
      }
    };

    input.addEventListener('input', onPinChanged);
    input.addEventListener('keyup', onPinChanged);
  });
}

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
        keys = [];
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
        workers = [];
        localStorage.setItem('mock_workers', JSON.stringify(workers));
      }
    }
  } catch (e) {
    console.error('Error loading workers:', e);
    workers = [];
  }
  renderAdminWorkers();
  populateChangePinWorkerSelect();
}

function loadMovements() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getMovements(100);
      movements = JSON.parse(json);
    } else {
      const local = localStorage.getItem('mock_movements');
      if (local !== null) {
        movements = JSON.parse(local);
      } else {
        movements = [];
        localStorage.setItem('mock_movements', JSON.stringify(movements));
      }
    }
  } catch (e) {
    console.error('Error loading movements:', e);
    movements = [];
  }
  renderHistory();
  renderAdminMovements();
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

      const verEl = document.getElementById('appVersionDisplay');
      if (verEl && typeof window.AndroidBridge.getAppVersionInfo === 'function') {
        try {
          const vInfo = JSON.parse(window.AndroidBridge.getAppVersionInfo());
          verEl.textContent = `Versión instalada: v${vInfo.versionName} (Build ${vInfo.versionCode})`;
        } catch (errV) {
          verEl.textContent = 'Versión instalada: ' + window.AndroidBridge.getAppVersionInfo();
        }
      }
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
      if (administrators.length === 0) {
        administrators = [
          { id: 1, name: 'Administrador', pin: '1234', role: 'Administrador Total', created_at: Date.now() }
        ];
      }
    } else {
      const local = localStorage.getItem('mock_admins');
      if (local) {
        administrators = JSON.parse(local);
      }
      if (!administrators || administrators.length === 0) {
        const defaultPin = localStorage.getItem('mock_admin_pin') || '1234';
        administrators = [
          { id: 1, name: 'Administrador', pin: defaultPin, role: 'Administrador Total', created_at: Date.now() }
        ];
        localStorage.setItem('mock_admins', JSON.stringify(administrators));
      }
    }

    if (administrators.length > 0 && administrators[0].name === 'Administrador') {
      administrators[0].role = 'Administrador Total';
    }
  } catch (e) {
    console.error('Error loading administrators:', e);
    administrators = [{ id: 1, name: 'Administrador', pin: '1234', role: 'Administrador Total', created_at: Date.now() }];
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

  if (keys.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--text-tertiary);">
        <div style="font-size: 2.5rem; margin-bottom: 12px; opacity: 0.6;">🔑</div>
        <p style="font-size: 1.15rem; color: #FFFFFF; font-weight: 700; margin-bottom: 6px;">No hay llaves en el panel</p>
        <span style="font-size: 0.9rem;">Accede a la pestaña <strong>Zona Supervisión &rarr; Catálogo</strong> para dar de alta llaves.</span>
      </div>
    `;
    return;
  }

  const filtered = keys.filter(k => {
    if (currentFilter === 'AVAILABLE' && k.status !== 'AVAILABLE') return false;
    if (currentFilter === 'IN_USE' && k.status !== 'IN_USE') return false;
    if (currentFilter === 'KEYS_ONLY' && isStorageDevice(k.category)) return false;
    if (currentFilter === 'STORAGE_ONLY' && !isStorageDevice(k.category)) return false;
    if (currentSearch) {
      const s = currentSearch.toLowerCase();
      const matchName = k.name && k.name.toLowerCase().includes(s);
      const matchCode = k.code && k.code.toLowerCase().includes(s);
      const matchLoc = k.location && k.location.toLowerCase().includes(s);
      const matchCat = k.category && k.category.toLowerCase().includes(s);
      const matchBorrower = k.current_borrower_name && k.current_borrower_name.toLowerCase().includes(s);
      return matchName || matchCode || matchLoc || matchCat || matchBorrower;
    }
    return true;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 50px 20px; color: var(--text-tertiary);">
        <p style="font-size: 1.15rem; color: #FFFFFF; font-weight: 700; margin-bottom: 6px;">No encontramos elementos con ese criterio</p>
        <span style="font-size: 0.88rem;">Prueba a borrar la búsqueda o seleccionar otro filtro.</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map((k, index) => {
    const isAvail = (k.status === 'AVAILABLE');
    const isStorage = isStorageDevice(k.category);
    const slotClass = (isAvail ? 'slot-available' : 'slot-in-use') + (isStorage ? ' card-storage' : '');
    const iconSvg = getCategoryIcon(k.category);

    let borrowerHtml = '';
    if (!isAvail) {
      const elapsedStr = getElapsedString(k.current_borrow_time);
      borrowerHtml = `
        <div class="borrower-info-panel">
          <div class="borrower-data-row">
            <span class="b-label">Con el compañero:</span>
            <span class="b-val-bold">${escapeHtml(k.current_borrower_name || '-')}</span>
          </div>
          <div class="borrower-data-row">
            <span class="b-label">Motivo:</span>
            <span>${escapeHtml(k.current_reason || 'Sin especificar')}</span>
          </div>
          <div class="borrower-data-row">
            <span class="b-label">Tiempo fuera:</span>
            <span class="b-timer">${elapsedStr}</span>
          </div>
        </div>
      `;
    }

    const borrowLabel = isStorage ? 'RETIRAR DISPOSITIVO' : 'LLEVARME LLAVE';
    const returnLabel = isStorage ? 'DEVOLVER A CAJONERA' : 'DEVOLVER AL PANEL';
    const availStatusText = isStorage ? 'EN CAJONERA NEVERA' : 'DISPONIBLE EN PANEL';

    const actionButton = isAvail
      ? `<button class="btn-card-action btn-action-borrow" onclick="openBorrowModal(${k.id})">
           ${isStorage ? iconSvg : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
             <circle cx="7.5" cy="15.5" r="5.5"></circle>
             <path d="m11.5 11.5 8.5-8.5v4h4v4h-2v2h-2v2"></path>
           </svg>`}
           <span>${borrowLabel}</span>
         </button>`
      : `<button class="btn-card-action btn-action-return" onclick="openReturnModal(${k.id})">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
             <polyline points="9 14 4 9 9 4"></polyline>
             <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
           </svg>
           <span>${returnLabel}</span>
         </button>`;

    const statusChip = isAvail
      ? `<div class="status-chip chip-status-avail"><span class="live-pulse-dot"></span><span>${availStatusText}</span></div>`
      : `<div class="status-chip chip-status-used"><span class="live-pulse-dot"></span><span>EN USO ACTIVO</span></div>`;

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
  const storageCount = keys.filter(k => isStorageDevice(k.category)).length;
  const keysOnlyCount = totalCount - storageCount;

  const statAvail = document.getElementById('statAvailable');
  const statInUse = document.getElementById('statInUse');
  const cntAll = document.getElementById('filterCountAll');
  const cntAvail = document.getElementById('filterCountAvail');
  const cntUsed = document.getElementById('filterCountUsed');
  const cntKeys = document.getElementById('filterCountKeys');
  const cntStorage = document.getElementById('filterCountStorage');

  if (statAvail) statAvail.textContent = availCount;
  if (statInUse) statInUse.textContent = inUseCount;
  if (cntAll) cntAll.textContent = totalCount;
  if (cntAvail) cntAvail.textContent = availCount;
  if (cntUsed) cntUsed.textContent = inUseCount;
  if (cntKeys) cntKeys.textContent = keysOnlyCount;
  if (cntStorage) cntStorage.textContent = storageCount;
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
          <div style="font-size: 1.05rem; color: #FFFFFF; font-weight: 700; margin-bottom: 4px;">Aún no hay movimientos registrados hoy</div>
          <span style="font-size: 0.84rem;">Las retiradas y devoluciones de llaves aparecerán aquí en tiempo real con su firma.</span>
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
    }) : '<strong style="color:#FBBF24;">FUERA AHORA</strong>';

    let durationStr = 'En curso';
    if (m.return_time && m.borrow_time) {
      const min = Math.floor((m.return_time - m.borrow_time) / 60000);
      if (min < 60) durationStr = `${min} min`;
      else durationStr = `${Math.floor(min / 60)}h ${min % 60}m`;
    }

    const isDone = (m.status === 'RETURNED');
    const statusBadge = isDone
      ? `<span class="td-badge-done">Devuelta al panel</span>`
      : `<span class="td-badge-active">En uso activo</span>`;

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
          <button class="btn-slip-view" onclick="openSlipModal(${m.id})">Ver Firma</button>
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

  const isStorage = isStorageDevice(selectedKey.category);
  document.getElementById('borrowModalKeyName').textContent = selectedKey.name;
  document.getElementById('borrowModalKeyCode').textContent = selectedKey.code;
  const locEl = document.getElementById('borrowModalKeyLoc');
  if (locEl) locEl.textContent = selectedKey.location || (isStorage ? 'Cajonera de la nevera' : 'Instalación General');

  const lblStep1 = document.getElementById('borrowStep1Label');
  if (lblStep1) lblStep1.textContent = isStorage ? '¿Quién se lleva el dispositivo hoy?' : '¿Quién se lleva la llave hoy?';
  const discEl = document.getElementById('borrowDisclaimerText');
  if (discEl) {
    discEl.textContent = isStorage
      ? 'Al firmar, confirmas que recibes el pendrive / disco duro en buen estado y te comprometes a devolverlo a la cajonera de la nevera al terminar.'
      : 'Al firmar, confirmas que recibes la llave en buen estado y te comprometes a devolverla al panel al terminar tu tarea.';
  }
  const btnBorrowTxt = document.getElementById('btnConfirmBorrowText');
  if (btnBorrowTxt) btnBorrowTxt.textContent = isStorage ? 'Confirmar y Retirar Dispositivo' : 'Confirmar y Llevarme la Llave';

  document.getElementById('borrowInputName').value = '';
  document.getElementById('borrowInputDept').value = '';
  var pinInput = document.getElementById('borrowInputPin');
  if (pinInput) pinInput.value = '';
  var searchInput = document.getElementById('searchWorkerChips');
  if (searchInput) searchInput.value = '';

  // Render quick chips for workers
  var chipsContainer = document.getElementById('quickWorkersBorrow');
  chipsContainer.innerHTML = workers.map(w => `
    <button type="button" class="chip-item" onclick="selectQuickWorker('${escapeHtml(w.name)}', '${escapeHtml(w.department || '')}')">
      👤 ${escapeHtml(w.name)}
    </button>
  `).join('');

  clearBorrowSignature();
  document.getElementById('modalBorrow').classList.remove('hidden');

  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
    window.AndroidBridge.hideKeyboard();
  }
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

  const pinInput = document.getElementById('borrowInputPin');
  if (pinInput) {
    pinInput.value = '';
  }

  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
    window.AndroidBridge.hideKeyboard();
  }
  initPinAutoDismiss();
};

function confirmBorrow() {
  if (!selectedKey) return;

  const name = document.getElementById('borrowInputName').value.trim();
  const dept = document.getElementById('borrowInputDept').value.trim();
  const reason = 'Custodia autorizada';
  var pinBorrowEl = document.getElementById('borrowInputPin'); var pin = (pinBorrowEl && pinBorrowEl.value) ? pinBorrowEl.value.trim() : '';

  if (!name) {
    showToast('Por favor, indica tu nombre o toca tu ficha rápida', true);
    return;
  }

  // Validate personal PIN (default 1234)
  const worker = workers.find(w => w.name.trim().toLowerCase() === name.toLowerCase());
  if (worker) {
    const expectedPin = worker.pin || '1234';
    if (!pin) {
      showToast('Por favor, introduce tu código PIN personal (defecto: 1234)', true);
      return;
    }
    if (hasBridge()) {
      const valid = window.AndroidBridge.verifyWorkerNamePin(name, pin);
      if (!valid) {
        showToast('Código PIN incorrecto para ' + name, true);
        return;
      }
    } else {
      if (pin !== expectedPin) {
        showToast('Código PIN incorrecto para ' + name, true);
        return;
      }
    }
  } else {
    if (!pin || pin.length < 4) {
      showToast('Por favor, define un código PIN de al menos 4 dígitos', true);
      return;
    }
  }

  if (!hasBorrowSig) {
    showToast('Por favor, realiza tu firma en pantalla para retirar la llave', true);
    return;
  }

  const sigBase64 = borrowCanvas.toDataURL('image/png');

  if (hasBridge()) {
    const resStr = window.AndroidBridge.borrowKey(selectedKey.id, name, dept, reason, sigBase64);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'No fue posible registrar la salida de la llave', true);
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
  showToast(`¡Listo! Salida registrada para ${name}. Llave ${selectedKey.code}`);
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

  const isStorage = isStorageDevice(selectedKey.category);
  document.getElementById('returnModalKeyName').textContent = selectedKey.name;
  document.getElementById('returnModalKeyCode').textContent = selectedKey.code;
  const retBadge = document.getElementById('returnModalBadge');
  if (retBadge) retBadge.textContent = isStorage ? 'REGISTRAR DEVOLUCIÓN EN CAJONERA' : 'REGISTRAR DEVOLUCIÓN EN PANEL';
  const btnRetTxt = document.getElementById('btnConfirmReturnText');
  if (btnRetTxt) btnRetTxt.textContent = isStorage ? 'Confirmar Devolución en Cajonera' : 'Confirmar Devolución en Panel';

  document.getElementById('returnBorrowerName').textContent = selectedKey.current_borrower_name || '-';
  document.getElementById('returnBorrowerDept').textContent = selectedKey.current_borrower_dept || '-';
  document.getElementById('returnReason').textContent = selectedKey.current_reason || '-';

  const bTime = selectedKey.current_borrow_time ? new Date(selectedKey.current_borrow_time).toLocaleTimeString('es-ES', {
    hour: '2-digit', minute: '2-digit'
  }) : '-';
  document.getElementById('returnBorrowTime').textContent = bTime;
  document.getElementById('returnElapsed').textContent = getElapsedString(selectedKey.current_borrow_time);

  document.getElementById('returnInputNotes').value = '';
  const pinInput = document.getElementById('returnInputPin');
  if (pinInput) pinInput.value = '';
  clearReturnSignature();

  document.getElementById('modalReturn').classList.remove('hidden');

  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
    window.AndroidBridge.hideKeyboard();
  }
  initPinAutoDismiss();
};

function confirmReturn() {
  if (!selectedKey) return;

  var pinReturnEl = document.getElementById('returnInputPin'); var pin = (pinReturnEl && pinReturnEl.value) ? pinReturnEl.value.trim() : '';
  if (!pin) {
    showToast('Por favor, introduce tu PIN personal para confirmar la entrega (defecto: 1234)', true);
    return;
  }

  // Validate entered PIN against borrower or active workers
  const borrowerName = selectedKey.current_borrower_name || '';
  const borrowerWorker = workers.find(w => w.name.trim().toLowerCase() === borrowerName.trim().toLowerCase());
  let pinValid = false;
  if (borrowerWorker) {
    const expected = borrowerWorker.pin || '1234';
    pinValid = (pin === expected);
  }
  if (!pinValid && hasBridge()) {
    pinValid = window.AndroidBridge.verifyWorkerNamePin(borrowerName, pin);
  }
  // Also valid if colleague returned on behalf with their own valid PIN
  if (!pinValid) {
    pinValid = workers.some(w => (w.pin || '1234') === pin);
  }

  if (!pinValid) {
    showToast('Código PIN incorrecto para confirmar la entrega', true);
    return;
  }

  if (!hasReturnSig) {
    showToast('Por favor, estampa tu firma en pantalla para confirmar la entrega', true);
    return;
  }

  const notes = document.getElementById('returnInputNotes').value.trim();
  const returnSig = returnCanvas.toDataURL('image/png');

  if (hasBridge()) {
    const resStr = window.AndroidBridge.returnKey(selectedKey.id, notes, returnSig);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'No fue posible registrar la devolución', true);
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
  showToast(`¡Muchas gracias! Llave ${selectedKey.code} devuelta al panel con éxito`);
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
        <span style="color:var(--text-tertiary);">Código de Llave:</span>
        <span style="color:#38BDF8; font-family:monospace; font-weight:700;">${escapeHtml(mov.key_code)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Compañero:</span>
        <strong style="color:#FFF;">${escapeHtml(mov.borrower_name)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Departamento:</span>
        <span>${escapeHtml(mov.borrower_dept || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Motivo / Destino:</span>
        <span>${escapeHtml(mov.reason || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Momento de Salida:</span>
        <span style="font-variant-numeric:tabular-nums;">${borrowDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
        <span style="color:var(--text-tertiary);">Momento de Devolución:</span>
        <span style="font-variant-numeric:tabular-nums;">${returnDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:14px;">
        <span style="color:var(--text-tertiary);">Tiempo total fuera:</span>
        <strong style="color:#34D399;">${durationMin}</strong>
      </div>
      ${mov.return_notes ? `
        <div style="margin-bottom:14px; padding:10px; background:rgba(255,255,255,0.03); border-radius:8px;">
          <span style="color:var(--text-tertiary);font-size:0.8rem;display:block;">Novedades u observaciones:</span>
          <p style="margin-top:2px;color:#FFF;">${escapeHtml(mov.return_notes)}</p>
        </div>` : ''}
      <div>
        <span style="color:var(--text-tertiary);font-size:0.82rem;display:block;">Firma capturada en la retirada:</span>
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

  safeOn('btnClearBorrowSig', 'click', clearBorrowSignature);
  safeOn('btnClearReturnSig', 'click', clearReturnSignature);
}

function setupCanvas(canvas, ctx, onDrawCallback) {
  let isDown = false;

  function dismissKeyboard() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
      window.AndroidBridge.hideKeyboard();
    }
  }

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
    dismissKeyboard();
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
    dismissKeyboard();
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
    if (errEl) errEl.textContent = 'Por favor, toca tu nombre en la lista de la izquierda';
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
    currentAdminUser = targetAdmin || { id: selectedAdminId, name: 'Supervisor', role: 'Administrador Total' };
    adminEnteredPin = '';
    updatePinDots();

    // Actualizar datos de sesión en la barra superior
    const nameEl = document.getElementById('sessionAdminName');
    const roleEl = document.getElementById('sessionAdminRole');
    if (nameEl) nameEl.textContent = currentAdminUser.name;
    if (roleEl) roleEl.textContent = currentAdminUser.role || 'Supervisor';

    const lockScreen = document.getElementById('adminLockScreen');
    const dashboard = document.getElementById('adminDashboard');
    if (lockScreen) {
      lockScreen.classList.add('hidden');
      lockScreen.style.display = 'none';
    }
    if (dashboard) {
      dashboard.classList.remove('hidden');
      dashboard.style.display = 'block';
    }

    applyRolePermissions(currentAdminUser.role);

    renderAdminKeys();
    renderAdminWorkers();
    renderAdminMovements();
    renderAdminUsers();
  } else {
    vibrate(100);
    const errEl = document.getElementById('pinErrorMessage');
    const adminName = targetAdmin ? targetAdmin.name : 'este usuario';
    if (errEl) errEl.textContent = `PIN erróneo para ${adminName}. Revisa los dígitos.`;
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

  const lockScreen = document.getElementById('adminLockScreen');
  const dashboard = document.getElementById('adminDashboard');
  if (dashboard) {
    dashboard.classList.add('hidden');
    dashboard.style.display = 'none';
  }
  if (lockScreen) {
    lockScreen.classList.remove('hidden');
    lockScreen.style.display = 'flex';
  }

  loadAdministrators();
  renderAdminLoginChips();
}

function applyRolePermissions(role) {
  const isSuperAdmin = (!role || role === 'Administrador Total' || role === 'Administrador' || role === 'Jefe de Proyecto' || role === 'Coordinador Soporte');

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

  if (keys.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted);">Catálogo vacío. Pulsa "+ Nueva Llave" para registrar la primera llave.</div>`;
    return;
  }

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

  if (workers.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted);">No hay compañeros dados de alta. Pulsa "+ Nuevo Compañero" para registrar el primero.</div>`;
    return;
  }

  list.innerHTML = workers.map(w => `
    <div class="admin-record-card">
      <div class="record-main">
        <h4>${escapeHtml(w.name)}</h4>
        <p>${escapeHtml(w.department || 'Sin Dpto.')} • <span style="color:var(--text-tertiary);"><span style="color:#A78BFA;font-weight:700;">PIN:</span> ••••</span></p>
      </div>
      <div class="record-actions">
        <button class="btn-action-outline btn-promote-admin" onclick="promoteWorkerToAdmin('${escapeHtml(w.name)}')">⭐ Hacer Administrador</button>
        <button class="btn-action-outline" style="border-color: rgba(168,85,247,0.4); color: #C084FC;" onclick="openChangePinModal(${w.id})">Cambiar PIN</button>
        <button class="btn-action-outline btn-action-delete" onclick="deleteWorker(${w.id})">Eliminar</button>
      </div>
    </div>
  `).join('');
}

window.promoteWorkerToAdmin = function(workerName) {
  const w = workers.find(item => item.name === workerName);
  document.getElementById('adminUserName').value = workerName;
  document.getElementById('adminUserRole').value = 'Supervisor de Turno';
  document.getElementById('adminUserPin').value = '';
  document.getElementById('adminUserPinConfirm').value = '';
  populateAdminUserWorkerSelect(workerName);
  document.getElementById('modalAdminUser').classList.remove('hidden');
  initPinAutoDismiss();
};

function populateAdminUserWorkerSelect(selectedName) {
  const sel = document.getElementById('adminUserSelectWorker');
  if (!sel) return;
  sel.innerHTML = '<option value="">-- Elige un compañero o escribe su nombre abajo --</option>' +
    workers.map(w => `<option value="${escapeHtml(w.name)}" ${selectedName === w.name ? 'selected' : ''}>${escapeHtml(w.name)} (${escapeHtml(w.department || 'Técnico')})</option>`).join('');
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

window.deleteKey = async function(keyId) {
  const ok = await showConfirmDialog({
    title: '¿Retirar llave del panel?',
    message: 'Esta llave dejará de figurar en el panel de préstamos y devoluciones.',
    confirmText: 'Sí, retirar llave',
    cancelText: 'Volver',
    isDestructive: true
  });
  if (!ok) return;

  if (hasBridge()) {
    try {
      window.AndroidBridge.deleteKey(keyId);
    } catch (e) {
      console.error('Error deleteKey bridge:', e);
    }
  }
  keys = keys.filter(k => String(k.id) !== String(keyId));
  if (!hasBridge()) {
    saveMockKeys();
  }
  showToast('Llave retirada del catálogo');
  renderKeys();
  updateStats();
  renderAdminKeys();
};

window.deleteWorker = async function(workerId) {
  const ok = await showConfirmDialog({
    title: '¿Dar de baja compañero?',
    message: 'Se retirará a este compañero del listado de acceso rápido habitual.',
    confirmText: 'Sí, dar de baja',
    cancelText: 'Volver',
    isDestructive: true
  });
  if (!ok) return;

  if (hasBridge()) {
    try {
      window.AndroidBridge.deleteWorker(workerId);
    } catch (e) {
      console.error('Error deleteWorker bridge:', e);
    }
  }
  workers = workers.filter(w => String(w.id) !== String(workerId));
  if (!hasBridge()) {
    localStorage.setItem('mock_workers', JSON.stringify(workers));
  }
  showToast('Compañero retirado de la lista habitual');
  renderAdminWorkers();
  populateChangePinWorkerSelect();
};

function renderAdminMovements() {
  const list = document.getElementById('adminMovementsList');
  if (!list) return;

  if (!movements || movements.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:36px;color:var(--text-muted);font-size:1rem;">El registro de movimientos está actualmente vacío. Realiza una retirada o entrega de llave para generar actividad.</div>`;
    return;
  }

  const canDelete = (!currentAdminUser || currentAdminUser.role === 'Administrador Total' || currentAdminUser.role === 'Administrador' || currentAdminUser.role === 'Jefe de Proyecto' || currentAdminUser.role === 'Coordinador Soporte');

  list.innerHTML = movements.map((m, idx) => {
    const regId = `REG-${String(movements.length - idx).padStart(3, '0')}`;
    const dateStr = m.borrow_time ? new Date(m.borrow_time).toLocaleString('es-ES') : '-';
    const retDateStr = m.return_time ? new Date(m.return_time).toLocaleString('es-ES') : 'En curso';
    const isReturned = (m.status === 'RETURNED');
    return `
      <div class="admin-record-card" style="padding:16px 20px;margin-bottom:12px;">
        <div class="record-main">
          <h4 style="font-size:1.1rem;margin-bottom:6px;">${escapeHtml(m.key_name)} <span class="card-code-pill">${escapeHtml(m.key_code)}</span> <span class="td-id-badge">${regId}</span></h4>
          <p style="font-size:0.92rem;color:var(--text-muted);line-height:1.5;">
            👤 <strong>${escapeHtml(m.borrower_name)}</strong> (${escapeHtml(m.borrower_dept || '-')}) • 
            📅 Retirada: <strong>${dateStr}</strong> • 
            🔄 Devolución: <strong>${retDateStr}</strong> • 
            Estado: <span class="status-chip ${isReturned ? 'chip-status-avail' : 'chip-status-used'}" style="display:inline-flex;padding:3px 10px;font-size:0.75rem;">${isReturned ? 'Devuelta' : 'En préstamo'}</span>
          </p>
        </div>
        ${canDelete ? `
        <div class="record-actions">
          <button class="btn-action-outline btn-action-delete" style="padding:8px 14px;font-size:0.85rem;" onclick="adminDeleteMovement(${m.id})">Eliminar</button>
        </div>` : ''}
      </div>
    `;
  }).join('');
}

window.adminDeleteMovement = async function(movementId) {
  const ok = await showConfirmDialog({
    title: '¿Eliminar registro?',
    message: 'Se borrará este movimiento específico del historial de turnos.',
    confirmText: 'Sí, eliminar',
    cancelText: 'Volver',
    isDestructive: true
  });
  if (!ok) return;

  if (hasBridge()) {
    try {
      const resStr = window.AndroidBridge.deleteMovement(movementId);
      const res = JSON.parse(resStr);
      showToast(res.message || 'Registro eliminado del historial', !res.success);
    } catch (e) {
      console.error('Error deleteMovement bridge:', e);
      showToast('Registro eliminado del historial');
    }
  } else {
    showToast('Registro eliminado del historial');
  }
  movements = movements.filter(m => String(m.id) !== String(movementId));
  if (!hasBridge()) {
    localStorage.setItem('mock_movements', JSON.stringify(movements));
  }
  renderHistory();
  renderAdminMovements();
};

window.adminClearAllHistory = async function() {
  const ok = await showConfirmDialog({
    title: '¿Vaciar todo el historial?',
    message: '⚠️ Esta acción borrará permanentemente todos los registros y firmas acumuladas.',
    confirmText: 'Sí, vaciar registros',
    cancelText: 'Cancelar',
    isDestructive: true
  });
  if (!ok) return;

  if (hasBridge()) {
    try {
      const resStr = window.AndroidBridge.clearAllMovements();
      const res = JSON.parse(resStr);
      showToast(res.message || 'Historial vaciado correctamente', !res.success);
    } catch (e) {
      console.error('Error clearAllMovements bridge:', e);
      showToast('Historial vaciado correctamente');
    }
  } else {
    showToast('Historial vaciado correctamente');
  }
  movements = [];
  if (!hasBridge()) {
    localStorage.setItem('mock_movements', JSON.stringify([]));
  }
  renderHistory();
  renderAdminMovements();
};

function renderAdminUsers() {
  const list = document.getElementById('adminUsersList');
  if (!list) return;

  if (administrators.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text-muted);">No hay supervisores dados de alta.</div>`;
    return;
  }

  const currentId = currentAdminUser ? currentAdminUser.id : selectedAdminId;

  list.innerHTML = administrators.map(a => {
    const isSelf = (currentId !== null && currentId !== undefined && String(a.id) === String(currentId)) ||
                   (currentAdminUser && a.name === currentAdminUser.name);

    let actionHtml;
    if (isSelf) {
      actionHtml = `<span style="font-size:0.8rem; color:#38BDF8; font-weight:700; padding:6px 10px; background:rgba(56,189,248,0.12); border:1px solid rgba(56,189,248,0.3); border-radius:6px; display:inline-flex; align-items:center; gap:4px;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        <span>Sesión actual (Tú)</span>
      </span>`;
    } else if (administrators.length > 1) {
      actionHtml = `<button class="btn-action-outline btn-action-delete" onclick="adminDeleteAdmin(${a.id})">Eliminar</button>`;
    } else {
      actionHtml = `<span style="font-size:0.8rem; color:var(--text-muted); padding:6px 10px;">Supervisor Principal</span>`;
    }

    return `
      <div class="admin-record-card">
        <div class="record-main">
          <h4>${escapeHtml(a.name)} <span class="role-pill">${escapeHtml(a.role || 'Supervisor')}</span></h4>
          <p>🔑 Código PIN Personal: <strong>••••</strong> • Acceso a la gestión del panel</p>
        </div>
        <div class="record-actions">
          ${actionHtml}
        </div>
      </div>
    `;
  }).join('');
}

window.adminDeleteAdmin = async function(adminId) {
  const currentId = currentAdminUser ? currentAdminUser.id : selectedAdminId;
  const targetAdmin = administrators.find(a => String(a.id) === String(adminId));
  if ((currentId && String(adminId) === String(currentId)) || (currentAdminUser && targetAdmin && targetAdmin.name === currentAdminUser.name)) {
    showToast('No puedes eliminar tu propia cuenta en sesión activa', true);
    return;
  }

  if (administrators.length <= 1) {
    showToast('Debe mantenerse al menos un supervisor activo en el sistema', true);
    return;
  }
  const ok = await showConfirmDialog({
    title: '¿Retirar permisos de supervisor?',
    message: 'Este compañero ya no podrá identificarse con su PIN en la zona de supervisión.',
    confirmText: 'Sí, retirar permisos',
    cancelText: 'Volver',
    isDestructive: true
  });
  if (!ok) return;

  if (hasBridge()) {
    try {
      const resStr = window.AndroidBridge.deleteAdministrator(adminId);
      const res = JSON.parse(resStr);
      showToast(res.message || 'Supervisor eliminado correctamente', !res.success);
    } catch (e) {
      console.error('Error deleteAdministrator bridge:', e);
      showToast('Supervisor eliminado correctamente');
    }
  } else {
    showToast('Supervisor eliminado correctamente');
  }
  administrators = administrators.filter(a => String(a.id) !== String(adminId));
  if (!hasBridge()) {
    localStorage.setItem('mock_admins', JSON.stringify(administrators));
  }
  renderAdminUsers();
  renderLockAdmins();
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
      safeClass(targetId, 'add', 'active');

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

  safeOn('btnClearSearch', 'click', () => {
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
      safeClass(btn.dataset.subtab, 'add', 'active');
      if (btn.dataset.subtab === 'adminHistory') {
        loadMovements();
      }
      if (btn.dataset.subtab === 'adminKeys') renderAdminKeys();
      if (btn.dataset.subtab === 'adminWorkers') renderAdminWorkers();
      if (btn.dataset.subtab === 'adminUsers') renderAdminUsers();
    });
  });

  safeOn('btnExitAdmin', 'click', lockAdmin);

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
   WORKER PIN CHANGE FUNCTIONS
   ======================================================== */
function populateChangePinWorkerSelect() {
  const sel = document.getElementById('changePinWorkerSelect');
  if (!sel) return;
  if (!workers || workers.length === 0) {
    sel.innerHTML = administrators.map(a => `
      <option value="admin_${a.id}">${escapeHtml(a.name)} (${escapeHtml(a.role || 'Supervisor')})</option>
    `).join('');
    return;
  }
  sel.innerHTML = workers.map(w => `
    <option value="${w.id}">${escapeHtml(w.name)} (${escapeHtml(w.department || 'Técnico')})</option>
  `).join('');
}

window.openChangePinModal = function(workerId = null) {
  vibrate(20);
  populateChangePinWorkerSelect();
  const sel = document.getElementById('changePinWorkerSelect');
  if (sel) {
    if (workerId) sel.value = String(workerId);
    else if (selectedKey && selectedKey.current_borrower_name) {
      const w = workers.find(item => item.name.toLowerCase() === selectedKey.current_borrower_name.toLowerCase());
      if (w) sel.value = String(w.id);
    } else {
      var bInput = document.getElementById('borrowInputName'); var borrowName = (bInput && bInput.value) ? bInput.value.trim() : '';
      if (borrowName) {
        const w = workers.find(item => item.name.toLowerCase() === borrowName.toLowerCase());
        if (w) sel.value = String(w.id);
      }
    }
  }

  // Admin resets PIN without needing or seeing current PIN
  const groupCurrent = document.getElementById('groupChangePinCurrent');
  const subEl = document.getElementById('changePinSubtitle');
  if (isAuthenticatedAdmin) {
    if (groupCurrent) groupCurrent.style.display = 'none';
    if (subEl) subEl.textContent = 'Restablecimiento de PIN por supervisor (sin ver PIN actual)';
  } else {
    if (groupCurrent) groupCurrent.style.display = 'block';
    if (subEl) subEl.textContent = 'Personaliza tu clave de acceso (defecto: 1234)';
  }

  document.getElementById('changePinCurrent').value = '';
  document.getElementById('changePinNew').value = '';
  document.getElementById('changePinConfirm').value = '';
  safeClass('modalChangePin', 'remove', 'hidden');
};

function saveChangePin() {
  const sel = document.getElementById('changePinWorkerSelect');
  const selVal = (sel && sel.value) ? sel.value : '';
  const currentPin = document.getElementById('changePinCurrent').value.trim();
  const newPin = document.getElementById('changePinNew').value.trim();
  const confirmPin = document.getElementById('changePinConfirm').value.trim();

  if (!newPin || newPin.length < 4) {
    showToast('El nuevo PIN debe tener al menos 4 dígitos numéricos', true);
    document.getElementById('changePinNew').focus();
    return;
  }

  if (newPin !== confirmPin) {
    showToast('Los campos de nuevo PIN no coinciden entre sí', true);
    document.getElementById('changePinConfirm').focus();
    return;
  }

  if (selVal.startsWith('admin_')) {
    const adminId = parseInt(selVal.replace('admin_', ''));
    if (!currentPin) {
      showToast('Introduce tu PIN actual', true);
      document.getElementById('changePinCurrent').focus();
      return;
    }
    if (hasBridge()) {
      const resStr = window.AndroidBridge.updateAdminPin(currentPin, newPin);
      const res = JSON.parse(resStr);
      if (!res.success) {
        showToast(res.message || 'El PIN actual introducido no es correcto', true);
        return;
      }
    } else {
      const targetAdmin = administrators.find(a => a.id === adminId) || administrators[0];
      if (targetAdmin && String(targetAdmin.pin) !== String(currentPin)) {
        showToast('El PIN actual introducido no es correcto', true);
        return;
      }
      if (targetAdmin) targetAdmin.pin = newPin;
      localStorage.setItem('mock_admin_pin', newPin);
      localStorage.setItem('mock_admins', JSON.stringify(administrators));
    }
    vibrate(40);
    showToast('¡PIN de Administrador actualizado con éxito!');
    safeClass('modalChangePin', 'add', 'hidden');
    loadAdministrators();
    return;
  }

  var workerId = parseInt(selVal) || 0;
  const worker = workers.find(w => w.id === workerId);
  if (!worker) {
    showToast('Selecciona un usuario válido', true);
    return;
  }

  if (!newPin || newPin.length < 4) {
    showToast('El nuevo PIN debe tener al menos 4 dígitos numéricos', true);
    document.getElementById('changePinNew').focus();
    return;
  }

  if (newPin !== confirmPin) {
    showToast('Los campos de nuevo PIN no coinciden entre sí', true);
    document.getElementById('changePinConfirm').focus();
    return;
  }

  // If administrator: direct reset without current PIN
  if (isAuthenticatedAdmin) {
    if (hasBridge()) {
      const resStr = window.AndroidBridge.adminSetWorkerPin(workerId, newPin);
      const res = JSON.parse(resStr);
      if (!res.success) {
        showToast(res.message || 'Error al actualizar el PIN', true);
        return;
      }
    } else {
      worker.pin = newPin;
      localStorage.setItem('mock_workers', JSON.stringify(workers));
    }
    vibrate(40);
    showToast(`¡PIN de ${worker.name} actualizado por administración!`);
    safeClass('modalChangePin', 'add', 'hidden');
    loadWorkers();
    return;
  }

  // Regular technician changing own PIN: verify current PIN
  if (!currentPin) {
    showToast('Introduce tu PIN actual (por defecto 1234)', true);
    document.getElementById('changePinCurrent').focus();
    return;
  }

  const expectedPin = worker.pin || '1234';
  if (currentPin !== expectedPin) {
    showToast('El PIN actual introducido no es correcto', true);
    document.getElementById('changePinCurrent').focus();
    return;
  }

  if (hasBridge()) {
    const resStr = window.AndroidBridge.updateWorkerPin(workerId, currentPin, newPin);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'Error al actualizar el PIN', true);
      return;
    }
  } else {
    worker.pin = newPin;
    localStorage.setItem('mock_workers', JSON.stringify(workers));
  }

  vibrate(40);
  showToast(`¡Código PIN de ${worker.name} actualizado con éxito!`);
  safeClass('modalChangePin', 'add', 'hidden');
  loadWorkers();
}

/* ========================================================
   MODALS EVENT LISTENERS
   ======================================================== */
function initModals() {
  safeOn('btnCloseBorrowModal', 'click', closeModals);
  safeOn('btnCancelBorrow', 'click', closeModals);
  safeOn('btnConfirmBorrow', 'click', confirmBorrow);

  // Worker chips instant filter
  safeOn('searchWorkerChips', 'input', (e) => {
    var q = e.target.value.toLowerCase().trim();
    var chips = document.querySelectorAll('#quickWorkersBorrow .chip-item');
    chips.forEach(c => {
      if (!q || c.textContent.toLowerCase().indexOf(q) !== -1) {
        c.style.display = 'inline-flex';
      } else {
        c.style.display = 'none';
      }
    });
  });

  safeOn('btnCloseReturnModal', 'click', closeModals);
  safeOn('btnCancelReturn', 'click', closeModals);
  safeOn('btnConfirmReturn', 'click', confirmReturn);

  safeOn('btnCloseSlipModal', 'click', closeModals);
  safeOn('btnCloseSlipBtn', 'click', closeModals);

  // Custom Glass Confirm Dialog buttons
  safeOn('btnCancelConfirmDialog', 'click', () => {
    safeClass('modalConfirmDialog', 'add', 'hidden');
    if (confirmDialogResolver) {
      confirmDialogResolver(false);
      confirmDialogResolver = null;
    }
  });

  safeOn('btnAcceptConfirmDialog', 'click', () => {
    safeClass('modalConfirmDialog', 'add', 'hidden');
    if (confirmDialogResolver) {
      confirmDialogResolver(true);
      confirmDialogResolver = null;
    }
  });

  // Export CSV (Restringido exclusivamente a Administradores / Supervisores)
  safeOn('btnAdminExportCsv', 'click', () => {
    if (!isAuthenticatedAdmin) {
      showToast('Acceso restringido: Solo los administradores pueden exportar el historial', true);
      return;
    }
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

  // Exportar Catálogo Llaves CSV
  safeOn('btnAdminExportKeysCsv', 'click', () => {
    if (!isAuthenticatedAdmin) {
      showToast('Acceso restringido: Solo los administradores pueden exportar el catálogo', true);
      return;
    }
    vibrate(30);
    if (hasBridge()) {
      const resStr = window.AndroidBridge.exportKeysCsv();
      const res = JSON.parse(resStr);
      if (res.success) showToast(res.message);
      else showToast(res.message || 'Error exportando catálogo', true);
    } else {
      exportKeysMockCsv();
    }
  });

  // Exportar Supervisores y Personal CSV
  safeOn('btnAdminExportAdminsCsv', 'click', () => {
    if (!isAuthenticatedAdmin) {
      showToast('Acceso restringido: Solo los administradores pueden exportar personal', true);
      return;
    }
    vibrate(30);
    if (hasBridge()) {
      const resStr = window.AndroidBridge.exportAdministratorsCsv();
      const res = JSON.parse(resStr);
      if (res.success) showToast(res.message);
      else showToast(res.message || 'Error exportando personal', true);
    } else {
      exportAdminsMockCsv();
    }
  });

  // Refresh history
  safeOn('btnRefreshHistory', 'click', () => {
    vibrate(20);
    loadMovements();
    showToast('Historial actualizado');
  });

  // Admin clear all history
  safeOn('btnAdminClearAllHistory', 'click', adminClearAllHistory);

  // Add Key Form
  safeOn('btnOpenAddKey', 'click', () => {
    document.getElementById('keyFormTitle').textContent = 'Añadir Nueva Llave';
    document.getElementById('keyFormId').value = '0';
    document.getElementById('keyFormName').value = '';
    document.getElementById('keyFormCode').value = '';
    document.getElementById('keyFormLoc').value = '';
    document.getElementById('keyFormCat').value = 'IT / Servidores';
    document.getElementById('modalKeyForm').classList.remove('hidden');
  });

  // Add Storage Device (Pendrive / HDD in Fridge Drawer)
  safeOn('btnOpenAddStorage', 'click', () => {
    document.getElementById('keyFormTitle').textContent = 'Añadir Pendrive / Disco Duro';
    document.getElementById('keyFormId').value = '0';
    document.getElementById('keyFormName').value = '';
    document.getElementById('keyFormCode').value = '';
    document.getElementById('keyFormLoc').value = 'Cajonera de la nevera';
    document.getElementById('keyFormCat').value = 'Pendrives / USB';
    document.getElementById('modalKeyForm').classList.remove('hidden');
  });

  safeOn('keyFormCat', 'change', (e) => {
    const idVal = document.getElementById('keyFormId').value;
    if (idVal !== '0') return;
    const locInput = document.getElementById('keyFormLoc');
    if (!locInput) return;
    if (isStorageDevice(e.target.value)) {
      if (!locInput.value.trim()) locInput.value = 'Cajonera de la nevera';
    } else if (locInput.value.trim() === 'Cajonera de la nevera') {
      locInput.value = '';
    }
  });

  safeOn('btnCloseKeyForm', 'click', () => {
    document.getElementById('modalKeyForm').classList.add('hidden');
  });
  safeOn('btnCancelKeyForm', 'click', () => {
    document.getElementById('modalKeyForm').classList.add('hidden');
  });

  safeOn('btnSaveKeyForm', 'click', () => {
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
      if (hasBridge()) {
        const resStr = window.AndroidBridge.updateKey(id, name, code, loc, cat);
        try {
          const res = JSON.parse(resStr);
          showToast(res.message || 'Ficha de la llave actualizada con éxito', !res.success);
        } catch (e) {
          showToast('Ficha de la llave actualizada con éxito');
        }
      } else {
        const k = keys.find(item => item.id === id);
        if (k) { k.name = name; k.code = code; k.location = loc; k.category = cat; saveMockKeys(); }
        showToast('Ficha de la llave actualizada con éxito');
      }
    } else {
      if (hasBridge()) {
        const resStr = window.AndroidBridge.addKey(name, code, loc, cat);
        try {
          const res = JSON.parse(resStr);
          showToast(res.message || 'Nueva llave añadida al catálogo', !res.success);
        } catch (e) {
          showToast('Nueva llave añadida al catálogo');
        }
      } else {
        keys.push({ id: Date.now(), name, code, location: loc, category: cat, status: 'AVAILABLE', is_active: 1 });
        saveMockKeys();
        showToast('Nueva llave añadida al catálogo del panel');
      }
    }
    document.getElementById('modalKeyForm').classList.add('hidden');
    loadKeys();
    renderAdminKeys();
  });

  // Add Worker Form
  safeOn('btnOpenAddWorker', 'click', () => {
    document.getElementById('workerFormName').value = '';
    document.getElementById('workerFormDni').value = '';
    document.getElementById('workerFormDept').value = '';
    document.getElementById('modalWorkerForm').classList.remove('hidden');
  });

  safeOn('btnCloseWorkerForm', 'click', () => {
    document.getElementById('modalWorkerForm').classList.add('hidden');
  });
  safeOn('btnCancelWorkerForm', 'click', () => {
    document.getElementById('modalWorkerForm').classList.add('hidden');
  });

  safeOn('btnSaveWorkerForm', 'click', () => {
    const name = document.getElementById('workerFormName').value.trim();
    const dni = document.getElementById('workerFormDni').value.trim();
    const dept = document.getElementById('workerFormDept').value.trim();

    if (!name) {
      showToast('El nombre del compañero es obligatorio', true);
      return;
    }

    if (hasBridge()) {
      const resStr = window.AndroidBridge.addWorker(name, dni, dept);
      try {
        const res = JSON.parse(resStr);
        showToast(res.message || 'Compañero añadido a la lista habitual', !res.success);
      } catch (e) {
        showToast('Compañero añadido a la lista habitual');
      }
    } else {
      workers.push({ id: Date.now(), name, dni, department: dept, pin: '1234', is_active: 1 });
      localStorage.setItem('mock_workers', JSON.stringify(workers));
      showToast('Compañero añadido a la lista habitual');
    }
    document.getElementById('modalWorkerForm').classList.add('hidden');
    loadWorkers();
    renderAdminWorkers();
  });

  // Kiosk settings switches
  safeOn('chkKeepScreenOn', 'change', (e) => {
    if (hasBridge()) window.AndroidBridge.setKeepScreenOn(e.target.checked);
  });

  safeOn('chkKioskMode', 'change', (e) => {
    if (hasBridge()) window.AndroidBridge.setKioskMode(e.target.checked);
  });

  safeOn('btnUpdateApp', 'click', () => {
    if (hasBridge() && typeof window.AndroidBridge.promptApkUpdate === 'function') {
      window.AndroidBridge.promptApkUpdate();
    } else {
      showToast('Actualizador disponible solo en el dispositivo Android', true);
    }
  });

  safeOn('btnPickApk', 'click', () => {
    if (hasBridge() && typeof window.AndroidBridge.openApkPicker === 'function') {
      window.AndroidBridge.openApkPicker();
    } else {
      showToast('Selector de archivo disponible solo en Android', true);
    }
  });

  // Copia de seguridad y migración
  safeOn('btnExportBackup', 'click', () => {
    window.exportSystemBackup();
  });

  safeOn('btnImportBackup', 'click', () => {
    const fileInput = document.getElementById('fileImportBackupInput');
    if (hasBridge() && typeof window.AndroidBridge.openBackupPicker === 'function') {
      window.AndroidBridge.openBackupPicker();
    } else if (fileInput) {
      fileInput.click();
    }
  });

  const fileInputEl = document.getElementById('fileImportBackupInput');
  if (fileInputEl) {
    fileInputEl.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(evt) {
        window.handleImportedBackupJson(evt.target.result);
        fileInputEl.value = '';
      };
      reader.readAsText(file);
    });
  }

  // Change PIN
  safeOn('btnSaveNewPin', 'click', () => {
    const oldP = document.getElementById('inputCurrentPin').value.trim();
    const newP = document.getElementById('inputNewPin').value.trim();
    const confP = document.getElementById('inputConfirmPin').value.trim();

    if (!oldP) {
      showToast('Introduce tu PIN actual para verificar tu identidad', true);
      return;
    }
    if (newP.length < 4) {
      showToast('El nuevo PIN debe tener al menos 4 dígitos', true);
      return;
    }
    if (newP !== confP) {
      showToast('Los nuevos códigos PIN no coinciden entre sí', true);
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
        showToast('El PIN actual introducido no es correcto', true);
        return;
      }
      localStorage.setItem('mock_admin_pin', newP);
      if (administrators.length > 0) {
        const target = administrators.find(a => String(a.pin) === String(oldP)) || administrators[0];
        target.pin = newP;
        localStorage.setItem('mock_admins', JSON.stringify(administrators));
      }
      showToast('¡Tu nuevo PIN se ha guardado correctamente!');
      document.getElementById('inputCurrentPin').value = '';
      document.getElementById('inputNewPin').value = '';
      document.getElementById('inputConfirmPin').value = '';
      renderAdminUsers();
    }
  });

  // Multi-Admin Form Modal
  safeOn('btnOpenAddAdmin', 'click', () => {
    document.getElementById('adminUserName').value = '';
    document.getElementById('adminUserRole').value = 'Supervisor de Turno';
    document.getElementById('adminUserPin').value = '';
    document.getElementById('adminUserPinConfirm').value = '';
    populateAdminUserWorkerSelect('');
    document.getElementById('modalAdminUser').classList.remove('hidden');
  });

  const selAdminWorker = document.getElementById('adminUserSelectWorker');
  if (selAdminWorker) {
    selAdminWorker.addEventListener('change', () => {
      if (selAdminWorker.value) {
        document.getElementById('adminUserName').value = selAdminWorker.value;
        document.getElementById('adminUserPin').value = '';
        document.getElementById('adminUserPinConfirm').value = '';
      }
    });
  }

  safeOn('btnCloseAdminUserModal', 'click', () => {
    document.getElementById('modalAdminUser').classList.add('hidden');
  });
  safeOn('btnCancelAdminUser', 'click', () => {
    document.getElementById('modalAdminUser').classList.add('hidden');
  });

  safeOn('btnSaveAdminUser', 'click', () => {
    const name = document.getElementById('adminUserName').value.trim();
    const role = document.getElementById('adminUserRole').value.trim();
    const pin = document.getElementById('adminUserPin').value.trim();
    const confirmPin = document.getElementById('adminUserPinConfirm').value.trim();

    if (!name) {
      showToast('Por favor, indica el nombre del supervisor', true);
      return;
    }
    if (!pin || pin.length < 4) {
      showToast('El PIN debe tener al menos 4 dígitos', true);
      return;
    }
    if (pin !== confirmPin) {
      showToast('Los códigos PIN introducidos no coinciden', true);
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
      administrators.push({
        id: Date.now(),
        name,
        pin,
        role,
        created_at: Date.now()
      });
      localStorage.setItem('mock_admins', JSON.stringify(administrators));
      showToast('Supervisor añadido correctamente al sistema');
      document.getElementById('modalAdminUser').classList.add('hidden');
      renderAdminUsers();
    }
  });

  // Change Worker PIN Modal listeners
  safeOn('btnOpenChangePinHeader', 'click', () => openChangePinModal());
  safeOn('btnOpenChangePinBorrow', 'click', () => {
    var bInput = document.getElementById('borrowInputName'); var borrowName = (bInput && bInput.value) ? bInput.value.trim() : '';
    const w = workers.find(item => item.name && item.name.toLowerCase() === (borrowName ? borrowName.toLowerCase() : ''));
    openChangePinModal(w ? w.id : null);
  });
  safeOn('btnOpenChangePinReturn', 'click', () => {
    const retName = (selectedKey && selectedKey.current_borrower_name) ? selectedKey.current_borrower_name : '';
    const w = workers.find(item => item.name && item.name.toLowerCase() === (retName ? retName.toLowerCase() : ''));
    openChangePinModal(w ? w.id : null);
  });
  safeOn('btnCloseChangePinModal', 'click', () => {
    safeClass('modalChangePin', 'add', 'hidden');
  });
  safeOn('btnCancelChangePin', 'click', () => {
    safeClass('modalChangePin', 'add', 'hidden');
  });
  safeOn('btnSaveChangePin', 'click', saveChangePin);

  // Auto-dismiss numeric keyboard on 4 digits entry
  ['borrowInputPin', 'returnInputPin', 'changePinNew', 'changePinConfirm', 'inputNewPin', 'inputConfirmPin', 'adminUserPin', 'adminUserPinConfirm'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        if (el.value && el.value.length >= 4) {
          el.blur();
          if (window.AndroidBridge && typeof window.AndroidBridge.hideKeyboard === 'function') {
            window.AndroidBridge.hideKeyboard();
          }
        }
      });
    }
  });
}

let confirmDialogResolver = null;

function showConfirmDialog({ title = '¿Estás seguro?', message = '', confirmText = 'Aceptar', cancelText = 'Cancelar', isDestructive = false }) {
  return new Promise((resolve) => {
    confirmDialogResolver = resolve;

    const modal = document.getElementById('modalConfirmDialog');
    const titleEl = document.getElementById('confirmDialogTitle');
    const msgEl = document.getElementById('confirmDialogMessage');
    const btnAccept = document.getElementById('btnAcceptConfirmDialog');
    const btnCancel = document.getElementById('btnCancelConfirmDialog');
    const iconEl = document.getElementById('confirmDialogIcon');

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (btnAccept) {
      btnAccept.textContent = confirmText;
      btnAccept.className = isDestructive ? 'btn-confirm-accept btn-destructive' : 'btn-confirm-accept';
    }
    if (btnCancel) btnCancel.textContent = cancelText;

    if (iconEl) {
      iconEl.className = isDestructive ? 'confirm-icon-circle destructive' : 'confirm-icon-circle';
    }

    if (modal) modal.classList.remove('hidden');
    vibrate(25);
  });
}

function closeModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  if (confirmDialogResolver) {
    confirmDialogResolver(false);
    confirmDialogResolver = null;
  }
  selectedKey = null;
}

window.handleBackPress = function() {
  const visibleModal = document.querySelector('.modal-overlay:not(.hidden)');
  if (visibleModal) {
    visibleModal.classList.add('hidden');
    if (confirmDialogResolver) {
      confirmDialogResolver(false);
      confirmDialogResolver = null;
    }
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
   TOAST HELPER (FROSTED GLASS)
   ======================================================== */
let toastTimeout = null;
function showToast(message, isError = false) {
  const toast = document.getElementById('toastNotification');
  const msgEl = document.getElementById('toastMessage');
  const iconEl = document.getElementById('toastIcon');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.className = `toast-popup ${isError ? 'toast-error' : 'toast-success'}`;
  if (iconEl) iconEl.textContent = isError ? '✕' : '✓';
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
  return [];
}

function getInitialMockWorkers() {
  return [];
}
function saveMockKeys() {
  localStorage.setItem('mock_keys', JSON.stringify(keys));
}

function exportCsvMock() {
  let csv = "\uFEFF=== HISTORIAL DE MOVIMIENTOS Y REGISTROS ===\n";
  csv += "ID;LLAVE;CODIGO;RESPONSABLE;DEPARTAMENTO;MOTIVO;FECHA_RETIRADA;FECHA_DEVOLUCION;ESTADO\n";
  movements.forEach((m, idx) => {
    csv += `"REG-${String(movements.length - idx).padStart(3, '0')}";"${m.key_name}";"${m.key_code}";"${m.borrower_name}";"${m.borrower_dept || ''}";"${m.reason || ''}";"${m.borrow_time || ''}";"${m.return_time || ''}";"${m.status}"\n`;
  });

  csv += "\n=== CATALOGO DE LLAVES DEL EDIFICIO ===\n";
  csv += "ID;NOMBRE;CODIGO;UBICACION;CATEGORIA;ESTADO;RESPONSABLE_ACTUAL\n";
  keys.forEach(k => {
    csv += `"${k.id}";"${k.name}";"${k.code}";"${k.location || ''}";"${k.category || ''}";"${k.status}";"${k.current_borrower_name || ''}"\n`;
  });

  csv += "\n=== SUPERVISORES Y RESPONSABLES ===\n";
  csv += "ID;NOMBRE;ROL\n";
  administrators.forEach(a => {
    csv += `"${a.id}";"${a.name}";"${a.role || 'Supervisor'}"\n`;
  });

  csv += "\n=== PERSONAL TECNICO REGISTRADO ===\n";
  csv += "ID;NOMBRE;LDAP;PERFIL_DEPARTAMENTO\n";
  workers.forEach(w => {
    csv += `"${w.id}";"${w.name}";"${w.dni || ''}";"${w.department || ''}"\n`;
  });

  downloadCsvBlob(csv, `informe_completo_llaves_${Date.now()}.csv`);
  showToast('Informe completo CSV descargado');
}

function exportKeysMockCsv() {
  let csv = "\uFEFFID;NOMBRE_LLAVE;CODIGO;UBICACION;CATEGORIA;ESTADO;RESPONSABLE_ACTUAL\n";
  keys.forEach(k => {
    csv += `"${k.id}";"${k.name}";"${k.code}";"${k.location || ''}";"${k.category || ''}";"${k.status}";"${k.current_borrower_name || ''}"\n`;
  });
  downloadCsvBlob(csv, `catalogo_llaves_${Date.now()}.csv`);
  showToast('Catálogo de llaves CSV descargado');
}

function exportAdminsMockCsv() {
  let csv = "\uFEFF=== SUPERVISORES Y RESPONSABLES ===\n";
  csv += "ID;NOMBRE;ROL\n";
  administrators.forEach(a => {
    csv += `"${a.id}";"${a.name}";"${a.role || 'Supervisor'}"\n`;
  });
  csv += "\n=== PERSONAL TECNICO REGISTRADO ===\n";
  csv += "ID;NOMBRE;LDAP;PERFIL_DEPARTAMENTO\n";
  workers.forEach(w => {
    csv += `"${w.id}";"${w.name}";"${w.dni || ''}";"${w.department || ''}"\n`;
  });
  downloadCsvBlob(csv, `supervisores_personal_${Date.now()}.csv`);
  showToast('Supervisores y personal CSV descargado');
}

function downloadCsvBlob(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

/* ========================================================
   BACKUP & MIGRATION (EXPORT / IMPORT)
   ======================================================== */
window.exportSystemBackup = function() {
  if (hasBridge() && typeof window.AndroidBridge.exportBackupJson === 'function') {
    const resStr = window.AndroidBridge.exportBackupJson();
    try {
      const res = JSON.parse(resStr);
      showToast(res.message || 'Copia de seguridad exportada', !res.success);
    } catch (e) {
      showToast('Copia exportada con éxito');
    }
  } else {
    const backupData = {
      app: 'PanelLlaves',
      version: 1,
      timestamp: Date.now(),
      date: new Date().toISOString(),
      keys: keys,
      workers: workers,
      administrators: administrators
    };
    const jsonStr = JSON.stringify(backupData, null, 2);
    downloadJsonBlob(jsonStr, `copia_panelllaves_${Date.now()}.json`);
    showToast('Copia de seguridad JSON descargada');
  }
};

function downloadJsonBlob(content, filename) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

window.handleImportedBackupJson = async function(jsonString) {
  if (!jsonString || typeof jsonString !== 'string') {
    showToast('Archivo no válido o vacío', true);
    return;
  }
  let data;
  try {
    data = JSON.parse(jsonString);
  } catch (e) {
    showToast('El archivo no tiene formato JSON válido', true);
    return;
  }

  const kCount = (data.keys && Array.isArray(data.keys)) ? data.keys.length : 0;
  const wCount = (data.workers && Array.isArray(data.workers)) ? data.workers.length : 0;
  const aCount = (data.administrators && Array.isArray(data.administrators)) ? data.administrators.length : 0;

  if (kCount === 0 && wCount === 0 && aCount === 0) {
    showToast('El archivo no contiene llaves ni usuarios válidos para importar', true);
    return;
  }

  const confirmed = await showConfirmDialog({
    title: '¿Importar catálogo y usuarios?',
    message: `Se han detectado:
• ${kCount} llaves
• ${wCount} compañeros
• ${aCount} supervisores

Se incorporarán al sistema sin alterar el historial. ¿Deseas continuar?`,
    confirmText: 'Sí, importar datos',
    cancelText: 'Cancelar'
  });

  if (!confirmed) return;

  if (hasBridge() && typeof window.AndroidBridge.importBackupData === 'function') {
    const resStr = window.AndroidBridge.importBackupData(jsonString);
    try {
      const res = JSON.parse(resStr);
      showToast(res.message || 'Datos importados con éxito', !res.success);
    } catch (e) {
      showToast('Datos importados con éxito');
    }
  } else {
    if (data.keys) {
      keys = data.keys;
      saveMockKeys();
    }
    if (data.workers) {
      workers = data.workers;
      localStorage.setItem('mock_workers', JSON.stringify(workers));
    }
    if (data.administrators) {
      administrators = data.administrators;
      localStorage.setItem('mock_admins', JSON.stringify(administrators));
    }
    showToast(`Importación completada: ${kCount} llaves y ${wCount + aCount} usuarios`);
  }

  loadAllData();
  renderAdminKeys();
  renderAdminWorkers();
  renderAdminUsers();
};
