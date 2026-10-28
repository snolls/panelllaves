/* ========================================================
   PANEL DE CONTROL DE LLAVES - LOGIC & BRIDGE
   ======================================================== */

// Global State
let keys = [];
let workers = [];
let movements = [];
let currentFilter = 'ALL';
let currentSearch = '';
let currentHistoryFilter = 'ALL';

let selectedKey = null;
let adminEnteredPin = '';
let isAuthenticatedAdmin = false;

// Signature pads
let borrowCanvas, borrowCtx, isBorrowDrawing = false, hasBorrowSig = false;
let returnCanvas, returnCtx, isReturnDrawing = false, hasReturnSig = false;

// Live timer interval
let clockInterval = null;
let elapsedUpdateInterval = null;

// Initialize on DOM loaded
document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initSignaturePads();
  initNavigation();
  initKeypad();
  initModals();
  loadAllData();

  // Periodic refresh of elapsed timers every 30s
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
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    if (clockEl) clockEl.textContent = `${hours}:${minutes}:${seconds}`;

    if (dateEl) {
      const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      dateEl.textContent = now.toLocaleDateString('es-ES', options);
    }
  }

  update();
  clockInterval = setInterval(update, 1000);
}

/* ========================================================
   DATA LOADERS (BRIDGE OR MOCK)
   ======================================================== */
function hasBridge() {
  return typeof window.AndroidBridge !== 'undefined';
}

function loadAllData() {
  loadKeys();
  loadWorkers();
  loadMovements();
  loadSettings();
}

function loadKeys() {
  try {
    if (hasBridge()) {
      const json = window.AndroidBridge.getKeys();
      keys = JSON.parse(json);
    } else {
      // LocalStorage fallback for dev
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
      const settings = JSON.parse(json);
      const chkScreen = document.getElementById('chkKeepScreenOn');
      const chkKiosk = document.getElementById('chkKioskMode');
      if (chkScreen && settings.keep_screen_on) chkScreen.checked = settings.keep_screen_on === 'true';
      if (chkKiosk && settings.kiosk_mode) chkKiosk.checked = settings.kiosk_mode === 'true';
    }
  } catch (e) {
    console.error('Error loading settings:', e);
  }
}

/* ========================================================
   RENDER KEYS GRID
   ======================================================== */
function renderKeys() {
  const grid = document.getElementById('keysGrid');
  if (!grid) return;

  const filtered = keys.filter(k => {
    // Status filter
    if (currentFilter === 'AVAILABLE' && k.status !== 'AVAILABLE') return false;
    if (currentFilter === 'IN_USE' && k.status !== 'IN_USE') return false;
    // Search filter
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
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-dim);">
        <p style="font-size: 1.1rem; margin-bottom: 6px;">No se encontraron llaves con los filtros aplicados</p>
        <span style="font-size: 0.85rem;">Pruebe a limpiar el buscador o seleccionar "Todas"</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(k => {
    const isAvail = k.status === 'AVAILABLE';
    const cardClass = isAvail ? 'card-avail' : 'card-used';

    let detailsHtml = '';
    if (!isAvail) {
      const elapsedStr = getElapsedString(k.current_borrow_time);
      detailsHtml = `
        <div class="in-use-details">
          <div class="detail-line">
            <span>En posesión:</span>
            <span class="detail-bold">${escapeHtml(k.current_borrower_name || '-')}</span>
          </div>
          <div class="detail-line">
            <span>Motivo:</span>
            <span>${escapeHtml(k.current_reason || 'No especificado')}</span>
          </div>
          <div class="detail-line">
            <span>Tiempo:</span>
            <span style="color: #FBBF24; font-weight: 700;">${elapsedStr}</span>
          </div>
        </div>
      `;
    }

    const actionBtn = isAvail
      ? `<button class="action-btn-success" onclick="openBorrowModal(${k.id})">
           <svg style="width:18px;height:18px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <circle cx="8" cy="8" r="5"></circle>
             <path d="m11.5 11.5 8.5 8.5v4h-4v-2h-2v-2l-2.5-2.5"></path>
           </svg>
           <span>RETIRAR LLAVE</span>
         </button>`
      : `<button class="action-btn-primary" onclick="openReturnModal(${k.id})">
           <svg style="width:18px;height:18px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
             <polyline points="20 6 9 17 4 12"></polyline>
           </svg>
           <span>DEVOLVER LLAVE</span>
         </button>`;

    const statusBadge = isAvail
      ? `<div class="status-badge badge-available"><span class="pulse-dot"></span><span>DISPONIBLE</span></div>`
      : `<div class="status-badge badge-inuse"><span class="pulse-dot"></span><span>EN USO</span></div>`;

    return `
      <div class="key-card ${cardClass}" id="card-key-${k.id}">
        <div class="card-top">
          <span class="key-category-badge">${escapeHtml(k.category || 'General')}</span>
          <span class="key-code-tag">${escapeHtml(k.code)}</span>
        </div>
        <div class="card-center">
          <h2 class="key-name">${escapeHtml(k.name)}</h2>
          <div class="key-location">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <span>${escapeHtml(k.location || 'Ubicación no especificada')}</span>
          </div>
        </div>
        ${detailsHtml}
        <div class="card-bottom">
          ${statusBadge}
          ${actionBtn}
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
  if (mins < 60) {
    return `${mins} min`;
  }
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `${hours}h ${remainingMins}m`;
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
        <td colspan="9" style="text-align: center; padding: 30px; color: var(--text-dim);">
          No hay registros de movimientos que coincidan con el filtro.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(m => {
    const borrowDate = m.borrow_time ? new Date(m.borrow_time).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    }) : '-';

    const returnDate = m.return_time ? new Date(m.return_time).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
    }) : '<span style="color:#FBBF24;font-weight:700;">EN CURSO</span>';

    let durationStr = 'En curso';
    if (m.return_time && m.borrow_time) {
      const min = Math.floor((m.return_time - m.borrow_time) / 60000);
      if (min < 60) durationStr = `${min} min`;
      else durationStr = `${Math.floor(min / 60)}h ${min % 60}m`;
    }

    const isReturned = m.status === 'RETURNED';
    const statusPill = isReturned
      ? `<span class="badge-table-returned">Devuelta</span>`
      : `<span class="badge-table-active">En posesión</span>`;

    return `
      <tr>
        <td style="font-family:monospace;font-weight:700;">#${m.id}</td>
        <td>
          <div style="font-weight:700;color:#FFF;">${escapeHtml(m.key_name)}</div>
          <span class="key-code-tag" style="font-size:0.75rem;">${escapeHtml(m.key_code)}</span>
        </td>
        <td>
          <div class="highlight-borrower">${escapeHtml(m.borrower_name)}</div>
        </td>
        <td>
          <div>${escapeHtml(m.borrower_dept || '-')}</div>
          <div style="font-size:0.8rem;color:var(--text-dim);">${escapeHtml(m.reason || '-')}</div>
        </td>
        <td style="font-variant-numeric: tabular-nums;">${borrowDate}</td>
        <td style="font-variant-numeric: tabular-nums;">${returnDate}</td>
        <td style="font-weight:700;">${durationStr}</td>
        <td>${statusPill}</td>
        <td>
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

  // Clear inputs
  document.getElementById('borrowInputName').value = '';
  document.getElementById('borrowInputDept').value = '';
  document.getElementById('borrowInputReason').value = '';

  // Render quick chips for workers
  const chipsContainer = document.getElementById('quickWorkersBorrow');
  chipsContainer.innerHTML = workers.map(w => `
    <button type="button" class="chip-worker" onclick="selectQuickWorker('${escapeHtml(w.name)}', '${escapeHtml(w.department || '')}')">
      ${escapeHtml(w.name)}
    </button>
  `).join('');

  // Clear signature
  clearBorrowSignature();

  document.getElementById('modalBorrow').classList.remove('hidden');
};

window.selectQuickWorker = function(name, dept) {
  vibrate(20);
  document.getElementById('borrowInputName').value = name;
  document.getElementById('borrowInputDept').value = dept;

  // Highlight active chip
  const chips = document.querySelectorAll('#quickWorkersBorrow .chip-worker');
  chips.forEach(c => {
    if (c.textContent.trim() === name) c.classList.add('selected');
    else c.classList.remove('selected');
  });
};

function confirmBorrow() {
  if (!selectedKey) return;

  const name = document.getElementById('borrowInputName').value.trim();
  const dept = document.getElementById('borrowInputDept').value.trim();
  const reason = document.getElementById('borrowInputReason').value.trim() || 'Acceso general';

  if (!name) {
    showToast('Por favor, indica el nombre del responsable', true);
    document.getElementById('borrowInputName').focus();
    return;
  }

  if (!hasBorrowSig) {
    showToast('La firma en pantalla es obligatoria para retirar', true);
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

  const notes = document.getElementById('returnInputNotes').value.trim();
  const returnSig = hasReturnSig ? returnCanvas.toDataURL('image/png') : '';

  if (hasBridge()) {
    const resStr = window.AndroidBridge.returnKey(selectedKey.id, notes, returnSig);
    const res = JSON.parse(resStr);
    if (!res.success) {
      showToast(res.message || 'Error al devolver la llave', true);
      return;
    }
  } else {
    // Mock local update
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
  document.getElementById('slipCode').textContent = `ID #${mov.id}`;

  const borrowDate = mov.borrow_time ? new Date(mov.borrow_time).toLocaleString('es-ES') : '-';
  const returnDate = mov.return_time ? new Date(mov.return_time).toLocaleString('es-ES') : 'EN USO ACTIVO';

  let durationMin = '-';
  if (mov.return_time && mov.borrow_time) {
    const min = Math.floor((mov.return_time - mov.borrow_time) / 60000);
    durationMin = `${min} minutos`;
  }

  const sigHtml = mov.borrow_signature
    ? `<img src="${mov.borrow_signature}" style="max-width:100%; height:90px; border:1px solid rgba(255,255,255,0.1); border-radius:6px; background:#050811;">`
    : `<span style="color:var(--text-dim);font-style:italic;">Sin firma registrada</span>`;

  document.getElementById('slipContent').innerHTML = `
    <div style="background:rgba(255,255,255,0.03); border-radius:12px; padding:16px; border:1px solid var(--border-color);">
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Código Llave:</span>
        <span style="color:#38BDF8; font-family:monospace; font-weight:700;">${escapeHtml(mov.key_code)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Responsable:</span>
        <span style="color:#FFF; font-weight:700;">${escapeHtml(mov.borrower_name)}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Departamento:</span>
        <span>${escapeHtml(mov.borrower_dept || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Motivo:</span>
        <span>${escapeHtml(mov.reason || '-')}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Fecha Retirada:</span>
        <span style="font-variant-numeric:tabular-nums;">${borrowDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
        <span style="color:var(--text-dim);">Fecha Devolución:</span>
        <span style="font-variant-numeric:tabular-nums;">${returnDate}</span>
      </div>
      <div style="display:flex; justify-content:space-between; margin-bottom:14px;">
        <span style="color:var(--text-dim);">Duración del préstamo:</span>
        <span style="color:#10B981; font-weight:700;">${durationMin}</span>
      </div>
      ${mov.return_notes ? `
        <div style="margin-bottom:12px; padding:8px; background:rgba(255,255,255,0.02); border-radius:6px;">
          <span style="color:var(--text-dim);font-size:0.8rem;">Notas de devolución:</span>
          <p style="margin-top:2px;">${escapeHtml(mov.return_notes)}</p>
        </div>` : ''}
      <div>
        <span style="color:var(--text-dim);font-size:0.85rem;display:block;margin-bottom:6px;">Firma registrada al retirar:</span>
        ${sigHtml}
      </div>
    </div>
  `;

  document.getElementById('modalSlip').classList.remove('hidden');
};

/* ========================================================
   SIGNATURE PAD IMPLEMENTATION
   ======================================================== */
function initSignaturePads() {
  borrowCanvas = document.getElementById('canvasBorrowSignature');
  if (borrowCanvas) {
    borrowCtx = borrowCanvas.getContext('2d');
    setupCanvasEvents(borrowCanvas, borrowCtx, () => {
      hasBorrowSig = true;
    });
  }

  returnCanvas = document.getElementById('canvasReturnSignature');
  if (returnCanvas) {
    returnCtx = returnCanvas.getContext('2d');
    setupCanvasEvents(returnCanvas, returnCtx, () => {
      hasReturnSig = true;
    });
  }

  document.getElementById('btnClearBorrowSig')?.addEventListener('click', clearBorrowSignature);
  document.getElementById('btnClearReturnSig')?.addEventListener('click', clearReturnSignature);
}

function setupCanvasEvents(canvas, ctx, onDrawCallback) {
  let drawing = false;

  function getCoords(e) {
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
    drawing = true;
    const { x, y } = getCoords(e);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (onDrawCallback) onDrawCallback();
  }

  function move(e) {
    if (!drawing) return;
    e.preventDefault();
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function end(e) {
    if (!drawing) return;
    e.preventDefault();
    drawing = false;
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
   KEYPAD & ADMIN PIN LOCK
   ======================================================== */
function initKeypad() {
  const keypad = document.querySelector('.keypad');
  if (!keypad) return;

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('.keypad-btn');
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
}

function updatePinDots() {
  const dots = document.querySelectorAll('#pinDots .dot');
  dots.forEach((dot, idx) => {
    if (idx < adminEnteredPin.length) dot.classList.add('filled');
    else dot.classList.remove('filled');
  });
  document.getElementById('pinErrorMessage').textContent = '';
}

function verifyPin() {
  let ok = false;
  if (hasBridge()) {
    ok = window.AndroidBridge.verifyAdminPin(adminEnteredPin);
  } else {
    ok = (adminEnteredPin === '1234');
  }

  if (ok) {
    vibrate(40);
    isAuthenticatedAdmin = true;
    adminEnteredPin = '';
    updatePinDots();
    document.getElementById('adminLockScreen').classList.add('hidden');
    document.getElementById('adminDashboard').classList.remove('hidden');
    renderAdminKeys();
    renderAdminWorkers();
  } else {
    vibrate(100);
    const errEl = document.getElementById('pinErrorMessage');
    if (errEl) errEl.textContent = 'PIN Incorrecto. Inténtelo de nuevo.';
    adminEnteredPin = '';
    updatePinDots();
  }
}

function lockAdmin() {
  isAuthenticatedAdmin = false;
  adminEnteredPin = '';
  updatePinDots();
  document.getElementById('adminDashboard').classList.add('hidden');
  document.getElementById('adminLockScreen').classList.remove('hidden');
}

/* ========================================================
   ADMIN MANAGEMENT (KEYS & WORKERS)
   ======================================================== */
function renderAdminKeys() {
  const list = document.getElementById('adminKeysList');
  if (!list) return;

  list.innerHTML = keys.map(k => `
    <div class="admin-item-card">
      <div class="admin-item-left">
        <h4>${escapeHtml(k.name)} <span class="key-code-tag">${escapeHtml(k.code)}</span></h4>
        <p>${escapeHtml(k.category || 'General')} • ${escapeHtml(k.location || 'Sin sala')}</p>
      </div>
      <div class="admin-item-actions">
        <button class="btn-icon-action" onclick="openEditKeyModal(${k.id})">Editar</button>
        <button class="btn-icon-action btn-del" onclick="deleteKey(${k.id})">Eliminar</button>
      </div>
    </div>
  `).join('');
}

function renderAdminWorkers() {
  const list = document.getElementById('adminWorkersList');
  if (!list) return;

  list.innerHTML = workers.map(w => `
    <div class="admin-item-card">
      <div class="admin-item-left">
        <h4>${escapeHtml(w.name)}</h4>
        <p>${escapeHtml(w.department || 'Sin Dpto.')} • ${escapeHtml(w.dni || 'Sin ID')}</p>
      </div>
      <div class="admin-item-actions">
        <button class="btn-icon-action btn-del" onclick="deleteWorker(${w.id})">Eliminar</button>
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

/* ========================================================
   NAVIGATION & TABS
   ======================================================== */
function initNavigation() {
  const navTabs = document.querySelectorAll('.nav-tab');
  const panes = document.querySelectorAll('.tab-pane');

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
  document.querySelectorAll('#categoryFilters .filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('#categoryFilters .filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderKeys();
    });
  });

  // History filter buttons
  document.querySelectorAll('.history-filters .filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('.history-filters .filter-btn').forEach(b => b.classList.remove('active'));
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
  document.querySelectorAll('.admin-subtab').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.querySelectorAll('.admin-subtab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.admin-subpane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.subtab)?.classList.add('active');
    });
  });

  document.getElementById('btnExitAdmin')?.addEventListener('click', lockAdmin);

  // Quick reasons chips
  document.querySelectorAll('#quickReasons .chip-reason').forEach(btn => {
    btn.addEventListener('click', () => {
      vibrate(15);
      document.getElementById('borrowInputReason').value = btn.dataset.reason;
      document.querySelectorAll('#quickReasons .chip-reason').forEach(b => b.classList.remove('selected'));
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
      // Browser download mock
      exportCsvMock();
    }
  });

  // Refresh history
  document.getElementById('btnRefreshHistory')?.addEventListener('click', () => {
    vibrate(20);
    loadMovements();
    showToast('Historial actualizado');
  });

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
    showToast('Trabajador añadido');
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
      }
    } else {
      showToast('PIN actualizado (Mock)');
    }
  });
}

function closeModals() {
  document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));
  selectedKey = null;
}

// Android Back press handler called from Java
window.handleBackPress = function() {
  const visibleModal = document.querySelector('.modal-backdrop:not(.hidden)');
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
  toast.style.background = isError ? 'rgba(239, 68, 68, 0.95)' : 'rgba(16, 185, 129, 0.95)';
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
   MOCK HELPERS FOR TESTING IN BROWSER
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
  movements.forEach(m => {
    csv += `"${m.id}";"${m.key_name}";"${m.key_code}";"${m.borrower_name}";"${m.borrower_dept || ''}";"${m.reason || ''}";"${m.borrow_time || ''}";"${m.return_time || ''}";"${m.status}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `registro_llaves_${Date.now()}.csv`;
  a.click();
  showToast('Archivo CSV descargado en el navegador');
}
