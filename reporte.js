// EPIS - Panel de Administración (Cumplimiento, Usuarios, Carga Académica y Google Drive)

const REPORT_META = [
  { id: 'entryTest', short: 'Entrada', label: 'Prueba de Entrada', hex: '#2563EB' },
  { id: 'portfolio_I', short: 'Port. U1', label: 'Portafolio Unidad I', hex: '#0D9488' },
  { id: 'portfolio_II', short: 'Port. U2', label: 'Portafolio Unidad II', hex: '#6366F1' },
  { id: 'portfolio_III', short: 'Port. U3', label: 'Portafolio Unidad III', hex: '#0EA5E9' },
  { id: 'docPortfolio', short: 'Evidencias', label: 'Evidencias Drive (45)', hex: '#8B5CF6' },
  { id: 'finalReport', short: 'Final', label: 'Informe Final', hex: '#10B981' }
];

const CAT_BADGES = {
  '1. Info General': 'bg-blue-50 text-blue-800',
  '2. Prueba de Entrada': 'bg-indigo-50 text-indigo-800',
  '3. Sílabos': 'bg-teal-50 text-teal-800',
  '4. Unidad I': 'bg-emerald-50 text-emerald-800',
  '5. Unidad II': 'bg-amber-50 text-amber-800',
  '6. Unidad III': 'bg-sky-50 text-sky-800'
};

const st = {
  section: 'cumplimiento',
  subTabs: {
    cumplimiento: 'panorama',
    auditoria_drive: 'matriz',
    gestion_drive: 'carga'
  },
  matrixScope: 'mandatory',
  matrixViewMode: 'stages',
  activeEvidenceCell: null,
  activeEvidenceCat: null,
  drawerWide: false,
  searchQuery: '',
  sort: {
    panorama: { key: 'docente', dir: 'asc' },
    detalle: { key: 'docente', dir: 'asc' },
    matriz: { key: 'docente', dir: 'asc' },
    silabos: { key: 'docente', dir: 'asc' },
    usuarios: { key: 'nombre_completo', dir: 'asc' },
    carga: { key: 'codigo_curso', dir: 'asc' },
    cursos_rev: { key: 'codigo_curso', dir: 'asc' },
    gen_rep: { key: 'updated_at', dir: 'desc' }
  },
  adminUser: null,
  isAdmin: false,
  isSupervisor: false,
  supervisorScope: { all_semestres: true, semestres: [], all_cursos: true, cursos: [] },
  allSemestresMeta: [],
  allCursosCatalog: [],
  userModalSupSems: new Set(),
  userModalSupCursos: new Set(),
  userModalReportSems: [],
  userModalInitialExcluded: new Set(),
  userModalExcluded: new Set(),
  initialLoaded: false,
  rows: [],
  auditLogs: [],
  moduleStats: [],
  auditCatalog: [],
  auditRows: [],
  users: [],
  cargaData: { semestres: [], cursos: [], users: [], carga: [], folderMap: {} },
  driveConfig: null,
  expandedTeachers: {},
  drawerStatus: 'Todos',
  drawerTitle: 'Detalle',
  metaModalMode: 'semestre',
  history: {
    month: '',
    selectedDate: null,
    selectedActorName: '',
    actorRol: '',
    calendarDays: [],
    events: []
  },
  cursosRev: {
    semestre: '',
    filter: 'all',
    rows: [],
    semestres: []
  },
  genReports: {
    semestre: '',
    rows: [],
    semestres: [],
    templates: {},
    destinationFolders: {},
    statusFilter: 'all',
    selected: {}
  }
};

const semesterSel = document.getElementById('semester-selector');
const reportTypeSel = document.getElementById('report-type-selector');
const filterInput = document.getElementById('teacherFilterInput');

function compareValues(a, b, dir = 'asc') {
  const m = dir === 'desc' ? -1 : 1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * m;
  return String(a ?? '').localeCompare(String(b ?? ''), 'es', { sensitivity: 'base', numeric: true }) * m;
}

function sortArrow(tableKey, colKey) {
  const cur = st.sort[tableKey];
  if (!cur || cur.key !== colKey) return '<span class="text-slate-300 ml-1">⇅</span>';
  return cur.dir === 'asc' ? '<span class="text-blue-600 ml-1">↑</span>' : '<span class="text-blue-600 ml-1">↓</span>';
}

function thSort(tableKey, colKey, label, fnName, cls = '') {
  return `<th onclick="toggleTableSort('${tableKey}','${colKey}','${fnName}')" class="${cls} cursor-pointer select-none hover:bg-slate-100/80 hover:text-slate-900 transition-colors">${label}${sortArrow(tableKey, colKey)}</th>`;
}

window.toggleTableSort = (tableKey, colKey, fnName) => {
  const cur = st.sort[tableKey];
  if (!cur) return;
  if (cur.key === colKey) cur.dir = cur.dir === 'asc' ? 'desc' : 'asc';
  else {
    cur.key = colKey;
    cur.dir = 'asc';
  }
  if (typeof window[fnName] === 'function') window[fnName]();
};

window.handleGlobalSearch = (val) => {
  st.searchQuery = String(val ?? '');
  ['teacherFilterInput', 'auditSearchInput', 'usersSearchInput', 'cargaSearchInput'].forEach((id) => {
    const el = document.getElementById(id);
    if (el && el.value !== st.searchQuery) el.value = st.searchQuery;
  });
  renderAll();
  renderUnifiedAudit();
  if (st.users?.length) renderUsersTable();
  if (st.cargaData?.carga) renderCargaTable();
};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function initials(name) {
  const clean = String(name || '').replace(/^(DR\.|DRA\.|MAG\.|MTRO\.|MTRA\.|ING\.|MSC\.|LIC\.)\s+/i, '').trim();
  const p = clean.split(/\s+/).filter(Boolean);
  return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : (clean.slice(0, 2) || 'AD').toUpperCase();
}

function avatarHtml(name) {
  return `<div class="w-9 h-9 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-bold text-xs flex items-center justify-center shrink-0">${initials(name)}</div>`;
}

function hideSplash() {
  const s = document.getElementById('splashScreen');
  if (!s) return;
  s.classList.add('opacity-0', 'pointer-events-none');
  setTimeout(() => s.classList.add('hidden'), 260);
}

function showSplash(msg) {
  const s = document.getElementById('splashScreen');
  if (!s) return;
  if (msg) {
    const t = document.getElementById('splashText');
    if (t) t.textContent = msg;
  }
  s.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
}

let topBarBusyCount = 0;
function setTopLoading(active, btnEl = null) {
  topBarBusyCount = Math.max(0, topBarBusyCount + (active ? 1 : -1));
  const bar = document.getElementById('topLoadingBar');
  if (bar) bar.classList.toggle('hidden', topBarBusyCount === 0);
  if (btnEl) {
    if (active) {
      if (!btnEl.dataset.origText) btnEl.dataset.origText = btnEl.textContent;
      btnEl.disabled = true;
      btnEl.textContent = 'Actualizando...';
      btnEl.classList.add('opacity-80', 'cursor-wait');
    } else {
      btnEl.disabled = false;
      btnEl.textContent = btnEl.dataset.origText || 'Actualizar';
      btnEl.classList.remove('opacity-80', 'cursor-wait');
    }
  }
}

window.toggleSidebar = (show) => {
  const sb = document.getElementById('sidebar');
  const openBtn = document.getElementById('showSidebarBtn');
  if (!sb) return;
  if (show) {
    sb.classList.remove('lg:w-0', 'lg:opacity-0', 'lg:border-r-0');
    sb.classList.add('w-64', 'opacity-100');
    if (openBtn) openBtn.classList.add('hidden');
  } else {
    sb.classList.remove('w-64', 'opacity-100');
    sb.classList.add('lg:w-0', 'lg:opacity-0', 'lg:border-r-0');
    if (openBtn) openBtn.classList.remove('hidden');
  }
};

window.toggleMobileSidebar = (open) => {
  document.getElementById('sidebar').classList.toggle('-translate-x-full', !open);
  document.getElementById('mobileSidebarBackdrop').classList.toggle('hidden', !open);
};

// ---- Autenticación Admin / Supervisor ----
function normalizeSupScope(raw) {
  let obj = raw;
  if (typeof obj === 'string') {
    try { obj = JSON.parse(obj); } catch { obj = {}; }
  }
  if (!obj || typeof obj !== 'object') obj = {};
  const semestres = Array.isArray(obj.semestres)
    ? [...new Set(obj.semestres.map((x) => String(x || '').trim()).filter(Boolean))]
    : [];
  const cursos = Array.isArray(obj.cursos)
    ? [...new Set(obj.cursos.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean))]
    : [];
  const all_semestres = obj.all_semestres === undefined ? semestres.length === 0 : Boolean(obj.all_semestres);
  const all_cursos = obj.all_cursos === undefined ? cursos.length === 0 : Boolean(obj.all_cursos);
  return {
    all_semestres,
    semestres: all_semestres ? [] : semestres,
    all_cursos,
    cursos: all_cursos ? [] : cursos
  };
}

function formatSupervisorScopeLabel(rawScope) {
  const sc = normalizeSupScope(rawScope);
  const semTxt = sc.all_semestres
    ? 'Todos los semestres'
    : sc.semestres.length <= 3
    ? `Semestre${sc.semestres.length > 1 ? 's' : ''}: ${sc.semestres.join(', ')}`
    : `${sc.semestres.length} semestres`;
  const curTxt = sc.all_cursos
    ? 'Todos los cursos'
    : sc.cursos.length <= 4
    ? `Curso${sc.cursos.length > 1 ? 's' : ''}: ${sc.cursos.join(', ')}`
    : `${sc.cursos.length} cursos asignados`;
  return `${semTxt} · ${curTxt}`;
}

function formatSupervisorScopeMini(rawScope) {
  const sc = normalizeSupScope(rawScope);
  if (sc.all_semestres && sc.all_cursos) return 'Acceso total';
  const parts = [];
  if (!sc.all_semestres) parts.push(`${sc.semestres.length} sem.`);
  if (!sc.all_cursos) parts.push(`${sc.cursos.length} curso${sc.cursos.length === 1 ? '' : 's'}`);
  return parts.join(' · ') || 'Acceso total';
}

function canAccessReportPanel(teacher) {
  return Boolean(teacher && (teacher.rol === 'admin' || teacher.rol === 'supervisor' || teacher.es_supervisor));
}

async function promptAdminDualRoleChoice(teacherObj) {
  const sc = normalizeSupScope(teacherObj?.supervisor_alcance);
  const scopeMini = formatSupervisorScopeMini(sc);
  let selectedRole = null;

  const res = await Swal.fire({
    width: 440,
    allowOutsideClick: false,
    allowEscapeKey: false,
    padding: '1.5rem 1.5rem 1.35rem',
    html: `<div class="text-left space-y-4">
      <div class="text-center space-y-1">
        <h3 class="text-lg font-bold text-slate-900 tracking-tight">¿Cómo deseas ingresar?</h3>
        <p class="text-[11.5px] font-medium text-slate-500 truncate">${esc(teacherObj?.nombre_completo || '')}</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <button type="button" data-role-card="docente" class="group relative text-left rounded-2xl border-2 border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30 p-3.5 transition-all cursor-pointer focus:outline-none">
          <div class="flex items-center justify-between mb-2.5">
            <span class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center text-base">🎓</span>
            <span data-role-check class="w-5 h-5 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center text-[11px] font-bold text-white transition-all"></span>
          </div>
          <div class="font-bold text-slate-900 text-xs">Docente</div>
          <div class="text-[11px] text-slate-500 mt-0.5 leading-snug">Mis cursos, informes y evidencias.</div>
        </button>
        <button type="button" data-role-card="supervisor" class="group relative text-left rounded-2xl border-2 border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/30 p-3.5 transition-all cursor-pointer focus:outline-none">
          <div class="flex items-center justify-between mb-2.5">
            <span class="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center text-base">🛡️</span>
            <span data-role-check class="w-5 h-5 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center text-[11px] font-bold text-white transition-all"></span>
          </div>
          <div class="font-bold text-slate-900 text-xs">Supervisor</div>
          <div class="text-[11px] text-slate-500 mt-0.5 leading-snug">Reportes, evidencias y Excel.</div>
          <div class="mt-2 inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[9.5px] font-semibold">${esc(scopeMini)}</div>
        </button>
      </div>
    </div>`,
    confirmButtonText: 'Ingresar →',
    confirmButtonColor: '#0F766E',
    didOpen: (popup) => {
      const confirmBtn = Swal.getConfirmButton();
      const cards = popup.querySelectorAll('[data-role-card]');
      const applySelection = (role) => {
        selectedRole = role;
        cards.forEach((card) => {
          const isDoc = card.dataset.roleCard === 'docente';
          const isSel = card.dataset.roleCard === role;
          const chk = card.querySelector('[data-role-check]');
          card.classList.remove('border-slate-200', 'bg-white', 'border-blue-600', 'bg-blue-50/65', 'ring-2', 'ring-blue-500/20', 'border-teal-600', 'bg-teal-50/65', 'ring-teal-500/20');
          if (isSel) {
            card.classList.add(isDoc ? 'border-blue-600' : 'border-teal-600', isDoc ? 'bg-blue-50/65' : 'bg-teal-50/65', 'ring-2', isDoc ? 'ring-blue-500/20' : 'ring-teal-500/20');
            if (chk) {
              chk.className = `w-5 h-5 rounded-full border-2 ${isDoc ? 'border-blue-600 bg-blue-600' : 'border-teal-600 bg-teal-600'} flex items-center justify-center text-[11px] font-bold text-white transition-all`;
              chk.textContent = '✓';
            }
          } else {
            card.classList.add('border-slate-200', 'bg-white');
            if (chk) {
              chk.className = 'w-5 h-5 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center text-[11px] font-bold text-white transition-all';
              chk.textContent = '';
            }
          }
        });
        if (confirmBtn) {
          confirmBtn.disabled = !selectedRole;
          confirmBtn.style.opacity = selectedRole ? '1' : '0.45';
          confirmBtn.style.cursor = selectedRole ? 'pointer' : 'not-allowed';
          confirmBtn.style.backgroundColor = selectedRole === 'supervisor' ? '#0F766E' : '#1D4ED8';
        }
      };

      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.style.opacity = '0.45';
        confirmBtn.style.cursor = 'not-allowed';
        confirmBtn.style.minWidth = '150px';
        confirmBtn.style.borderRadius = '0.75rem';
        confirmBtn.style.fontWeight = '600';
      }

      cards.forEach((card) => {
        card.addEventListener('click', () => applySelection(card.dataset.roleCard));
        card.addEventListener('dblclick', () => {
          applySelection(card.dataset.roleCard);
          Swal.clickConfirm();
        });
      });
    },
    preConfirm: () => selectedRole || false
  });
  return res.value === 'docente' ? 'docente' : 'supervisor';
}

function applyViewerRoleUI() {
  const user = st.adminUser;
  const isSup = st.isSupervisor;
  const isPureSup = user?.rol === 'supervisor';
  const isDualSup = user?.rol === 'docente' && Boolean(user?.es_supervisor);

  const brandTitle = document.getElementById('adminSidebarBrandTitle');
  if (brandTitle) brandTitle.textContent = isSup ? 'EPIS · Supervisor' : 'EPIS · Admin';

  const roleLbl = document.getElementById('adminSessionRoleLabel');
  if (roleLbl) {
    roleLbl.textContent = isDualSup ? '● Docente · Supervisor' : isSup ? '● Supervisor' : '● Sesión activa';
  }

  const gestionSec = document.getElementById('adminGestionNavSection');
  if (gestionSec) gestionSec.classList.toggle('hidden', isSup);

  const portalLink = document.getElementById('adminPortalLink');
  if (portalLink) {
    if (isPureSup) {
      portalLink.classList.add('hidden');
    } else {
      portalLink.classList.remove('hidden');
      portalLink.textContent = isDualSup ? '🎓 Ir a mi Portal Docente' : '↗ Ir al Portal Docente';
    }
  }

  const scopeBanner = document.getElementById('supervisorScopeBanner');
  const scopeSum = document.getElementById('supervisorScopeSummary');
  if (scopeBanner) {
    scopeBanner.classList.toggle('hidden', !isSup);
    if (isSup && scopeSum) {
      scopeSum.textContent = formatSupervisorScopeLabel(st.supervisorScope);
    }
  }

  const btnSyncSem = document.getElementById('btnSyncDriveSem');
  if (btnSyncSem) btnSyncSem.classList.toggle('hidden', isSup);

  const genBulkBar = document.getElementById('genRepBulkBar');
  if (genBulkBar) genBulkBar.classList.toggle('hidden', isSup);

  document.querySelectorAll('.genstatus-btn[data-genstatus="regenerated"], .genstatus-btn[data-genstatus="not_regenerated"]').forEach((el) => {
    el.classList.toggle('hidden', isSup);
  });
}

async function checkAdminAuth() {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('reset')) {
    window.location.replace(`index.html${window.location.search}`);
    return;
  }
  try {
    const res = await fetch('/api/session').then((r) => r.json());
    if (res.authenticated && canAccessReportPanel(res.teacher)) {
      if (res.teacher.must_change_password) {
        window.location.replace('index.html?returnTo=reporte');
        return;
      }
      enterAdminApp(res.teacher);
    } else {
      showAdminLoginGate();
    }
  } catch (err) {
    showAdminLoginGate();
  }
}

function showAdminLoginGate() {
  document.getElementById('adminAppShell').classList.add('hidden');
  document.getElementById('adminLoginGate').classList.remove('hidden');
  hideSplash();
  setTimeout(() => document.getElementById('adminLoginUser').focus(), 50);
}

const LOGIN_SPINNER_SVG = `<svg class="animate-spin w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none"><circle class="opacity-30" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3.2"/><path class="opacity-95" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"/></svg>`;

async function submitAdminLogin() {
  const userEl = document.getElementById('adminLoginUser');
  const passEl = document.getElementById('adminLoginPass');
  const user = userEl.value.trim();
  const password = passEl.value;
  const errEl = document.getElementById('adminLoginError');
  const btn = document.getElementById('adminLoginSubmitBtn');
  if (!user || !password) {
    errEl.textContent = 'Ingrese usuario y contraseña.';
    return;
  }
  const origCls = btn.dataset.origCls || btn.className;
  const origHtml = btn.dataset.origHtml || btn.innerHTML;
  btn.dataset.origCls = origCls;
  btn.dataset.origHtml = origHtml;

  btn.disabled = true;
  userEl.disabled = true;
  passEl.disabled = true;
  userEl.classList.add('opacity-60');
  passEl.classList.add('opacity-60');
  btn.className = 'inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-bold shadow-md ring-4 ring-amber-300/60 cursor-wait transition-all';
  btn.innerHTML = `${LOGIN_SPINNER_SVG}<span>Iniciando sesión...</span>`;
  errEl.textContent = '';
  setTopLoading(true);

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherName: user, password })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'Credenciales incorrectas.');
    if (!canAccessReportPanel(json.teacher)) throw new Error('Esta cuenta no tiene permisos de administrador ni supervisor.');
    if (json.teacher.must_change_password) {
      window.location.href = 'index.html?returnTo=reporte';
      return;
    }
    if (json.teacher.rol === 'docente' && Boolean(json.teacher.es_supervisor)) {
      const choice = await promptAdminDualRoleChoice(json.teacher);
      if (choice === 'docente') {
        window.location.href = 'index.html';
        return;
      }
    }
    enterAdminApp(json.teacher);
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    setTopLoading(false);
    btn.disabled = false;
    userEl.disabled = false;
    passEl.disabled = false;
    userEl.classList.remove('opacity-60');
    passEl.classList.remove('opacity-60');
    btn.className = origCls;
    btn.innerHTML = origHtml;
  }
}

document.getElementById('adminLoginSubmitBtn').addEventListener('click', submitAdminLogin);
document.getElementById('adminLoginPass').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') submitAdminLogin();
});

window.adminLogout = async () => {
  await fetch('/api/logout', { method: 'POST' });
  st.adminUser = null;
  st.isAdmin = false;
  st.isSupervisor = false;
  st.supervisorScope = normalizeSupScope(null);
  st.initialLoaded = false;
  showAdminLoginGate();
};

async function enterAdminApp(adminUser) {
  st.adminUser = adminUser;
  st.isAdmin = adminUser?.rol === 'admin';
  st.isSupervisor = !st.isAdmin;
  st.supervisorScope = normalizeSupScope(adminUser?.supervisor_alcance);

  if (!st.initialLoaded) {
    showSplash(st.isSupervisor ? 'Cargando vista de supervisor y cursos asignados...' : 'Cargando semestre y tablero de cumplimiento...');
  }
  document.getElementById('adminLoginGate').classList.add('hidden');
  document.getElementById('adminDisplayName').textContent = adminUser.nombre_completo;
  document.getElementById('adminAvatarInitials').textContent = initials(adminUser.nombre_completo);
  applyViewerRoleUI();
  switchSection('cumplimiento');

  let cachedSem = semesterSel.value || '2026-2';
  try {
    const saved = localStorage.getItem('epis_default_semestre');
    if (saved) cachedSem = saved;
  } catch {}
  if (st.isSupervisor && !st.supervisorScope.all_semestres && st.supervisorScope.semestres.length) {
    if (!st.supervisorScope.semestres.includes(cachedSem)) {
      cachedSem = st.supervisorScope.semestres[0];
    }
  }
  const activeType = reportTypeSel.value || 'entryTest';

  const [initSettled, dashSettled] = await Promise.allSettled([
    fetch('/api/initial-data').then((r) => r.json()),
    fetch(`/api/reports/dashboard?semestre=${encodeURIComponent(cachedSem)}&reportType=${encodeURIComponent(activeType)}`).then((r) => r.json())
  ]);

  let targetSem = cachedSem;
  if (initSettled.status === 'fulfilled' && initSettled.value?.success && initSettled.value.data?.semestres?.length) {
    const initData = initSettled.value.data;
    const defSem = initData.defaultSemestre || '2026-2';
    st.defaultSemestre = defSem;
    try { localStorage.setItem('epis_default_semestre', defSem); } catch {}
    let allowedSems = initData.semestres;
    if (st.isSupervisor && !st.supervisorScope.all_semestres) {
      const setAllowed = new Set(st.supervisorScope.semestres);
      allowedSems = initData.semestres.filter((s) => setAllowed.has(s.codigo));
      if (!allowedSems.length && st.supervisorScope.semestres.length) {
        allowedSems = st.supervisorScope.semestres.map((c) => ({ codigo: c, nombre: `Semestre ${c}` }));
      }
    }
    semesterSel.innerHTML = allowedSems
      .map((s) => `<option value="${esc(s.codigo)}">Semestre ${esc(s.codigo)}${s.codigo === defSem ? ' ★' : ''}</option>`)
      .join('');
    targetSem = allowedSems.some((s) => s.codigo === defSem)
      ? defSem
      : allowedSems[0]?.codigo || cachedSem;
    semesterSel.value = targetSem;
  }

  const prefetchedDash =
    targetSem === cachedSem && dashSettled.status === 'fulfilled' && dashSettled.value?.success
      ? dashSettled.value
      : null;

  await loadAllData(prefetchedDash);
  if (st.isAdmin) {
    Promise.allSettled([loadUsersAdmin(), loadHistoryCalendar(true), loadCargaAdmin()]);
  } else {
    Promise.allSettled([loadHistoryCalendar(true)]);
  }
}

const ALL_CONTENT_VIEWS = ['panorama', 'detalle', 'auditoria', 'matriz', 'silabos', 'usuarios', 'carga', 'historial', 'cursos_revision', 'informes_generados'];

function applyActiveSubTabView() {
  let activeView = 'usuarios';
  if (st.section === 'cumplimiento') activeView = st.subTabs.cumplimiento;
  else if (st.section === 'auditoria_drive') activeView = st.subTabs.auditoria_drive;
  else if (st.section === 'gestion_drive') activeView = 'carga';
  else if (st.section === 'historial') activeView = 'historial';
  else if (st.section === 'cursos_revision') activeView = 'cursos_revision';
  else if (st.section === 'informes_generados') activeView = 'informes_generados';

  if (activeView === 'matriz') st.matrixViewMode = 'stages';
  else if (activeView === 'matriz_detallada') st.matrixViewMode = 'matrix';

  const domView = activeView === 'matriz_detallada' ? 'matriz' : activeView;
  ALL_CONTENT_VIEWS.forEach((v) => {
    const el = document.getElementById(`view-${v}`);
    if (el) el.classList.toggle('hidden', v !== domView);
  });

  document.getElementById('cumplimientoTabBar').classList.toggle('hidden', st.section !== 'cumplimiento');
  document.getElementById('auditoriaTabBar').classList.toggle('hidden', st.section !== 'auditoria_drive');

  const scopeWrap = document.getElementById('matrixScopeWrap');
  if (scopeWrap) scopeWrap.classList.toggle('hidden', st.subTabs.auditoria_drive === 'silabos');

  document.querySelectorAll('.subtab').forEach((btn) => {
    const act = btn.dataset.subtab === activeView;
    btn.className = act
      ? 'subtab px-3.5 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-semibold transition-all flex items-center gap-1.5'
      : 'subtab px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold transition-all flex items-center gap-1.5';
  });
}

window.switchSection = (section) => {
  if (st.isSupervisor && ['usuarios', 'gestion_drive', 'cursos_revision'].includes(section)) {
    section = 'cumplimiento';
  }
  st.section = section;
  document.querySelectorAll('.sec-nav').forEach((b) => {
    const act = b.dataset.sec === section;
    b.className = act
      ? 'sec-nav w-full text-left px-3 py-2.5 rounded-xl bg-blue-600 text-white transition-all flex items-center justify-between gap-2 shadow-xs'
      : 'sec-nav w-full text-left px-3 py-2.5 rounded-xl text-slate-700 hover:bg-slate-50 transition-all flex items-center justify-between gap-2';
  });

  const titles = {
    cumplimiento: ['Cumplimiento de Informes', 'Panorama general, secciones asignadas y actividad reciente'],
    auditoria_drive: ['Evidencias y Control de Sílabos', 'Matriz de 45 carpetas en Drive y verificación de sílabos'],
    informes_generados: [
      st.isSupervisor ? 'Informes Generados' : 'Informes Generados y Plantillas',
      st.isSupervisor
        ? 'Consulta y descarga los informes generados de tus cursos autorizados'
        : 'Inspecciona los informes creados y regéneralos desde la plantilla actual sin notificar al docente'
    ],
    usuarios: ['Usuarios y Docentes', 'Cuentas, datos institucionales, contraseñas y vista docente'],
    gestion_drive: ['Carga Académica', 'Paso 1: Semestre · Paso 2: Asignar o Importar · Paso 3: Generar Drive'],
    cursos_revision: ['Cursos y Control de Revisión', 'Define por semestre qué cursos y secciones corresponden a revisión de portafolio'],
    historial: ['Calendario e Historial de Cambios', 'Registro cronológico de actualizaciones de administradores y docentes']
  };
  const [t, sub] = titles[section] || ['Panel Admin', ''];
  document.getElementById('viewTitle').textContent = t;
  document.getElementById('viewSubtitle').textContent = sub;

  applyActiveSubTabView();

  if (section === 'auditoria_drive') loadDetailedAuditData(false);
  if (section === 'informes_generados') loadGeneratedReportsAdmin();
  if (section === 'usuarios' && st.isAdmin) loadUsersAdmin();
  if (section === 'gestion_drive' && st.isAdmin) loadCargaAdmin();
  if (section === 'cursos_revision' && st.isAdmin) loadCursosRevisionAdmin();
  if (section === 'historial') loadHistoryCalendar(false);
  toggleMobileSidebar(false);
};

window.switchSubTab = (section, subtab) => {
  st.section = section;
  st.subTabs[section] = subtab;
  applyActiveSubTabView();
  if (subtab === 'matriz' || subtab === 'matriz_detallada' || subtab === 'silabos') renderUnifiedAudit();
  if (subtab === 'carga') loadCargaAdmin();
  if (subtab === 'drive') loadDriveConfig();
};

let activeLoadSeq = 0;

// ---- Reportes ----
async function loadAllData(prefetched = null) {
  const seq = ++activeLoadSeq;
  const isInitial = !st.initialLoaded;
  const refreshBtn = document.getElementById('load-report-btn');
  const reportText = reportTypeSel.options[reportTypeSel.selectedIndex]?.text || 'Cumplimiento';

  if (isInitial) {
    showSplash(`Cargando ${reportText}...`);
  } else {
    setTopLoading(true, refreshBtn);
  }

  try {
    const sem = semesterSel.value;
    const type = reportTypeSel.value;
    const hasPrefetch = Boolean(prefetched && typeof prefetched === 'object' && prefetched.success && Array.isArray(prefetched.data));

    const activeRes = hasPrefetch
      ? prefetched
      : await fetch(`/api/reports/dashboard?semestre=${encodeURIComponent(sem)}&reportType=${encodeURIComponent(type)}`).then((r) => r.json());

    if (seq !== activeLoadSeq) return;
    if (!activeRes.success) throw new Error(activeRes.message || 'No se pudo cargar el tablero.');

    st.rows = activeRes.data || [];
    st.auditLogs = activeRes.auditLogs || [];
    st.moduleStats = [];
    renderAll();

    if (isInitial) {
      document.getElementById('adminAppShell').classList.remove('hidden');
      st.initialLoaded = true;
      hideSplash();
    }

    const remaining = REPORT_META.filter((m) => m.id !== type);
    const resultsById = { [type]: activeRes.data || [] };

    for (let i = 0; i < remaining.length; i += 3) {
      const batch = remaining.slice(i, i + 3);
      const settled = await Promise.allSettled(
        batch.map((m) =>
          fetch(`/api/reports/dashboard?semestre=${encodeURIComponent(sem)}&reportType=${encodeURIComponent(m.id)}`)
            .then((r) => r.json())
            .then((json) => ({ id: m.id, list: json?.success ? json.data || [] : null }))
        )
      );
      if (seq !== activeLoadSeq) return;
      settled.forEach((item) => {
        if (item.status === 'fulfilled' && item.value.list) {
          resultsById[item.value.id] = item.value.list;
        }
      });
    }

    if (seq !== activeLoadSeq) return;
    st.moduleStats = REPORT_META.map((m) => {
      const list = resultsById[m.id];
      if (!list) return { ...m, total: 0, done: 0, pct: 0, failed: true };
      const done = list.filter((x) => x.estado === 'Completado').length;
      return { ...m, total: list.length, done, pct: list.length > 0 ? (done / list.length) * 100 : 0 };
    });
    renderModuleBars();
  } catch (err) {
    console.error(err);
    if (isInitial) {
      document.getElementById('adminAppShell').classList.remove('hidden');
      hideSplash();
    }
    Swal.fire({
      icon: 'warning',
      title: 'Conexión lenta o interrumpida',
      text: err?.message || 'No se pudo cargar el panel desde Google Apps Script. Puedes reintentar ahora.',
      showCancelButton: true,
      confirmButtonText: 'Reintentar ahora',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#1D4ED8'
    }).then((r) => {
      if (r.isConfirmed) enterAdminApp(st.adminUser || { nombre_completo: 'ADMINISTRADOR EPIS', rol: 'admin' });
    });
  } finally {
    if (!isInitial) setTopLoading(false, refreshBtn);
  }
}

function getFilteredRows() {
  const q = (st.searchQuery || filterInput.value || '').trim().toLowerCase();
  return q ? st.rows.filter((r) => `${r.docente} ${r.curso} ${r.codigo} ${r.seccion} ${r.estado}`.toLowerCase().includes(q)) : st.rows;
}

window.rerenderCumplimientoTables = () => {
  const rows = getFilteredRows();
  renderTeacherGroups(rows);
  renderFlatTable(rows);
};

function renderAll() {
  const rows = getFilteredRows();
  const total = rows.length;
  const done = rows.filter((r) => r.estado === 'Completado').length;
  const pend = rows.filter((r) => r.estado === 'Pendiente').length;
  const none = rows.filter((r) => r.estado === 'Sin Registro').length;
  const pctDone = total > 0 ? ((done / total) * 100).toFixed(1) : '0.0';
  const teachersCount = new Set(rows.map((r) => r.docente)).size;

  document.getElementById('heroTotalCourses').textContent = total;
  document.getElementById('heroCompletionPct').textContent = pctDone + '%';
  document.getElementById('heroTeachersCount').textContent = teachersCount;
  document.getElementById('navCoursesBadge').textContent = total;
  document.getElementById('navAuditBadge').textContent = st.auditLogs.length;

  renderKpis(total, done, pend, none, pctDone);
  renderDonut(total, done, pend, none);
  renderModuleBars();
  renderTeacherGroups(rows);
  renderFlatTable(rows);
  renderAuditLogs();
}

function renderKpis(total, done, pend, none, pctDone) {
  const cards = [
    { status: 'Todos', title: 'Total Asignaciones', val: total, sub: `${new Set(st.rows.map((r) => r.docente)).size} docentes`, pill: 'bg-blue-50 text-blue-700 border-blue-200/80' },
    { status: 'Completado', title: 'Completados', val: done, sub: `${pctDone}% avance`, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
    { status: 'Pendiente', title: 'Pendientes', val: pend, sub: total ? `${((pend / total) * 100).toFixed(1)}%` : '0%', pill: 'bg-amber-50 text-amber-700 border-amber-200/80' },
    { status: 'Sin Registro', title: 'Sin Registro', val: none, sub: total ? `${((none / total) * 100).toFixed(1)}%` : '0%', pill: 'bg-rose-50 text-rose-600 border-rose-200/80' }
  ];

  document.getElementById('kpiGrid').innerHTML = cards
    .map(
      (c) => `
      <div onclick="openStatusDrawer('${c.status}', '${esc(c.title)}')" class="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 hover:shadow-md hover:border-blue-200 cursor-pointer transition-all flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-[11px] font-medium text-slate-500 truncate">${c.title}</div>
          <div class="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">${c.val}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${c.pill} tabular-nums">${c.sub}</span>
      </div>`
    )
    .join('');
}

function renderDonut(total, done, pend, none) {
  const segs = [
    { label: 'Completado', count: done, color: '#10B981', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
    { label: 'Pendiente', count: pend, color: '#F59E0B', pill: 'bg-amber-50 text-amber-700 border-amber-200/80' },
    { label: 'Sin Registro', count: none, color: '#F43F5E', pill: 'bg-rose-50 text-rose-600 border-rose-200/80' }
  ];
  const r = 46;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  document.getElementById('donutSvg').innerHTML = segs
    .map((s) => {
      const len = (total > 0 ? s.count / total : 0) * circ;
      const el = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" class="cursor-pointer hover:opacity-80" onclick="openStatusDrawer('${s.label}', '${s.label}')" />`;
      offset += len;
      return el;
    })
    .join('');

  document.getElementById('donutCenterValue').textContent = (total > 0 ? ((done / total) * 100).toFixed(1) : '0.0') + '%';
  document.getElementById('donutCenterSub').textContent = `${done}/${total}`;

  document.getElementById('donutLegend').innerHTML = segs
    .map((s) => `
      <button type="button" onclick="openStatusDrawer('${s.label}', '${s.label}')" class="w-full flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 text-xs">
        <div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full" style="background:${s.color}"></span><span class="font-semibold text-slate-700">${s.label}</span></div>
        <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${s.pill} tabular-nums">${s.count}</span>
      </button>`)
    .join('');
}

function renderModuleBars() {
  const activeId = reportTypeSel.value;
  const el = document.getElementById('moduleBars');
  if (!st.moduleStats || !st.moduleStats.length) {
    el.innerHTML = REPORT_META.map((m, idx) => {
      const h = [62, 46, 38, 28, 52, 34][idx % 6];
      return `
        <div class="flex-1 flex flex-col items-center gap-2 animate-pulse">
          <span class="h-3 w-7 rounded bg-slate-200"></span>
          <div class="w-full max-w-[44px] h-36 bg-slate-100 rounded-xl flex items-end overflow-hidden p-1">
            <div class="w-full rounded-lg bg-slate-200/90" style="height:${h}%"></div>
          </div>
          <span class="text-[11px] text-slate-400 truncate">${m.short}</span>
        </div>`;
    }).join('');
    return;
  }
  el.innerHTML = st.moduleStats
    .map((m) => {
      const h = Math.max(8, Math.round(m.pct));
      const isAct = m.id === activeId;
      return `
        <button type="button" onclick="reportTypeSel.value='${m.id}';loadAllData();" class="flex-1 flex flex-col items-center gap-2">
          <span class="text-[11px] font-bold tabular-nums ${isAct ? 'text-blue-700' : 'text-slate-600'}">${m.failed ? '—' : m.pct.toFixed(0) + '%'}</span>
          <div class="w-full max-w-[44px] h-36 bg-slate-100 rounded-xl flex items-end overflow-hidden p-1 ${isAct ? 'ring-2 ring-blue-500/40' : ''}">
            <div class="w-full rounded-lg transition-all duration-500" style="height:${h}%; background:${m.hex}; opacity:${isAct ? '1' : '0.68'}"></div>
          </div>
          <span class="text-[11px] ${isAct ? 'text-blue-700 font-bold' : 'text-slate-500'} truncate">${m.short}</span>
        </button>`;
    })
    .join('');
}

function statusBadge(stText) {
  if (stText === 'Completado') return `<span class="whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">✅ Completado</span>`;
  if (stText === 'Pendiente') return `<span class="whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">🟡 Pendiente</span>`;
  return `<span class="whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80">❌ Sin Registro</span>`;
}

function renderTeacherGroups(rows) {
  const head = document.getElementById('teacherGroupHead');
  if (head) {
    head.innerHTML = `<tr class="text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
      ${thSort('panorama', 'docente', 'Docente', 'rerenderCumplimientoTables', 'py-3.5 pl-5 pr-3')}
      ${thSort('panorama', 'pct', 'Avance', 'rerenderCumplimientoTables', 'py-3.5 px-3')}
      ${thSort('panorama', 'done', 'Listos', 'rerenderCumplimientoTables', 'py-3.5 px-3 text-right')}
      ${thSort('panorama', 'pend', 'Pendientes', 'rerenderCumplimientoTables', 'py-3.5 px-3 text-right')}
      ${thSort('panorama', 'none', 'Sin Registro', 'rerenderCumplimientoTables', 'py-3.5 pl-3 pr-5 text-right')}
    </tr>`;
  }

  const map = {};
  rows.forEach((r) => {
    if (!map[r.docente]) map[r.docente] = [];
    map[r.docente].push(r);
  });
  const s = st.sort.panorama;
  const groups = Object.entries(map).map(([doc, list]) => {
    const done = list.filter((x) => x.estado === 'Completado').length;
    const pend = list.filter((x) => x.estado === 'Pendiente').length;
    const none = list.filter((x) => x.estado === 'Sin Registro').length;
    const pct = list.length ? Math.round((done / list.length) * 100) : 0;
    return { doc, list, done, pend, none, pct };
  });
  groups.sort((a, b) => compareValues(a[s.key === 'docente' ? 'doc' : s.key], b[s.key === 'docente' ? 'doc' : s.key], s.dir));

  document.getElementById('teacherGroupBody').innerHTML = groups
    .map(({ doc, list, done, pend, none, pct }) => {
      const isOpen = !!st.expandedTeachers[doc];

      const subRows = list
        .map(
          (c) => `
          <tr class="bg-slate-50/70">
            <td class="py-2.5 pl-14 pr-3 text-slate-600"><span class="font-semibold text-slate-800">${esc(c.codigo)}</span> · ${esc(c.curso)} (Sec. ${esc(c.seccion)})</td>
            <td class="py-2.5 px-3">${statusBadge(c.estado)}</td>
            <td class="py-2.5 px-3 text-right text-slate-400">Ciclo ${esc(c.ciclo || '-')}</td>
            <td class="py-2.5 px-3 text-right" colspan="2">${
              c.drive_file_url ? `<a href="${esc(c.drive_file_url)}" target="_blank" class="text-blue-700 font-semibold hover:underline">Drive ↗</a>` : '<span class="text-slate-400">—</span>'
            }</td>
          </tr>`
        )
        .join('');

      return `
        <tr class="hover:bg-blue-50/30 cursor-pointer" onclick="st.expandedTeachers['${esc(doc).replace(/'/g, "\\'")}']=!st.expandedTeachers['${esc(doc).replace(/'/g, "\\'")}'];renderTeacherGroups(getFilteredRows());">
          <td class="py-3 pl-5 pr-3">
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="text-slate-400 w-3">${isOpen ? '▾' : '▸'}</span>
                <div class="w-8 h-8 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-bold text-[11px] flex items-center justify-center shrink-0">${initials(doc)}</div>
                <div class="min-w-0"><div class="font-semibold text-slate-800 truncate">${esc(doc)}</div><div class="text-[11px] text-slate-400">${list.length} cursos</div></div>
              </div>
              <div class="inline-flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="event.stopPropagation();openTeacherHistoryReport('${esc(doc).replace(/'/g, "\\'")}')" title="Ver cursos y porcentajes de todos los semestres" class="whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold cursor-pointer"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17v-6m4 6V7m4 10v-3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>Reporte</button>
                ${st.isAdmin ? `<a href="index.html?docente=${encodeURIComponent(doc)}&semestre=${encodeURIComponent(semesterSel.value)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Abrir el portal viendo como este docente" class="whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-semibold"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>Ver como</a>` : ''}
              </div>
            </div>
          </td>
          <td class="py-3 px-3"><div class="flex items-center gap-2"><div class="w-24 h-2 bg-slate-100 rounded-full overflow-hidden"><div class="h-full bg-teal-600 rounded-full" style="width:${pct}%"></div></div><span class="tabular-nums font-semibold">${pct}%</span></div></td>
          <td class="py-3 px-3 text-right tabular-nums font-semibold text-emerald-700">${done}</td>
          <td class="py-3 px-3 text-right tabular-nums font-semibold text-amber-700">${pend}</td>
          <td class="py-3 pl-3 pr-5 text-right tabular-nums font-semibold text-rose-600">${none}</td>
        </tr>
        ${isOpen ? subRows : ''}`;
    })
    .join('');
}

function renderFlatTable(rows) {
  const head = document.getElementById('flatTableHead');
  if (head) {
    head.innerHTML = `<tr class="text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200 bg-slate-50/70">
      ${thSort('detalle', 'docente', 'Docente', 'rerenderCumplimientoTables', 'py-3.5 pl-5 pr-3')}
      ${thSort('detalle', 'codigo', 'Código', 'rerenderCumplimientoTables', 'py-3.5 px-3')}
      ${thSort('detalle', 'curso', 'Asignatura', 'rerenderCumplimientoTables', 'py-3.5 px-3')}
      ${thSort('detalle', 'seccion', 'Sec.', 'rerenderCumplimientoTables', 'py-3.5 px-3 text-center')}
      ${thSort('detalle', 'estado', 'Estado', 'rerenderCumplimientoTables', 'py-3.5 px-3')}
      <th class="py-3.5 pl-3 pr-5 text-right">Archivo</th>
    </tr>`;
  }
  const s = st.sort.detalle;
  const sorted = [...rows].sort((a, b) => compareValues(a[s.key], b[s.key], s.dir));
  document.getElementById('flatCountBadge').textContent = `${sorted.length} asignaciones`;
  document.getElementById('flatTableBody').innerHTML = sorted
    .map(
      (r) => `
      <tr class="hover:bg-slate-50/70">
        <td class="py-3 pl-5 pr-3">
          <div class="flex items-center gap-2.5">
            ${avatarHtml(r.docente)}
            <span class="font-medium text-slate-800">${esc(r.docente)}</span>
          </div>
        </td>
        <td class="py-3 px-3 font-semibold text-blue-700 tabular-nums">${esc(r.codigo)}</td>
        <td class="py-3 px-3 text-slate-700">${esc(r.curso)}</td>
        <td class="py-3 px-3 text-center"><span class="px-2 py-0.5 rounded bg-slate-100 font-semibold">${esc(r.seccion)}</span></td>
        <td class="py-3 px-3">${statusBadge(r.estado)}</td>
        <td class="py-3 pl-3 pr-5 text-right">${r.drive_file_url ? `<a href="${esc(r.drive_file_url)}" target="_blank" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold">Drive ↗</a>` : '—'}</td>
      </tr>`
    )
    .join('');
}

function renderAuditLogs() {
  const el = document.getElementById('auditLogList');
  const q = (st.searchQuery || '').trim().toLowerCase();
  const logs = q
    ? st.auditLogs.filter((l) => `${l.id_unico} ${l.accion} ${l.docente_nombre || ''}`.toLowerCase().includes(q))
    : st.auditLogs;
  if (!logs.length) {
    el.innerHTML = `<div class="p-8 text-center text-slate-500">Sin movimientos recientes registrados.</div>`;
    return;
  }
  el.innerHTML = logs
    .map(
      (l) => `
      <div class="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50">
        <div>
          <div class="font-semibold text-slate-800">${esc(l.id_unico)} · <span class="text-blue-700">${esc(l.accion)}</span></div>
          <div class="text-[11px] text-slate-500">${esc(l.docente_nombre || '')}</div>
        </div>
        <div class="text-[11px] text-slate-400 tabular-nums">${new Date(l.created_at).toLocaleString()}</div>
      </div>`
    )
    .join('');
}

// ---- Gestión de Usuarios y Contraseñas ----
async function loadUsersAdmin() {
  try {
    const res = await fetch('/api/admin/users').then((r) => r.json());
    if (!res.success) return;
    st.users = res.users || [];
    if (Array.isArray(res.semestres) && res.semestres.length) st.allSemestresMeta = res.semestres;
    if (Array.isArray(res.cursos) && res.cursos.length) st.allCursosCatalog = res.cursos;
    document.getElementById('navUsersBadge').textContent = st.users.length;
    renderUsersTable();
  } catch (err) {
    console.error('Error cargando usuarios:', err);
  }
}

window.renderUsersTable = () => {
  const head = document.getElementById('usersTableHead');
  if (head) {
    head.innerHTML = `<tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
      ${thSort('usuarios', 'nombre_completo', 'Nombre Completo', 'renderUsersTable', 'py-3 pl-5 pr-3')}
      ${thSort('usuarios', 'usuario', 'Usuario', 'renderUsersTable', 'py-3 px-3')}
      ${thSort('usuarios', 'correo_institucional', 'Correo Institucional', 'renderUsersTable', 'py-3 px-3')}
      ${thSort('usuarios', 'telefono', 'Teléfono', 'renderUsersTable', 'py-3 px-3')}
      ${thSort('usuarios', 'rol', 'Rol', 'renderUsersTable', 'py-3 px-3 text-center')}
      ${thSort('usuarios', 'activo', 'Estado', 'renderUsersTable', 'py-3 px-3 text-center')}
      <th class="py-3 pl-3 pr-5 text-right">Acción</th>
    </tr>`;
  }
  const q = (st.searchQuery || document.getElementById('usersSearchInput')?.value || '').trim().toLowerCase();
  const filtered = q
    ? st.users.filter((u) => `${u.nombre_completo} ${u.usuario} ${u.correo_institucional} ${u.rol} ${u.es_supervisor ? 'supervisor' : ''} ${u.activo ? 'activo' : 'inactivo'}`.toLowerCase().includes(q))
    : st.users;
  const s = st.sort.usuarios;
  const list = [...filtered].sort((a, b) => compareValues(s.key === 'activo' ? (a.activo ? 1 : 0) : a[s.key], s.key === 'activo' ? (b.activo ? 1 : 0) : b[s.key], s.dir));
  document.getElementById('usersTableBody').innerHTML = list
    .map((u) => {
      const isSupUser = u.rol === 'supervisor' || (u.rol === 'docente' && Boolean(u.es_supervisor));
      const scopeTip = isSupUser ? formatSupervisorScopeLabel(u.supervisor_alcance) : '';
      const scopeMini = isSupUser ? formatSupervisorScopeMini(u.supervisor_alcance) : '';
      let roleHtml = '';
      if (u.rol === 'admin') {
        roleHtml = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">Admin</span>';
      } else if (u.rol === 'supervisor') {
        roleHtml = `<div class="inline-flex flex-col items-center gap-0.5" title="${esc(scopeTip)}">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap">🛡️ Supervisor</span>
          <span class="text-[9.5px] text-teal-700/90 font-medium">${esc(scopeMini)}</span>
        </div>`;
      } else if (u.es_supervisor) {
        roleHtml = `<div class="inline-flex flex-col items-center gap-0.5" title="${esc(scopeTip)}">
          <div class="inline-flex items-center gap-1">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">Docente</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-800 border border-teal-200 whitespace-nowrap">🛡️ Sup.</span>
          </div>
          <span class="text-[9.5px] text-teal-700/90 font-medium">${esc(scopeMini)}</span>
        </div>`;
      } else {
        roleHtml = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">Docente</span>';
      }
      const excludedSems = (u.report_semesters || [])
        .filter((rs) => rs.total > 0 && rs.active === 0)
        .map((rs) => rs.semestre);
      const isDocente = u.rol === 'docente';
      return `
      <tr class="hover:bg-slate-50/70">
        <td class="py-3 pl-5 pr-3 min-w-[230px]">
          <div class="flex items-center gap-3">
            ${avatarHtml(u.nombre_completo)}
            <div class="min-w-0">
              <div class="font-semibold text-slate-800 leading-snug">${esc(u.nombre_completo)}</div>
              <div class="text-[11px] text-slate-400 truncate max-w-[260px]">${esc(u.grado_academico || '')}</div>
            </div>
          </div>
        </td>
        <td class="py-3 px-3 font-medium text-blue-700 whitespace-nowrap text-xs">${esc(u.usuario || '')}</td>
        <td class="py-3 px-3 text-slate-600 text-xs">${esc(u.correo_institucional || '—')}</td>
        <td class="py-3 px-3 text-slate-600 tabular-nums whitespace-nowrap text-xs">${esc(u.telefono || '—')}</td>
        <td class="py-3 px-3 text-center">${roleHtml}</td>
        <td class="py-3 px-3 text-center">
          <div class="inline-flex flex-col items-center gap-1">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${u.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}">${u.activo ? 'Activo' : 'Inactivo'}</span>
            ${excludedSems.length ? `<span title="Excluido de reportes y cálculos en: ${esc(excludedSems.join(', '))}" class="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">Oculto: ${esc(excludedSems.join(', '))}</span>` : ''}
            ${(u.must_change_password || u.has_pending_reset) ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">Cambio pendiente</span>' : ''}
          </div>
        </td>
        <td class="py-3 pl-3 pr-5 text-right whitespace-nowrap text-xs">
          <div class="inline-flex items-center gap-1.5">
            ${isDocente ? `<button onclick="openTeacherHistoryReport('${esc(u.nombre_completo).replace(/'/g, "\\'")}')" type="button" title="Ver cursos y porcentajes por semestre" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100 font-semibold cursor-pointer"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17v-6m4 6V7m4 10v-3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>Reporte</button>` : ''}
            ${isDocente ? `<a href="index.html?docente=${encodeURIComponent(u.nombre_completo)}&semestre=${encodeURIComponent(semesterSel.value)}" target="_blank" rel="noopener" title="Abrir el portal viendo como este docente" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>Ver como</a>` : ''}
            ${u.activo ? `<button onclick="sendUserResetLink('${u.id}')" type="button" title="Generar y enviar enlace de restablecimiento" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 font-semibold">Restablecer</button>` : ''}
            <button onclick="openUserModal('${u.id}')" type="button" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold">Editar</button>
          </div>
        </td>
      </tr>`;
    })
    .join('');
};

function getAvailableSemestersForPicker() {
  if (st.allSemestresMeta?.length) return st.allSemestresMeta;
  if (st.cargaData?.semestres?.length) return st.cargaData.semestres;
  return Array.from(semesterSel?.options || []).map((o) => ({ codigo: o.value, nombre: o.textContent }));
}

function getAvailableCoursesForPicker() {
  if (st.allCursosCatalog?.length) return st.allCursosCatalog;
  if (st.cargaData?.cursos?.length) return st.cargaData.cursos;
  const map = {};
  (st.rows || []).forEach((r) => {
    if (r.codigo && !map[r.codigo]) map[r.codigo] = { codigo: r.codigo, nombre: r.curso || '', ciclo: r.ciclo || '' };
  });
  return Object.values(map).sort((a, b) => compareValues(a.codigo, b.codigo, 'asc'));
}

window.toggleSupervisorFormUI = () => {
  const rol = document.getElementById('u_rol')?.value || 'docente';
  const sec = document.getElementById('uSupervisorSection');
  const chk = document.getElementById('u_es_supervisor');
  const box = document.getElementById('uSupervisorScopeBox');
  const hint = document.getElementById('uSupRoleHint');
  if (!sec || !chk || !box) return;

  if (rol === 'admin') {
    sec.classList.add('hidden');
    return;
  }
  sec.classList.remove('hidden');

  if (rol === 'supervisor') {
    chk.checked = true;
    chk.disabled = true;
    if (hint) hint.textContent = 'Supervisor exclusivo: al ingresar entrará directamente al Panel de Reportes en modo solo lectura.';
  } else {
    chk.disabled = false;
    if (hint) hint.textContent = 'Si está marcado, al iniciar sesión el sistema preguntará si desea ingresar como Docente o como Supervisor.';
  }

  box.classList.toggle('hidden', !chk.checked);
  if (chk.checked) renderSupervisorScopePickers();
};

window.toggleSupSem = (code, checked) => {
  if (checked) st.userModalSupSems.add(code);
  else st.userModalSupSems.delete(code);
};

window.toggleSupCurso = (code, checked) => {
  const up = String(code || '').toUpperCase();
  if (checked) st.userModalSupCursos.add(up);
  else st.userModalSupCursos.delete(up);
  const cnt = document.getElementById('u_sup_cursos_count');
  if (cnt) cnt.textContent = `${st.userModalSupCursos.size} sel.`;
};

window.clearSupervisorSelectedCourses = () => {
  st.userModalSupCursos.clear();
  renderSupervisorCoursesList();
};

window.renderSupervisorScopePickers = () => {
  const allSems = Boolean(document.getElementById('u_sup_all_sems')?.checked);
  const semsList = document.getElementById('u_sup_sems_list');
  if (semsList) {
    semsList.classList.toggle('hidden', allSems);
    if (!allSems) {
      const sems = getAvailableSemestersForPicker();
      semsList.innerHTML = sems.length
        ? sems
            .map((s) => {
              const checked = st.userModalSupSems.has(s.codigo);
              return `<label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                checked ? 'bg-teal-50 border-teal-300 text-teal-900' : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-teal-200'
              }">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSupSem('${esc(s.codigo)}', this.checked); renderSupervisorScopePickers();" class="accent-teal-600" />
                <span>${esc(s.codigo)}</span>
              </label>`;
            })
            .join('')
        : '<span class="text-[11px] text-slate-400">Sin semestres cargados.</span>';
    }
  }

  const allCursos = Boolean(document.getElementById('u_sup_all_cursos')?.checked);
  const cursosWrap = document.getElementById('u_sup_cursos_wrap');
  if (cursosWrap) {
    cursosWrap.classList.toggle('hidden', allCursos);
    if (!allCursos) renderSupervisorCoursesList();
  }
};

window.renderSupervisorCoursesList = () => {
  const listEl = document.getElementById('u_sup_cursos_list');
  const cntEl = document.getElementById('u_sup_cursos_count');
  if (cntEl) cntEl.textContent = `${st.userModalSupCursos.size} sel.`;
  if (!listEl) return;

  const q = (document.getElementById('u_sup_cursos_search')?.value || '').trim().toLowerCase();
  const catalog = getAvailableCoursesForPicker();
  const filtered = catalog.filter((c) => !q || `${c.codigo} ${c.nombre || ''} ${c.ciclo || ''}`.toLowerCase().includes(q));
  const sorted = [...filtered].sort((a, b) => {
    const aSel = st.userModalSupCursos.has(String(a.codigo || '').toUpperCase()) ? 0 : 1;
    const bSel = st.userModalSupCursos.has(String(b.codigo || '').toUpperCase()) ? 0 : 1;
    return aSel - bSel || compareValues(a.codigo, b.codigo, 'asc');
  });

  if (!sorted.length) {
    listEl.innerHTML = '<div class="p-3 text-center text-[11px] text-slate-400">Sin cursos que coincidan con la búsqueda.</div>';
    return;
  }

  listEl.innerHTML = sorted
    .map((c) => {
      const code = String(c.codigo || '').toUpperCase();
      const checked = st.userModalSupCursos.has(code);
      return `<label class="flex items-center gap-2 px-2.5 py-1.5 text-[11px] cursor-pointer hover:bg-teal-50/40 ${checked ? 'bg-teal-50/60' : ''}">
        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleSupCurso('${esc(code)}', this.checked)" class="accent-teal-600 shrink-0" />
        <span class="font-bold text-blue-700 tabular-nums shrink-0">${esc(code)}</span>
        <span class="text-slate-700 truncate flex-1">${esc(c.nombre || '')}</span>
        ${c.ciclo ? `<span class="text-[10px] text-slate-400 shrink-0">C.${esc(c.ciclo)}</span>` : ''}
      </label>`;
    })
    .join('');
};

window.toggleUserReportExcludeSem = (sem, excluded) => {
  if (excluded) st.userModalExcluded.add(sem);
  else st.userModalExcluded.delete(sem);
  renderUserReportExcludePicker();
};

window.setAllUserReportExclusions = (excludeAll) => {
  st.userModalExcluded = new Set(excludeAll ? st.userModalReportSems.map((x) => x.semestre) : []);
  renderUserReportExcludePicker();
};

window.renderUserReportExcludePicker = () => {
  const sec = document.getElementById('uReportExcludeSection');
  const listEl = document.getElementById('uReportExcludeList');
  const hintEl = document.getElementById('uReportExcludeHint');
  if (!sec || !listEl) return;

  const sems = st.userModalReportSems || [];
  if (!sems.length) {
    sec.classList.add('hidden');
    return;
  }
  sec.classList.remove('hidden');

  const isActivo = Boolean(document.getElementById('u_activo')?.checked);
  const anyExcluded = st.userModalExcluded.size > 0;
  sec.className = !isActivo || anyExcluded
    ? 'rounded-2xl border border-amber-200/90 bg-amber-50/55 p-3.5 space-y-2.5 transition-colors'
    : 'rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 transition-colors';

  if (hintEl) {
    hintEl.textContent = !isActivo
      ? 'Usuario desactivado para iniciar sesión. Marca los semestres en los que también deseas ocultarlo de Cumplimiento, Evidencias y Sílabos e Informes (sus datos históricos se conservan):'
      : 'Opcional: marca los semestres donde este docente NO debe aparecer en los reportes ni cálculos (sin borrar sus datos):';
  }

  listEl.innerHTML = sems
    .map((s) => {
      const checked = st.userModalExcluded.has(s.semestre);
      return `<label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
        checked
          ? 'bg-rose-50 border-rose-300 text-rose-800 shadow-2xs'
          : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
      }">
        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleUserReportExcludeSem('${esc(s.semestre)}', this.checked)" class="accent-rose-600" />
        <span>${esc(s.semestre)}</span>
        <span class="text-[10px] font-normal ${checked ? 'text-rose-600' : 'text-slate-400'}">(${s.total} curso${s.total === 1 ? '' : 's'})</span>
        ${checked ? '<span class="text-[9.5px] uppercase font-bold text-rose-700">Oculto</span>' : ''}
      </label>`;
    })
    .join('');
};

window.openUserModal = (userId = null) => {
  const u = userId ? st.users.find((x) => x.id === userId) : null;
  document.getElementById('userModalTitle').textContent = u ? 'Editar Usuario' : 'Nuevo Usuario';
  document.getElementById('u_id').value = u?.id || '';
  document.getElementById('u_nombre').value = u?.nombre_completo || '';
  document.getElementById('u_usuario').value = u?.usuario || '';
  document.getElementById('u_rol').value = u?.rol || 'docente';
  document.getElementById('u_grado').value = u?.grado_academico || '';
  document.getElementById('u_correo').value = u?.correo_institucional || '';
  document.getElementById('u_telefono').value = u?.telefono || '';
  const pwInput = document.getElementById('u_password');
  pwInput.value = '';
  window.toggleAdminPassEye('u_password', document.getElementById('uPassToggleBtn'), false);
  document.getElementById('uPassHint').textContent = u ? '(dejar vacío para mantener)' : '(requerida)';
  document.getElementById('u_activo').checked = u ? !!u.activo : true;
  document.getElementById('u_must_change').checked = u ? !!u.must_change_password : true;
  document.getElementById('u_send_reset_chk').checked = false;

  // Semestres con cursos asignados para exclusión opcional de reportes
  let repSems = Array.isArray(u?.report_semesters) ? u.report_semesters : [];
  if (!repSems.length && u?.id && Array.isArray(st.cargaData?.carga)) {
    const semMap = {};
    st.cargaData.carga
      .filter((c) => c.docente_id === u.id)
      .forEach((c) => {
        const sc = c.semestre || st.cargaData.semestre || semesterSel.value || '2026-2';
        if (!semMap[sc]) semMap[sc] = { semestre: sc, total: 0, active: 0, excluded: 0 };
        semMap[sc].total++;
        if (c.requiere_revision === false) semMap[sc].excluded++;
        else semMap[sc].active++;
      });
    repSems = Object.values(semMap).sort((a, b) => compareValues(a.semestre, b.semestre, 'desc'));
  }
  st.userModalReportSems = repSems;
  const initExcl = repSems.filter((x) => x.total > 0 && x.active === 0).map((x) => x.semestre);
  st.userModalInitialExcluded = new Set(initExcl);
  st.userModalExcluded = new Set(initExcl);
  window.renderUserReportExcludePicker();

  const supScope = normalizeSupScope(u?.supervisor_alcance);
  const supChk = document.getElementById('u_es_supervisor');
  if (supChk) supChk.checked = Boolean(u?.rol === 'supervisor' || u?.es_supervisor);
  const allSemsEl = document.getElementById('u_sup_all_sems');
  if (allSemsEl) allSemsEl.checked = supScope.all_semestres;
  const allCursosEl = document.getElementById('u_sup_all_cursos');
  if (allCursosEl) allCursosEl.checked = supScope.all_cursos;
  st.userModalSupSems = new Set(supScope.semestres);
  st.userModalSupCursos = new Set(supScope.cursos);
  const supSearch = document.getElementById('u_sup_cursos_search');
  if (supSearch) supSearch.value = '';
  window.toggleSupervisorFormUI();

  window.toggleUserResetMode();
  document.getElementById('userModalError').textContent = '';

  const m = document.getElementById('userModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
};

window.toggleUserResetMode = () => {
  const chk = document.getElementById('u_send_reset_chk');
  const sendMode = !!chk?.checked;
  const manualBox = document.getElementById('uManualPassBox');
  const autoBox = document.getElementById('uResetAutoBox');
  const saveBtn = document.getElementById('uSaveBtn');
  const emailPreview = document.getElementById('uResetEmailPreview');
  const correo = document.getElementById('u_correo')?.value.trim() || 'sin correo registrado';

  if (emailPreview) emailPreview.textContent = correo;
  if (manualBox) manualBox.classList.toggle('hidden', sendMode);
  if (autoBox) autoBox.classList.toggle('hidden', !sendMode);
  if (saveBtn) saveBtn.textContent = sendMode ? 'Guardar y Enviar Enlace' : 'Guardar Usuario';

  if (sendMode) {
    const pwInput = document.getElementById('u_password');
    if (pwInput) pwInput.value = '';
  }
};

document.getElementById('u_correo')?.addEventListener('input', () => {
  const emailPreview = document.getElementById('uResetEmailPreview');
  if (emailPreview) {
    emailPreview.textContent = document.getElementById('u_correo').value.trim() || 'sin correo registrado';
  }
});

const ADMIN_EYE_OPEN_SVG = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ADMIN_EYE_OFF_SVG = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>`;

window.toggleAdminPassEye = (inputId, btn, forceShow = null) => {
  const pw = document.getElementById(inputId);
  if (!pw) return;
  const show = forceShow !== null ? forceShow : pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  if (btn) {
    btn.innerHTML = show ? ADMIN_EYE_OFF_SVG : ADMIN_EYE_OPEN_SVG;
    btn.title = show ? 'Ocultar contraseña' : 'Mostrar contraseña';
  }
};

window.generateTempUserPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  const temp = `Epis#${suffix}`;
  const pw = document.getElementById('u_password');
  pw.value = temp;
  window.toggleAdminPassEye('u_password', document.getElementById('uPassToggleBtn'), true);
  document.getElementById('u_must_change').checked = true;
};

async function showResetResultDialog(json) {
  let statusBanner = '';
  if (json.emailChannel === 'gmail_apps_script') {
    statusBanner = `<div class="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-emerald-800 font-semibold">✅ Correo enviado por Google Apps Script a ${esc(json.toEmail)}</div>`;
  } else if (json.emailChannel === 'mailpit_local') {
    const extraWarn = json.warning
      ? `<div class="mt-1.5 pt-1.5 border-t border-amber-200/80 text-[11px] text-rose-700 font-medium">⚠️ Apps Script: ${esc(json.warning)}</div>`
      : '';
    statusBanner = `<div class="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900 text-[11px]">📬 Enlace generado y guardado en Mailpit local (<code>${esc(json.toEmail)}</code>).${json.gasNeedsUpdate ? ' Para enviar a correos reales, actualiza <b>Código_DriveOnly.gs</b>.' : ''}${extraWarn}</div>`;
  } else {
    statusBanner = `<div class="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-slate-700 text-[11px]">🔗 Enlace generado. ${esc(json.warning || 'Compártelo directamente con el docente.')}</div>`;
  }

  await Swal.fire({
    icon: 'success',
    title: 'Enlace de restablecimiento listo',
    html: `<div class="text-left text-xs space-y-3">
      ${statusBanner}
      <div>
        <label class="block font-semibold text-slate-600 mb-1">Enlace directo (1 solo uso · 48 h):</label>
        <div class="flex gap-1.5">
          <input id="swalResetUrlInput" type="text" readonly value="${esc(json.resetUrl)}" class="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-[11px] font-mono text-slate-800" />
          <button id="swalCopyResetBtn" type="button" class="shrink-0 px-3 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700">Copiar</button>
        </div>
        <div id="swalCopyResetOk" class="text-[11px] text-emerald-700 font-semibold mt-1 hidden">✓ Enlace copiado al portapapeles</div>
      </div>
    </div>`,
    confirmButtonText: 'Listo',
    didOpen: () => {
      const input = document.getElementById('swalResetUrlInput');
      const btn = document.getElementById('swalCopyResetBtn');
      const ok = document.getElementById('swalCopyResetOk');
      btn?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(json.resetUrl);
        } catch {
          input?.select();
          document.execCommand('copy');
        }
        ok?.classList.remove('hidden');
      });
    }
  });
}

window.sendUserResetLink = async (userIdParam = null) => {
  const userId = userIdParam || document.getElementById('u_id').value;
  if (!userId) return;
  const u = st.users.find((x) => x.id === userId);
  const emailLabel = u?.correo_institucional || u?.correo_alternativo || 'Sin correo registrado';

  const ask = await Swal.fire({
    icon: 'question',
    title: 'Enviar restablecimiento de contraseña',
    html: `<div class="text-left text-xs text-slate-600 space-y-2">
      <p>Se generará un enlace único (válido por 48 h) para <strong>${esc(u?.nombre_completo || 'este usuario')}</strong>.</p>
      <p>Correo destino: <strong class="text-slate-800">${esc(emailLabel)}</strong></p>
      <p>Al abrir el enlace, el sistema le pedirá crear su nueva contraseña de inmediato.</p>
    </div>`,
    showCancelButton: true,
    confirmButtonText: 'Generar y Enviar',
    cancelButtonText: 'Cancelar'
  });
  if (!ask.isConfirmed) return;

  try {
    const res = await fetch('/api/admin/users/send-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo generar el enlace.');

    await loadUsersAdmin();
    await showResetResultDialog(json);
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error', text: err.message });
  }
};

window.closeUserModal = () => {
  const m = document.getElementById('userModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
};

window.saveUserModal = async () => {
  const errEl = document.getElementById('userModalError');
  const saveBtn = document.getElementById('uSaveBtn');
  errEl.textContent = '';

  const sendReset = !!document.getElementById('u_send_reset_chk')?.checked;
  const isNew = !document.getElementById('u_id').value;
  const activo = document.getElementById('u_activo').checked;

  if (sendReset && !activo) {
    errEl.textContent = 'Activa el usuario antes de enviar un enlace de restablecimiento.';
    return;
  }

  const rol = document.getElementById('u_rol').value;
  const esSupervisor = rol === 'supervisor' || (rol === 'docente' && Boolean(document.getElementById('u_es_supervisor')?.checked));
  const supAllSems = Boolean(document.getElementById('u_sup_all_sems')?.checked);
  const supAllCursos = Boolean(document.getElementById('u_sup_all_cursos')?.checked);
  const supSemestres = supAllSems ? [] : [...st.userModalSupSems];
  const supCursos = supAllCursos ? [] : [...st.userModalSupCursos];

  if (esSupervisor && !supAllSems && !supSemestres.length) {
    errEl.textContent = 'Selecciona al menos un semestre autorizado para el Supervisor (o marca "Todos los semestres").';
    return;
  }
  if (esSupervisor && !supAllCursos && !supCursos.length) {
    errEl.textContent = 'Selecciona al menos un curso autorizado para el Supervisor (o marca "Todos los cursos").';
    return;
  }

  const excludeReportSemesters = (st.userModalReportSems || [])
    .map((x) => x.semestre)
    .filter((sem) => st.userModalExcluded.has(sem) && !st.userModalInitialExcluded.has(sem));
  const includeReportSemesters = (st.userModalReportSems || [])
    .map((x) => x.semestre)
    .filter((sem) => !st.userModalExcluded.has(sem) && st.userModalInitialExcluded.has(sem));

  const manualPassword = document.getElementById('u_password').value;
  const body = {
    id: document.getElementById('u_id').value || null,
    nombre_completo: document.getElementById('u_nombre').value.trim(),
    usuario: document.getElementById('u_usuario').value.trim(),
    rol,
    es_supervisor: rol === 'admin' ? false : esSupervisor,
    supervisor_alcance: {
      all_semestres: supAllSems,
      semestres: supSemestres,
      all_cursos: supAllCursos,
      cursos: supCursos
    },
    exclude_report_semesters: excludeReportSemesters,
    include_report_semesters: includeReportSemesters,
    grado_academico: document.getElementById('u_grado').value.trim(),
    correo_institucional: document.getElementById('u_correo').value.trim(),
    telefono: document.getElementById('u_telefono').value.trim(),
    password: sendReset ? (isNew ? `Tmp#${Math.random().toString(36).slice(2)}A9!` : '') : manualPassword,
    activo,
    must_change_password: sendReset ? true : document.getElementById('u_must_change').checked
  };

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = sendReset ? 'Enviando enlace...' : 'Guardando...';
  }

  try {
    const res = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);

    let resetJson = null;
    if (sendReset && json.user?.id) {
      const rRes = await fetch('/api/admin/users/send-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: json.user.id, sendEmail: true })
      });
      resetJson = await rRes.json();
      if (!rRes.ok || !resetJson.success) throw new Error(resetJson.message || 'Usuario guardado, pero falló el envío del enlace.');
    }

    closeUserModal();
    st.auditRowsLoadedSem = null;
    const refreshTasks = [loadUsersAdmin(), loadCargaAdmin(), loadAllData(), loadDetailedAuditData(true)];
    if (st.genReports?.rows?.length) refreshTasks.push(loadGeneratedReportsAdmin());
    await Promise.all(refreshTasks);

    if (resetJson) {
      await showResetResultDialog(resetJson);
    } else {
      Swal.fire({ icon: 'success', title: 'Usuario guardado', timer: 1400, showConfirmButton: false });
    }
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = sendReset ? 'Guardar y Enviar Enlace' : 'Guardar Usuario';
    }
  }
};

function cleanPhoneExport(v) {
  const s = String(v ?? '').trim();
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(s)) {
    const n = Number(s);
    return Number.isFinite(n) ? String(Math.round(n)) : s;
  }
  return s;
}

window.downloadUsersCsv = () => {
  const hdr = 'id;usuario;nombre_completo;grado_academico;correo_institucional;telefono;rol;activo;password';
  const rows = (st.users || []).map((u) =>
    [
      u.id || '',
      u.usuario || '',
      u.nombre_completo || '',
      u.grado_academico || '',
      u.correo_institucional || '',
      cleanPhoneExport(u.telefono),
      u.rol || 'docente',
      u.activo === false ? 'false' : 'true',
      ''
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(';')
  );
  const blob = new Blob(['\uFEFF' + [hdr, ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'docentes_y_usuarios_epis.csv';
  a.click();
};

let pendingUserImportRows = [];
window.triggerImportUsersFile = () => {
  const input = document.getElementById('usersImportFile');
  if (!input) return;
  input.value = '';
  input.click();
};

document.getElementById('usersImportFile')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    let rawObjects = [];
    if (file.name.toLowerCase().endsWith('.csv')) {
      rawObjects = parseCsvText(await file.text());
    } else if (typeof XLSX !== 'undefined') {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rawObjects = XLSX.utils.sheet_to_json(ws, { defval: '' }).map((r) => {
        const low = {};
        Object.keys(r).forEach((k) => { low[String(k).toLowerCase().trim()] = String(r[k] ?? '').trim(); });
        return low;
      });
    } else {
      throw new Error('Usa un archivo .csv (o revisa la conexión para leer .xlsx).');
    }

    pendingUserImportRows = rawObjects
      .map((r, i) => {
        const id = String(r.id || '').trim();
        const usuario = String(r.usuario || '').trim();
        const nombre = String(r.nombre_completo || r.nombre || r.docente || '').trim();
        const correo = String(r.correo_institucional || r.correo || '').trim();
        const matched =
          (id && st.users.find((u) => String(u.id) === id)) ||
          (usuario && st.users.find((u) => normDocKey(u.usuario) === normDocKey(usuario))) ||
          (correo && st.users.find((u) => normDocKey(u.correo_institucional) === normDocKey(correo))) ||
          (nombre && st.users.find((u) => normDocKey(u.nombre_completo) === normDocKey(nombre)));
        const actRaw = String(r.activo ?? 'true').trim().toLowerCase();
        const activo = !['false', '0', 'no', 'inactivo'].includes(actRaw);
        return {
          rowNum: i + 2,
          included: true,
          matchedId: matched?.id || '',
          id: matched?.id || id,
          usuario: usuario || matched?.usuario || '',
          nombre_completo: nombre,
          grado_academico: String(r.grado_academico || r.grado || matched?.grado_academico || '').trim(),
          correo_institucional: correo || matched?.correo_institucional || '',
          telefono: cleanPhoneExport(r.telefono ?? matched?.telefono ?? ''),
          rol: String(r.rol || matched?.rol || 'docente').trim().toLowerCase() === 'admin' ? 'admin' : 'docente',
          activo,
          password: String(r.password || r.clave || '').trim()
        };
      })
      .filter((r) => r.nombre_completo);

    if (!pendingUserImportRows.length) {
      Swal.fire({ icon: 'warning', title: 'Archivo vacío', text: 'No se encontraron filas con columna nombre_completo.' });
      return;
    }

    document.getElementById('importUsersSubtitle').textContent = `${file.name} · ${pendingUserImportRows.length} fila(s) detectadas`;
    const sEl = document.getElementById('importUsersSearch');
    if (sEl) sEl.value = '';
    renderUsersImportPreview();
    const modal = document.getElementById('importUsersModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al leer archivo', text: err.message });
  }
});

window.toggleAllUsersPreview = (checked) => {
  pendingUserImportRows.forEach((r) => { r.included = !!checked; });
  renderUsersImportPreview();
};

window.renderUsersImportPreview = () => {
  const tbody = document.getElementById('importUsersPreviewBody');
  const stats = document.getElementById('importUsersStats');
  if (!tbody) return;
  const q = (document.getElementById('importUsersSearch')?.value || '').trim().toLowerCase();
  const sel = pendingUserImportRows.filter((r) => r.included);
  const upCnt = sel.filter((r) => r.matchedId).length;
  const newCnt = sel.filter((r) => !r.matchedId).length;
  if (stats) {
    stats.innerHTML = `
      <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold tabular-nums">${upCnt} actualizar</span>
      <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold tabular-nums">${newCnt} nuevos</span>`;
  }
  const allChk = document.getElementById('importUsersSelectAll');
  if (allChk) allChk.checked = pendingUserImportRows.length > 0 && sel.length === pendingUserImportRows.length;

  tbody.innerHTML = pendingUserImportRows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => !q || `${r.nombre_completo} ${r.usuario} ${r.correo_institucional}`.toLowerCase().includes(q))
    .map(({ r, idx }) => {
      const actionBadge = r.matchedId
        ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">Actualizar</span>`
        : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">Nuevo</span>`;
      return `
        <tr class="${!r.included ? 'opacity-45 bg-slate-50' : 'bg-white'}">
          <td class="py-2 px-3 text-center"><input type="checkbox" ${r.included ? 'checked' : ''} onchange="pendingUserImportRows[${idx}].included=this.checked;renderUsersImportPreview();" class="w-4 h-4 accent-blue-700 cursor-pointer" /></td>
          <td class="py-2 px-3 whitespace-nowrap">${actionBadge}</td>
          <td class="py-2 px-3 font-semibold text-slate-800">${esc(r.nombre_completo)}</td>
          <td class="py-2 px-3 text-blue-700">${esc(r.usuario || '(automático)')}</td>
          <td class="py-2 px-3 text-slate-600">${esc(r.correo_institucional || '—')}</td>
          <td class="py-2 px-3 text-slate-600 tabular-nums">${esc(r.telefono || '—')}</td>
          <td class="py-2 px-3 text-center">${r.activo ? '<span class="text-emerald-700 font-semibold">Activo</span>' : '<span class="text-rose-600 font-semibold">Inactivo</span>'}</td>
        </tr>`;
    })
    .join('');
};

window.closeImportUsersModal = () => {
  const modal = document.getElementById('importUsersModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.confirmImportUsers = async () => {
  const btn = document.getElementById('confirmImportUsersBtn');
  const rowsToSave = pendingUserImportRows.filter((r) => r.included);
  if (!rowsToSave.length) {
    Swal.fire({ icon: 'info', title: 'Sin filas seleccionadas', text: 'Marca al menos un usuario para guardar.' });
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Guardando...';
  try {
    const defaultPassword = document.getElementById('importUsersDefaultPass')?.value?.trim() || '';
    const res = await fetch('/api/admin/users/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: rowsToSave, defaultPassword })
    }).then((r) => r.json());
    if (!res.success) throw new Error(res.message || 'No se pudo importar.');
    closeImportUsersModal();
    const warnHtml = res.skipped?.length
      ? `<div class="mt-2 text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 max-h-36 overflow-y-auto">${res.skipped.map((s) => `<div>• ${esc(s)}</div>`).join('')}</div>`
      : '';
    await Swal.fire({
      icon: 'success',
      title: 'Docentes actualizados',
      html: `<div>Nuevos: <strong>${res.created}</strong> · Actualizados sin perder registros: <strong>${res.updated}</strong>.</div>${warnHtml}`
    });
    await Promise.all([loadUsersAdmin(), loadCargaAdmin(), loadAllData(), loadDetailedAuditData()]);
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al importar', text: err.message });
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirmar y guardar';
  }
};

// ---- Carga Académica y Generación Drive ----
window.loadCargaAdmin = async () => {
  try {
    const semSel = document.getElementById('cargaSemestreSelect');
    const currentSem = semSel.value || semesterSel.value || st.defaultSemestre || '2026-2';
    const res = await fetch(`/api/admin/carga?semestre=${encodeURIComponent(currentSem)}`).then((r) => r.json());
    if (!res.success) return;
  st.cargaData = res;
  if (res.defaultSemestre) st.defaultSemestre = res.defaultSemestre;
  const defSem = st.defaultSemestre || '2026-2';

  semSel.innerHTML = res.semestres
    .map((s) => `<option value="${esc(s.codigo)}">${esc(s.codigo)} — ${esc(s.nombre)}${s.codigo === defSem ? ' (Por defecto)' : ''}</option>`)
    .join('');
  semSel.value = res.semestres.some((s) => s.codigo === currentSem) ? currentSem : res.semestres[0]?.codigo;

  const defBtn = document.getElementById('setDefaultSemBtn');
  if (defBtn) {
    const isDef = semSel.value === defSem;
    defBtn.disabled = isDef;
    defBtn.textContent = isDef ? '✓ Predeterminado actual' : '★ Usar por defecto';
    defBtn.className = isDef
      ? 'px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold cursor-default'
      : 'px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold transition-colors cursor-pointer';
  }

  // Sincronizar también el selector principal de reportes con nuevos semestres creados
  const oldMainSem = semesterSel.value;
  semesterSel.innerHTML = res.semestres
    .map((s) => `<option value="${esc(s.codigo)}">Semestre ${esc(s.codigo)}${s.codigo === defSem ? ' ★' : ''}</option>`)
    .join('');
  if (res.semestres.some((s) => s.codigo === oldMainSem)) semesterSel.value = oldMainSem;

  document.getElementById('cargaCursoSelect').innerHTML = res.cursos
    .map((c) => `<option value="${esc(c.codigo)}">${esc(c.codigo)} · ${esc(c.nombre)} (${esc(c.ciclo)})</option>`)
    .join('');

  const docsOnly = res.users.filter((u) => u.rol === 'docente' || u.nombre_completo !== 'ADMINISTRADOR EPIS');
  document.getElementById('cargaDocenteSelect').innerHTML = docsOnly
    .map((u) => `<option value="${esc(u.id)}">${esc(u.nombre_completo)}</option>`)
    .join('');

  const assignedDocs = [...new Set(res.carga.map((x) => x.docente_nombre))].sort((a, b) => a.localeCompare(b));
  document.getElementById('driveTargetTeacherSelect').innerHTML =
    `<option value="">-- Todos los docentes del semestre (${res.carga.length} cursos) --</option>` +
    assignedDocs.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('');

  const cloneSel = document.getElementById('cloneSourceSemSelect');
  if (cloneSel) {
    const others = res.semestres.filter((s) => s.codigo !== semSel.value);
    cloneSel.innerHTML = others.length
      ? others.map((s) => `<option value="${esc(s.codigo)}">Desde ${esc(s.codigo)}</option>`).join('')
      : `<option value="">Sin otro semestre</option>`;
  }

  const navCarga = document.getElementById('navCargaBadge');
  if (navCarga) navCarga.textContent = res.carga.length;
  const navRev = document.getElementById('navCursosRevBadge');
  if (navRev) {
    const enRev = res.carga.filter((x) => x.requiere_revision !== false).length;
    navRev.textContent = enRev === res.carga.length ? String(enRev) : `${enRev}/${res.carga.length}`;
  }

  const missingFolders = res.carga.filter((x) => !res.folderMap?.[x.id_unico]).length;
  const step3Sum = document.getElementById('cargaStep3Summary');
  if (step3Sum) {
    step3Sum.textContent = `${res.carga.length} cursos · ${missingFolders} sin carpetas`;
    step3Sum.className = missingFolders === 0 && res.carga.length > 0
      ? 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums'
      : 'px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums';
  }

    renderCargaTable();
  } catch (err) {
    console.error('Error cargando carga académica:', err);
  }
};

window.renderCargaTable = () => {
  const head = document.getElementById('cargaTableHead');
  if (head) {
    head.innerHTML = `<tr>
      ${thSort('carga', 'codigo_curso', 'Código / Asignatura', 'renderCargaTable', 'py-3 pl-5 pr-3')}
      ${thSort('carga', 'seccion', 'Sec.', 'renderCargaTable', 'py-3 px-3 text-center')}
      ${thSort('carga', 'docente_nombre', 'Docente Asignado', 'renderCargaTable', 'py-3 px-3')}
      ${thSort('carga', 'carpetas', 'Carpetas Drive', 'renderCargaTable', 'py-3 px-3 text-center')}
      <th class="py-3 pl-3 pr-5 text-right">Acciones</th>
    </tr>`;
  }
  const q = (st.searchQuery || document.getElementById('cargaSearchInput')?.value || '').trim().toLowerCase();
  const filtered = q
    ? st.cargaData.carga.filter((x) => `${x.codigo_curso} ${x.nombre_curso} ${x.docente_nombre} ${x.seccion}`.toLowerCase().includes(q))
    : st.cargaData.carga;
  const s = st.sort.carga;
  const list = [...filtered].sort((a, b) => {
    if (s.key === 'carpetas') {
      const av = st.cargaData.folderMap?.[a.id_unico] ? 1 : 0;
      const bv = st.cargaData.folderMap?.[b.id_unico] ? 1 : 0;
      return compareValues(av, bv, s.dir);
    }
    return compareValues(a[s.key], b[s.key], s.dir);
  });
  document.getElementById('cargaCountLabel').textContent = `${list.length} secciones`;

  document.getElementById('cargaTableBody').innerHTML = list
    .map((x) => {
      const f = st.cargaData.folderMap?.[x.id_unico];
      const fBadge = f
        ? `<a href="${esc(f.drive_course_folder_url || '#')}" target="_blank" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Creadas (${esc(f.estado_informe)}) ↗</a>`
        : `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">Sin carpetas</span>`;

      return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 pl-5 pr-3"><span class="font-bold text-blue-700 tabular-nums">${esc(x.codigo_curso)}</span> · ${esc(x.nombre_curso)}</td>
          <td class="py-2.5 px-3 text-center"><span class="px-2 py-0.5 rounded bg-slate-100 font-semibold">${esc(x.seccion)}</span></td>
          <td class="py-2.5 px-3">
            <div class="flex items-center gap-2.5">
              ${avatarHtml(x.docente_nombre)}
              <span class="font-medium text-slate-700">${esc(x.docente_nombre)}</span>
            </div>
          </td>
          <td class="py-2.5 px-3 text-center">${fBadge}</td>
          <td class="py-2.5 pl-3 pr-5 text-right space-x-1 whitespace-nowrap">
            <button onclick="reassignCargaRow('${esc(x.codigo_curso)}','${esc(x.nombre_curso).replace(/'/g, "\\'")}','${esc(x.seccion)}','${esc(x.docente_id)}')" type="button" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 font-semibold">Reasignar</button>
            <button onclick="generateSingleCourseFolder('${esc(x.id_unico)}')" type="button" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 hover:bg-teal-100 font-semibold">Drive</button>
            <button onclick="deleteCargaAssignment('${x.id}')" type="button" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold">Quitar</button>
          </td>
        </tr>`;
    })
    .join('');
};

window.saveCargaAssignment = async () => {
  const res = await fetch('/api/admin/carga', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      semestre: document.getElementById('cargaSemestreSelect').value,
      codigo_curso: document.getElementById('cargaCursoSelect').value,
      seccion: document.getElementById('cargaSeccionSelect').value,
      docente_id: document.getElementById('cargaDocenteSelect').value
    })
  }).then((r) => r.json());
  if (!res.success) {
    Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: res.message || 'Error al guardar asignación.' });
    return;
  }
  await loadCargaAdmin();
};

window.deleteCargaAssignment = async (id, fromView = 'carga') => {
  setTopLoading(true);
  let impact = null;
  try {
    const res = await fetch(`/api/admin/carga/impact?id=${encodeURIComponent(id)}`);
    const json = await res.json();
    if (!res.ok || !json.success || !json.impact) {
      throw new Error(
        res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')
          ? 'Publica la nueva versión de Código_Supabase_Full.gs en Apps Script para habilitar la verificación de registros y Drive antes de eliminar.'
          : (json?.message || 'No se pudo verificar los registros vinculados del curso.')
      );
    }
    impact = json.impact;
  } catch (err) {
    setTopLoading(false);
    await Swal.fire({ icon: 'error', title: 'No se pudo verificar', text: err.message });
    return;
  } finally {
    setTopLoading(false);
  }

  const c = impact.carga || {};
  const reports = impact.reports || [];
  const drive = impact.drive || {};
  const hasAny = Boolean(impact.hasAnyData);

  const reportsListHtml = reports.length
    ? `<div class="rounded-xl bg-rose-50/80 border border-rose-200 p-3 text-left space-y-1.5">
        <div class="text-[11px] font-bold text-rose-800 uppercase tracking-wide">Registros en el sistema que se borrarán permanentemente (${reports.length})</div>
        <ul class="space-y-1 text-xs text-rose-900">
          ${reports
            .map((r) => {
              const extra = r.filesCount > 0 ? ` · <strong>${r.filesCount} archivo(s)</strong> en ${r.foldersWithFiles} carpeta(s)` : '';
              return `<li class="flex items-center justify-between gap-2">
                <span>• ${esc(r.tipo)}${extra}</span>
                <span class="px-2 py-0.5 rounded-full bg-white border border-rose-200 text-[10px] font-semibold text-rose-700 shrink-0">${esc(r.estado)}</span>
              </li>`;
            })
            .join('')}
        </ul>
      </div>`
    : '';

  const driveItemsSummary = [];
  if (drive.hasCourseFolder) {
    const filesTxt = drive.totalEvidenceFiles > 0
      ? `${drive.totalEvidenceFiles} archivo(s) en ${drive.foldersWithFiles} carpeta(s)`
      : 'estructura de carpetas inicializada';
    driveItemsSummary.push(
      `<div class="flex items-center justify-between gap-2">
        <span>📁 Carpeta de Evidencias (${filesTxt})</span>
        <a href="${esc(drive.courseFolderUrl)}" target="_blank" rel="noopener" class="text-blue-700 hover:underline font-semibold shrink-0">Ver Drive ↗</a>
      </div>`
    );
  }
  if (drive.reportDriveFiles?.length) {
    driveItemsSummary.push(
      `<div>📄 ${drive.reportDriveFiles.length} informe(s) generado(s) en Drive: ${drive.reportDriveFiles.map((f) => esc(f.label)).join(', ')}</div>`
    );
  }

  const driveHtml = drive.hasDriveLinks
    ? `<div class="rounded-xl bg-amber-50/90 border border-amber-200 p-3 text-left space-y-2">
        <div class="text-[11px] font-bold text-amber-900 uppercase tracking-wide">⚠️ Vinculación detectada en Google Drive</div>
        <div class="space-y-1 text-xs text-amber-900">${driveItemsSummary.join('')}</div>
        <label class="flex items-start gap-2 pt-2 border-t border-amber-200/80 cursor-pointer select-none">
          <input id="chkDeleteDriveTrash" type="checkbox" class="mt-0.5 rounded border-amber-400 text-rose-600 focus:ring-rose-500" />
          <span class="text-[11px] text-amber-950 leading-snug">
            <strong>También enviar a la Papelera de Google Drive</strong> la carpeta y archivos vinculados (recuperable 30 días).
            <span class="block text-amber-800/90 font-normal mt-0.5">Si lo dejas desmarcado, solo se borra del sistema y Drive queda intacto.</span>
          </span>
        </label>
      </div>`
    : '';

  const cleanInfoHtml = !hasAny
    ? `<div class="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-left text-xs text-emerald-800">
        ✅ Este curso <strong>no tiene informes registrados ni carpetas vinculadas en Google Drive</strong>. Puedes eliminarlo de forma segura.
      </div>`
    : `<div class="rounded-xl bg-blue-50/80 border border-blue-200 p-2.5 text-left text-[11px] text-blue-800">
        💡 <strong>Consejo:</strong> si solo quieres bloquear el acceso al docente sin perder sus registros ni Drive, cambia su estado a <strong>No corresponde</strong>.
      </div>
      <label class="flex items-start gap-2 pt-1 text-left cursor-pointer select-none">
        <input id="chkConfirmDeleteImpact" type="checkbox" class="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500" />
        <span class="text-xs font-semibold text-slate-700 leading-snug">Entiendo la advertencia y deseo eliminar este curso y sus registros del sistema.</span>
      </label>`;

  const conf = await Swal.fire({
    icon: hasAny ? 'warning' : 'question',
    title: hasAny ? '⚠️ Curso con registros y/o Drive vinculado' : '¿Eliminar curso del semestre?',
    width: hasAny ? 560 : 460,
    html: `<div class="space-y-3 text-xs text-slate-600">
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left">
        <div class="font-bold text-slate-900">${esc(c.codigo_curso)} · ${esc(c.nombre_curso)} <span class="text-blue-700">(Sec. ${esc(c.seccion)})</span></div>
        <div class="text-[11px] text-slate-500 mt-0.5">Semestre ${esc(c.semestre)} · ${esc(c.docente_nombre)}</div>
      </div>
      ${reportsListHtml}
      ${driveHtml}
      ${cleanInfoHtml}
    </div>`,
    showCancelButton: true,
    confirmButtonText: hasAny ? 'Eliminar definitivamente' : 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#DC2626',
    preConfirm: () => {
      if (hasAny) {
        const ack = document.getElementById('chkConfirmDeleteImpact')?.checked;
        if (!ack) {
          Swal.showValidationMessage('Marca la casilla de confirmación para eliminar un curso con registros.');
          return false;
        }
      }
      return {
        trashDrive: Boolean(document.getElementById('chkDeleteDriveTrash')?.checked)
      };
    }
  });

  if (!conf.isConfirmed) return;
  const trashDrive = conf.value?.trashDrive ? '1' : '0';

  setTopLoading(true);
  try {
    const delRes = await fetch(`/api/admin/carga?id=${encodeURIComponent(id)}&trashDrive=${trashDrive}`, { method: 'DELETE' });
    const delJson = await delRes.json();
    if (!delRes.ok || !delJson.success) throw new Error(delJson?.message || 'No se pudo eliminar la asignación.');

    st.auditRowsLoadedSem = null;
    if (fromView === 'cursos_revision') {
      await loadCursosRevisionAdmin(st.cursosRev.semestre || c.semestre);
    } else {
      await loadCargaAdmin();
    }
    if (semesterSel.value === c.semestre) {
      loadAllData();
    }

    const driveMsg = trashDrive === '1'
      ? ` Drive enviado a papelera (${delJson.drive?.trashedFolders || 0} carpeta, ${delJson.drive?.trashedFiles || 0} archivo(s)).`
      : (drive.hasDriveLinks ? ' La carpeta de Google Drive se conservó intacta.' : '');

    Swal.fire({
      icon: 'success',
      title: 'Curso eliminado',
      text: `Se eliminó ${c.codigo_curso} (Sec. ${c.seccion}) del semestre ${c.semestre}.${driveMsg}`,
      timer: 3200,
      showConfirmButton: false
    });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al eliminar', text: err.message });
  } finally {
    setTopLoading(false);
  }
};

window.triggerGenerateFolders = async () => {
  const btn = document.getElementById('generateDriveFoldersBtn');
  const out = document.getElementById('generateFoldersResult');
  btn.disabled = true;
  btn.textContent = 'Generando...';
  out.textContent = 'Creando/verificando estructura de 45 carpetas...';
  try {
    const res = await fetch('/api/admin/generate-folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        semestre: document.getElementById('cargaSemestreSelect').value,
        teacherName: document.getElementById('driveTargetTeacherSelect').value || null
      })
    }).then((r) => r.json());
    if (!res.success) throw new Error(res.message);
    out.innerHTML = `<span class="text-emerald-700 font-semibold">✅ Procesados ${res.total} cursos: ${res.created} nuevos, ${res.updated} actualizados${res.errors?.length ? `, ${res.errors.length} errores` : ''}.</span>`;
    await loadCargaAdmin();
  } catch (err) {
    out.innerHTML = `<span class="text-rose-600 font-semibold">${esc(err.message)}</span>`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Generar Carpetas Drive';
  }
};

window.generateSingleCourseFolder = async (idUnico) => {
  const out = document.getElementById('generateFoldersResult');
  out.textContent = `Sincronizando ${idUnico}...`;
  const res = await fetch('/api/admin/generate-folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ semestre: document.getElementById('cargaSemestreSelect').value, idUnico })
  }).then((r) => r.json());
  if (res.success) {
    out.innerHTML = `<span class="text-emerald-700 font-semibold">✅ Carpetas listas para ${esc(idUnico)}.</span>`;
    await loadCargaAdmin();
  } else {
    out.innerHTML = `<span class="text-rose-600">${esc(res.message)}</span>`;
  }
};

window.openSemesterCourseModal = (mode) => {
  st.metaModalMode = mode;
  document.getElementById('metaModalTitle').textContent = mode === 'semestre' ? 'Nuevo Semestre' : 'Nuevo Curso';
  document.getElementById('metaSemestreFields').classList.toggle('hidden', mode !== 'semestre');
  document.getElementById('metaCursoFields').classList.toggle('hidden', mode !== 'curso');
  const m = document.getElementById('metaModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
};

window.closeMetaModal = () => {
  const m = document.getElementById('metaModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
};

window.saveMetaModal = async () => {
  if (st.metaModalMode === 'semestre') {
    const res = await fetch('/api/admin/semestres', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigo: document.getElementById('ms_codigo').value.trim(),
        nombre: document.getElementById('ms_nombre').value.trim()
      })
    }).then((r) => r.json());
    if (!res.success) {
      Swal.fire({ icon: 'error', title: 'Error al crear semestre', text: res.message || 'Verifica los datos ingresados.' });
      return;
    }
    const createdCode = res.semestre?.codigo || document.getElementById('ms_codigo').value.trim();
    closeMetaModal();
    const semSel = document.getElementById('cargaSemestreSelect');
    if (semSel && createdCode) {
      const opt = document.createElement('option');
      opt.value = createdCode;
      opt.textContent = createdCode;
      semSel.appendChild(opt);
      semSel.value = createdCode;
    }
    await loadCargaAdmin();
    return;
  } else {
    const res = await fetch('/api/admin/cursos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigo: document.getElementById('mc_codigo').value.trim(),
        ciclo: document.getElementById('mc_ciclo').value.trim(),
        nombre: document.getElementById('mc_nombre').value.trim(),
        horas: document.getElementById('mc_horas').value,
        creditos: document.getElementById('mc_creditos').value,
        tipo: document.getElementById('mc_tipo').value,
        area_academica: document.getElementById('mc_area').value
      })
    }).then((r) => r.json());
    if (!res.success) {
      Swal.fire({ icon: 'error', title: 'Error al crear curso', text: res.message || 'Verifica los datos ingresados.' });
      return;
    }
  }
  closeMetaModal();
  await loadCargaAdmin();
};

window.reassignCargaRow = async (codigoCurso, nombreCurso, seccion, currentDocenteId) => {
  const docs = (st.cargaData.users || []).filter((u) => u.rol === 'docente' || u.nombre_completo !== 'ADMINISTRADOR EPIS');
  const inputOptions = {};
  docs.forEach((d) => {
    inputOptions[d.id] = d.nombre_completo;
  });

  const { value: newDocId } = await Swal.fire({
    title: `Reasignar ${codigoCurso} (${seccion})`,
    text: nombreCurso,
    input: 'select',
    inputOptions,
    inputValue: currentDocenteId || '',
    showCancelButton: true,
    confirmButtonText: 'Guardar cambio',
    cancelButtonText: 'Cancelar'
  });
  if (!newDocId) return;

  const res = await fetch('/api/admin/carga', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      semestre: document.getElementById('cargaSemestreSelect').value,
      codigo_curso: codigoCurso,
      seccion,
      docente_id: newDocId
    })
  }).then((r) => r.json());
  if (!res.success) {
    Swal.fire({ icon: 'error', title: 'Error al reasignar', text: res.message || 'No se pudo actualizar.' });
    return;
  }
  await loadCargaAdmin();
};

let activeFullscreenCard = null;
window.toggleCardFullscreen = (cardId, btnId, wrapId, normalWrapCls, forceState = null) => {
  const card = document.getElementById(cardId);
  const btn = document.getElementById(btnId);
  const wrap = document.getElementById(wrapId);
  const bd = document.getElementById('adminFullscreenBackdrop');
  if (!card || !wrap || !bd) return;

  const isCurrentlyOpen = activeFullscreenCard && activeFullscreenCard.cardId === cardId;
  const openNext = forceState !== null ? !!forceState : !isCurrentlyOpen;

  if (isCurrentlyOpen && !openNext) {
    bd.classList.add('hidden');
    card.className = activeFullscreenCard.normalCardCls;
    wrap.className = normalWrapCls;
    if (btn) btn.textContent = '⤢ Ampliar';
    activeFullscreenCard = null;
    return;
  }

  if (activeFullscreenCard && activeFullscreenCard.cardId !== cardId) {
    closeAnyFullscreenCard();
  }

  if (openNext) {
    const normalCardCls = card.dataset.normalCls || card.className;
    card.dataset.normalCls = normalCardCls;
    activeFullscreenCard = { cardId, btnId, wrapId, normalCardCls, normalWrapCls };
    bd.classList.remove('hidden');
    card.className = 'fixed inset-3 sm:inset-6 z-[70] bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 flex flex-col gap-3 overflow-hidden';
    wrap.className = 'flex-1 min-h-0 overflow-auto rounded-xl border border-slate-200/80';
    if (btn) btn.textContent = '⤡ Reducir';
  }
};

window.closeAnyFullscreenCard = () => {
  if (!activeFullscreenCard) return;
  const { cardId, btnId, wrapId, normalWrapCls } = activeFullscreenCard;
  toggleCardFullscreen(cardId, btnId, wrapId, normalWrapCls, false);
};

window.toggleStep2Fullscreen = (forceState = null) => {
  const card = document.getElementById('step2Card');
  const bd = document.getElementById('adminFullscreenBackdrop');
  const box = document.getElementById('step2TableBox');
  const wrap = document.getElementById('step2TableWrap');
  const btn = document.getElementById('step2ExpandBtn');
  if (!card || !bd || !box || !wrap) return;

  const isOpen = activeFullscreenCard && activeFullscreenCard.cardId === 'step2Card';
  const openNext = forceState !== null ? !!forceState : !isOpen;
  if (!isOpen && activeFullscreenCard) closeAnyFullscreenCard();

  if (openNext) {
    activeFullscreenCard = { cardId: 'step2Card', customClose: () => toggleStep2Fullscreen(false) };
    bd.classList.remove('hidden');
    card.className = 'fixed inset-3 sm:inset-6 z-[70] bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 flex flex-col gap-4 overflow-hidden';
    box.className = 'flex-1 min-h-0 rounded-xl border border-slate-200/80 overflow-hidden flex flex-col';
    wrap.className = 'flex-1 overflow-auto';
    if (btn) btn.textContent = '⤡ Reducir';
  } else {
    bd.classList.add('hidden');
    card.className = 'bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4';
    box.className = 'rounded-xl border border-slate-200/80 overflow-hidden';
    wrap.className = 'overflow-x-auto max-h-[48vh]';
    if (btn) btn.textContent = '⤢ Ampliar';
    if (activeFullscreenCard?.cardId === 'step2Card') activeFullscreenCard = null;
  }
};

const _origCloseAnyFullscreen = window.closeAnyFullscreenCard;
window.closeAnyFullscreenCard = () => {
  if (!activeFullscreenCard) return;
  if (typeof activeFullscreenCard.customClose === 'function') {
    activeFullscreenCard.customClose();
    return;
  }
  _origCloseAnyFullscreen();
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeFullscreenCard) window.closeAnyFullscreenCard();
});

function normDocKey(s) {
  return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function matchDocByRef(ref) {
  const key = normDocKey(ref);
  if (!key) return null;
  const docs = (st.cargaData.users || []).filter((u) => u.rol === 'docente' || u.nombre_completo !== 'ADMINISTRADOR EPIS');
  return docs.find((d) => normDocKey(d.usuario) === key || normDocKey(d.correo_institucional) === key || normDocKey(d.nombre_completo) === key) || null;
}

window.toggleAllBulkPreview = (checked) => {
  pendingImportRows.forEach((r) => { r.included = !!checked; });
  renderBulkCargaPreview();
};

window.renderBulkCargaPreview = () => {
  const tbody = document.getElementById('importCargaPreviewBody');
  const statsEl = document.getElementById('importCargaStats');
  if (!tbody) return;
  const q = (document.getElementById('importPreviewSearch')?.value || '').trim().toLowerCase();
  const docs = (st.cargaData.users || []).filter((u) => u.rol === 'docente' || u.nombre_completo !== 'ADMINISTRADOR EPIS');

  const selectedCount = pendingImportRows.filter((r) => r.included).length;
  const missingDocCount = pendingImportRows.filter((r) => r.included && !r.docente_id).length;
  if (statsEl) {
    statsEl.innerHTML = `
      <span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold tabular-nums">${selectedCount} de ${pendingImportRows.length} seleccionados</span>
      ${missingDocCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold">${missingDocCount} sin docente asignado</span>` : ''}`;
  }

  const selAllChk = document.getElementById('importSelectAllChk');
  if (selAllChk) selAllChk.checked = pendingImportRows.length > 0 && selectedCount === pendingImportRows.length;

  tbody.innerHTML = pendingImportRows
    .map((r, idx) => ({ r, idx }))
    .filter(({ r }) => !q || `${r.codigo_curso} ${r.nombre_curso} ${r.docente_ref}`.toLowerCase().includes(q))
    .map(({ r, idx }) => {
      const noDoc = r.included && !r.docente_id;
      const docOptions =
        `<option value="">-- Elegir docente --</option>` +
        docs.map((d) => `<option value="${esc(d.id)}" ${String(d.id) === String(r.docente_id || '') ? 'selected' : ''}>${esc(d.nombre_completo)}</option>`).join('');
      const secOptions = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
        .map((sec) => `<option value="${sec}" ${sec === r.seccion ? 'selected' : ''}>${sec}</option>`)
        .join('');

      return `
        <tr class="${!r.included ? 'opacity-45 bg-slate-50' : noDoc ? 'bg-amber-50/70' : 'bg-white'}">
          <td class="py-2 px-3 text-center">
            <input type="checkbox" ${r.included ? 'checked' : ''} onchange="pendingImportRows[${idx}].included=this.checked;renderBulkCargaPreview();" class="w-4 h-4 accent-blue-700 cursor-pointer" />
          </td>
          <td class="py-2 px-3 font-bold text-blue-700 tabular-nums">${esc(r.codigo_curso)}</td>
          <td class="py-2 px-3 text-slate-700">${esc(r.nombre_curso || '(Del catálogo)')}</td>
          <td class="py-2 px-2 text-center">
            <select onchange="pendingImportRows[${idx}].seccion=this.value" class="px-1.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold">${secOptions}</select>
          </td>
          <td class="py-2 px-3">
            <select onchange="pendingImportRows[${idx}].docente_id=this.value;renderBulkCargaPreview();" class="w-full px-2 py-1 rounded-lg border ${noDoc ? 'border-rose-400 bg-rose-50/60' : 'border-slate-200 bg-white'} text-xs">${docOptions}</select>
            ${noDoc && r.docente_ref ? `<div class="text-[10px] text-rose-600 mt-0.5">Archivo: "${esc(r.docente_ref)}" (elige manualmente)</div>` : ''}
          </td>
        </tr>`;
    })
    .join('');
};

function openBulkCargaModal(title, subtitle) {
  document.getElementById('importCargaTitle').textContent = title;
  document.getElementById('importCargaSubtitle').textContent = subtitle;
  const searchEl = document.getElementById('importPreviewSearch');
  if (searchEl) searchEl.value = '';
  const targetSem = document.getElementById('cargaSemestreSelect').value;
  document.getElementById('confirmImportCargaBtn').textContent = `Confirmar y guardar en ${targetSem}`;
  renderBulkCargaPreview();
  const modal = document.getElementById('importCargaModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

window.cloneCargaFromSemester = async () => {
  const sourceSemestre = document.getElementById('cloneSourceSemSelect')?.value;
  const targetSemestre = document.getElementById('cargaSemestreSelect')?.value;
  if (!sourceSemestre || !targetSemestre || sourceSemestre === targetSemestre) {
    Swal.fire({ icon: 'info', title: 'Selecciona otro semestre', text: 'Elige un semestre anterior diferente al destino.' });
    return;
  }

  const res = await fetch(`/api/admin/carga?semestre=${encodeURIComponent(sourceSemestre)}`).then((r) => r.json());
  if (!res.success || !res.carga?.length) {
    Swal.fire({ icon: 'warning', title: 'Semestre sin asignaciones', text: `No hay cursos registrados en ${sourceSemestre} para copiar.` });
    return;
  }

  pendingImportRows = res.carga.map((r, i) => ({
    rowNum: i + 1,
    included: true,
    codigo_curso: r.codigo_curso,
    nombre_curso: r.nombre_curso,
    seccion: r.seccion || 'A',
    docente_id: r.docente_id || '',
    docente_ref: r.docente_nombre || ''
  }));

  openBulkCargaModal(
    `Borrador desde Semestre ${sourceSemestre} → ${targetSemestre}`,
    `${pendingImportRows.length} curso(s) cargados temporalmente. Puedes desmarcar o cambiar docentes antes de confirmar.`
  );
};

window.downloadCargaTemplateCsv = () => {
  const hdr = 'codigo_curso;seccion;docente_usuario;docente_nombre;nombre_curso;ciclo;horas;creditos;tipo;area_academica';
  const ex1 = 'SI-080;A;lfernandez;DR. LUIS ALFREDO FERNANDEZ VIZCARRA;TALLER DE TESIS II;X;4;3;Obligatorio;Estudios de Especialidad';
  const ex2 = 'SI-084;A;ojimenez;DR. OSCAR JUAN JIMENEZ FLORES;AUDITORIA DE SISTEMAS;IX;4;3;Obligatorio;Estudios de Especialidad';
  const blob = new Blob(['\uFEFF' + [hdr, ex1, ex2].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'plantilla_carga_academica.csv';
  a.click();
};

function parseCsvText(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const delim = firstLine.split(';').length >= firstLine.split(',').length ? ';' : ',';
  const splitRow = (line) => {
    const out = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === delim && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };
  const lines = clean.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = splitRow(lines[0]).map((h) => h.toLowerCase().trim());
  return lines.slice(1).map((l) => {
    const vals = splitRow(l);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    return obj;
  });
}

let pendingImportRows = [];
window.triggerImportCargaFile = () => {
  const input = document.getElementById('cargaImportFile');
  if (!input) return;
  input.value = '';
  input.click();
};

document.getElementById('cargaImportFile')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    let rawObjects = [];
    if (file.name.toLowerCase().endsWith('.csv')) {
      rawObjects = parseCsvText(await file.text());
    } else if (typeof XLSX !== 'undefined') {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rawObjects = XLSX.utils.sheet_to_json(ws, { defval: '' }).map((r) => {
        const low = {};
        Object.keys(r).forEach((k) => { low[String(k).toLowerCase().trim()] = String(r[k] ?? '').trim(); });
        return low;
      });
    } else {
      throw new Error('Usa un archivo .csv (o revisa la conexión para leer .xlsx).');
    }

    pendingImportRows = rawObjects
      .map((r, i) => {
        const docRef = String(r.docente_usuario || r.usuario || r.docente_correo || r.correo || r.docente_nombre || r.docente || '').trim();
        const matched = matchDocByRef(docRef);
        return {
          rowNum: i + 2,
          included: true,
          codigo_curso: String(r.codigo_curso || r.codigo || '').trim().toUpperCase(),
          seccion: String(r.seccion || r.sec || 'A').trim().toUpperCase().slice(0, 1) || 'A',
          docente_id: matched?.id || '',
          docente_ref: docRef,
          nombre_curso: String(r.nombre_curso || r.curso || r.asignatura || '').trim(),
          ciclo: String(r.ciclo || '').trim(),
          horas: r.horas || '',
          creditos: r.creditos || '',
          tipo: r.tipo || '',
          area_academica: r.area_academica || ''
        };
      })
      .filter((r) => r.codigo_curso || r.docente_ref);

    if (!pendingImportRows.length) {
      Swal.fire({ icon: 'warning', title: 'Archivo vacío', text: 'No se encontraron filas con columnas codigo_curso y docente.' });
      return;
    }

    const targetSem = document.getElementById('cargaSemestreSelect').value;
    openBulkCargaModal(
      `Vista previa temporal · ${file.name}`,
      `Destino: Semestre ${targetSem} · ${pendingImportRows.length} fila(s) listas para revisar y confirmar.`
    );
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al leer archivo', text: err.message });
  }
});

window.closeImportCargaModal = () => {
  const modal = document.getElementById('importCargaModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.confirmImportCarga = async () => {
  const btn = document.getElementById('confirmImportCargaBtn');
  const semestre = document.getElementById('cargaSemestreSelect').value;
  const rowsToSave = pendingImportRows.filter((r) => r.included);
  if (!rowsToSave.length) {
    Swal.fire({ icon: 'info', title: 'Sin filas seleccionadas', text: 'Marca al menos un curso para guardar en el semestre.' });
    return;
  }
  btn.disabled = true;
  btn.textContent = 'Guardando...';
  try {
    const res = await fetch('/api/admin/carga/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre, rows: rowsToSave })
    }).then((r) => r.json());
    if (!res.success) throw new Error(res.message || 'No se pudo guardar.');
    closeImportCargaModal();
    const warnHtml = res.skipped?.length
      ? `<div class="mt-2 text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 max-h-36 overflow-y-auto">${res.skipped.map((s) => `<div>• ${esc(s)}</div>`).join('')}</div>`
      : '';
    await Swal.fire({
      icon: res.imported > 0 ? 'success' : 'warning',
      title: `Carga guardada en ${semestre}`,
      html: `<div>Se guardaron <strong>${res.imported}</strong> asignaciones. Ahora puedes seguir ajustando o pasar al Paso 3.</div>${warnHtml}`
    });
    await loadCargaAdmin();
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al guardar', text: err.message });
  } finally {
    btn.disabled = false;
    btn.textContent = `Confirmar y guardar en ${semestre}`;
  }
};

// ---- Auditoría Unificada: Matriz 45 Carpetas & Control de Sílabos ----
window.loadDetailedAuditData = async (force = true) => {
  const sem = semesterSel.value || st.defaultSemestre || '2026-2';
  if (!force && st.auditRowsLoadedSem === sem && st.auditRows.length > 0) {
    renderUnifiedAudit();
    return;
  }
  const mtBody = document.querySelector('#matrizTable tbody');
  const silBody = document.getElementById('silabosTableBody');
  if (!st.auditRows.length || st.auditRowsLoadedSem !== sem) {
    if (mtBody) mtBody.innerHTML = '<tr><td colspan="12" class="py-12 text-center text-xs text-slate-400">Cargando matriz de 45 carpetas desde Drive y Supabase...</td></tr>';
    if (silBody) silBody.innerHTML = '<tr><td colspan="7" class="py-12 text-center text-xs text-slate-400">Cargando control de sílabos...</td></tr>';
  }
  setTopLoading(true);
  try {
    const res = await fetch(`/api/reports/detailed?semestre=${encodeURIComponent(sem)}`).then((r) => r.json());
    if (!res.success) return;
    st.auditCatalog = res.catalog || [];
    st.auditRows = res.data || [];
    st.auditRowsLoadedSem = sem;
    renderUnifiedAudit();
  } catch (err) {
    console.error('Error cargando auditoría detallada:', err);
  } finally {
    setTopLoading(false);
  }
};

window.setMatrixViewMode = (mode) => {
  st.matrixViewMode = mode;
  document.querySelectorAll('.viewmode-btn').forEach((b) => {
    const act = b.dataset.viewmode === mode;
    b.className = act
      ? 'viewmode-btn px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold'
      : 'viewmode-btn px-2.5 py-1 rounded-lg text-slate-600 text-[11px] font-semibold';
  });
  renderUnifiedMatrix();
};

window.setMatrixScope = (scope) => {
  st.matrixScope = scope;
  document.querySelectorAll('.scope-btn').forEach((b) => {
    const act = b.dataset.scope === scope;
    b.className = act
      ? 'scope-btn px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold'
      : 'scope-btn px-2.5 py-1 rounded-lg text-slate-600 text-[11px] font-semibold';
  });
  renderUnifiedMatrix();
};

function syncMatrixSelectionHighlight() {
  document.querySelectorAll('#matrizTable [data-cell-id]').forEach((cell) => {
    const idOk = st.activeEvidenceCell && cell.dataset.cellId === st.activeEvidenceCell.idUnico;
    const isSelected =
      idOk &&
      ((st.activeEvidenceCell.cat && cell.dataset.cellCat === st.activeEvidenceCell.cat) ||
        (st.activeEvidenceCell.key && cell.dataset.cellKey === st.activeEvidenceCell.key));
    if (isSelected) {
      cell.classList.add('ring-2', 'ring-inset', 'ring-blue-600', 'bg-blue-100/80');
    } else {
      cell.classList.remove('ring-2', 'ring-inset', 'ring-blue-600', 'bg-blue-100/80');
    }
  });
}

let stageTipHideTimer = null;
window.cancelHideStageTooltip = () => {
  if (stageTipHideTimer) {
    clearTimeout(stageTipHideTimer);
    stageTipHideTimer = null;
  }
};

window.hideStageTooltipDelayed = () => {
  cancelHideStageTooltip();
  stageTipHideTimer = setTimeout(() => {
    const tip = document.getElementById('stageHoverTooltip');
    if (tip) tip.classList.add('hidden');
  }, 150);
};

window.showStageTooltip = (ev, idUnico, cat) => {
  cancelHideStageTooltip();
  const tip = document.getElementById('stageHoverTooltip');
  const row = st.auditRows.find((r) => r.id_unico === idUnico);
  if (!tip || !row) return;
  const cols = getVisibleMatrixCols().filter((c) => c.categoria === cat);
  if (!cols.length) return;
  const done = cols.filter((c) => Number(row.carpetas?.[c.key]?.count || 0) > 0 || row.carpetas?.[c.key]?.na).length;
  const isNoReg = row.estado_general === 'Sin Registro';

  tip.innerHTML = `
    <div class="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b border-slate-100">
      <div class="font-bold text-slate-900 truncate">${esc(cat)}</div>
      <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px] tabular-nums shrink-0">${done}/${cols.length}</span>
    </div>
    <div class="text-[11px] text-slate-500 mb-2 truncate">${esc(row.codigo)} · ${esc(row.curso)}</div>
    <div class="space-y-1 max-h-60 overflow-y-auto pr-0.5">
      ${cols
        .map((c) => {
          const f = row.carpetas?.[c.key];
          const count = Number(f?.count || 0);
          const statusHtml = isNoReg
            ? `<span class="text-rose-500 font-semibold">Sin carpeta</span>`
            : f?.na
            ? `<span class="text-slate-400 font-semibold">N/A</span>`
            : count > 0
            ? `<span class="text-emerald-700 font-bold">✓ ${count}</span>`
            : `<span class="text-amber-600 font-semibold">Vacío</span>`;
          return `<div onclick="hideStageTooltip();openEvidenceDrawer('${esc(idUnico)}','${esc(c.key)}',null)" class="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg hover:bg-blue-50 cursor-pointer transition-colors">
            <span class="text-slate-700 truncate">${esc(c.etiqueta)}</span>
            <span class="shrink-0 tabular-nums">${statusHtml}</span>
          </div>`;
        })
        .join('')}
    </div>
    <button type="button" onclick="hideStageTooltip();openEvidenceDrawer('${esc(idUnico)}',null,'${esc(cat)}')" class="w-full text-left mt-2 pt-1.5 border-t border-slate-100 text-[10px] text-blue-700 hover:text-blue-800 font-semibold">Ver grupo completo en lateral →</button>
  `;

  const pad = 12;
  tip.classList.remove('hidden');
  const rect = tip.getBoundingClientRect();
  let left = ev.clientX + 8;
  let top = ev.clientY + 8;
  if (left + rect.width > window.innerWidth - pad) left = Math.max(pad, ev.clientX - rect.width - 10);
  if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - rect.height - pad);
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
};

window.hideStageTooltip = () => {
  cancelHideStageTooltip();
  const tip = document.getElementById('stageHoverTooltip');
  if (tip) tip.classList.add('hidden');
};

function getVisibleMatrixCols() {
  if (st.matrixScope === 'mandatory') return st.auditCatalog.filter((c) => c.obligatorio);
  if (st.matrixScope === 'silabos') return st.auditCatalog.filter((c) => c.key === 'url_silabo_upt' || c.key === 'url_silabo_icacit');
  return st.auditCatalog;
}

function getAuditRowStatus(row) {
  if (row.estado_general === 'Sin Registro') return 'Sin Registro';
  if (st.matrixScope === 'silabos') {
    const u = row.carpetas?.url_silabo_upt;
    const i = row.carpetas?.url_silabo_icacit;
    return ((u?.count > 0) || u?.na) && ((i?.count > 0) || i?.na) ? 'Completado' : 'Pendiente';
  }
  return row.estado_general;
}

window.renderUnifiedAudit = () => {
  if (st.subTabs.auditoria_drive === 'silabos') renderUnifiedSilabos();
  else renderUnifiedMatrix();
};

function renderUnifiedMatrix() {
  const q = (st.searchQuery || document.getElementById('auditSearchInput')?.value || '').trim().toLowerCase();
  const filtered = q
    ? st.auditRows.filter((r) => `${r.docente} ${r.codigo} ${r.curso} ${r.seccion} ${getAuditRowStatus(r)}`.toLowerCase().includes(q))
    : st.auditRows;
  const cols = getVisibleMatrixCols();

  const s = st.sort.matriz;
  const rows = [...filtered].sort((a, b) => {
    if (s.key === 'pct') {
      const da = cols.filter((c) => Number(a.carpetas?.[c.key]?.count || 0) > 0 || a.carpetas?.[c.key]?.na).length;
      const db = cols.filter((c) => Number(b.carpetas?.[c.key]?.count || 0) > 0 || b.carpetas?.[c.key]?.na).length;
      return compareValues(da, db, s.dir);
    }
    if (s.key.startsWith('cat:')) {
      const catName = s.key.slice(4);
      const cItems = cols.filter((c) => c.categoria === catName);
      const da = cItems.filter((c) => Number(a.carpetas?.[c.key]?.count || 0) > 0 || a.carpetas?.[c.key]?.na).length;
      const db = cItems.filter((c) => Number(b.carpetas?.[c.key]?.count || 0) > 0 || b.carpetas?.[c.key]?.na).length;
      return compareValues(da, db, s.dir);
    }
    return compareValues(`${a.docente} ${a.codigo}`, `${b.docente} ${b.codigo}`, s.dir);
  });

  const total = rows.length;
  const done = rows.filter((r) => getAuditRowStatus(r) === 'Completado').length;
  const pend = rows.filter((r) => getAuditRowStatus(r) === 'Pendiente').length;
  const none = rows.filter((r) => getAuditRowStatus(r) === 'Sin Registro').length;

  document.getElementById('matrizKpiGrid').innerHTML = [
    { label: 'Total Cursos', val: total, pill: 'bg-blue-50 text-blue-700 border-blue-200', sub: `${cols.length} carpetas` },
    { label: 'Completados', val: done, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', sub: total ? `${((done / total) * 100).toFixed(1)}%` : '0%' },
    { label: 'Pendientes', val: pend, pill: 'bg-amber-50 text-amber-700 border-amber-200', sub: 'En progreso' },
    { label: 'Sin Registro', val: none, pill: 'bg-rose-50 text-rose-600 border-rose-200', sub: 'No iniciadas' }
  ]
    .map(
      (k) => `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-[11px] font-medium text-slate-500 truncate">${k.label}</div>
          <div class="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">${k.val}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${k.pill} tabular-nums">${k.sub}</span>
      </div>`
    )
    .join('');

  const mTitle = document.getElementById('matrizCardTitle');
  if (mTitle) mTitle.textContent = st.matrixViewMode === 'stages' ? `Resumen por Etapas · ${rows.length} secciones` : `Matriz Detallada · ${rows.length} secciones`;

  const thead = document.querySelector('#matrizTable thead');
  const tbody = document.querySelector('#matrizTable tbody');
  if (!thead || !tbody) return;

  const groups = [];
  cols.forEach((c) => {
    let g = groups.find((x) => x.cat === c.categoria);
    if (!g) {
      g = { cat: c.categoria, items: [] };
      groups.push(g);
    }
    g.items.push(c);
  });

  if (st.matrixViewMode === 'stages') {
    thead.innerHTML = `
      <tr class="border-b border-slate-200 text-[11px] font-bold text-slate-700 bg-slate-50">
        ${thSort('matriz', 'docente', 'Docente / Asignatura', 'renderUnifiedAudit', 'py-3 px-3 sticky left-0 z-40 bg-slate-50 border-r min-w-[240px]')}
        ${thSort('matriz', 'pct', 'Avance', 'renderUnifiedAudit', 'py-3 px-3 border-r text-center')}
        ${groups.map((g) => thSort('matriz', `cat:${g.cat}`, esc(g.cat), 'renderUnifiedAudit', `py-3 px-3 text-center border-r whitespace-nowrap ${CAT_BADGES[g.cat] || 'bg-slate-100'}`)).join('')}
      </tr>`;

    tbody.innerHTML = rows
      .map((r, idx) => {
        const isNoReg = r.estado_general === 'Sin Registro';
        const doneAll = cols.filter((c) => Number(r.carpetas?.[c.key]?.count || 0) > 0 || r.carpetas?.[c.key]?.na).length;
        const pctAll = cols.length ? Math.round((doneAll / cols.length) * 100) : 0;
        const barColor = pctAll >= 100 ? 'bg-emerald-500' : pctAll > 0 ? 'bg-blue-500' : 'bg-slate-300';

        const stageCells = groups
          .map((g) => {
            const firstKey = g.items[0]?.key || '';
            const isSel =
              st.activeEvidenceCell?.idUnico === r.id_unico &&
              (st.activeEvidenceCell?.cat === g.cat || g.items.some((it) => it.key === st.activeEvidenceCell?.key));
            if (isNoReg) {
              return `<td data-cell-id="${esc(r.id_unico)}" data-cell-key="${esc(firstKey)}" data-cell-cat="${esc(g.cat)}" onmouseenter="showStageTooltip(event,'${esc(r.id_unico)}','${esc(g.cat)}')" onmouseleave="hideStageTooltipDelayed()" onclick="hideStageTooltip();openEvidenceDrawer('${esc(r.id_unico)}',null,'${esc(g.cat)}')" class="py-2.5 px-3 text-center border-r cursor-pointer hover:bg-blue-50/60 transition-colors ${isSel ? 'ring-2 ring-inset ring-blue-600 bg-blue-100/80' : ''}">
                <span class="inline-block px-2 py-0.5 rounded-md bg-rose-50 text-rose-500 text-[10px] font-semibold border border-rose-200/70">Sin carpeta</span>
              </td>`;
            }
            const doneCat = g.items.filter((c) => Number(r.carpetas?.[c.key]?.count || 0) > 0 || r.carpetas?.[c.key]?.na).length;
            const totalCat = g.items.length;
            const pctCat = totalCat ? Math.round((doneCat / totalCat) * 100) : 0;
            const chipCls =
              doneCat === totalCat
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : doneCat > 0
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-slate-100/80 text-slate-500 border-slate-200/80';
            const miniBarCls = doneCat === totalCat ? 'bg-emerald-500' : doneCat > 0 ? 'bg-blue-500' : 'bg-slate-300';

            return `<td data-cell-id="${esc(r.id_unico)}" data-cell-key="${esc(firstKey)}" data-cell-cat="${esc(g.cat)}" onmouseenter="showStageTooltip(event,'${esc(r.id_unico)}','${esc(g.cat)}')" onmouseleave="hideStageTooltipDelayed()" onclick="hideStageTooltip();openEvidenceDrawer('${esc(r.id_unico)}',null,'${esc(g.cat)}')" class="py-2 px-3 text-center border-r cursor-pointer hover:bg-blue-50/60 transition-colors ${isSel ? 'ring-2 ring-inset ring-blue-600 bg-blue-100/80' : ''}">
              <div class="inline-flex flex-col items-center gap-1 min-w-[68px] px-2 py-1 rounded-lg border ${chipCls}">
                <span class="text-[11px] font-bold tabular-nums leading-none">${doneCat}/${totalCat}${doneCat === totalCat ? ' ✓' : ''}</span>
                <div class="w-12 h-1 rounded-full bg-white/80 overflow-hidden"><div class="h-full ${miniBarCls}" style="width:${pctCat}%"></div></div>
              </div>
            </td>`;
          })
          .join('');

        return `
          <tr class="${idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'} hover:bg-blue-50/30 transition-colors">
            <td class="py-2.5 px-3 sticky left-0 z-10 ${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'} border-r cursor-pointer hover:text-blue-700" onclick="openEvidenceDrawer('${esc(r.id_unico)}')">
              <div class="flex items-center gap-2.5">
                ${avatarHtml(r.docente)}
                <div class="min-w-0">
                  <div class="font-semibold text-slate-900 truncate max-w-[215px]">${esc(r.codigo)} · ${esc(r.curso)} (${esc(r.seccion)})</div>
                  <div class="text-[11px] text-slate-500 truncate max-w-[215px]">${esc(r.docente)}</div>
                </div>
              </div>
            </td>
            <td class="py-2 px-3 border-r text-center whitespace-nowrap">
              <div class="inline-flex flex-col items-center gap-1 min-w-[78px]">
                <div class="text-[11px] font-bold text-slate-700 tabular-nums">${doneAll}/${cols.length} · ${pctAll}%</div>
                <div class="w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden"><div class="h-full ${barColor}" style="width:${pctAll}%"></div></div>
              </div>
            </td>
            ${stageCells}
          </tr>`;
      })
      .join('');
    return;
  }

  const groupStartKeys = new Set(groups.map((g) => g.items[0]?.key).filter(Boolean));

  thead.innerHTML = `
    <tr class="border-b border-slate-200 text-[11px] font-bold text-slate-700">
      <th rowspan="2" onclick="toggleTableSort('matriz','docente','renderUnifiedAudit')" class="py-2.5 px-3 bg-slate-50 sticky left-0 z-40 border-r min-w-[250px] cursor-pointer select-none hover:bg-slate-100">Docente / Asignatura${sortArrow('matriz', 'docente')}</th>
      <th rowspan="2" onclick="toggleTableSort('matriz','pct','renderUnifiedAudit')" class="py-2.5 px-3 bg-slate-50 border-r text-center cursor-pointer select-none hover:bg-slate-100">Avance${sortArrow('matriz', 'pct')}</th>
      ${groups.map((g) => `<th colspan="${g.items.length}" class="py-2 px-2 text-center border-r border-l-2 border-l-slate-200 ${CAT_BADGES[g.cat] || 'bg-slate-100'}">${esc(g.cat)}</th>`).join('')}
    </tr>
    <tr class="border-b border-slate-200 text-[10px] font-semibold text-slate-500 bg-white">
      ${cols.map((c) => `<th class="py-2 px-2 text-center border-r ${groupStartKeys.has(c.key) ? 'border-l-2 border-l-slate-200' : ''} whitespace-nowrap" title="${esc(c.etiqueta)}">${esc(c.etiqueta_corta)}</th>`).join('')}
    </tr>`;

  tbody.innerHTML = rows
    .map((r, idx) => {
      const doneAll = cols.filter((c) => Number(r.carpetas?.[c.key]?.count || 0) > 0 || r.carpetas?.[c.key]?.na).length;
      const pctAll = cols.length ? Math.round((doneAll / cols.length) * 100) : 0;
      const barCls = pctAll >= 100 ? 'bg-emerald-500' : pctAll > 0 ? 'bg-blue-500' : 'bg-slate-300';
      const cells = cols
        .map((c) => {
          const folder = r.carpetas?.[c.key];
          const count = Number(folder?.count || 0);
          let indicator = `<span class="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-rose-50/70 border border-rose-200/60 text-rose-400 text-[10px] font-bold" title="Sin carpeta en Drive">×</span>`;
          if (r.estado_general !== 'Sin Registro') {
            if (folder?.na) {
              indicator = `<span class="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 text-slate-500 text-[10px] font-bold">—</span>`;
            } else if (count > 0) {
              indicator = `<span class="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold tabular-nums">${count}</span>`;
            } else if (c.obligatorio) {
              indicator = `<span class="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-50/70 border border-amber-200/70 text-amber-500 text-xs font-bold" title="Vacío">•</span>`;
            } else {
              indicator = `<span class="inline-block w-2 h-2 rounded-full bg-slate-300/80" title="Opcional vacío"></span>`;
            }
          }
          const isSel = st.activeEvidenceCell?.idUnico === r.id_unico && st.activeEvidenceCell?.key === c.key;
          return `<td data-cell-id="${esc(r.id_unico)}" data-cell-key="${esc(c.key)}" title="${esc(c.etiqueta)} · ${esc(r.codigo)}" class="py-1.5 px-1.5 text-center border-r ${groupStartKeys.has(c.key) ? 'border-l-2 border-l-slate-200' : ''} cursor-pointer hover:bg-blue-50/70 transition-colors ${isSel ? 'ring-2 ring-inset ring-blue-600 bg-blue-100/80' : ''}" onclick="openEvidenceDrawer('${esc(r.id_unico)}','${c.key}',null)">${indicator}</td>`;
        })
        .join('');

      return `
        <tr class="${idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'} hover:bg-blue-50/30 transition-colors">
          <td class="py-2 px-3 sticky left-0 z-10 ${idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'} border-r cursor-pointer hover:text-blue-700" onclick="openEvidenceDrawer('${esc(r.id_unico)}')">
            <div class="flex items-center gap-2.5">
              ${avatarHtml(r.docente)}
              <div class="min-w-0">
                <div class="font-semibold text-slate-900 truncate max-w-[215px]">${esc(r.codigo)} · ${esc(r.curso)} (${esc(r.seccion)})</div>
                <div class="text-[11px] text-slate-500 truncate max-w-[215px]">${esc(r.docente)}</div>
              </div>
            </div>
          </td>
          <td class="py-2 px-3 border-r text-center whitespace-nowrap">
            <div class="inline-flex flex-col items-center gap-1 min-w-[72px]">
              <span class="text-[11px] font-bold text-slate-700 tabular-nums">${doneAll}/${cols.length} · ${pctAll}%</span>
              <div class="w-14 h-1 rounded-full bg-slate-200 overflow-hidden"><div class="h-full ${barCls}" style="width:${pctAll}%"></div></div>
            </div>
          </td>
          ${cells}
        </tr>`;
    })
    .join('');
}

function renderUnifiedSilabos() {
  const head = document.getElementById('silabosTableHead');
  if (head) {
    head.innerHTML = `<tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
      ${thSort('silabos', 'docente', 'Docente', 'renderUnifiedAudit', 'py-3 pl-5 pr-3')}
      ${thSort('silabos', 'codigo', 'Código', 'renderUnifiedAudit', 'py-3 px-3')}
      ${thSort('silabos', 'curso', 'Asignatura', 'renderUnifiedAudit', 'py-3 px-3')}
      ${thSort('silabos', 'seccion', 'Sec.', 'renderUnifiedAudit', 'py-3 px-3 text-center')}
      ${thSort('silabos', 'okU', 'Sílabo UPT', 'renderUnifiedAudit', 'py-3 px-3 text-center')}
      ${thSort('silabos', 'okI', 'Sílabo ICACIT', 'renderUnifiedAudit', 'py-3 px-3 text-center')}
      ${thSort('silabos', 'estadoSilabo', 'Estado Global', 'renderUnifiedAudit', 'py-3 pl-3 pr-5 text-right')}
    </tr>`;
  }
  const q = (st.searchQuery || document.getElementById('auditSearchInput')?.value || '').trim().toLowerCase();
  const baseRows = st.auditRows.map((r) => {
    const upt = r.carpetas?.url_silabo_upt || { count: 0, url: '#', names: [] };
    const icacit = r.carpetas?.url_silabo_icacit || { count: 0, url: '#', names: [] };
    const okU = Number(upt.count || 0) > 0 || !!upt.na;
    const okI = Number(icacit.count || 0) > 0 || !!icacit.na;
    let estadoSilabo = 'Pendiente';
    if (r.estado_general === 'Sin Registro') estadoSilabo = 'Sin Registro';
    else if (okU && okI) estadoSilabo = 'Completado';
    return { ...r, upt, icacit, okU, okI, estadoSilabo };
  });
  const filtered = q ? baseRows.filter((r) => `${r.docente} ${r.codigo} ${r.curso} ${r.seccion} ${r.estadoSilabo}`.toLowerCase().includes(q)) : baseRows;
  const s = st.sort.silabos;
  const rows = [...filtered].sort((a, b) => {
    const av = s.key === 'okU' ? (a.okU ? 1 : 0) : s.key === 'okI' ? (a.okI ? 1 : 0) : a[s.key];
    const bv = s.key === 'okU' ? (b.okU ? 1 : 0) : s.key === 'okI' ? (b.okI ? 1 : 0) : b[s.key];
    return compareValues(av, bv, s.dir);
  });

  const total = rows.length;
  const done = rows.filter((r) => r.estadoSilabo === 'Completado').length;
  const pend = rows.filter((r) => r.estadoSilabo === 'Pendiente').length;
  const none = rows.filter((r) => r.estadoSilabo === 'Sin Registro').length;

  document.getElementById('silaboKpiGrid').innerHTML = [
    { label: 'Total Cursos', val: total, pill: 'bg-blue-50 text-blue-700 border-blue-200', sub: 'Carga' },
    { label: 'Sílabos Completos', val: done, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', sub: total ? `${((done / total) * 100).toFixed(1)}%` : '0%' },
    { label: 'Parcial / Pendiente', val: pend, pill: 'bg-amber-50 text-amber-700 border-amber-200', sub: 'Falta 1' },
    { label: 'Sin Carpetas', val: none, pill: 'bg-rose-50 text-rose-600 border-rose-200', sub: 'Sin Registro' }
  ]
    .map(
      (k) => `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-[11px] font-medium text-slate-500 truncate">${k.label}</div>
          <div class="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">${k.val}</div>
        </div>
        <span class="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${k.pill} tabular-nums">${k.sub}</span>
      </div>`
    )
    .join('');

  const tbody = document.querySelector('#silabosTable tbody');
  if (!tbody) return;
  const linkCell = (obj, ok) =>
    obj?.url && obj.url !== '#'
      ? `<a href="${esc(obj.url)}" target="_blank" title="${esc((obj.names || []).join('\n'))}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
          ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
        }">${ok ? `✅ ${obj.count || 'N/A'}` : '🟡 Vacío'} ↗</a>`
      : `<span class="text-slate-400 text-xs">❌ Sin carpeta</span>`;

  tbody.innerHTML = rows
    .map(
      (r) => `
      <tr class="hover:bg-slate-50/70">
        <td class="py-3 pl-5 pr-3">
          <div class="flex items-center gap-2.5">
            ${avatarHtml(r.docente)}
            <span class="font-medium text-slate-800">${esc(r.docente)}</span>
          </div>
        </td>
        <td class="py-3 px-3 font-semibold text-blue-700 tabular-nums">${esc(r.codigo)}</td>
        <td class="py-3 px-3 text-slate-700">${esc(r.curso)}</td>
        <td class="py-3 px-3 text-center"><span class="px-2 py-0.5 rounded bg-slate-100 font-semibold">${esc(r.seccion)}</span></td>
        <td class="py-3 px-3 text-center">${linkCell(r.upt, r.okU)}</td>
        <td class="py-3 px-3 text-center">${linkCell(r.icacit, r.okI)}</td>
        <td class="py-3 pl-3 pr-5 text-right">${statusBadge(r.estadoSilabo)}</td>
      </tr>`
    )
    .join('');
}

window.selectEvidenceGroup = (cat, idUnico = null) => {
  if (idUnico) {
    st.activeEvidenceCell = { idUnico, cat, key: null };
    syncMatrixSelectionHighlight();
  }
  document.querySelectorAll('#drawerBody [data-group-cat]').forEach((grp) => {
    const active = grp.dataset.groupCat === cat;
    const badge = grp.querySelector('.group-selected-badge');
    if (active) {
      grp.classList.remove('border-slate-200/80', 'bg-white');
      grp.classList.add('border-2', 'border-blue-600', 'bg-blue-50/35', 'ring-4', 'ring-blue-500/15', 'shadow-md');
      if (badge) badge.classList.remove('hidden');
    } else {
      grp.classList.remove('border-2', 'border-blue-600', 'bg-blue-50/35', 'ring-4', 'ring-blue-500/15', 'shadow-md');
      grp.classList.add('border-slate-200/80', 'bg-white');
      if (badge) badge.classList.add('hidden');
    }
  });
  document.querySelectorAll('#drawerBody [data-folder-key]').forEach((card) => {
    card.classList.remove('border-2', 'border-blue-600', 'bg-blue-50/90', 'ring-4', 'ring-blue-500/20', 'shadow-md');
    card.classList.add('border', 'border-slate-200/80', 'bg-[#F7F9FC]');
    const pill = card.querySelector('.selected-badge');
    if (pill) pill.classList.add('hidden');
  });
};

window.selectEvidenceCard = (folderKey, idUnico = null, cat = null) => {
  if (idUnico) {
    st.activeEvidenceCell = { idUnico, key: folderKey, cat: null };
    syncMatrixSelectionHighlight();
  }
  document.querySelectorAll('#drawerBody [data-group-cat]').forEach((grp) => {
    grp.classList.remove('border-2', 'border-blue-600', 'bg-blue-50/35', 'ring-4', 'ring-blue-500/15', 'shadow-md');
    grp.classList.add('border-slate-200/80', 'bg-white');
    const badge = grp.querySelector('.group-selected-badge');
    if (badge) badge.classList.add('hidden');
  });
  document.querySelectorAll('#drawerBody [data-folder-key]').forEach((card) => {
    const active = card.dataset.folderKey === folderKey;
    const pill = card.querySelector('.selected-badge');
    if (active) {
      card.classList.remove('border-slate-200/80', 'bg-[#F7F9FC]');
      card.classList.add('border-2', 'border-blue-600', 'bg-blue-50/90', 'ring-4', 'ring-blue-500/20', 'shadow-md');
      if (pill) pill.classList.remove('hidden');
    } else {
      card.classList.remove('border-2', 'border-blue-600', 'bg-blue-50/90', 'ring-4', 'ring-blue-500/20', 'shadow-md');
      card.classList.add('border-slate-200/80', 'bg-[#F7F9FC]');
      if (pill) pill.classList.add('hidden');
    }
  });
};

window.openEvidenceDrawer = (idUnico, highlightKey = null, focusCategory = null) => {
  const row = st.auditRows.find((r) => r.id_unico === idUnico);
  if (!row) return;
  st.activeEvidenceCell = focusCategory ? { idUnico, cat: focusCategory, key: null } : highlightKey ? { idUnico, key: highlightKey, cat: null } : null;
  syncMatrixSelectionHighlight();

  document.getElementById('drawerFilterRow').classList.add('hidden');
  document.getElementById('drawerTitle').textContent = `${row.codigo} · ${row.curso} (Sec. ${row.seccion})`;
  document.getElementById('drawerSubtitle').textContent = `${row.docente} · Estado: ${row.estado_general}`;
  showAdminSlideDrawer();

  const cols = getVisibleMatrixCols();
  const mandCols = st.auditCatalog.filter((c) => c.obligatorio);
  const mandDone = mandCols.filter((c) => Number(row.carpetas?.[c.key]?.count || 0) > 0 || row.carpetas?.[c.key]?.na).length;
  const totalDone = st.auditCatalog.filter((c) => Number(row.carpetas?.[c.key]?.count || 0) > 0 || row.carpetas?.[c.key]?.na).length;
  const mandPct = mandCols.length ? Math.round((mandDone / mandCols.length) * 100) : 0;

  const summaryBanner = `
    <div class="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/80 via-white to-teal-50/50 p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-[11px] font-semibold text-blue-700 uppercase tracking-wide">Cumplimiento de Carpetas</div>
          <div class="text-lg font-bold text-slate-800 tabular-nums mt-0.5">${mandPct}% <span class="text-xs font-medium text-slate-500">(${mandDone}/${mandCols.length} obligatorias · ${totalDone}/${st.auditCatalog.length} totales)</span></div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${row.firma_drive_url ? `<a href="${esc(row.firma_drive_url)}" target="_blank" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold hover:bg-emerald-100">✓ Firma registrada ↗</a>` : '<span class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">Firma pendiente</span>'}
          ${st.isAdmin ? `<button type="button" id="btnSyncSingleCourseDrive" onclick="syncSingleCourseDrive('${esc(row.id_unico)}')" title="Consultar Google Drive en tiempo real para este curso" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-semibold transition-colors cursor-pointer">🔄 Sincronizar Drive</button>` : ''}
          ${row.drive_course_folder_url ? `<a href="${esc(row.drive_course_folder_url)}" target="_blank" class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold shadow-2xs transition-colors">Abrir carpeta Drive ↗</a>` : ''}
        </div>
      </div>
      ${(() => {
        if (!row.last_drive_sync_at) {
          return st.isAdmin
            ? '<div class="text-[11px] text-amber-700">Aún no sincronizado desde Drive en el sistema actual. Usa <strong>Sincronizar Drive</strong> para leer los archivos reales.</div>'
            : '<div class="text-[11px] text-slate-500">Conteo basado en el último registro guardado del docente.</div>';
        }
        const dt = formatLimaDateTime(row.last_drive_sync_at);
        return `<div class="text-[11px] text-slate-500">Última lectura de Drive: <strong class="text-slate-700">${esc(dt.fecha)}${dt.hora ? ' · ' + esc(dt.hora) : ''}</strong></div>`;
      })()}
      <div class="w-full h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
        <div class="h-full rounded-full bg-gradient-to-r from-blue-600 to-teal-500 transition-all" style="width:${mandPct}%"></div>
      </div>
    </div>`;

  const groups = [];
  cols.forEach((c) => {
    let g = groups.find((x) => x.cat === c.categoria);
    if (!g) {
      g = { cat: c.categoria, items: [] };
      groups.push(g);
    }
    g.items.push(c);
  });

  document.getElementById('drawerBody').innerHTML = summaryBanner + groups
    .map((g) => {
      const doneCat = g.items.filter((c) => Number(row.carpetas?.[c.key]?.count || 0) > 0 || row.carpetas?.[c.key]?.na).length;
      const isGrpHi = focusCategory === g.cat;

      const cardsHtml = g.items
        .map((c) => {
          const f = row.carpetas?.[c.key];
          const count = Number(f?.count || 0);
          const isNa = !!f?.na;
          const isHi = !focusCategory && c.key === highlightKey;
          const filesMarkup =
            count > 0
              ? Array.isArray(f?.items) && f.items.length
                ? `<div class="text-[11px] text-slate-600 pl-2 border-l-2 border-teal-400 space-y-0.5">${f.items
                    .map((it) =>
                      it.url
                        ? `<div><a href="${esc(it.url)}" target="_blank" onclick="event.stopPropagation()" class="text-blue-700 hover:underline">${esc(it.name)} ↗</a></div>`
                        : `<div>${esc(it.name)}</div>`
                    )
                    .join('')}</div>`
                : Array.isArray(f?.names)
                ? `<div class="text-[11px] text-slate-600 pl-2 border-l-2 border-teal-400 space-y-0.5">${f.names.map((n) => `<div>${esc(n)}</div>`).join('')}</div>`
                : ''
              : '';

          return `
            <div data-folder-key="${esc(c.key)}" onclick="event.stopPropagation();selectEvidenceCard('${esc(c.key)}','${esc(idUnico)}','${esc(g.cat)}')" class="p-3 rounded-xl cursor-pointer transition-all ${
              isHi ? 'border-2 border-blue-600 bg-blue-50/90 ring-4 ring-blue-500/20 shadow-md' : 'border border-slate-200/80 bg-[#F7F9FC] hover:border-blue-300'
            } space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center flex-wrap gap-1.5">
                  <span class="font-bold text-slate-800">${esc(c.etiqueta)}</span>
                  <span class="selected-badge ${isHi ? '' : 'hidden'} px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">Seleccionado</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    isNa ? 'bg-slate-200 text-slate-700' : count > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-600 border border-rose-200'
                  }">${isNa ? 'No Aplica' : count > 0 ? `${count} archivo(s)` : 'Vacío'}</span>
                  ${f?.url ? `<a href="${esc(f.url)}" target="_blank" onclick="event.stopPropagation()" class="text-blue-700 font-semibold hover:underline">Drive ↗</a>` : ''}
                </div>
              </div>
              ${filesMarkup}
              ${isNa && f.na_reason ? `<div class="text-[11px] text-slate-500 italic">Motivo N/A: ${esc(f.na_reason)}</div>` : ''}
            </div>`;
        })
        .join('');

      return `
        <div data-group-cat="${esc(g.cat)}" onclick="selectEvidenceGroup('${esc(g.cat)}','${esc(idUnico)}')" class="rounded-2xl p-3 space-y-2 transition-all cursor-pointer ${
          isGrpHi ? 'border-2 border-blue-600 bg-blue-50/35 ring-4 ring-blue-500/15 shadow-md' : 'border border-slate-200/80 bg-white'
        }">
          <div class="flex items-center justify-between gap-2 px-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${CAT_BADGES[g.cat] || 'bg-slate-100 text-slate-700'}">${esc(g.cat)}</span>
              <span class="group-selected-badge ${isGrpHi ? '' : 'hidden'} px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">Grupo seleccionado</span>
            </div>
            <span class="text-[11px] font-bold ${doneCat === g.items.length ? 'text-emerald-700' : 'text-slate-500'} tabular-nums">${doneCat}/${g.items.length} completado(s)</span>
          </div>
          <div class="space-y-2">${cardsHtml}</div>
        </div>`;
    })
    .join('');

  requestAnimationFrame(() => {
    if (focusCategory) {
      const grpEl = document.querySelector(`#drawerBody [data-group-cat="${CSS.escape(focusCategory)}"]`);
      if (grpEl) grpEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (highlightKey) {
      const cardEl = document.querySelector(`#drawerBody [data-folder-key="${CSS.escape(highlightKey)}"]`);
      if (cardEl) cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      document.getElementById('drawerBody').scrollTop = 0;
    }
  });
};

window.exportAuditCsv = () => {
  if (st.subTabs.auditoria_drive === 'silabos') {
    const hdr = '"Docente";"Codigo";"Curso";"Seccion";"Silabo UPT";"Silabo ICACIT";"Estado"';
    const lines = st.auditRows.map((r) => {
      const okU = Number(r.carpetas?.url_silabo_upt?.count || 0) > 0 || !!r.carpetas?.url_silabo_upt?.na;
      const okI = Number(r.carpetas?.url_silabo_icacit?.count || 0) > 0 || !!r.carpetas?.url_silabo_icacit?.na;
      const stS = r.estado_general === 'Sin Registro' ? 'Sin Registro' : okU && okI ? 'Completado' : 'Pendiente';
      return [r.docente, r.codigo, r.curso, r.seccion, okU ? 'OK' : 'Falta', okI ? 'OK' : 'Falta', stS]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(';');
    });
    const blob = new Blob(['\uFEFF' + hdr + '\r\n' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `silabos_${semesterSel.value}.csv`;
    a.click();
    return;
  }

  const cols = getVisibleMatrixCols();
  const hdr = ['Docente', 'Codigo', 'Curso', 'Seccion', 'Estado', ...cols.map((c) => c.etiqueta_corta)].map((x) => `"${x}"`).join(';');
  const lines = st.auditRows.map((r) => {
    const vals = [
      r.docente,
      r.codigo,
      r.curso,
      r.seccion,
      getAuditRowStatus(r),
      ...cols.map((c) => {
        const f = r.carpetas?.[c.key];
        if (f?.na) return 'N/A';
        return Number(f?.count || 0) > 0 ? 'OK' : 'Falta';
      })
    ];
    return vals.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
  });
  const blob = new Blob(['\uFEFF' + hdr + '\r\n' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `matriz_${st.matrixScope}_${semesterSel.value}.csv`;
  a.click();
};

let adminDrawerHideTimer = null;
function showAdminSlideDrawer() {
  if (adminDrawerHideTimer) {
    clearTimeout(adminDrawerHideTimer);
    adminDrawerHideTimer = null;
  }
  const bd = document.getElementById('drawerBackdrop');
  const dr = document.getElementById('slideDrawer');
  bd.classList.remove('hidden');
  dr.classList.remove('hidden');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bd.classList.remove('opacity-0');
      dr.classList.remove('translate-x-full');
    });
  });
}

// ---- Drawer & Export ----
window.openStatusDrawer = (statusFilter, title) => {
  st.drawerStatus = statusFilter;
  st.drawerTitle = title || 'Detalle';
  document.getElementById('drawerFilterRow').classList.remove('hidden');
  document.getElementById('drawerTitle').textContent = st.drawerTitle;
  document.getElementById('drawerSubtitle').textContent = `${semesterSel.value} · ${reportTypeSel.options[reportTypeSel.selectedIndex].text}`;
  showAdminSlideDrawer();
  renderDrawerPills();
  renderDrawerBody();
};

window.closeDrawer = () => {
  st.activeEvidenceCell = null;
  syncMatrixSelectionHighlight();
  const bd = document.getElementById('drawerBackdrop');
  const dr = document.getElementById('slideDrawer');
  bd.classList.add('opacity-0');
  dr.classList.add('translate-x-full');
  if (adminDrawerHideTimer) clearTimeout(adminDrawerHideTimer);
  adminDrawerHideTimer = setTimeout(() => {
    bd.classList.add('hidden');
    dr.classList.add('hidden');
    adminDrawerHideTimer = null;
  }, 280);
};

window.toggleDrawerWidth = () => {
  const drawer = document.getElementById('slideDrawer');
  const btn = document.getElementById('drawerExpandBtn');
  if (!drawer) return;
  st.drawerWide = !st.drawerWide;
  drawer.style.width = st.drawerWide ? 'min(780px, 72vw)' : '560px';
  if (btn) btn.textContent = st.drawerWide ? '⤡ Normal' : '⤢ Ampliar';
};

function initAdminDrawerResize() {
  const drawer = document.getElementById('slideDrawer');
  const handle = document.getElementById('drawerResizeHandle');
  if (!drawer || !handle) return;
  handle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const onMove = (ev) => {
      const maxW = Math.min(820, Math.floor(window.innerWidth * 0.72));
      const nextW = Math.min(Math.max(420, window.innerWidth - ev.clientX), maxW);
      drawer.style.width = `${nextW}px`;
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.userSelect = '';
    };
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });
}

function renderDrawerPills() {
  document.getElementById('drawerStatusPills').innerHTML = ['Todos', 'Completado', 'Pendiente', 'Sin Registro']
    .map((o) => `<button type="button" onclick="st.drawerStatus='${o}';renderDrawerPills();renderDrawerBody();" class="px-2 py-1 rounded-lg font-semibold ${st.drawerStatus === o ? 'bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-600'}">${o}</button>`)
    .join('');
}

window.renderDrawerBody = () => {
  const q = (document.getElementById('drawerSearch').value || '').trim().toLowerCase();
  const list = st.rows.filter((r) => (st.drawerStatus === 'Todos' || r.estado === st.drawerStatus) && (!q || `${r.docente} ${r.curso} ${r.codigo}`.toLowerCase().includes(q)));
  document.getElementById('drawerBody').innerHTML = list.length
    ? list
        .map(
          (r) => `
          <div class="p-3.5 rounded-xl border border-slate-200/80 bg-[#F7F9FC] flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="font-bold text-slate-900 truncate">${esc(r.codigo)} · ${esc(r.curso)} (Sec. ${esc(r.seccion)})</div>
              <div class="text-[11px] text-slate-500 truncate mt-0.5">${esc(r.docente)}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              ${statusBadge(r.estado)}
              ${r.drive_file_url ? `<a href="${esc(r.drive_file_url)}" target="_blank" class="text-blue-700 font-semibold hover:underline">Drive ↗</a>` : ''}
            </div>
          </div>`
        )
        .join('')
    : `<div class="p-6 text-center text-slate-500">Sin resultados.</div>`;
};

document.getElementById('export-btn').addEventListener('click', () => {
  const rows = getFilteredRows();
  const lines = ['"Docente";"Codigo";"Curso";"Seccion";"Estado";"Drive_URL"'];
  rows.forEach((r) => {
    lines.push([r.docente, r.codigo, r.curso, r.seccion, r.estado, r.drive_file_url || ''].map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';'));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `reporte_${reportTypeSel.value}_${semesterSel.value}.csv`;
  a.click();
});

document.getElementById('load-report-btn').addEventListener('click', () => loadAllData());
semesterSel.addEventListener('change', () => {
  st.auditRowsLoadedSem = null;
  loadAllData();
  if (st.section === 'auditoria_drive') {
    loadDetailedAuditData(true);
  }
  if (st.section === 'historial' && document.getElementById('historySemesterOnly')?.checked) {
    loadHistoryCalendar(true);
  }
});
reportTypeSel.addEventListener('change', () => loadAllData());

// ---- Calendario e Historial de Actualizaciones ----
const HISTORY_CAT_META = {
  informe: { label: 'Informe', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  drive: { label: 'Drive', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  usuario: { label: 'Usuario', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  carga: { label: 'Carga', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  importacion: { label: 'Importación', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  seguridad: { label: 'Seguridad', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  semestre: { label: 'Semestre', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
  curso: { label: 'Curso', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  config: { label: 'Config', cls: 'bg-slate-100 text-slate-700 border-slate-200' }
};

function getLimaTodayStr() {
  const lima = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return lima.toISOString().slice(0, 10);
}

function getLimaDateKey(iso) {
  try {
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms)) return String(iso || '').slice(0, 10);
    return new Date(ms - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  } catch {
    return String(iso || '').slice(0, 10);
  }
}

function formatLimaDateTime(iso) {
  try {
    const dt = new Date(iso);
    const fecha = dt.toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', year: 'numeric' });
    const hora = dt.toLocaleTimeString('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false });
    return { fecha, hora };
  } catch {
    return { fecha: String(iso || '').slice(0, 10), hora: '' };
  }
}

window.setHistoryActorFilter = (rol) => {
  st.history.actorRol = rol || '';
  document.querySelectorAll('.hactor-btn').forEach((btn) => {
    const act = btn.dataset.hactor === st.history.actorRol;
    btn.className = act
      ? 'hactor-btn px-3 py-1.5 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-semibold transition-all'
      : 'hactor-btn px-3 py-1.5 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold transition-all';
  });
  loadHistoryCalendar(true);
};

window.shiftHistoryMonth = (delta) => {
  const base = st.history.month || getLimaTodayStr().slice(0, 7);
  const [y, m] = base.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m - 1) + delta, 1));
  st.history.month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  st.history.selectedDate = null;
  loadHistoryCalendar(true);
};

window.jumpHistoryToday = () => {
  const today = getLimaTodayStr();
  st.history.month = today.slice(0, 7);
  window.selectHistoryDate(today, true);
};

window.selectHistoryDate = (dateStr, openDrawer = true) => {
  st.history.selectedDate = dateStr || null;
  st.history.selectedActorName = '';
  if (openDrawer) openHistoryDrawer();
  loadHistoryCalendar(true);
};

window.openAllHistoryDrawer = () => {
  st.history.selectedDate = null;
  st.history.selectedActorName = '';
  openHistoryDrawer();
  loadHistoryCalendar(true);
};

window.selectHistoryDrawerActor = (actorName) => {
  st.history.selectedActorName = actorName && st.history.selectedActorName !== actorName ? actorName : '';
  renderHistoryTimeline();
};

window.syncHistorySearch = (val) => {
  const top = document.getElementById('historySearchInput');
  const drw = document.getElementById('historyDrawerSearch');
  if (top && top.value !== val) top.value = val;
  if (drw && drw.value !== val) drw.value = val;
  renderHistoryTimeline();
};

function openHistoryDrawer() {
  const bd = document.getElementById('historyDrawerBackdrop');
  const dr = document.getElementById('historyDayDrawer');
  if (!bd || !dr) return;
  bd.classList.remove('hidden');
  dr.classList.remove('hidden');
  requestAnimationFrame(() => {
    bd.classList.remove('opacity-0');
    dr.classList.remove('translate-x-full');
  });
}

window.closeHistoryDrawer = () => {
  const bd = document.getElementById('historyDrawerBackdrop');
  const dr = document.getElementById('historyDayDrawer');
  if (!bd || !dr || dr.classList.contains('hidden')) return;
  bd.classList.add('opacity-0');
  dr.classList.add('translate-x-full');
  setTimeout(() => {
    bd.classList.add('hidden');
    dr.classList.add('hidden');
  }, 280);
};

window.toggleHistoryDrawerWidth = () => {
  const dr = document.getElementById('historyDayDrawer');
  const btn = document.getElementById('historyDrawerExpandBtn');
  if (!dr) return;
  const isWide = dr.dataset.wide === '1';
  dr.dataset.wide = isWide ? '0' : '1';
  dr.style.width = isWide ? '620px' : '920px';
  if (btn) btn.textContent = isWide ? '⤢ Ampliar' : '⤡ Reducir';
};

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeHistoryDrawer();
});

let historyLoadSeq = 0;

function applyHistoryHeaderMeta(isLoading = false, events = []) {
  const titleEl = document.getElementById('historyTimelineTitle');
  const subEl = document.getElementById('historyTimelineSubtitle');
  const countEl = document.getElementById('historyTimelineCount');

  if (st.history.selectedDate) {
    const [y, m, d] = st.history.selectedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const pretty = dt.toLocaleDateString('es-PE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (titleEl) titleEl.textContent = pretty.charAt(0).toUpperCase() + pretty.slice(1);
    if (subEl) subEl.textContent = 'Actualizaciones registradas en esta fecha';
  } else {
    if (titleEl) titleEl.textContent = 'Últimos cambios registrados';
    if (subEl) subEl.textContent = 'Historial cronológico de administrador y docentes';
  }

  if (countEl) {
    if (isLoading) {
      countEl.textContent = 'Cargando...';
    } else {
      const uniquePeople = new Set(events.map((e) => e.actor_nombre).filter(Boolean)).size;
      countEl.textContent = uniquePeople > 0
        ? `${uniquePeople} persona${uniquePeople === 1 ? '' : 's'} · ${events.length} acc.`
        : `${events.length} acc.`;
    }
  }
}

async function loadHistoryCalendar(keepExisting) {
  const today = getLimaTodayStr();
  if (!st.history.month) st.history.month = today.slice(0, 7);
  if (!keepExisting && st.history.calendarDays.length && st.history.events.length) {
    renderHistoryCalendar();
    renderHistoryTimeline();
    return;
  }

  const seq = ++historyLoadSeq;
  const cat = document.getElementById('historyCategorySelect')?.value || '';
  const semOnly = document.getElementById('historySemesterOnly')?.checked;
  const params = new URLSearchParams({ month: st.history.month, limit: '400' });
  if (st.history.selectedDate) params.set('date', st.history.selectedDate);
  if (st.history.actorRol) params.set('actor_rol', st.history.actorRol);
  if (cat) params.set('categoria', cat);
  if (semOnly && semesterSel?.value) params.set('semestre', semesterSel.value);

  const barEl = document.getElementById('historyDrawerActorsBar');
  if (barEl) {
    barEl.classList.add('hidden');
    barEl.innerHTML = '';
  }
  applyHistoryHeaderMeta(true);

  const listEl = document.getElementById('historyEventsList');
  if (listEl) listEl.innerHTML = '<div class="p-8 text-center text-xs text-slate-400">Cargando calendario e historial...</div>';

  try {
    const res = await fetch(`/api/admin/history?${params.toString()}`);
    const json = await res.json();
    if (seq !== historyLoadSeq) return;
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo cargar el historial.');
    st.history.calendarDays = json.calendarDays || [];
    st.history.events = json.events || [];
    if (!st.history.selectedDate) {
      st.history.monthEventsCache = json.events || [];
      st.history.monthEventsCacheMonth = st.history.month;
    }
    const badge = document.getElementById('navHistoryBadge');
    if (badge) {
      const monthTotal = st.history.calendarDays.reduce((acc, d) => acc + Number(d.total || 0), 0);
      badge.textContent = String(monthTotal);
    }
    renderHistoryCalendar();
    renderHistoryTimeline();
  } catch (err) {
    if (seq !== historyLoadSeq) return;
    const countEl = document.getElementById('historyTimelineCount');
    if (countEl) countEl.textContent = 'Error';
    if (listEl) listEl.innerHTML = `<div class="p-8 text-center text-xs text-rose-600">${esc(err.message)}</div>`;
  }
}
window.loadHistoryCalendar = loadHistoryCalendar;

function renderHistoryCalendar() {
  const monthStr = st.history.month || getLimaTodayStr().slice(0, 7);
  const [year, month] = monthStr.split('-').map(Number);
  const monthDate = new Date(Date.UTC(year, month - 1, 15));
  const rawMonth = monthDate.toLocaleDateString('es-PE', { timeZone: 'UTC', month: 'long' });
  const label = `${rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1)} ${year}`;
  const labelEl = document.getElementById('historyMonthLabel');
  if (labelEl) labelEl.textContent = label;

  const clearBtn = document.getElementById('clearHistoryDateBtn');
  if (clearBtn) clearBtn.classList.toggle('hidden', !st.history.selectedDate);

  const dayMap = {};
  let totalMonth = 0;
  let adminMonth = 0;
  let docenteMonth = 0;
  st.history.calendarDays.forEach((d) => {
    const key = String(d.fecha).slice(0, 10);
    dayMap[key] = d;
    totalMonth += Number(d.total || 0);
    adminMonth += Number(d.admin_count || 0);
    docenteMonth += Number(d.docente_count || 0);
  });

  const cachedEvents =
    st.history.monthEventsCacheMonth === monthStr && Array.isArray(st.history.monthEventsCache)
      ? st.history.monthEventsCache
      : !st.history.selectedDate
      ? st.history.events || []
      : [];
  const actorsByDay = {};
  const monthUniqueDocs = new Set();
  let monthCachedCount = 0;
  cachedEvents.forEach((ev) => {
    const dk = getLimaDateKey(ev.created_at);
    if (!dk.startsWith(`${monthStr}-`)) return;
    monthCachedCount += 1;
    if (!actorsByDay[dk]) actorsByDay[dk] = { count: 0, docentes: new Set() };
    actorsByDay[dk].count += 1;
    if (ev.actor_rol === 'docente' && ev.actor_nombre) {
      actorsByDay[dk].docentes.add(ev.actor_nombre);
      monthUniqueDocs.add(ev.actor_nombre);
    }
  });
  const hasFullMonthCache = totalMonth > 0 && monthCachedCount >= totalMonth;

  const sumEl = document.getElementById('historyMonthSummary');
  if (sumEl) {
    sumEl.innerHTML = `
      <div title="Total de acciones registradas en el mes" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
        <span class="font-semibold text-slate-700 tabular-nums">${totalMonth}</span>
        <span class="text-slate-500">acciones</span>
      </div>
      <div title="Acciones ejecutadas por administradores" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs">
        <span class="w-2 h-2 rounded-full bg-blue-600"></span>
        <span class="font-semibold text-blue-700 tabular-nums">${adminMonth}</span>
        <span class="text-blue-700">acc. admin</span>
      </div>
      <div title="Interacciones/cambios realizados por docentes" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 text-xs">
        <span class="w-2 h-2 rounded-full bg-emerald-600"></span>
        <span class="font-semibold text-emerald-700 tabular-nums">${docenteMonth}</span>
        <span class="text-emerald-700">acc. docentes</span>
      </div>
      ${
        hasFullMonthCache && monthUniqueDocs.size > 0
          ? `<div title="Docentes distintos que registraron actividad este mes" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50/70 border border-teal-200/70 text-xs">
               <span class="font-semibold text-teal-800 tabular-nums">${monthUniqueDocs.size}</span>
               <span class="text-teal-700">docentes activos</span>
             </div>`
          : ''
      }
    `;
  }

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startOffset = (firstDay.getUTCDay() + 6) % 7; // Lunes = 0
  const todayStr = getLimaTodayStr();

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push('<div class="min-h-[96px] sm:min-h-[112px] rounded-2xl bg-slate-50/50 border border-dashed border-slate-200/60"></div>');
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${monthStr}-${String(day).padStart(2, '0')}`;
    const info = dayMap[dateKey];
    const total = Number(info?.total || 0);
    const adminCnt = Number(info?.admin_count || 0);
    const docCnt = Number(info?.docente_count || 0);
    const impCnt = Number(info?.categorias?.importacion || 0);
    const drvCnt = Number(info?.categorias?.drive || 0);
    const isSel = st.history.selectedDate === dateKey;
    const isToday = todayStr === dateKey;

    let cellCls = 'border-slate-200/75 bg-white hover:border-blue-300 hover:bg-blue-50/20';
    if (isSel) cellCls = 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/60 shadow-xs';
    else if (total > 0) cellCls = 'border-slate-200/90 bg-slate-50/50 hover:border-blue-300 hover:bg-blue-50/35';

    const dayActorInfo = actorsByDay[dateKey];
    const hasExactDayActors = Boolean(dayActorInfo && dayActorInfo.count >= total && total > 0);
    const uniqueDayDocs = hasExactDayActors ? dayActorInfo.docentes.size : 0;

    const badges = [];
    if (adminCnt > 0) {
      badges.push(`<div title="${adminCnt} acción(es) de administrador" class="px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-200/70 text-blue-700 text-[10px] font-medium flex items-center gap-1.5 truncate"><span class="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></span><span class="truncate">${adminCnt} acc. admin</span></div>`);
    }
    if (docCnt > 0) {
      const docLabel = hasExactDayActors && uniqueDayDocs > 0
        ? `${uniqueDayDocs} doc. · ${docCnt} acc.`
        : `${docCnt} acc. docente${docCnt > 1 ? 's' : ''}`;
      const docTitle = hasExactDayActors && uniqueDayDocs > 0
        ? `${uniqueDayDocs} docente(s) distintos realizaron ${docCnt} acciones`
        : `${docCnt} acciones registradas por docentes`;
      badges.push(`<div title="${docTitle}" class="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[10px] font-medium flex items-center gap-1.5 truncate"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"></span><span class="truncate">${docLabel}</span></div>`);
    }
    if (impCnt > 0) {
      badges.push(`<div title="${impCnt} importación(es)" class="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-800 text-[10px] font-medium flex items-center gap-1.5 truncate"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span><span class="truncate">${impCnt} importación</span></div>`);
    } else if (drvCnt > 0 && badges.length < 3) {
      badges.push(`<div title="${drvCnt} movimientos en Google Drive (subidas, eliminaciones o sincronizaciones)" class="px-2 py-0.5 rounded-lg bg-teal-50 border border-teal-200/70 text-teal-700 text-[10px] font-medium flex items-center gap-1.5 truncate"><span class="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0"></span><span class="truncate">${drvCnt} mov. Drive</span></div>`);
    }

    const countBadgeCls = isSel
      ? 'bg-blue-600 text-white'
      : 'bg-blue-50 text-blue-700 border border-blue-200/80';

    cells.push(`
      <button type="button" onclick="selectHistoryDate('${dateKey}', true)"
        class="min-h-[96px] sm:min-h-[112px] rounded-2xl border ${cellCls} p-2.5 flex flex-col justify-between items-stretch text-left transition-all cursor-pointer group">
        <div class="flex items-center justify-between gap-1">
          <span class="text-xs sm:text-sm font-semibold tabular-nums ${isToday ? 'px-2 py-0.5 rounded-lg bg-blue-600 text-white shadow-2xs' : (isSel ? 'text-blue-700' : 'text-slate-700 group-hover:text-blue-700')}">${day}</span>
          ${total > 0 ? `<span title="${total} acciones totales registradas este día" class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${countBadgeCls} tabular-nums">${total}</span>` : ''}
        </div>
        <div class="space-y-1 mt-1.5">
          ${badges.slice(0, 3).join('')}
        </div>
      </button>
    `);
  }

  const grid = document.getElementById('historyCalendarGrid');
  if (grid) grid.innerHTML = cells.join('');
}

function getFilteredHistoryEvents(ignoreActorFilter = false) {
  const q = (document.getElementById('historySearchInput')?.value || '').trim().toLowerCase();
  const actorFilter = ignoreActorFilter ? '' : String(st.history.selectedActorName || '').trim();
  return st.history.events.filter((ev) => {
    if (actorFilter && String(ev.actor_nombre || '').trim() !== actorFilter) return false;
    if (q) {
      const hay = `${ev.resumen} ${ev.actor_nombre} ${ev.actor_usuario || ''} ${ev.entidad_id || ''} ${ev.semestre || ''} ${ev.categoria}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function shortActorName(fullName) {
  const clean = String(fullName || '').replace(/^(DR\.|DRA\.|MAG\.|MTRO\.|MTRA\.|ING\.|MSC\.|LIC\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return clean || fullName || 'Sistema';
  return `${parts[0]} ${parts[2] || parts[1]}`;
}

function renderHistoryDrawerActorsBar(baseEvents) {
  const bar = document.getElementById('historyDrawerActorsBar');
  if (!bar) return;
  if (!baseEvents || !baseEvents.length) {
    bar.classList.add('hidden');
    bar.innerHTML = '';
    return;
  }

  const actorMap = new Map();
  baseEvents.forEach((ev) => {
    const name = String(ev.actor_nombre || 'Sistema').trim();
    const cur = actorMap.get(name) || { name, rol: ev.actor_rol || 'sistema', count: 0 };
    cur.count += 1;
    actorMap.set(name, cur);
  });

  const actors = [...actorMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const sel = String(st.history.selectedActorName || '').trim();
  const allActive = !sel;

  const chips = [
    `<button type="button" onclick="selectHistoryDrawerActor('')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
      allActive
        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-blue-700'
    }">
      <span>Ver todos</span>
      <span class="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${allActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">${baseEvents.length}</span>
    </button>`
  ];

  actors.forEach((a) => {
    const isAct = sel === a.name;
    const dotCls = a.rol === 'admin' ? 'bg-blue-500' : a.rol === 'docente' ? 'bg-emerald-500' : 'bg-slate-400';
    chips.push(
      `<button type="button" title="${esc(a.name)} (${a.count} acciones)" onclick="selectHistoryDrawerActor('${esc(a.name).replace(/'/g, "\\'")}')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors max-w-[230px] ${
        isAct
          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
      }">
        <span class="w-1.5 h-1.5 rounded-full shrink-0 ${isAct ? 'bg-white' : dotCls}"></span>
        <span class="truncate">${esc(shortActorName(a.name))}</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold tabular-nums shrink-0 ${isAct ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}">${a.count}</span>
      </button>`
    );
  });

  bar.innerHTML = chips.join('');
  bar.classList.remove('hidden');
}

const HISTORY_ENTITY_LABELS = {
  informe_prueba_entrada: 'Prueba de Entrada',
  informe_portafolio_unidad: 'Portafolio de Unidad',
  informe_documentacion_portafolio: 'Documentación Drive (45)',
  informe_final_curso: 'Informe Final',
  docPortfolio: 'Evidencias Drive (45)',
  entryTest: 'Prueba de Entrada',
  finalReport: 'Informe Final',
  docentes: 'Usuario / Docente',
  carga_academica: 'Carga Académica',
  semestres: 'Semestres',
  cursos: 'Cursos',
  app_config: 'Configuración Drive'
};

function getHistoryCategoryIcon(cat) {
  switch (cat) {
    case 'importacion':
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"/></svg>';
    case 'drive':
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>';
    case 'usuario':
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>';
    case 'seguridad':
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>';
    case 'carga':
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path stroke-linecap="round" d="M8 2v4M16 2v4M3 10h18"/></svg>';
    default:
      return '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>';
  }
}

function historyActorAvatar(nombre, rol) {
  const init = initials(nombre);
  if (rol === 'admin') {
    return `
      <div class="relative w-10 h-10 rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700 border border-blue-200/90 font-semibold text-xs flex items-center justify-center shrink-0">
        ${esc(init)}
        <span title="Administrador" class="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-blue-600 text-white border-2 border-white flex items-center justify-center">
          <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V7l7-4z"/></svg>
        </span>
      </div>`;
  }
  if (rol === 'docente') {
    return `
      <div class="relative w-10 h-10 rounded-full bg-gradient-to-br from-emerald-50 to-teal-100 text-teal-800 border border-teal-200/80 font-semibold text-xs flex items-center justify-center shrink-0">
        ${esc(init)}
        <span title="Docente" class="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white border-2 border-white flex items-center justify-center">
          <svg class="w-2.5 h-2.5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
        </span>
      </div>`;
  }
  return `
    <div class="w-10 h-10 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold text-xs flex items-center justify-center shrink-0">
      ${esc(init)}
    </div>`;
}

function formatReadableSummary(ev) {
  let txt = String(ev.resumen || '');
  if (txt.startsWith('Drive: sync_drive · ')) txt = txt.replace('Drive: sync_drive · ', 'Sincronizó carpetas en Drive · ');
  else if (txt.startsWith('Drive: delete_file · ')) txt = txt.replace('Drive: delete_file · ', 'Eliminó archivo en Drive · ');
  else if (txt.startsWith('Drive: upload_file · ')) txt = txt.replace('Drive: upload_file · ', 'Subió evidencia a Drive · ');
  else if (txt.startsWith('Drive: init_folders · ')) txt = txt.replace('Drive: init_folders · ', 'Inicializó 45 carpetas Drive · ');
  else if (txt.startsWith('Drive: toggle_na · ')) txt = txt.replace('Drive: toggle_na · ', 'Actualizó estado No Aplica · ');
  else if (txt.startsWith('Drive: admin_generate_folders · ')) txt = txt.replace('Drive: admin_generate_folders · ', 'Generó carpetas Drive · ');
  else if (txt.startsWith('Drive: simulate_drive_upload · ')) txt = txt.replace('Drive: simulate_drive_upload · ', 'Registró evidencia · ');
  return txt;
}

window.renderHistoryTimeline = () => {
  const baseEvents = getFilteredHistoryEvents(true);
  renderHistoryDrawerActorsBar(baseEvents);
  const events = getFilteredHistoryEvents(false);
  const listEl = document.getElementById('historyEventsList');
  applyHistoryHeaderMeta(false, events);

  if (!listEl) return;
  if (!events.length) {
    listEl.innerHTML = '<div class="p-10 text-center text-xs text-slate-400">No hay cambios registrados con los filtros seleccionados.</div>';
    return;
  }

  listEl.innerHTML = events
    .map((ev) => {
      const { fecha, hora } = formatLimaDateTime(ev.created_at);
      const cat = HISTORY_CAT_META[ev.categoria] || { label: ev.categoria || 'Sistema', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
      const rolBadge =
        ev.actor_rol === 'admin'
          ? '<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 text-[10px] font-medium">Admin</span>'
          : ev.actor_rol === 'docente'
          ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-medium">Docente</span>'
          : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-medium">Sistema</span>';
      const entityLabel = HISTORY_ENTITY_LABELS[ev.entidad_tipo] || ev.entidad_tipo || '';
      const cleanSummary = formatReadableSummary(ev);
      const courseMatch = String(ev.entidad_id || '').match(/^(20\d{2}-[12]-[A-Z0-9-]+-[A-Z])(?:-(?:I|II|III))?$/i);
      const courseId = courseMatch ? courseMatch[1] : null;
      const courseSem = ev.semestre || (courseId ? courseId.slice(0, 6) : '');

      return `
        <div class="p-3.5 rounded-2xl bg-white border border-slate-200/75 hover:border-blue-200 hover:shadow-xs transition-all flex items-start gap-3">
          ${historyActorAvatar(ev.actor_nombre, ev.actor_rol)}
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="text-xs font-semibold text-slate-700 truncate">${esc(ev.actor_nombre)}</div>
                <div class="flex flex-wrap items-center gap-1.5 mt-1">
                  ${rolBadge}
                  <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium ${cat.cls}">
                    ${getHistoryCategoryIcon(ev.categoria)}
                    <span>${esc(cat.label)}</span>
                  </span>
                  ${ev.semestre ? `<span class="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">${esc(ev.semestre)}</span>` : ''}
                </div>
              </div>
              <div class="text-right shrink-0 tabular-nums px-2 py-1 rounded-xl bg-slate-50 border border-slate-200/60">
                <div class="text-[11px] font-semibold text-slate-700">${esc(hora)}</div>
                <div class="text-[10px] text-slate-400">${esc(fecha)}</div>
              </div>
            </div>
            <div class="text-[13px] font-normal text-slate-700 leading-snug">${esc(cleanSummary)}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              ${ev.entidad_id ? `<div class="text-[11px] text-slate-400 flex items-center gap-1.5"><span>${esc(entityLabel)}</span><span>·</span><span class="font-mono text-slate-500">${esc(ev.entidad_id)}</span></div>` : '<div></div>'}
              ${courseId ? `<button type="button" onclick="inspectCourseFromHistory('${esc(courseId)}','${esc(courseSem)}')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-[11px] font-medium transition-colors shrink-0">Ver avance y carpetas →</button>` : ''}
            </div>
          </div>
        </div>
      `;
    })
    .join('');
};

window.setDefaultSemestreFromSelect = async () => {
  const codigo = document.getElementById('cargaSemestreSelect')?.value;
  if (!codigo) return;
  try {
    const res = await fetch('/api/admin/default-semestre', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo definir como predeterminado.');
    st.defaultSemestre = json.defaultSemestre;
    await loadCargaAdmin();
    await loadHistoryCalendar(true);
    Swal.fire({ icon: 'success', title: `Semestre ${codigo} predeterminado`, text: 'El Portal Docente y Panel Admin abrirán en este periodo automáticamente.', timer: 2000, showConfirmButton: false });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error', text: err.message });
  }
};

window.inspectCourseFromHistory = async (courseIdUnico, sem) => {
  const targetSem = sem || courseIdUnico.slice(0, 6) || st.defaultSemestre || '2026-2';
  try {
    if (!st.auditRows.length || st.auditRowsLoadedSem !== targetSem || !st.auditRows.some((r) => r.id_unico === courseIdUnico)) {
      const res = await fetch(`/api/reports/detailed?semestre=${encodeURIComponent(targetSem)}`).then((r) => r.json());
      if (res.success) {
        st.auditCatalog = res.catalog || [];
        st.auditRows = res.data || [];
        st.auditRowsLoadedSem = targetSem;
      }
    }
    const found = st.auditRows.find((r) => r.id_unico === courseIdUnico);
    if (!found) {
      Swal.fire({ icon: 'info', title: 'Sin carpeta generada aún', text: `El curso ${courseIdUnico} aún no tiene registro de evidencias en ${targetSem}.` });
      return;
    }
    window.openEvidenceDrawer(courseIdUnico, null, null);
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'No se pudo cargar el curso', text: err.message });
  }
};

window.openOfficialPdfReport = () => {
  const sem = semesterSel.value || st.defaultSemestre || '2026-2';
  const repLabel = reportTypeSel.options[reportTypeSel.selectedIndex]?.text || 'Reporte de Cumplimiento';
  const rows = [...getFilteredRows()].sort((a, b) => compareValues(a.docente, b.docente, 'asc') || compareValues(a.codigo, b.codigo, 'asc'));
  const total = rows.length;
  const done = rows.filter((r) => r.estado === 'Completado').length;
  const pend = rows.filter((r) => r.estado === 'Pendiente').length;
  const none = total - done - pend;
  const pct = total ? ((done / total) * 100).toFixed(1) : '0.0';
  const nowStr = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short' });

  const moduleRows = (st.moduleStats || [])
    .map(
      (m) => `<tr>
        <td>${esc(m.label)}</td>
        <td style="text-align:center;">${m.done} / ${m.total}</td>
        <td style="text-align:right;font-weight:600;">${m.pct.toFixed(1)}%</td>
      </tr>`
    )
    .join('');

  const detailRows = rows
    .map((r, i) => {
      const badgeCls =
        r.estado === 'Completado'
          ? 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;'
          : r.estado === 'Pendiente'
          ? 'background:#fffbeb;color:#b45309;border:1px solid #fde68a;'
          : 'background:#fff1f2;color:#be123c;border:1px solid #fecdd3;';
      return `<tr>
        <td style="text-align:center;color:#64748b;">${i + 1}</td>
        <td>${esc(r.docente)}</td>
        <td style="font-family:monospace;font-weight:600;">${esc(r.codigo)}-${esc(r.seccion)}</td>
        <td>${esc(r.curso)}</td>
        <td style="text-align:center;">${esc(r.ciclo || '-')}</td>
        <td style="text-align:center;"><span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;${badgeCls}">${esc(r.estado)}</span></td>
      </tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8" />
    <title>Informe de Cumplimiento EPIS · ${esc(sem)} · ${esc(repLabel)}</title>
    <style>
      @page { size: A4; margin: 16mm 14mm; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 0; font-size: 11px; line-height: 1.4; }
      .header { border-bottom: 2px solid #1d4ed8; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
      .inst { font-size: 10px; color: #475569; text-transform: uppercase; letter-spacing: .06em; font-weight: 600; }
      h1 { margin: 3px 0 2px; font-size: 16px; color: #0f172a; }
      .meta { font-size: 10.5px; color: #475569; text-align: right; }
      .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
      .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
      .kpi .lbl { font-size: 9.5px; color: #64748b; text-transform: uppercase; font-weight: 600; }
      .kpi .val { font-size: 16px; font-weight: 700; color: #0f172a; margin-top: 2px; }
      h2 { font-size: 12px; color: #1e3a8a; margin: 14px 0 6px; border-left: 3px solid #2563eb; padding-left: 8px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
      th, td { border: 1px solid #e2e8f0; padding: 5px 7px; text-align: left; font-size: 10.5px; }
      th { background: #f1f5f9; color: #334155; font-weight: 700; }
      tr:nth-child(even) td { background: #f8fafc; }
      .footer { margin-top: 28px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 10px; color: #64748b; }
      .sign { width: 220px; text-align: center; border-top: 1px solid #475569; padding-top: 4px; color: #1e293b; font-weight: 600; }
    </style></head><body>
    <div class="header">
      <div>
        <div class="inst">Universidad Privada de Tacna · FAING · Escuela Profesional de Ingeniería de Sistemas</div>
        <h1>Informe de Cumplimiento de Portafolio</h1>
        <div style="font-size:11px;color:#334155;">Entregable consultado: <strong>${esc(repLabel)}</strong> · Periodo: <strong>${esc(sem)}</strong></div>
      </div>
      <div class="meta">
        <div>Emitido: ${esc(nowStr)}</div>
        <div>Responsable: ${esc(st.adminUser?.nombre_completo || 'ADMINISTRADOR EPIS')}</div>
      </div>
    </div>
    <div class="kpis">
      <div class="kpi"><div class="lbl">Total Secciones</div><div class="val">${total}</div></div>
      <div class="kpi"><div class="lbl">Completados (${pct}%)</div><div class="val" style="color:#047857;">${done}</div></div>
      <div class="kpi"><div class="lbl">Pendientes</div><div class="val" style="color:#b45309;">${pend}</div></div>
      <div class="kpi"><div class="lbl">Sin Registro</div><div class="val" style="color:#be123c;">${none}</div></div>
    </div>
    ${moduleRows ? `<h2>Resumen Comparativo del Semestre ${esc(sem)}</h2><table><thead><tr><th>Entregable</th><th style="text-align:center;">Secciones Completadas</th><th style="text-align:right;">Cumplimiento</th></tr></thead><tbody>${moduleRows}</tbody></table>` : ''}
    <h2>Detalle por Docente y Asignatura (${esc(repLabel)})</h2>
    <table><thead><tr><th style="text-align:center;width:28px;">#</th><th>Docente</th><th>Código</th><th>Asignatura</th><th style="text-align:center;">Ciclo</th><th style="text-align:center;">Estado</th></tr></thead><tbody>${detailRows || '<tr><td colspan="6" style="text-align:center;">Sin registros</td></tr>'}</tbody></table>
    <div class="footer">
      <div>Sistema de Portafolio Académico EPIS · ICACIT</div>
      <div class="sign">Dirección Académica EPIS</div>
    </div>
  </body></html>`;

  const w = window.open('', '_blank', 'width=980,height=760');
  if (!w) {
    Swal.fire({ icon: 'warning', title: 'Ventana bloqueada', text: 'Permite las ventanas emergentes en tu navegador para abrir la vista de impresión PDF.' });
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    w.focus();
    w.print();
  }, 250);
};

window.exportHistoryCsv = () => {
  const events = getFilteredHistoryEvents();
  const lines = ['"Fecha_Hora";"Rol";"Actor";"Categoria";"Accion";"Semestre";"Entidad_ID";"Resumen"'];
  events.forEach((ev) => {
    const { fecha, hora } = formatLimaDateTime(ev.created_at);
    lines.push(
      [`${fecha} ${hora}`, ev.actor_rol, ev.actor_nombre, ev.categoria, ev.accion, ev.semestre || '', ev.entidad_id || '', ev.resumen]
        .map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`)
        .join(';')
    );
  });
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `historial_cambios_${st.history.selectedDate || st.history.month || 'epis'}.csv`;
  a.click();
};

// ---- Módulo: Cursos y Control de Revisión por Semestre ----
window.setCursosRevFilter = (mode) => {
  st.cursosRev.filter = mode || 'all';
  document.querySelectorAll('.revfilter-btn').forEach((btn) => {
    const act = btn.dataset.revfilter === st.cursosRev.filter;
    btn.className = act
      ? 'revfilter-btn px-3 py-1 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-semibold'
      : 'revfilter-btn px-3 py-1 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold';
  });
  renderCursosRevisionView();
};

window.loadCursosRevisionAdmin = async (explicitSem = null) => {
  const semSel = document.getElementById('cursosRevSemestreSelect');
  const targetSem = explicitSem || semSel?.value || semesterSel.value || st.defaultSemestre || '2026-2';
  const bodyEl = document.getElementById('cursosRevTableBody');
  if (bodyEl) {
    bodyEl.innerHTML = '<tr><td colspan="6" class="py-12 text-center text-xs text-slate-400">Cargando cursos del semestre...</td></tr>';
  }
  setTopLoading(true);
  try {
    const res = await fetch(`/api/admin/carga?semestre=${encodeURIComponent(targetSem)}`).then((r) => r.json());
    if (!res.success) throw new Error(res.message || 'No se pudo cargar los cursos.');
    st.cursosRev.semestre = targetSem;
    st.cursosRev.semestres = res.semestres || [];
    st.cursosRev.rows = res.carga || [];

    if (semSel && res.semestres?.length) {
      const defSem = res.defaultSemestre || st.defaultSemestre || '2026-2';
      semSel.innerHTML = res.semestres
        .map((s) => `<option value="${esc(s.codigo)}">Semestre ${esc(s.codigo)}${s.codigo === defSem ? ' ★' : ''}</option>`)
        .join('');
      semSel.value = res.semestres.some((s) => s.codigo === targetSem) ? targetSem : res.semestres[0].codigo;
    }

    const cicloSel = document.getElementById('cursosRevCicloSelect');
    if (cicloSel) {
      const prevCiclo = cicloSel.value;
      const ciclos = [...new Set(st.cursosRev.rows.map((r) => r.ciclo).filter(Boolean))].sort((a, b) => compareValues(a, b, 'asc'));
      cicloSel.innerHTML = `<option value="">Todos los ciclos</option>` + ciclos.map((c) => `<option value="${esc(c)}">Ciclo ${esc(c)}</option>`).join('');
      if (ciclos.includes(prevCiclo)) cicloSel.value = prevCiclo;
    }

    const areaSel = document.getElementById('cursosRevAreaSelect');
    if (areaSel) {
      const prevArea = areaSel.value;
      const areas = [...new Set(st.cursosRev.rows.map((r) => r.area_academica).filter(Boolean))].sort((a, b) => compareValues(a, b, 'asc'));
      areaSel.innerHTML = `<option value="">Todas las áreas</option>` + areas.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
      if (areas.includes(prevArea)) areaSel.value = prevArea;
    }

    const navRev = document.getElementById('navCursosRevBadge');
    if (navRev) {
      const enRev = st.cursosRev.rows.filter((x) => x.requiere_revision !== false).length;
      navRev.textContent = enRev === st.cursosRev.rows.length ? String(enRev) : `${enRev}/${st.cursosRev.rows.length}`;
    }

    renderCursosRevisionView();
  } catch (err) {
    if (bodyEl) bodyEl.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-xs text-rose-600">${esc(err.message)}</td></tr>`;
  } finally {
    setTopLoading(false);
  }
};

window.renderCursosRevisionView = () => {
  const rows = st.cursosRev.rows || [];
  const kpiEl = document.getElementById('cursosRevKpis');
  const headEl = document.getElementById('cursosRevTableHead');
  const bodyEl = document.getElementById('cursosRevTableBody');
  const countEl = document.getElementById('cursosRevCountLabel');
  if (!bodyEl) return;

  const totalSec = rows.length;
  const activeSec = rows.filter((r) => r.requiere_revision !== false).length;
  const exemptSec = totalSec - activeSec;
  const uniqueCourses = new Set(rows.map((r) => r.codigo_curso)).size;

  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-medium text-slate-500">Cursos en ${esc(st.cursosRev.semestre || '')}</div>
          <div class="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">${uniqueCourses} <span class="text-xs font-medium text-slate-400">(${totalSec} sec.)</span></div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-semibold">Total</span>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-medium text-slate-500">Corresponden a revisión</div>
          <div class="text-xl font-bold text-emerald-700 mt-0.5 tabular-nums">${activeSec} <span class="text-xs font-medium text-slate-400">secciones</span></div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold">✅ Activos</span>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-medium text-slate-500">No corresponden (bloqueados)</div>
          <div class="text-xl font-bold ${exemptSec > 0 ? 'text-rose-600' : 'text-slate-700'} mt-0.5 tabular-nums">${exemptSec} <span class="text-xs font-medium text-slate-400">secciones</span></div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">⛔ Exonerados</span>
      </div>`;
  }

  if (headEl) {
    headEl.innerHTML = `<tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
      ${thSort('cursos_rev', 'codigo_curso', 'Código', 'renderCursosRevisionView', 'py-3 pl-5 pr-3 whitespace-nowrap')}
      ${thSort('cursos_rev', 'nombre_curso', 'Asignatura / Área', 'renderCursosRevisionView', 'py-3 px-3')}
      ${thSort('cursos_rev', 'ciclo', 'Ciclo', 'renderCursosRevisionView', 'py-3 px-3 text-center whitespace-nowrap')}
      ${thSort('cursos_rev', 'seccion', 'Sec.', 'renderCursosRevisionView', 'py-3 px-3 text-center whitespace-nowrap')}
      ${thSort('cursos_rev', 'docente_nombre', 'Docente', 'renderCursosRevisionView', 'py-3 px-3')}
      ${thSort('cursos_rev', 'requiere_revision', 'Estado', 'renderCursosRevisionView', 'py-3 pl-3 pr-5 text-right whitespace-nowrap')}
    </tr>`;
  }

  const q = (document.getElementById('cursosRevSearch')?.value || '').trim().toLowerCase();
  const cicloFilter = document.getElementById('cursosRevCicloSelect')?.value || '';
  const areaFilter = document.getElementById('cursosRevAreaSelect')?.value || '';
  const mode = st.cursosRev.filter || 'all';

  const filtered = rows.filter((r) => {
    const isRev = r.requiere_revision !== false;
    if (mode === 'active' && !isRev) return false;
    if (mode === 'exempt' && isRev) return false;
    if (cicloFilter && r.ciclo !== cicloFilter) return false;
    if (areaFilter && r.area_academica !== areaFilter) return false;
    if (q) {
      const hay = `${r.codigo_curso} ${r.nombre_curso} ${r.ciclo || ''} ${r.seccion} ${r.docente_nombre} ${r.area_academica || ''} ${r.motivo_no_revision || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const ROMAN_ORDER = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
  const s = st.sort.cursos_rev || { key: 'codigo_curso', dir: 'asc' };
  const sorted = [...filtered].sort((a, b) => {
    const valFor = (row) => {
      if (s.key === 'requiere_revision') return row.requiere_revision !== false ? 1 : 0;
      if (s.key === 'ciclo') return ROMAN_ORDER[String(row.ciclo || '').trim().toUpperCase()] || 99;
      return row[s.key];
    };
    return compareValues(valFor(a), valFor(b), s.dir) || compareValues(a.codigo_curso, b.codigo_curso, 'asc') || compareValues(a.seccion, b.seccion, 'asc');
  });

  if (countEl) countEl.textContent = `${sorted.length} de ${totalSec} secciones`;

  if (!sorted.length) {
    bodyEl.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-xs text-slate-500">No hay cursos que coincidan con los filtros seleccionados.</td></tr>';
    return;
  }

  const safeSem = esc(st.cursosRev.semestre).replace(/'/g, "\\'");

  bodyEl.innerHTML = sorted
    .map((r) => {
      const isRev = r.requiere_revision !== false;
      const safeId = esc(r.id_unico).replace(/'/g, "\\'");
      const safeNom = esc(r.nombre_curso).replace(/'/g, "\\'");
      const safeMot = esc(r.motivo_no_revision || '').replace(/'/g, "\\'");

      const toggleBtnHtml = isRev
        ? `<button type="button" onclick="toggleCourseRevision({semestre:'${safeSem}',idUnico:'${safeId}',requiereRevision:false})" title="Clic para cambiar a No corresponde" class="group inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border border-emerald-200 hover:border-rose-300 text-[11px] font-semibold transition-all cursor-pointer">
            <span class="relative inline-flex h-4 w-7 items-center rounded-full bg-emerald-500 group-hover:bg-rose-400 transition-colors shrink-0">
              <span class="inline-block h-3 w-3 translate-x-3.5 rounded-full bg-white shadow-xs transition-transform"></span>
            </span>
            <span>Corresponde</span>
          </button>`
        : `<button type="button" onclick="toggleCourseRevision({semestre:'${safeSem}',idUnico:'${safeId}',requiereRevision:true})" title="Clic para habilitar revisión (Corresponde)" class="group inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-rose-50 hover:bg-emerald-50 text-rose-700 hover:text-emerald-700 border border-rose-200 hover:border-emerald-300 text-[11px] font-semibold transition-all cursor-pointer">
            <span class="relative inline-flex h-4 w-7 items-center rounded-full bg-rose-400 group-hover:bg-emerald-500 transition-colors shrink-0">
              <span class="inline-block h-3 w-3 translate-x-0.5 rounded-full bg-white shadow-xs transition-transform"></span>
            </span>
            <span>No corresponde</span>
          </button>`;

      return `
        <tr class="${isRev ? 'hover:bg-slate-50/80' : 'bg-rose-50/25 hover:bg-rose-50/45'} transition-colors">
          <td class="py-3 pl-5 pr-3 whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 font-bold tabular-nums">${esc(r.codigo_curso)}</span>
          </td>
          <td class="py-3 px-3 min-w-[220px]">
            <div class="font-semibold ${isRev ? 'text-slate-800' : 'text-slate-600'} leading-snug">${esc(r.nombre_curso)}</div>
            <div class="text-[11px] text-slate-400 mt-0.5">${esc(r.area_academica || 'EPIS')} · ${r.horas || 0}h · ${r.creditos || 0} cr.</div>
            ${!isRev && r.motivo_no_revision ? `<div class="mt-1 text-[11px] text-rose-700 truncate max-w-[300px]" title="${esc(r.motivo_no_revision)}">💬 ${esc(r.motivo_no_revision)}</div>` : ''}
          </td>
          <td class="py-3 px-3 text-center whitespace-nowrap">
            <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">${esc(r.ciclo || '-')}</span>
          </td>
          <td class="py-3 px-3 text-center whitespace-nowrap">
            <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold">${esc(r.seccion)}</span>
          </td>
          <td class="py-3 px-3 min-w-[230px]">
            <div class="flex items-center gap-2.5">
              ${avatarHtml(r.docente_nombre)}
              <span class="font-medium text-slate-700 leading-snug">${esc(r.docente_nombre)}</span>
            </div>
          </td>
          <td class="py-3 pl-3 pr-5 text-right whitespace-nowrap">
            <div class="inline-flex items-center justify-end gap-1.5">
              ${
                !isRev
                  ? `<button type="button" onclick="editCourseNoRevisionMsg('${safeSem}','${safeId}','','${safeNom} (Sec. ${esc(r.seccion)})','${safeMot}')" title="Editar aviso que verá el docente" class="px-2.5 py-1 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700">💬 Aviso</button>`
                  : ''
              }
              ${toggleBtnHtml}
              <button type="button" onclick="deleteCargaAssignment('${esc(r.id)}', 'cursos_revision')" title="Eliminar curso del semestre (verifica registros y Drive)" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer" aria-label="Eliminar curso">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m-9 0h12"/></svg>
              </button>
            </div>
          </td>
        </tr>`;
    })
    .join('');
};

window.toggleCourseRevision = async ({ semestre, idUnico = '', codigoCurso = '', requiereRevision = true, motivoNoRevision = null }) => {
  setTopLoading(true);
  try {
    const res = await fetch('/api/admin/carga/revision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre, idUnico, codigoCurso, requiereRevision, motivoNoRevision })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo actualizar el estado de revisión.');

    const updatedMap = new Map((json.rows || []).map((r) => [r.id_unico, r]));
    st.cursosRev.rows = st.cursosRev.rows.map((r) => (updatedMap.has(r.id_unico) ? { ...r, ...updatedMap.get(r.id_unico) } : r));
    if (st.cargaData?.carga) {
      st.cargaData.carga = st.cargaData.carga.map((r) => (updatedMap.has(r.id_unico) ? { ...r, ...updatedMap.get(r.id_unico) } : r));
    }

    const navRev = document.getElementById('navCursosRevBadge');
    if (navRev) {
      const enRev = st.cursosRev.rows.filter((x) => x.requiere_revision !== false).length;
      navRev.textContent = enRev === st.cursosRev.rows.length ? String(enRev) : `${enRev}/${st.cursosRev.rows.length}`;
    }

    renderCursosRevisionView();
    if (semesterSel.value === semestre) {
      st.auditRowsLoadedSem = null;
      loadAllData();
    }
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al actualizar', text: err.message });
  } finally {
    setTopLoading(false);
  }
};

window.editCourseNoRevisionMsg = async (semestre, idUnico, codigoCurso, title, currentMsg = '') => {
  const { isConfirmed, value } = await Swal.fire({
    title: 'Aviso para el docente',
    html: `<div class="text-xs text-slate-600 mb-2 text-left">Mensaje que verá el docente al intentar abrir <strong>${esc(title)}</strong> en <strong>${esc(semestre)}</strong>:</div>`,
    input: 'textarea',
    inputValue: currentMsg || 'Este curso no corresponde a revisión de portafolio en este semestre según Dirección Académica EPIS.',
    inputPlaceholder: 'Escribe el motivo o indicación para el docente...',
    showCancelButton: true,
    confirmButtonText: 'Guardar mensaje',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#1D4ED8'
  });
  if (!isConfirmed) return;
  await window.toggleCourseRevision({
    semestre,
    idUnico,
    codigoCurso,
    requiereRevision: false,
    motivoNoRevision: String(value || '').trim()
  });
};

window.syncSingleCourseDrive = async (idUnico) => {
  const btn = document.getElementById('btnSyncSingleCourseDrive');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '⏳ Leyendo Drive...';
  }
  setTopLoading(true);
  try {
    const sem = semesterSel.value || st.defaultSemestre || '2026-2';
    const res = await fetch('/api/admin/sync-drive-counts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre: sem, idUnico })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')
          ? 'Publica la nueva versión de Código_Supabase_Full.gs en Apps Script para activar la sincronización en tiempo real.'
          : (json?.message || 'No se pudo sincronizar con Google Drive.')
      );
    }
    const r = (json.results || [])[0];
    if (!r || r.skipped) {
      Swal.fire({ icon: 'info', title: 'Sin carpetas vinculadas', text: r?.reason || 'Este curso aún no tiene URLs de carpetas en Google Drive.' });
      return;
    }

    const row = st.auditRows.find((x) => x.id_unico === idUnico);
    if (row) {
      if (r.carpetas) row.carpetas = r.carpetas;
      if (r.last_drive_sync_at) row.last_drive_sync_at = r.last_drive_sync_at;
      if (r.drive_course_folder_url && !row.drive_course_folder_url) row.drive_course_folder_url = r.drive_course_folder_url;
    }
    renderUnifiedAudit();
    renderSilabosView();
    window.openEvidenceDrawer(idUnico, st.activeEvidenceCell?.key || null, st.activeEvidenceCell?.cat || null);

    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `Drive actualizado: ${r.totalFiles} archivo(s) en ${r.foldersWithFiles} carpeta(s)`,
      timer: 2800,
      showConfirmButton: false
    });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al sincronizar', text: err.message });
  } finally {
    setTopLoading(false);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml || '🔄 Sincronizar Drive';
    }
  }
};

window.openSyncDriveSemesterModal = async () => {
  const sem = semesterSel.value || st.defaultSemestre || '2026-2';
  if (!st.auditRows.length || st.auditRowsLoadedSem !== sem) {
    await loadDetailedAuditData();
  }

  const syncable = (st.auditRows || []).filter((r) => {
    const c = r.carpetas || {};
    return Object.keys(c).some((k) => {
      const u = String(c[k]?.url || '');
      return u.includes('drive.google.com') && !u.includes('SIM_');
    });
  });

  if (!syncable.length) {
    Swal.fire({
      icon: 'info',
      title: 'Sin carpetas de Drive vinculadas',
      text: `No se encontraron cursos con URLs de Google Drive registradas en el semestre ${sem}.`
    });
    return;
  }

  const conf = await Swal.fire({
    icon: 'info',
    title: `Sincronizar Google Drive (${sem})`,
    width: 560,
    html: `<div class="space-y-3 text-xs text-slate-600 text-left">
      <div class="rounded-xl bg-blue-50/80 border border-blue-200 p-3 space-y-1.5 text-blue-950">
        <div class="font-bold text-blue-900">¿Por qué sirve esta sincronización?</div>
        <p class="leading-relaxed">La tabla muestra normalmente la <strong>última foto guardada en el sistema</strong> cuando el docente actualizó desde el portal. Si un docente subió, renombró o borró archivos <strong>entrando directo a su URL de Google Drive de forma externa</strong> (o en semestres importados como 2025-2), aquí se actualiza todo con la versión real de Drive en este instante.</p>
      </div>
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="font-semibold text-slate-700">Cursos a escanear en ${esc(sem)}:</span>
          <span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-bold tabular-nums">${syncable.length} de ${st.auditRows.length}</span>
        </div>
        <ul class="space-y-1 text-[11px] text-slate-600 pt-1">
          <li>✅ <strong>Solo lectura en Google Drive:</strong> no crea, borra ni modifica ningún archivo ni carpeta.</li>
          <li>✅ <strong>Conserva datos del docente:</strong> respeta marcas <em>No Aplica</em>, firma y estado del informe.</li>
          <li>⏱️ Se procesa en lotes de 2 cursos con progreso en vivo (puedes detenerlo en cualquier momento).</li>
        </ul>
      </div>
    </div>`,
    showCancelButton: true,
    confirmButtonText: `🔄 Sincronizar ${syncable.length} curso(s) ahora`,
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#0F766E'
  });

  if (!conf.isConfirmed) return;

  let stopRequested = false;
  let processed = 0;
  let updatedCount = 0;
  let totalFilesFound = 0;
  let errorCount = 0;
  const BATCH_SIZE = 2;

  Swal.fire({
    title: `Leyendo Google Drive (${sem})...`,
    width: 500,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    showCancelButton: true,
    cancelButtonText: 'Detener después de este lote',
    cancelButtonColor: '#64748B',
    html: `<div class="space-y-3 text-xs text-slate-600">
      <div id="syncDriveStatusText" class="font-semibold text-slate-800">Iniciando escaneo en tiempo real...</div>
      <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
        <div id="syncDriveProgressBar" class="h-full bg-gradient-to-r from-teal-500 to-blue-600 rounded-full transition-all duration-300" style="width:2%"></div>
      </div>
      <div id="syncDriveMeta" class="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
        <span>0 / ${syncable.length} cursos</span>
        <span>0 archivos detectados</span>
      </div>
    </div>`,
    didOpen: () => {
      const cancelBtn = Swal.getCancelButton();
      if (cancelBtn) {
        cancelBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          stopRequested = true;
          cancelBtn.disabled = true;
          cancelBtn.textContent = 'Deteniendo...';
        });
      }
    }
  });

  // Instantánea previa de cada curso antes de sincronizar para calcular el contraste exacto (antes vs. después)
  const prevById = {};
  syncable.forEach((row) => {
    const c = row.carpetas || {};
    let pf = 0;
    let pFolders = 0;
    Object.values(c).forEach((entry) => {
      const cnt = Number(entry?.count || 0);
      if (cnt > 0) {
        pf += cnt;
        pFolders++;
      }
    });
    prevById[row.id_unico] = {
      codigo: row.codigo || '',
      curso: row.curso || '',
      seccion: row.seccion || '',
      docente: row.docente || '',
      prevFiles: pf,
      prevFolders: pFolders
    };
  });

  let prevTotalFiles = 0;
  let totalChangedCourses = 0;
  const changedCourses = [];
  const courseSnapshots = {};

  setTopLoading(true);
  try {
    for (let i = 0; i < syncable.length; i += BATCH_SIZE) {
      if (stopRequested) break;
      const batch = syncable.slice(i, i + BATCH_SIZE);
      const batchLabel = batch.map((x) => `${x.codigo} (${x.seccion})`).join(' · ');
      const statusEl = document.getElementById('syncDriveStatusText');
      if (statusEl) statusEl.textContent = `Escaneando ${batchLabel}...`;

      const res = await fetch('/api/admin/sync-drive-counts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ semestre: sem, isBatch: true, idUnicos: batch.map((x) => x.id_unico) })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')) {
          throw new Error('Publica la nueva versión de Código_Supabase_Full.gs en Apps Script para activar la sincronización en tiempo real.');
        }
        errorCount += batch.length;
      } else {
        (json.results || []).forEach((r) => {
          if (r.updated) {
            updatedCount++;
            const snap = prevById[r.idUnico] || { codigo: r.codigo || '', curso: r.curso || '', seccion: r.seccion || '', docente: r.docente || '', prevFiles: 0, prevFolders: 0 };
            const pFiles = typeof r.prevFiles === 'number' ? r.prevFiles : snap.prevFiles;
            const nFiles = Number(r.totalFiles || 0);
            const pFold = typeof r.prevFoldersWithFiles === 'number' ? r.prevFoldersWithFiles : snap.prevFolders;
            const nFold = Number(r.foldersWithFiles || 0);
            const dFiles = nFiles - pFiles;
            const dFold = nFold - pFold;

            prevTotalFiles += pFiles;
            totalFilesFound += nFiles;
            courseSnapshots[r.idUnico] = {
              f: nFiles,
              k: nFold,
              c: r.codigo || snap.codigo,
              n: r.curso || snap.curso,
              s: r.seccion || snap.seccion,
              d: r.docente || snap.docente
            };

            const hasChange = dFiles !== 0 || dFold !== 0 || (Array.isArray(r.folderChanges) && r.folderChanges.length > 0);
            if (hasChange) {
              totalChangedCourses++;
              changedCourses.push({
                id_unico: r.idUnico,
                codigo: r.codigo || snap.codigo,
                curso: r.curso || snap.curso,
                seccion: r.seccion || snap.seccion,
                docente: r.docente || snap.docente,
                prevFiles: pFiles,
                newFiles: nFiles,
                deltaFiles: dFiles,
                prevFolders: pFold,
                newFolders: nFold,
                folderChanges: Array.isArray(r.folderChanges) ? r.folderChanges.slice(0, 12) : []
              });
            }
          } else {
            errorCount++;
          }
        });
      }

      processed += batch.length;
      const pct = Math.min(100, Math.round((processed / syncable.length) * 100));
      const barEl = document.getElementById('syncDriveProgressBar');
      const metaEl = document.getElementById('syncDriveMeta');
      if (barEl) barEl.style.width = `${pct}%`;
      if (metaEl) {
        const diffSoFar = totalFilesFound - prevTotalFiles;
        const diffLabel = diffSoFar > 0 ? ` (+${diffSoFar})` : diffSoFar < 0 ? ` (${diffSoFar})` : '';
        metaEl.innerHTML = `<span>${processed} / ${syncable.length} cursos (${pct}%)</span><span>${totalFilesFound} archivo(s)${diffLabel}</span>`;
      }
    }

    changedCourses.sort((a, b) => Math.abs(b.deltaFiles) - Math.abs(a.deltaFiles) || compareValues(a.codigo, b.codigo, 'asc'));
    const totalDeltaFiles = totalFilesFound - prevTotalFiles;

    if (updatedCount > 0) {
      const deltaTxt = totalDeltaFiles > 0 ? ` (+${totalDeltaFiles} nuevos)` : totalDeltaFiles < 0 ? ` (${totalDeltaFiles})` : ' (sin cambios)';
      try {
        await fetch('/api/admin/sync-drive-counts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semestre: sem,
            logOnly: true,
            summaryText: `Sincronizó Drive (${sem}): ${prevTotalFiles} → ${totalFilesFound} archivo(s)${deltaTxt} · ${totalChangedCourses} curso(s) con cambios`,
            detalle: {
              updatedCount,
              prevTotalFiles,
              totalFilesFound,
              deltaFiles: totalDeltaFiles,
              changedCount: totalChangedCourses,
              changedCourses: changedCourses.slice(0, 60),
              courseSnapshots,
              errorCount,
              stoppedEarly: stopRequested
            }
          })
        });
      } catch {}
    }

    st.auditRowsLoadedSem = null;
    await loadDetailedAuditData();

    const deltaBadge =
      totalDeltaFiles > 0
        ? `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">+${totalDeltaFiles} archivo(s)</span>`
        : totalDeltaFiles < 0
        ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">${totalDeltaFiles} archivo(s)</span>`
        : `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-semibold">Sin cambios (0)</span>`;

    const uniqueChangedTeachers = [...new Set(changedCourses.map((c) => c.docente).filter(Boolean))];
    const teachersPreviewHtml = uniqueChangedTeachers.length
      ? `<div class="rounded-xl bg-white border border-slate-200/80 p-2.5 text-left space-y-1 max-h-36 overflow-y-auto">
          <div class="text-[10px] font-semibold text-slate-400 uppercase">Docentes con cambios (${uniqueChangedTeachers.length})</div>
          ${uniqueChangedTeachers
            .slice(0, 8)
            .map((tName) => {
              const tCourses = changedCourses.filter((c) => c.docente === tName);
              const tDelta = tCourses.reduce((acc, x) => acc + Number(x.deltaFiles || 0), 0);
              const tBadge =
                tDelta > 0
                  ? `<span class="text-emerald-700 font-bold">+${tDelta}</span>`
                  : tDelta < 0
                  ? `<span class="text-rose-600 font-bold">${tDelta}</span>`
                  : `<span class="text-slate-500 font-semibold">±0</span>`;
              return `<div class="flex items-center justify-between gap-2 text-[11px]">
                <span class="font-medium text-slate-700 truncate">${esc(tName)} <span class="text-slate-400">(${tCourses.length} curso${tCourses.length > 1 ? 's' : ''})</span></span>
                <span class="tabular-nums shrink-0">${tBadge}</span>
              </div>`;
            })
            .join('')}
          ${uniqueChangedTeachers.length > 8 ? `<div class="text-[10px] text-slate-400">y ${uniqueChangedTeachers.length - 8} docente(s) más...</div>` : ''}
        </div>`
      : '';

    const doneRes = await Swal.fire({
      icon: errorCount && !updatedCount ? 'error' : 'success',
      title: stopRequested ? 'Sincronización detenida' : 'Sincronización completada',
      width: 520,
      html: `<div class="text-xs text-slate-600 space-y-2.5">
        <div><strong>${updatedCount}</strong> de <strong>${syncable.length}</strong> curso(s) escaneados en tiempo real (${esc(sem)}).</div>
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
          <div class="text-left">
            <div class="text-[10px] font-semibold text-slate-400 uppercase">Contraste de archivos</div>
            <div class="text-sm font-bold text-slate-800 tabular-nums mt-0.5">${prevTotalFiles.toLocaleString('es-PE')} → ${totalFilesFound.toLocaleString('es-PE')}</div>
          </div>
          ${deltaBadge}
        </div>
        <div class="text-[11px] text-slate-500">Modificaciones detectadas: <strong class="text-slate-800">${uniqueChangedTeachers.length} docente(s) · ${totalChangedCourses} curso(s)</strong></div>
        ${teachersPreviewHtml}
        ${errorCount ? `<div class="text-amber-700">${errorCount} curso(s) omitidos o con error de acceso en Drive.</div>` : ''}
      </div>`,
      showCancelButton: true,
      confirmButtonText: 'Ver historial y cambios',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#0F766E'
    });
    if (doneRes.isConfirmed) {
      openSyncDriveHistoryDrawer(sem);
    }
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'No se pudo completar', text: err.message });
  } finally {
    setTopLoading(false);
  }
};

// ---- HISTORIAL DE SINCRONIZACIONES DE DRIVE (CON CONTRASTE) ----
let syncHistoryState = { items: [], driveEvents: [], activeSem: 'ALL', expandedIds: {} };

function friendlyFolderLabel(key) {
  const found = (st.auditCatalog || []).find((c) => c.key === key);
  if (found) {
    const title = found.etiqueta || found.label || found.nombre || key;
    return found.categoria ? `${found.categoria} · ${title}` : title;
  }
  return String(key || '').replace(/^url_/, '').replace(/_/g, ' ');
}

function resolveCourseMetaById(idUnico) {
  const r = (st.auditRows || []).find((x) => x.id_unico === idUnico);
  if (r) return { codigo: r.codigo || '', curso: r.curso || '', seccion: r.seccion || '', docente: r.docente || '' };
  const parts = String(idUnico || '').split('-');
  if (parts.length >= 5) {
    return { codigo: `${parts[2]}-${parts[3]}`, curso: '', seccion: parts[4], docente: '' };
  }
  return { codigo: idUnico || '', curso: '', seccion: '', docente: '' };
}

function buildWindowChangesForSync(item, prevLote, driveEvents) {
  const d = item.detalle && typeof item.detalle === 'object' ? item.detalle : {};
  const isLote = item.accion === 'sync_drive_lote';
  const courseMap = {};

  const ensureCourse = (idUnico, meta = {}) => {
    if (!courseMap[idUnico]) {
      const fb = resolveCourseMetaById(idUnico);
      courseMap[idUnico] = {
        id_unico: idUnico,
        codigo: meta.codigo || fb.codigo || idUnico,
        curso: meta.curso || fb.curso || '',
        seccion: meta.seccion || fb.seccion || '',
        docente: meta.docente || fb.docente || 'Docente no especificado',
        prevFiles: null,
        newFiles: null,
        deltaFiles: 0,
        finalized: false,
        externalDelta: 0,
        portalAdded: 0,
        portalDeleted: 0,
        folderMap: {}
      };
    } else {
      if (meta.codigo && !courseMap[idUnico].codigo) courseMap[idUnico].codigo = meta.codigo;
      if (meta.curso && !courseMap[idUnico].curso) courseMap[idUnico].curso = meta.curso;
      if (meta.seccion && !courseMap[idUnico].seccion) courseMap[idUnico].seccion = meta.seccion;
      if (meta.docente && courseMap[idUnico].docente === 'Docente no especificado') courseMap[idUnico].docente = meta.docente;
    }
    return courseMap[idUnico];
  };

  const ensureFolder = (entry, folderKey) => {
    const fk = folderKey || 'general';
    if (!entry.folderMap[fk]) {
      entry.folderMap[fk] = { key: fk, prevCount: null, newCount: null, delta: 0, addedNames: [], removedNames: [] };
    }
    return entry.folderMap[fk];
  };

  // 1) Contraste entre courseSnapshots de esta sincronización vs. la sincronización anterior del mismo semestre
  const curSnap = d.courseSnapshots && typeof d.courseSnapshots === 'object' ? d.courseSnapshots : null;
  const prevSnap = prevLote?.detalle?.courseSnapshots && typeof prevLote.detalle.courseSnapshots === 'object' ? prevLote.detalle.courseSnapshots : null;
  if (isLote && curSnap && prevSnap) {
    const allIds = new Set([...Object.keys(curSnap), ...Object.keys(prevSnap)]);
    allIds.forEach((idUnico) => {
      const cur = curSnap[idUnico];
      const prv = prevSnap[idUnico];
      const pf = Number(prv?.f || 0);
      const nf = Number(cur?.f || 0);
      if (pf !== nf) {
        const entry = ensureCourse(idUnico, {
          codigo: cur?.c || prv?.c,
          curso: cur?.n || prv?.n,
          seccion: cur?.s || prv?.s,
          docente: cur?.d || prv?.d
        });
        entry.prevFiles = pf;
        entry.newFiles = nf;
        entry.deltaFiles = nf - pf;
      }
    });
  }

  // 2) Cambios externos detectados al escanear Drive en esa sincronización (incluye carpetas y nombres)
  (Array.isArray(d.changedCourses) ? d.changedCourses : []).forEach((c) => {
    const entry = ensureCourse(c.id_unico, {
      codigo: c.codigo,
      curso: c.curso,
      seccion: c.seccion,
      docente: c.docente
    });
    if (entry.prevFiles === null && typeof c.prevFiles === 'number') entry.prevFiles = c.prevFiles;
    if (entry.newFiles === null && typeof c.newFiles === 'number') entry.newFiles = c.newFiles;
    entry.externalDelta += Number(c.deltaFiles || 0);
    if (entry.deltaFiles === 0) entry.deltaFiles = Number(c.deltaFiles || 0);
    (c.folderChanges || []).forEach((fc) => {
      const f = ensureFolder(entry, fc.key);
      f.prevCount = fc.prevCount;
      f.newCount = fc.newCount;
      f.delta = Number(fc.delta || 0);
      (fc.addedNames || []).forEach((nm) => { if (nm && !f.addedNames.includes(nm)) f.addedNames.push(nm); });
      (fc.removedNames || []).forEach((nm) => { if (nm && !f.removedNames.includes(nm)) f.removedNames.push(nm); });
    });
  });

  // 3) Actividad registrada en el portal dentro de la ventana (sync anterior -> esta sync]
  if (isLote && prevLote && Array.isArray(driveEvents) && driveEvents.length) {
    const fromMs = new Date(prevLote.created_at).getTime();
    const toMs = new Date(item.created_at).getTime() + 2000;
    const sem = item.semestre || '';
    driveEvents.forEach((ev) => {
      if (sem && ev.semestre && ev.semestre !== sem) return;
      const ms = new Date(ev.created_at).getTime();
      if (ms <= fromMs || ms > toMs) return;
      const idUnico = ev.entidad_id || '';
      if (!idUnico) return;
      const evDet = ev.detalle && typeof ev.detalle === 'object' ? ev.detalle : {};
      const entry = ensureCourse(idUnico, { docente: ev.actor_nombre });
      if (ev.accion === 'finalize') {
        entry.finalized = true;
      } else if (ev.accion === 'upload_file') {
        entry.portalAdded++;
        const f = ensureFolder(entry, evDet.folderKey);
        f.delta += 1;
        if (evDet.fileName && !f.addedNames.includes(evDet.fileName)) f.addedNames.push(evDet.fileName);
      } else if (ev.accion === 'delete_file') {
        entry.portalDeleted++;
        const f = ensureFolder(entry, evDet.folderKey);
        f.delta -= 1;
        if (evDet.fileName && !f.removedNames.includes(evDet.fileName)) f.removedNames.push(evDet.fileName);
      }
    });
  }

  // Consolidar en lista ordenada y agrupar por Docente
  const courses = Object.values(courseMap).map((entry) => {
    const portalNet = entry.portalAdded - entry.portalDeleted;
    const effectiveDelta = entry.prevFiles !== null && entry.newFiles !== null ? entry.newFiles - entry.prevFiles : (entry.deltaFiles || portalNet);
    const folderChanges = Object.values(entry.folderMap);
    return { ...entry, deltaFiles: effectiveDelta, folderChanges };
  });

  const teacherGroups = [];
  const gMap = {};
  courses.forEach((c) => {
    const tName = c.docente || 'Docente no especificado';
    if (!gMap[tName]) {
      gMap[tName] = { docente: tName, courses: [], deltaFiles: 0, addedFiles: 0, deletedFiles: 0, finalizedCount: 0 };
      teacherGroups.push(gMap[tName]);
    }
    gMap[tName].courses.push(c);
    gMap[tName].deltaFiles += Number(c.deltaFiles || 0);
    gMap[tName].addedFiles += Number(c.portalAdded || (c.deltaFiles > 0 ? c.deltaFiles : 0));
    gMap[tName].deletedFiles += Number(c.portalDeleted || (c.deltaFiles < 0 ? Math.abs(c.deltaFiles) : 0));
    if (c.finalized) gMap[tName].finalizedCount++;
  });
  teacherGroups.sort((a, b) => Math.abs(b.deltaFiles) - Math.abs(a.deltaFiles) || b.finalizedCount - a.finalizedCount || compareValues(a.docente, b.docente, 'asc'));
  return { courses, teacherGroups };
}

window.openSyncDriveHistoryDrawer = async (initialSem = null) => {
  document.getElementById('drawerFilterRow').classList.add('hidden');
  document.getElementById('drawerTitle').textContent = 'Historial de Sincronizaciones Drive';
  document.getElementById('drawerSubtitle').textContent = 'Contraste entre sincronizaciones: quién subió, borró o finalizó evidencias';
  document.getElementById('drawerBody').innerHTML = `
    <div class="py-16 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
      <div class="w-8 h-8 rounded-full border-2 border-teal-200 border-t-teal-600 animate-spin"></div>
      <span>Cargando historial y cambios por docente...</span>
    </div>`;
  showAdminSlideDrawer();

  setTopLoading(true);
  try {
    let rawItems = [];
    let driveEvents = [];
    const res = await fetch('/api/admin/sync-history?limit=100');
    const json = await res.json();
    if (res.ok && json.success && Array.isArray(json.items)) {
      rawItems = json.items;
      driveEvents = Array.isArray(json.driveEvents) ? json.driveEvents : [];
    } else if (res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')) {
      // Fallback automático si Apps Script aún no tiene /api/admin/sync-history: carga los eventos Drive recientes
      const hRes = await fetch('/api/admin/history?categoria=drive&limit=400').then((r) => r.json());
      const allDrive = hRes?.events || [];
      rawItems = allDrive.filter((ev) => ev.accion === 'sync_drive_lote' || ev.accion === 'sync_drive_curso');
      driveEvents = allDrive.filter((ev) => ev.accion === 'upload_file' || ev.accion === 'delete_file' || ev.accion === 'finalize');
    } else {
      throw new Error(json?.message || 'No se pudo cargar el historial de sincronizaciones.');
    }

    // Limpiar entradas huérfanas antiguas de sync_drive_curso emitidas justo 1-6s antes de un sync_drive_lote del mismo semestre
    const loteTimes = rawItems
      .filter((x) => x.accion === 'sync_drive_lote')
      .map((x) => ({ sem: x.semestre || '', ms: new Date(x.created_at).getTime() }));
    const cleaned = rawItems.filter((item) => {
      if (item.accion !== 'sync_drive_curso') return true;
      const ms = new Date(item.created_at).getTime();
      return !loteTimes.some((lt) => lt.sem === (item.semestre || '') && Math.abs(lt.ms - ms) <= 6000);
    });

    // Vincular cada sincronización completa con la sincronización completa anterior del mismo semestre
    const bySemLotes = {};
    cleaned.forEach((it) => {
      if (it.accion === 'sync_drive_lote') {
        const s = it.semestre || 'Sin semestre';
        if (!bySemLotes[s]) bySemLotes[s] = [];
        bySemLotes[s].push(it);
      }
    });
    Object.values(bySemLotes).forEach((arr) => {
      for (let i = 0; i < arr.length; i++) {
        const cur = arr[i];
        const prev = arr[i + 1] || null;
        cur._prevLote = prev;
        const d = cur.detalle && typeof cur.detalle === 'object' ? cur.detalle : {};
        if (prev) {
          const pd = prev.detalle && typeof prev.detalle === 'object' ? prev.detalle : {};
          if (typeof pd.totalFilesFound === 'number' && typeof d.totalFilesFound === 'number') {
            cur._inferredPrevFiles = pd.totalFilesFound;
            cur._inferredDeltaFiles = d.totalFilesFound - pd.totalFilesFound;
            cur._inferredPrevAt = prev.created_at;
          }
        }
      }
    });

    // Asegurar nombres de cursos disponibles en st.auditRows si coincide el semestre activo
    const activeSemTarget = initialSem || semesterSel.value || 'ALL';
    syncHistoryState = {
      items: cleaned,
      driveEvents,
      activeSem: initialSem || 'ALL',
      expandedIds: cleaned[0] ? { [cleaned[0].id]: true } : {}
    };
    renderSyncDriveHistoryDrawer();
  } catch (err) {
    document.getElementById('drawerBody').innerHTML = `<div class="p-6 text-center text-xs text-rose-600">${esc(err.message)}</div>`;
  } finally {
    setTopLoading(false);
  }
};

window.setSyncHistorySemFilter = (sem) => {
  syncHistoryState.activeSem = sem || 'ALL';
  renderSyncDriveHistoryDrawer();
};

window.toggleSyncHistoryCard = (id) => {
  syncHistoryState.expandedIds[id] = !syncHistoryState.expandedIds[id];
  renderSyncDriveHistoryDrawer();
};

window.openCourseFromSyncHistory = async (idUnico, sem) => {
  if (sem && semesterSel.value !== sem) {
    semesterSel.value = sem;
    st.auditRowsLoadedSem = null;
  }
  if (!st.auditRows.length || st.auditRowsLoadedSem !== semesterSel.value) {
    await loadDetailedAuditData();
  }
  window.openEvidenceDrawer(idUnico, null, null);
};

function renderSyncDriveHistoryDrawer() {
  const { items, activeSem, expandedIds } = syncHistoryState;
  const semList = [...new Set(items.map((x) => x.semestre).filter(Boolean))].sort((a, b) => compareValues(a, b, 'desc'));
  const filtered = activeSem === 'ALL' ? items : items.filter((x) => x.semestre === activeSem);

  const loteCount = filtered.filter((x) => x.accion === 'sync_drive_lote').length;
  const singleCount = filtered.length - loteCount;
  const latest = filtered[0] || null;
  const latestDt = latest ? formatLimaDateTime(latest.created_at) : null;

  const topHtml = `
    <div class="space-y-3">
      <div class="grid grid-cols-3 gap-2.5">
        <div class="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5">
          <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Sincronizaciones</div>
          <div class="text-lg font-bold text-slate-800 tabular-nums mt-0.5">${filtered.length}</div>
        </div>
        <div class="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5">
          <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Completas / Curso</div>
          <div class="text-lg font-bold text-slate-800 tabular-nums mt-0.5">${loteCount} <span class="text-xs font-normal text-slate-400">/ ${singleCount}</span></div>
        </div>
        <div class="rounded-xl bg-gradient-to-br from-teal-50/60 to-blue-50/40 border border-teal-200/70 px-3.5 py-2.5">
          <div class="text-[10px] font-semibold text-teal-800/80 uppercase tracking-wide">Última lectura</div>
          <div class="text-xs font-bold text-teal-900 mt-1 leading-tight">${latestDt ? `${esc(latestDt.fecha)}<span class="block text-[10.5px] font-medium text-teal-700">${esc(latestDt.hora)}</span>` : '—'}</div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="inline-flex flex-wrap items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
          <button type="button" onclick="setSyncHistorySemFilter('ALL')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
            activeSem === 'ALL' ? 'bg-white text-teal-800 ring-1 ring-teal-200 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
          }">Todos (${items.length})</button>
          ${semList
            .map((s) => {
              const cnt = items.filter((x) => x.semestre === s).length;
              return `<button type="button" onclick="setSyncHistorySemFilter('${esc(s)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-all cursor-pointer ${
                activeSem === s ? 'bg-white text-teal-800 ring-1 ring-teal-200 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }">${esc(s)} <span class="text-slate-400 font-medium">${cnt}</span></button>`;
            })
            .join('')}
        </div>
        ${st.isAdmin ? `<button type="button" onclick="openSyncDriveSemesterModal()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-semibold transition-colors cursor-pointer">
          🔄 Nueva sync
        </button>` : ''}
      </div>
    </div>`;

  if (!filtered.length) {
    document.getElementById('drawerBody').innerHTML = `<div class="space-y-4">${topHtml}<div class="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-500">Aún no hay sincronizaciones registradas para este filtro.</div></div>`;
    return;
  }

  const cardsHtml = filtered
    .map((item) => {
      const d = item.detalle && typeof item.detalle === 'object' ? item.detalle : {};
      const dt = formatLimaDateTime(item.created_at);
      const isLote = item.accion === 'sync_drive_lote';
      const newFiles = typeof d.totalFilesFound === 'number' ? d.totalFilesFound : typeof d.totalFiles === 'number' ? d.totalFiles : null;
      const hasPrevLoteDiff = typeof item._inferredPrevFiles === 'number';
      const hasExactPrev = typeof d.prevTotalFiles === 'number';
      const prevFiles = hasPrevLoteDiff ? item._inferredPrevFiles : hasExactPrev ? d.prevTotalFiles : null;
      const deltaFiles = hasPrevLoteDiff ? item._inferredDeltaFiles : hasExactPrev ? Number(d.deltaFiles || 0) : null;
      const isOpen = Boolean(expandedIds[item.id]);

      const { courses: windowCourses, teacherGroups } = buildWindowChangesForSync(item, item._prevLote || null, syncHistoryState.driveEvents || []);
      const changedCount = windowCourses.length;
      const prevDt = item._prevLote ? formatLimaDateTime(item._prevLote.created_at) : null;

      let deltaChip = '';
      if (deltaFiles !== null) {
        if (deltaFiles > 0) {
          deltaChip = `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold tabular-nums">+${deltaFiles.toLocaleString('es-PE')} archivo(s)</span>`;
        } else if (deltaFiles < 0) {
          deltaChip = `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold tabular-nums">${deltaFiles.toLocaleString('es-PE')} archivo(s)</span>`;
        } else {
          deltaChip = `<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">Sin cambios (0)</span>`;
        }
      } else {
        deltaChip = `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 text-[10.5px] font-semibold">Lectura base</span>`;
      }

      const contrastRow =
        newFiles !== null
          ? `<div class="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div class="space-y-0.5">
                <div class="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">${
                  prevDt
                    ? `Cambios desde sync anterior (${esc(prevDt.fecha)} ${esc(prevDt.hora)})`
                    : hasExactPrev
                    ? 'Contraste exacto (antes → después)'
                    : 'Total detectado en Google Drive'
                }</div>
                <div class="text-sm font-bold text-slate-800 tabular-nums">
                  ${prevFiles !== null ? `${prevFiles.toLocaleString('es-PE')} <span class="text-slate-400 font-normal mx-1">→</span> ` : ''}${newFiles.toLocaleString('es-PE')} <span class="text-xs font-medium text-slate-500">archivos</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                ${deltaChip}
                ${typeof d.updatedCount === 'number' && isLote ? `<span class="px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 text-[10.5px] font-semibold tabular-nums">${d.updatedCount} cursos</span>` : ''}
              </div>
            </div>`
          : '';

      const changesDetailHtml = teacherGroups.length
        ? `<div class="pt-1">
            <button type="button" onclick="toggleSyncHistoryCard('${item.id}')" class="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-blue-50/50 hover:bg-blue-50 border border-blue-200/70 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer">
              <span>${isOpen ? '▾' : '▸'} Quién modificó: <strong class="text-blue-800">${teacherGroups.length} docente(s)</strong> · <strong class="text-slate-900">${changedCount} curso(s)</strong></span>
              <span class="text-[10px] text-blue-700 font-semibold">${isOpen ? 'Ocultar' : 'Ver detalle'}</span>
            </button>
            ${
              isOpen
                ? `<div class="mt-2 space-y-2">
                    ${teacherGroups
                      .map((tg) => {
                        const tdParts = [];
                        if (tg.deltaFiles > 0) tdParts.push(`<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10.5px] font-bold tabular-nums">+${tg.deltaFiles} arch.</span>`);
                        else if (tg.deltaFiles < 0) tdParts.push(`<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/80 text-[10.5px] font-bold tabular-nums">${tg.deltaFiles} arch.</span>`);
                        if (tg.finalizedCount > 0) tdParts.push(`<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-[10px] font-semibold">✓ Finalizó</span>`);

                        const tRows = tg.courses
                          .map((c) => {
                            const dc = Number(c.deltaFiles || 0);
                            const dcBadge =
                              dc > 0
                                ? `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold tabular-nums">+${dc}</span>`
                                : dc < 0
                                ? `<span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200/80 text-[10px] font-bold tabular-nums">${dc}</span>`
                                : c.finalized
                                ? `<span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200/80 text-[10px] font-semibold">Finalizó</span>`
                                : `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">±0</span>`;
                            const countCompare = c.prevFiles !== null && c.newFiles !== null
                              ? `<span class="text-[11px] text-slate-500 tabular-nums">${c.prevFiles} → <strong class="text-slate-800">${c.newFiles}</strong></span>`
                              : '';
                            const foldersHtml = (c.folderChanges || []).length
                              ? `<div class="mt-1.5 space-y-1 pl-2.5 border-l-2 border-teal-200/80">
                                  ${c.folderChanges
                                    .map((fc) => {
                                      const fDelta = Number(fc.delta || 0);
                                      const fSign = fDelta > 0 ? `+${fDelta}` : `${fDelta}`;
                                      const fRange = fc.prevCount !== null && fc.newCount !== null ? ` <span class="tabular-nums text-slate-400">${fc.prevCount} → ${fc.newCount}</span>` : '';
                                      const added = (fc.addedNames || []).map((nm) => `<div class="text-[10.5px] text-emerald-700 truncate" title="${esc(nm)}">+ ${esc(nm)}</div>`).join('');
                                      const removed = (fc.removedNames || []).map((nm) => `<div class="text-[10.5px] text-rose-600 truncate" title="${esc(nm)}">− ${esc(nm)}</div>`).join('');
                                      return `<div class="text-[10.5px]">
                                        <div class="text-slate-600 font-medium">${esc(friendlyFolderLabel(fc.key))}${fRange} <span class="${fDelta > 0 ? 'text-emerald-700' : 'text-rose-600'} font-semibold">(${fSign})</span></div>
                                        ${added}${removed}
                                      </div>`;
                                    })
                                    .join('')}
                                </div>`
                              : '';
                            return `<div class="px-3 py-2 hover:bg-slate-50/70 transition-colors">
                              <div class="flex items-start justify-between gap-2">
                                <div class="min-w-0">
                                  <div class="flex items-center gap-1.5 flex-wrap">
                                    <span class="text-[10.5px] font-bold text-blue-700 tabular-nums">${esc(c.codigo || c.id_unico)}</span>
                                    ${c.seccion ? `<span class="text-[10px] text-slate-400">Sec. ${esc(c.seccion)}</span>` : ''}
                                    <span class="text-[11.5px] font-medium text-slate-800 truncate">${esc(c.curso || '')}</span>
                                    ${c.finalized && dc !== 0 ? '<span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 text-[9.5px] font-semibold">✓ Finalizó</span>' : ''}
                                  </div>
                                </div>
                                <div class="flex items-center gap-1.5 shrink-0">
                                  ${countCompare}
                                  ${dcBadge}
                                  <button type="button" onclick="openCourseFromSyncHistory('${esc(c.id_unico)}','${esc(item.semestre || '')}')" class="text-[10.5px] font-semibold text-blue-600 hover:underline cursor-pointer ml-0.5">Ver →</button>
                                </div>
                              </div>
                              ${foldersHtml}
                            </div>`;
                          })
                          .join('');
                        return `<div class="rounded-xl border border-slate-200/80 bg-white overflow-hidden">
                          <div class="px-3 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2 min-w-0">
                              <div class="w-7 h-7 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 font-bold text-[10px] flex items-center justify-center shrink-0">${initials(tg.docente)}</div>
                              <div class="min-w-0">
                                <div class="text-[11.5px] font-semibold text-slate-800 truncate">${esc(tg.docente)}</div>
                                <div class="text-[10px] text-slate-400">${tg.courses.length} curso${tg.courses.length > 1 ? 's' : ''} con actividad</div>
                              </div>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">${tdParts.join('')}</div>
                          </div>
                          <div class="divide-y divide-slate-100">${tRows}</div>
                        </div>`;
                      })
                      .join('')}
                  </div>`
                : ''
            }
          </div>`
        : item._prevLote
        ? `<div class="text-[11px] text-slate-400 px-1">Sin movimientos registrados entre la sincronización anterior y esta.</div>`
        : `<div class="text-[10.5px] text-slate-400 px-1">Primera lectura registrada para ${esc(item.semestre || 'este semestre')} (punto de partida para futuros contrastes).</div>`;

      return `
        <article class="rounded-2xl border border-slate-200/85 bg-white p-3.5 space-y-2.5 shadow-2xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${item.semestre ? `<span class="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 text-[10.5px] font-bold tabular-nums">${esc(item.semestre)}</span>` : ''}
              <span class="px-2 py-0.5 rounded-lg ${isLote ? 'bg-teal-50 text-teal-800 border border-teal-200/80' : 'bg-slate-100 text-slate-700 border border-slate-200'} text-[10.5px] font-semibold">${isLote ? 'Semestre completo' : 'Curso individual · ' + esc(item.entidad_id || '')}</span>
              ${d.stoppedEarly ? '<span class="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">Detenida antes</span>' : ''}
            </div>
            <div class="text-[11px] text-slate-400 tabular-nums">${esc(dt.fecha)}${dt.hora ? ' · ' + esc(dt.hora) : ''}</div>
          </div>
          ${contrastRow}
          ${changesDetailHtml}
          <div class="flex items-center justify-between text-[10.5px] text-slate-400 pt-0.5">
            <span>Ejecutado por ${esc(item.actor_nombre || 'Administrador')}</span>
            ${d.errorCount ? `<span class="text-amber-600 font-medium">${d.errorCount} omitido(s)</span>` : ''}
          </div>
        </article>`;
    })
    .join('');

  document.getElementById('drawerBody').innerHTML = `<div class="space-y-4">${topHtml}<div class="space-y-3">${cardsHtml}</div></div>`;
}

// ---- REPORTE MULTI-SEMESTRE POR DOCENTE ----
let teacherReportState = { teacherName: '', details: null, semesters: [], activeSem: 'ALL' };

function buildTeacherSemestersReport(raw) {
  const courses = raw.courses || [];
  const entryMap = raw.existingEntryReports || {};
  const portMap = raw.existingPortfolioReports || {};
  const docMap = raw.existingDocPortfolioReports || {};
  const finalMap = raw.existingFinalReports || {};

  const bySem = {};
  courses.forEach((c) => {
    const sem = c.semestre || 'Sin semestre';
    if (!bySem[sem]) bySem[sem] = [];
    const id = c.id_unico;
    const isRev = c.requiere_revision !== false;

    const getCell = (rec, urlField = 'drive_file_url') => {
      if (!rec) return { status: 'Sin Registro', url: '' };
      const stVal = rec.estado_informe === 'Completado' ? 'Completado' : 'Pendiente';
      const u = String(rec[urlField] || '');
      return { status: stVal, url: u && !u.includes('SIM_') ? u : '' };
    };

    const docRec = docMap[id];
    const docCell = getCell(docRec, 'drive_course_folder_url');
    let driveFoldersDone = 0;
    if (docRec?.carpetas && typeof docRec.carpetas === 'object') {
      Object.values(docRec.carpetas).forEach((f) => {
        if (Number(f?.count || 0) > 0 || f?.na) driveFoldersDone++;
      });
    }
    docCell.foldersDone = driveFoldersDone;

    const mods = {
      entrada: getCell(entryMap[id]),
      u1: getCell(portMap[`${id}-I`]),
      u2: getCell(portMap[`${id}-II`]),
      u3: getCell(portMap[`${id}-III`]),
      drive: docCell,
      final: getCell(finalMap[id])
    };
    const modList = [mods.entrada, mods.u1, mods.u2, mods.u3, mods.drive, mods.final];
    const doneCount = modList.filter((m) => m.status === 'Completado').length;
    const pendCount = modList.filter((m) => m.status === 'Pendiente').length;
    const pct = Math.round((doneCount / 6) * 100);

    bySem[sem].push({
      id_unico: id,
      codigo: c.codigo_curso,
      curso: c.nombre_curso,
      seccion: c.seccion,
      ciclo: c.ciclo || '-',
      requiere_revision: isRev,
      mods,
      doneCount,
      pendCount,
      pct
    });
  });

  const semKeys = Object.keys(bySem).sort((a, b) => compareValues(a, b, 'desc'));
  return semKeys.map((sem) => {
    const list = bySem[sem];
    const revList = list.filter((x) => x.requiere_revision);
    const totalDeliverables = revList.length * 6;
    const doneDeliverables = revList.reduce((acc, x) => acc + x.doneCount, 0);
    const pct = totalDeliverables ? Math.round((doneDeliverables / totalDeliverables) * 100) : 0;
    const modTotals = {
      entrada: revList.filter((x) => x.mods.entrada.status === 'Completado').length,
      u1: revList.filter((x) => x.mods.u1.status === 'Completado').length,
      u2: revList.filter((x) => x.mods.u2.status === 'Completado').length,
      u3: revList.filter((x) => x.mods.u3.status === 'Completado').length,
      drive: revList.filter((x) => x.mods.drive.status === 'Completado').length,
      final: revList.filter((x) => x.mods.final.status === 'Completado').length
    };
    return {
      semestre: sem,
      courses: list,
      totalCourses: list.length,
      reviewableCourses: revList.length,
      totalDeliverables,
      doneDeliverables,
      pct,
      modTotals
    };
  });
}

window.openTeacherHistoryReport = async (teacherName) => {
  const cleanName = String(teacherName || '').trim();
  if (!cleanName) return;

  document.getElementById('drawerFilterRow').classList.add('hidden');
  document.getElementById('drawerTitle').textContent = cleanName;
  document.getElementById('drawerSubtitle').textContent = 'Reporte consolidado de cursos y cumplimiento por semestre';
  document.getElementById('drawerBody').innerHTML = `
    <div class="py-16 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
      <div class="w-8 h-8 rounded-full border-2 border-blue-200 border-t-blue-600 animate-spin"></div>
      <span>Cargando cursos y porcentajes por semestre...</span>
    </div>`;
  showAdminSlideDrawer();

  setTopLoading(true);
  try {
    let rawData = null;
    const res = await fetch(`/api/admin/teacher-report?teacher=${encodeURIComponent(cleanName)}`);
    const json = await res.json();
    if (res.ok && json.success && json.data) {
      rawData = json.data;
    } else if (res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')) {
      // Fallback automático si Apps Script aún no tiene /api/admin/teacher-report: consulta /api/workspace por cada semestre
      const semCodes = [...new Set(Array.from(semesterSel?.options || []).map((o) => o.value).filter(Boolean))];
      if (!semCodes.length) semCodes.push(st.defaultSemestre || '2026-2');
      const wsResponses = await Promise.all(
        semCodes.map((sem) =>
          fetch(`/api/workspace?semestre=${encodeURIComponent(sem)}&teacher=${encodeURIComponent(cleanName)}`)
            .then((r) => r.json())
            .catch(() => null)
        )
      );
      rawData = {
        details: st.users.find((u) => u.nombre_completo === cleanName) || { nombre_completo: cleanName },
        courses: [],
        existingEntryReports: {},
        existingPortfolioReports: {},
        existingDocPortfolioReports: {},
        existingFinalReports: {}
      };
      wsResponses.forEach((w) => {
        if (!w?.success || !w.data) return;
        if (w.data.details) rawData.details = w.data.details;
        rawData.courses.push(...(w.data.courses || []));
        Object.assign(rawData.existingEntryReports, w.data.existingEntryReports || {});
        Object.assign(rawData.existingPortfolioReports, w.data.existingPortfolioReports || {});
        Object.assign(rawData.existingDocPortfolioReports, w.data.existingDocPortfolioReports || {});
        Object.assign(rawData.existingFinalReports, w.data.existingFinalReports || {});
      });
    } else {
      throw new Error(json?.message || 'No se pudo cargar el reporte del docente.');
    }

    const semesters = buildTeacherSemestersReport(rawData);
    teacherReportState = {
      teacherName: cleanName,
      details: rawData.details || st.users.find((u) => u.nombre_completo === cleanName) || { nombre_completo: cleanName },
      semesters,
      activeSem: 'ALL'
    };
    renderTeacherHistoryReportDrawer();
  } catch (err) {
    document.getElementById('drawerBody').innerHTML = `<div class="p-6 text-center text-xs text-rose-600">${esc(err.message)}</div>`;
  } finally {
    setTopLoading(false);
  }
};

window.setTeacherReportSemFilter = (sem) => {
  teacherReportState.activeSem = sem || 'ALL';
  renderTeacherHistoryReportDrawer();
};

function renderTeacherHistoryReportDrawer() {
  const { teacherName, details, semesters, activeSem } = teacherReportState;
  const totalSems = semesters.length;
  const totalCoursesAll = semesters.reduce((a, s) => a + s.totalCourses, 0);
  const totalDelivAll = semesters.reduce((a, s) => a + s.totalDeliverables, 0);
  const doneDelivAll = semesters.reduce((a, s) => a + s.doneDeliverables, 0);
  const avgPctAll = totalDelivAll ? Math.round((doneDelivAll / totalDelivAll) * 100) : 0;

  document.getElementById('drawerSubtitle').textContent =
    `${details?.grado_titulo || 'Docente EPIS'}${details?.correo_institucional ? ' · ' + details.correo_institucional : ''}`;

  const badgeCellHtml = (m, label) => {
    if (m.status === 'Completado') {
      if (m.url) {
        return `<a href="${esc(m.url)}" target="_blank" rel="noopener" title="${esc(label)}: Completado (clic para abrir en Drive)" class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-600 font-semibold text-[11px] transition-colors">✓</a>`;
      }
      return `<span title="${esc(label)}: Completado" class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 font-semibold text-[11px]">✓</span>`;
    }
    if (m.status === 'Pendiente') {
      if (m.url) {
        return `<a href="${esc(m.url)}" target="_blank" rel="noopener" title="${esc(label)}: En progreso (clic para ver en Drive)" class="inline-flex items-center justify-center w-6 h-6 rounded-full hover:bg-amber-50 transition-colors"><span class="w-2 h-2 rounded-full bg-amber-400"></span></a>`;
      }
      return `<span title="${esc(label)}: En progreso" class="inline-flex items-center justify-center w-6 h-6"><span class="w-2 h-2 rounded-full bg-amber-400"></span></span>`;
    }
    return `<span title="${esc(label)}: Sin Registro" class="inline-flex items-center justify-center w-6 h-6 text-slate-300 text-xs">·</span>`;
  };

  const visibleSemesters = activeSem === 'ALL' ? semesters : semesters.filter((s) => s.semestre === activeSem);

  const headerHtml = `
    <div class="space-y-3">
      <div class="grid grid-cols-3 gap-2.5">
        <div class="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5">
          <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Semestres</div>
          <div class="text-lg font-bold text-slate-800 tabular-nums mt-0.5">${totalSems}</div>
        </div>
        <div class="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5">
          <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Secciones</div>
          <div class="text-lg font-bold text-slate-800 tabular-nums mt-0.5">${totalCoursesAll}</div>
        </div>
        <div class="rounded-xl bg-gradient-to-br from-blue-50/55 to-teal-50/40 border border-blue-200/60 px-3.5 py-2.5">
          <div class="text-[10px] font-semibold text-blue-700/80 uppercase tracking-wide">Avance Global</div>
          <div class="text-lg font-bold ${avgPctAll >= 80 ? 'text-emerald-700' : 'text-blue-700'} tabular-nums mt-0.5">${avgPctAll}% <span class="text-[11px] font-medium text-slate-400">(${doneDelivAll}/${totalDelivAll})</span></div>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2">
        ${
          semesters.length
            ? `<div class="inline-flex flex-wrap items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
                <button type="button" onclick="setTeacherReportSemFilter('ALL')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  activeSem === 'ALL' ? 'bg-white text-blue-700 ring-1 ring-blue-200/80 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }">Todos (${totalSems})</button>
                ${semesters
                  .map(
                    (s) => `<button type="button" onclick="setTeacherReportSemFilter('${esc(s.semestre)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-all cursor-pointer ${
                      activeSem === s.semestre ? 'bg-white text-blue-700 ring-1 ring-blue-200/80 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                    }">${esc(s.semestre)} <span class="${activeSem === s.semestre ? 'text-blue-500' : 'text-slate-400'} font-medium">${s.pct}%</span></button>`
                  )
                  .join('')}
              </div>`
            : '<div></div>'
        }
        <div class="inline-flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="exportTeacherHistoryExcel()" title="Descargar reporte del docente en Excel (.xlsx)" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/90 text-[11px] font-semibold transition-colors cursor-pointer">
            📊 Excel
          </button>
          <button type="button" onclick="printTeacherHistoryPdf()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-700 border border-blue-200/80 text-[11px] font-semibold transition-colors cursor-pointer">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9V2h12v7M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2M6 14h12v8H6z"/></svg>
            Informe PDF
          </button>
        </div>
      </div>
    </div>`;

  const legendHtml = semesters.length
    ? `<div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-slate-500">
        <span class="inline-flex items-center gap-1.5"><span class="w-4 h-4 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center font-semibold text-[10px]">✓</span> Completado (clic abre Drive)</span>
        <span class="inline-flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-amber-400 inline-block"></span> En progreso</span>
        <span class="inline-flex items-center gap-1.5"><span class="text-slate-300 font-bold">·</span> Sin registro</span>
      </div>`
    : '';

  const semCardsHtml = !visibleSemesters.length
    ? `<div class="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-500">Este docente no tiene cursos asignados en los semestres registrados.</div>`
    : visibleSemesters
        .map((s) => {
          const barCls = s.pct >= 100
            ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
            : 'bg-gradient-to-r from-blue-500 to-teal-500';
          const pctCls = s.pct >= 80 ? 'text-emerald-700' : s.pct > 0 ? 'text-blue-700' : 'text-slate-500';

          const courseRows = s.courses
            .map((c) => `
                <tr class="${c.requiere_revision ? 'hover:bg-blue-50/25' : 'bg-slate-50/60 text-slate-400'} transition-colors">
                  <td class="py-2.5 pl-4 pr-2">
                    <div class="flex items-center gap-1.5 text-[10.5px] text-slate-400 font-medium">
                      <span class="font-semibold text-blue-700/90 tabular-nums">${esc(c.codigo)}</span>
                      <span>·</span>
                      <span>Sec. ${esc(c.seccion)}</span>
                      ${!c.requiere_revision ? '<span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200/70 text-[9.5px] font-semibold">Exonerado</span>' : ''}
                    </div>
                    <div class="text-[12px] font-medium text-slate-800 leading-snug mt-0.5">${esc(c.curso)}</div>
                  </td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.entrada, 'Prueba de Entrada') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.u1, 'Portafolio Unidad I') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.u2, 'Portafolio Unidad II') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.u3, 'Portafolio Unidad III') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.drive, 'Evidencias Drive') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 px-1 text-center">${c.requiere_revision ? badgeCellHtml(c.mods.final, 'Informe Final') : '<span class="text-slate-300">·</span>'}</td>
                  <td class="py-2 pl-2 pr-4 text-right whitespace-nowrap tabular-nums">
                    ${
                      c.requiere_revision
                        ? `<span class="text-[11.5px] font-semibold ${c.pct >= 100 ? 'text-emerald-700' : c.pct > 0 ? 'text-blue-700' : 'text-slate-500'}">${c.pct}%</span>
                           <span class="text-[10.5px] text-slate-400 ml-0.5">${c.doneCount}/6</span>`
                        : '<span class="text-[10.5px] text-slate-400">No aplica</span>'
                    }
                  </td>
                </tr>`)
            .join('');

          return `
            <section class="rounded-2xl border border-slate-200/85 bg-white overflow-hidden shadow-2xs">
              <div class="px-4 py-3 bg-gradient-to-r from-blue-50/45 via-slate-50/50 to-teal-50/35 border-b border-slate-200/75 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <span class="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200/70 text-[11px] font-bold tabular-nums">Semestre ${esc(s.semestre)}</span>
                    <span class="text-[11px] text-slate-500 font-medium">${s.totalCourses} curso(s)</span>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="text-xs font-bold ${pctCls} tabular-nums">${s.pct}% <span class="text-[11px] font-normal text-slate-400">(${s.doneDeliverables}/${s.totalDeliverables})</span></span>
                    ${st.isAdmin ? `<a href="index.html?docente=${encodeURIComponent(teacherName)}&semestre=${encodeURIComponent(s.semestre)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 transition-colors">
                      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>
                      Ver como
                    </a>` : ''}
                  </div>
                </div>
                <div class="w-full h-2 rounded-full bg-blue-100/75 overflow-hidden">
                  <div class="h-full ${barCls} rounded-full transition-all duration-300" style="width:${s.pct}%"></div>
                </div>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class="bg-white border-b border-slate-100 text-[10px] font-semibold text-slate-400 uppercase tracking-wide">
                      <th class="py-2 pl-4 pr-2">Asignatura</th>
                      <th class="py-2 px-1 text-center" title="Prueba de Entrada">Entr.</th>
                      <th class="py-2 px-1 text-center" title="Portafolio Unidad I">U1</th>
                      <th class="py-2 px-1 text-center" title="Portafolio Unidad II">U2</th>
                      <th class="py-2 px-1 text-center" title="Portafolio Unidad III">U3</th>
                      <th class="py-2 px-1 text-center" title="Evidencias Drive">Drive</th>
                      <th class="py-2 px-1 text-center" title="Informe Final">Final</th>
                      <th class="py-2 pl-2 pr-4 text-right">Avance</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100/90">${courseRows}</tbody>
                </table>
              </div>
            </section>`;
        })
        .join('');

  document.getElementById('drawerBody').innerHTML = `<div class="space-y-4">${headerHtml}${legendHtml}${semCardsHtml}</div>`;
}

window.printTeacherHistoryPdf = () => {
  const { teacherName, details, semesters, activeSem } = teacherReportState;
  const visible = activeSem === 'ALL' ? semesters : semesters.filter((s) => s.semestre === activeSem);
  const nowStr = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short' });
  const sym = (m) => (m.status === 'Completado' ? '<span style="color:#047857;font-weight:700;">✓</span>' : m.status === 'Pendiente' ? '<span style="color:#b45309;font-weight:700;">Pend.</span>' : '<span style="color:#94a3b8;">—</span>');

  const sectionsHtml = visible
    .map(
      (s) => `
      <h2>Semestre ${esc(s.semestre)} — ${s.pct}% de cumplimiento (${s.doneDeliverables}/${s.totalDeliverables} entregables en ${s.totalCourses} curso(s))</h2>
      <table>
        <thead>
          <tr><th>Código</th><th>Asignatura</th><th>Sec.</th><th style="text-align:center;">Entrada</th><th style="text-align:center;">U1</th><th style="text-align:center;">U2</th><th style="text-align:center;">U3</th><th style="text-align:center;">Drive</th><th style="text-align:center;">Final</th><th style="text-align:right;">Avance</th></tr>
        </thead>
        <tbody>
          ${s.courses
            .map(
              (c) => `<tr>
                <td style="font-weight:700;">${esc(c.codigo)}</td>
                <td>${esc(c.curso)}${!c.requiere_revision ? ' <em>(Exonerado)</em>' : ''}</td>
                <td style="text-align:center;">${esc(c.seccion)}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.entrada) : '—'}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.u1) : '—'}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.u2) : '—'}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.u3) : '—'}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.drive) : '—'}</td>
                <td style="text-align:center;">${c.requiere_revision ? sym(c.mods.final) : '—'}</td>
                <td style="text-align:right;font-weight:700;">${c.requiere_revision ? `${c.pct}% (${c.doneCount}/6)` : 'No aplica'}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    )
    .join('');

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8" />
    <title>Informe Docente · ${esc(teacherName)}</title>
    <style>
      @page { size: A4 portrait; margin: 14mm; }
      body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; }
      .header { border-bottom: 2px solid #0f294d; padding-bottom: 10px; margin-bottom: 14px; }
      .inst { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #475569; font-weight: 700; }
      h1 { margin: 4px 0 2px; font-size: 17px; color: #0f294d; }
      h2 { font-size: 12px; color: #0f294d; margin: 16px 0 6px; padding-bottom: 4px; border-bottom: 1px solid #cbd5e1; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
      th, td { border: 1px solid #e2e8f0; padding: 5px 6px; font-size: 10px; }
      th { background: #f1f5f9; color: #334155; text-align: left; }
      .no-print { text-align: right; margin-bottom: 10px; }
      .no-print button { background: #1d4ed8; color: #fff; border: none; padding: 7px 14px; border-radius: 7px; font-weight: 600; cursor: pointer; }
      @media print { .no-print { display: none; } }
    </style></head><body>
    <div class="no-print"><button onclick="window.print()">Imprimir / Guardar PDF</button></div>
    <div class="header">
      <div class="inst">Universidad Privada de Tacna · FAING · Escuela Profesional de Ingeniería de Sistemas</div>
      <h1>Informe Individual de Cumplimiento Docente</h1>
      <div><strong>Docente:</strong> ${esc(teacherName)}${details?.correo_institucional ? ` · ${esc(details.correo_institucional)}` : ''} · <strong>Emitido:</strong> ${esc(nowStr)}</div>
    </div>
    ${sectionsHtml}
  </body></html>`;
  const w = window.open('', '_blank', 'width=980,height=780');
  if (!w) return Swal.fire({ icon: 'warning', title: 'Ventana bloqueada', text: 'Permite ventanas emergentes para generar el PDF.' });
  w.document.open();
  w.document.write(html);
  w.document.close();
};

// ---- MÓDULO: INFORMES GENERADOS Y REGENERACIÓN DESDE PLANTILLA ----
const GEN_REP_TYPE_META = {
  entryTest: { label: 'Prueba de Entrada', short: 'Entrada', badge: 'bg-blue-50 text-blue-700 border-blue-200/80' },
  portfolio_I: { label: 'Portafolio Unidad I', short: 'Port. U1', badge: 'bg-teal-50 text-teal-800 border-teal-200/80' },
  portfolio_II: { label: 'Portafolio Unidad II', short: 'Port. U2', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/80' },
  portfolio_III: { label: 'Portafolio Unidad III', short: 'Port. U3', badge: 'bg-sky-50 text-sky-700 border-sky-200/80' },
  finalReport: { label: 'Informe Final', short: 'Final', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' }
};

const DEFAULT_REPORT_DEST_FOLDERS = {
  entryTest: 'https://drive.google.com/drive/folders/1X0TpOw3vbSklMfqcO3uMSBppfa37YRUm',
  portfolio: 'https://drive.google.com/drive/folders/1BQme41sYmN40CexcAU6qCaM9HREqQEUx',
  finalReport: 'https://drive.google.com/drive/folders/1JNntsaIo9qGhClG0fzGvK5dEQH-xp0Od'
};

function getDestFolderForReportType(reportType) {
  const df = st.genReports.destinationFolders || {};
  if (reportType === 'entryTest') return df.entryTest || DEFAULT_REPORT_DEST_FOLDERS.entryTest;
  if (String(reportType || '').startsWith('portfolio_')) return df.portfolio || DEFAULT_REPORT_DEST_FOLDERS.portfolio;
  if (reportType === 'finalReport') return df.finalReport || DEFAULT_REPORT_DEST_FOLDERS.finalReport;
  return '';
}

const REGEN_LOCAL_KEY = 'epis_regenerated_reports_v1';

function loadLocalRegenMap() {
  try {
    return JSON.parse(localStorage.getItem(REGEN_LOCAL_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function markReportRegeneratedLocal(reportType, idUnico, isoTs) {
  try {
    const map = loadLocalRegenMap();
    map[`${reportType}::${idUnico}`] = isoTs || new Date().toISOString();
    localStorage.setItem(REGEN_LOCAL_KEY, JSON.stringify(map));
  } catch {}
}

function applyRegeneratedResultToState(rowObj, r0) {
  const nowRegen = r0.updated_at || new Date().toISOString();
  const prevUrl = String(rowObj?.drive_file_url || '');
  const nextUrl = String(r0.drive_file_url || '');
  if (rowObj) {
    if (prevUrl && nextUrl && prevUrl !== nextUrl) {
      rowObj.prev_drive_file_url = prevUrl;
    }
    rowObj.drive_file_url = nextUrl || rowObj.drive_file_url;
    rowObj.drive_file_id = r0.drive_file_id || rowObj.drive_file_id;
    rowObj.updated_at = nowRegen;
    rowObj.regenerated_at = nowRegen;
  }
  // Sincronizar también la tabla de Cumplimiento en memoria para que no muestre enlaces viejos sin recargar
  if (Array.isArray(st.rows) && r0.idUnico && nextUrl) {
    const match = st.rows.find((x) => x.id_unico === r0.idUnico);
    if (match) {
      match.drive_file_url = nextUrl;
      match.updated_at = nowRegen;
    }
  }
  markReportRegeneratedLocal(r0.reportType || rowObj?.reportType, r0.idUnico || rowObj?.id_unico, nowRegen);
}

function genRepKey(r) {
  return `${r.reportType}::${r.id_unico}`;
}

window.setGenRepStatusFilter = (statusVal) => {
  st.genReports.statusFilter = statusVal || 'all';
  document.querySelectorAll('.genstatus-btn').forEach((btn) => {
    const act = btn.dataset.genstatus === st.genReports.statusFilter;
    btn.className = act
      ? 'genstatus-btn px-2.5 py-1 rounded-lg bg-white text-slate-900 shadow-xs text-xs font-semibold'
      : 'genstatus-btn px-2.5 py-1 rounded-lg text-slate-600 hover:text-slate-900 text-xs font-semibold';
  });
  renderGeneratedReportsView();
};

window.loadGeneratedReportsAdmin = async (explicitSem = null) => {
  const semSel = document.getElementById('genRepSemestreSelect');
  const targetSem = explicitSem || semSel?.value || semesterSel.value || st.defaultSemestre || '2026-2';
  const bodyEl = document.getElementById('genRepTableBody');
  if (bodyEl) {
    bodyEl.innerHTML = '<tr><td colspan="7" class="py-12 text-center text-xs text-slate-400">Cargando informes generados del semestre...</td></tr>';
  }
  setTopLoading(true);
  try {
    const res = await fetch(`/api/admin/generated-reports?semestre=${encodeURIComponent(targetSem)}`);
    const json = await res.json();
    let reports = [];
    let semestres = [];
    let defaultSem = st.defaultSemestre || '2026-2';
    let templates = {};
    let destinationFolders = { ...DEFAULT_REPORT_DEST_FOLDERS };

    if (res.ok && json.success) {
      reports = json.reports || [];
      semestres = json.semestres || [];
      defaultSem = json.defaultSemestre || defaultSem;
      templates = json.templates || {};
      if (json.destinationFolders) destinationFolders = { ...destinationFolders, ...json.destinationFolders };
    } else if (res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')) {
      // Fallback automático si Apps Script aún no tiene /api/admin/generated-reports
      const types = ['entryTest', 'portfolio_I', 'portfolio_II', 'portfolio_III', 'finalReport'];
      const arr = await Promise.all(
        types.map((t) =>
          fetch(`/api/reports/dashboard?semestre=${encodeURIComponent(targetSem)}&reportType=${encodeURIComponent(t)}`)
            .then((r) => r.json())
            .then((j) => ({ t, rows: j?.data || [] }))
            .catch(() => ({ t, rows: [] }))
        )
      );
      arr.forEach(({ t, rows }) => {
        const meta = GEN_REP_TYPE_META[t] || { label: t };
        rows
          .filter((r) => r.estado && r.estado !== 'Sin Registro')
          .forEach((r) => {
            const url = String(r.drive_file_url || '');
            reports.push({
              reportType: t,
              typeLabel: meta.label,
              id_unico: r.id_unico,
              semestre: targetSem,
              codigo_curso: r.codigo,
              nombre_curso: r.curso,
              seccion: r.seccion,
              ciclo: r.ciclo || '',
              docente_nombre: r.docente,
              estado_informe: r.estado,
              hasFirma: true,
              drive_file_url: url.startsWith('http') && !url.includes('SIM_') ? url : '',
              updated_at: r.updated_at || null
            });
          });
      });
      semestres = Array.from(semesterSel?.options || []).map((o) => ({ codigo: o.value }));
    } else {
      throw new Error(json?.message || 'No se pudo cargar los informes generados.');
    }

    const localRegen = loadLocalRegenMap();
    reports.forEach((r) => {
      const k = genRepKey(r);
      const localTs = localRegen[k] || null;
      if (localTs && (!r.regenerated_at || new Date(localTs) > new Date(r.regenerated_at))) {
        r.regenerated_at = localTs;
      }
    });

    st.genReports.semestre = targetSem;
    st.genReports.rows = reports;
    st.genReports.semestres = semestres;
    st.genReports.templates = templates;
    st.genReports.destinationFolders = destinationFolders;
    st.genReports.selected = {};

    if (semSel && semestres.length) {
      semSel.innerHTML = semestres
        .map((s) => `<option value="${esc(s.codigo)}">Semestre ${esc(s.codigo)}${s.codigo === defaultSem ? ' ★' : ''}</option>`)
        .join('');
      semSel.value = semestres.some((s) => s.codigo === targetSem) ? targetSem : semestres[0].codigo;
    }

    const navBadge = document.getElementById('navGenReportsBadge');
    if (navBadge) navBadge.textContent = String(reports.length);

    renderGeneratedReportsView();
  } catch (err) {
    if (bodyEl) bodyEl.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-rose-600">${esc(err.message)}</td></tr>`;
  } finally {
    setTopLoading(false);
  }
};

function getFilteredGeneratedReports() {
  const rows = st.genReports.rows || [];
  const typeF = document.getElementById('genRepTypeSelect')?.value || '';
  const statusF = st.genReports.statusFilter || 'all';
  const q = (document.getElementById('genRepSearch')?.value || '').trim().toLowerCase();

  const filtered = rows.filter((r) => {
    if (typeF && r.reportType !== typeF) return false;
    if (statusF === 'regenerated' && !r.regenerated_at) return false;
    if (statusF === 'not_regenerated' && r.regenerated_at) return false;
    if ((statusF === 'Completado' || statusF === 'Pendiente') && r.estado_informe !== statusF) return false;
    if (q) {
      const hay = `${r.typeLabel || ''} ${r.codigo_curso || ''} ${r.nombre_curso || ''} ${r.seccion || ''} ${r.docente_nombre || ''} ${r.estado_informe || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const s = st.sort.gen_rep || { key: 'updated_at', dir: 'desc' };
  return [...filtered].sort((a, b) => {
    const av = s.key === 'updated_at' ? new Date(a.updated_at || 0).getTime() : a[s.key];
    const bv = s.key === 'updated_at' ? new Date(b.updated_at || 0).getTime() : b[s.key];
    return compareValues(av, bv, s.dir) || compareValues(a.codigo_curso, b.codigo_curso, 'asc');
  });
}

window.toggleGenRepRowSelect = (key, checked) => {
  if (checked) st.genReports.selected[key] = true;
  else delete st.genReports.selected[key];
  updateGenRepSelectionUi();
};

window.toggleGenRepSelectAll = (checked) => {
  const visible = getFilteredGeneratedReports();
  visible.forEach((r) => {
    const k = genRepKey(r);
    if (checked) st.genReports.selected[k] = true;
    else delete st.genReports.selected[k];
  });
  renderGeneratedReportsView();
};

function updateGenRepSelectionUi() {
  const visible = getFilteredGeneratedReports();
  const visibleKeys = new Set(visible.map(genRepKey));
  const selectedVisible = Object.keys(st.genReports.selected).filter((k) => visibleKeys.has(k));
  const selLbl = document.getElementById('genRepSelectedLabel');
  const btnSel = document.getElementById('btnRegenSelected');
  const btnAll = document.getElementById('btnRegenFiltered');
  if (selLbl) {
    selLbl.textContent = `${selectedVisible.length} seleccionado(s)`;
    selLbl.classList.toggle('hidden', selectedVisible.length === 0);
  }
  if (btnSel) {
    btnSel.disabled = selectedVisible.length === 0;
    btnSel.textContent = selectedVisible.length ? `🔄 Regenerar seleccionados (${selectedVisible.length})` : '🔄 Regenerar seleccionados';
  }
  if (btnAll) {
    btnAll.disabled = visible.length === 0;
    btnAll.textContent = `🔄 Regenerar todos los filtrados (${visible.length})`;
  }
}

window.renderGeneratedReportsView = () => {
  const allRows = st.genReports.rows || [];
  const kpiEl = document.getElementById('genRepKpis');
  const headEl = document.getElementById('genRepTableHead');
  const bodyEl = document.getElementById('genRepTableBody');
  const countEl = document.getElementById('genRepCountLabel');
  if (!bodyEl) return;

  const typeF = document.getElementById('genRepTypeSelect')?.value || '';
  const q = (document.getElementById('genRepSearch')?.value || '').trim().toLowerCase();
  const visible = getFilteredGeneratedReports();

  // KPIs dinámicos según el tipo y búsqueda activos (para que al elegir "Prueba de Entrada" muestre sus 52, sus completados/pendientes y su plantilla/carpeta)
  const scopedRows = allRows.filter((r) => {
    if (typeF && r.reportType !== typeF) return false;
    if (q) {
      const hay = `${r.typeLabel || ''} ${r.codigo_curso || ''} ${r.nombre_curso || ''} ${r.seccion || ''} ${r.docente_nombre || ''} ${r.estado_informe || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalAll = allRows.length;
  const scopeTotal = scopedRows.length;
  const scopeComp = scopedRows.filter((r) => r.estado_informe === 'Completado').length;
  const scopePend = scopeTotal - scopeComp;
  const scopeRegen = scopedRows.filter((r) => Boolean(r.regenerated_at)).length;
  const typeMeta = typeF ? GEN_REP_TYPE_META[typeF] : null;
  const scopeTitle = typeMeta ? `${typeMeta.label} (${st.genReports.semestre || ''})` : `Informes en ${st.genReports.semestre || ''}`;

  const tpl = st.genReports.templates || {};
  const df = { ...DEFAULT_REPORT_DEST_FOLDERS, ...(st.genReports.destinationFolders || {}) };

  const activeGroupKey = !typeF ? 'all' : typeF === 'entryTest' ? 'entryTest' : typeF === 'finalReport' ? 'finalReport' : 'portfolio';

  const isSup = st.isSupervisor;
  if (kpiEl) {
    kpiEl.className = isSup ? 'grid md:grid-cols-2 gap-3' : 'grid md:grid-cols-3 gap-3';
    const showEntrada = activeGroupKey === 'all' || activeGroupKey === 'entryTest';
    const showPort = activeGroupKey === 'all' || activeGroupKey === 'portfolio';
    const showFinal = activeGroupKey === 'all' || activeGroupKey === 'finalReport';

    const tplLinks = [
      showEntrada && tpl.entryTest ? `<a href="${esc(tpl.entryTest)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 text-[10.5px] font-semibold">${activeGroupKey === 'entryTest' ? 'Plantilla Entrada ↗' : 'Entrada ↗'}</a>` : '',
      showPort && tpl.portfolio ? `<a href="${esc(tpl.portfolio)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/80 text-[10.5px] font-semibold">${activeGroupKey === 'portfolio' ? 'Plantilla Portafolio ↗' : 'Portafolio ↗'}</a>` : '',
      showFinal && tpl.finalReport ? `<a href="${esc(tpl.finalReport)}" target="_blank" rel="noopener" class="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-[10.5px] font-semibold">${activeGroupKey === 'finalReport' ? 'Plantilla Informe Final ↗' : 'Final ↗'}</a>` : ''
    ].filter(Boolean).join('');

    const destLinks = [
      showEntrada && df.entryTest ? `<a href="${esc(df.entryTest)}" target="_blank" rel="noopener" title="Abrir carpeta Drive donde se guardan los informes de Prueba de Entrada" class="px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-[10.5px] font-semibold">📁 ${activeGroupKey === 'entryTest' ? 'Carpeta Entrada ↗' : 'Entrada ↗'}</a>` : '',
      showPort && df.portfolio ? `<a href="${esc(df.portfolio)}" target="_blank" rel="noopener" title="Abrir carpeta Drive donde se guardan los informes de Portafolio" class="px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 text-[10.5px] font-semibold">📁 ${activeGroupKey === 'portfolio' ? 'Carpeta Portafolio ↗' : 'Portafolio ↗'}</a>` : '',
      showFinal && df.finalReport ? `<a href="${esc(df.finalReport)}" target="_blank" rel="noopener" title="Abrir carpeta Drive donde se guardan los Informes Finales" class="px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 text-[10.5px] font-semibold">📁 ${activeGroupKey === 'finalReport' ? 'Carpeta Final ↗' : 'Final ↗'}</a>` : ''
    ].filter(Boolean).join('');

    kpiEl.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-medium text-slate-500">${esc(scopeTitle)}</div>
          <div class="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">${scopeTotal} <span class="text-xs font-medium text-slate-400">${typeF || q ? `de ${totalAll} totales` : 'generados'}</span></div>
        </div>
        <span class="px-2.5 py-1 rounded-full ${!isSup && scopeRegen > 0 ? 'bg-teal-50 text-teal-800 border-teal-200' : 'bg-blue-50 text-blue-700 border-blue-200/80'} border text-[11px] font-semibold tabular-nums">${!isSup && scopeRegen > 0 ? `✓ ${scopeRegen} reg.` : 'Con datos'}</span>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-medium text-slate-500">Completados / Pendientes</div>
          <div class="text-xl font-bold text-emerald-700 mt-0.5 tabular-nums">${scopeComp} <span class="text-xs font-medium ${scopePend > 0 ? 'text-amber-700' : 'text-slate-400'}">/ ${scopePend} pend.</span></div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold tabular-nums">${scopeTotal ? Math.round((scopeComp / scopeTotal) * 100) : 0}%</span>
      </div>
      ${
        isSup
          ? ''
          : `<div class="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-2">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-[10.5px] font-semibold text-slate-500">Plantilla${activeGroupKey === 'all' ? 's' : ''}:</span>
          <div class="flex flex-wrap items-center gap-1">${tplLinks || '<span class="text-[10.5px] text-slate-400">—</span>'}</div>
        </div>
        <div class="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-slate-100">
          <span class="text-[10.5px] font-semibold text-slate-500">Carpeta${activeGroupKey === 'all' ? 's' : ''} Drive:</span>
          <div class="flex flex-wrap items-center gap-1">${destLinks}</div>
        </div>
      </div>`
      }`;
  }

  const allVisibleSelected = visible.length > 0 && visible.every((r) => Boolean(st.genReports.selected[genRepKey(r)]));

  if (headEl) {
    headEl.innerHTML = `<tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
      ${
        isSup
          ? ''
          : `<th class="py-3 pl-5 pr-2 w-9 text-center">
        <input type="checkbox" ${allVisibleSelected ? 'checked' : ''} onchange="toggleGenRepSelectAll(this.checked)" aria-label="Seleccionar todos" class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
      </th>`
      }
      ${thSort('gen_rep', 'typeLabel', 'Tipo', 'renderGeneratedReportsView', `py-3 ${isSup ? 'pl-5 pr-3' : 'px-3'} whitespace-nowrap`)}
      ${thSort('gen_rep', 'codigo_curso', 'Asignatura', 'renderGeneratedReportsView', 'py-3 px-3')}
      ${thSort('gen_rep', 'docente_nombre', 'Docente', 'renderGeneratedReportsView', 'py-3 px-3')}
      ${thSort('gen_rep', 'estado_informe', 'Estado', 'renderGeneratedReportsView', 'py-3 px-3 text-center whitespace-nowrap')}
      ${thSort('gen_rep', 'updated_at', 'Actualizado', 'renderGeneratedReportsView', 'py-3 px-3 whitespace-nowrap')}
      <th class="py-3 pl-3 pr-5 text-right whitespace-nowrap">${isSup ? 'Informe' : 'Informe / Acción'}</th>
    </tr>`;
  }

  if (countEl) countEl.textContent = `${visible.length} de ${totalAll} informes`;
  updateGenRepSelectionUi();

  if (!visible.length) {
    bodyEl.innerHTML = `<tr><td colspan="${isSup ? 6 : 7}" class="py-10 text-center text-xs text-slate-500">No hay informes generados que coincidan con los filtros seleccionados.</td></tr>`;
    return;
  }

  bodyEl.innerHTML = visible
    .map((r) => {
      const k = genRepKey(r);
      const safeKey = esc(k).replace(/'/g, "\\'");
      const safeType = esc(r.reportType).replace(/'/g, "\\'");
      const safeId = esc(r.id_unico).replace(/'/g, "\\'");
      const checked = Boolean(st.genReports.selected[k]);
      const meta = GEN_REP_TYPE_META[r.reportType] || { short: r.typeLabel || r.reportType, badge: 'bg-slate-100 text-slate-700 border-slate-200' };
      const isComp = r.estado_informe === 'Completado';
      const dt = r.updated_at ? formatLimaDateTime(r.updated_at) : null;
      const regenDt = r.regenerated_at ? formatLimaDateTime(r.regenerated_at) : null;

      return `
        <tr class="hover:bg-slate-50/80 transition-colors">
          ${
            isSup
              ? ''
              : `<td class="py-2.5 pl-5 pr-2 text-center">
            <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleGenRepRowSelect('${safeKey}', this.checked)" class="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
          </td>`
          }
          <td class="py-2.5 ${isSup ? 'pl-5 pr-3' : 'px-3'} whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.badge}">${esc(meta.short)}</span>
          </td>
          <td class="py-2.5 px-3 min-w-[210px]">
            <div class="flex items-center gap-1.5">
              <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200/70 text-[10.5px] font-bold tabular-nums">${esc(r.codigo_curso)}</span>
              <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-bold">Sec. ${esc(r.seccion)}</span>
            </div>
            <div class="font-semibold text-slate-800 leading-snug mt-0.5">${esc(r.nombre_curso)}</div>
          </td>
          <td class="py-2.5 px-3 min-w-[210px]">
            <div class="flex items-center gap-2.5">
              ${avatarHtml(r.docente_nombre)}
              <span class="font-medium text-slate-700 leading-snug">${esc(r.docente_nombre)}</span>
            </div>
          </td>
          <td class="py-2.5 px-3 text-center whitespace-nowrap">
            <div class="inline-flex flex-col items-center gap-0.5">
              <div class="inline-flex items-center justify-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                  isComp ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'
                }">${esc(r.estado_informe)}</span>
                ${
                  !isSup && regenDt
                    ? `<span title="Regenerado desde plantilla · ${esc(regenDt.fecha)} ${esc(regenDt.hora)}" class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-teal-50/90 text-teal-600 border border-teal-200/70 shrink-0 cursor-help" aria-label="Regenerado"><svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg></span>`
                    : ''
                }
              </div>
              ${r.hasFirma === false ? '<span class="text-[9.5px] text-rose-500 font-medium">Sin firma</span>' : ''}
            </div>
          </td>
          <td class="py-2.5 px-3 whitespace-nowrap text-[11px] text-slate-500 tabular-nums">
            ${dt ? `${esc(dt.fecha)}<span class="block text-[10px] text-slate-400">${esc(dt.hora)}</span>` : '—'}
          </td>
          <td class="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
            <div class="inline-flex flex-col items-end gap-1">
              <div class="inline-flex items-center justify-end gap-1.5">
                ${
                  r.drive_file_url
                    ? `<a href="${esc(r.drive_file_url)}" target="_blank" rel="noopener" title="${r.prev_drive_file_url ? 'Abrir nuevo informe recién generado' : 'Abrir informe en Google Drive'}" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ${
                        r.prev_drive_file_url
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80'
                      } text-[11px] font-semibold transition-colors">${r.prev_drive_file_url ? '📄 Ver Nuevo ↗' : '📄 Ver Informe ↗'}</a>`
                    : '<span class="px-2 py-1 rounded-lg bg-slate-100 text-slate-400 text-[10.5px] font-medium">Sin archivo</span>'
                }
                ${
                  isSup
                    ? ''
                    : `<button type="button" id="btnRegen_${esc(r.reportType)}_${esc(r.id_unico)}" onclick="regenerateSingleReportAdmin('${safeType}','${safeId}')" title="Crear nuevo archivo desde la plantilla actual reutilizando los datos y firma guardados (sin notificar al docente)" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg ${
                        regenDt
                          ? 'bg-white hover:bg-teal-600 text-teal-700 hover:text-white border border-teal-200 hover:border-teal-600'
                          : 'bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200 hover:border-teal-600'
                      } text-[11px] font-semibold transition-colors cursor-pointer">${regenDt ? '↻ Rehacer' : '🔄 Regenerar'}</button>`
                }
              </div>
              ${
                !isSup && r.prev_drive_file_url
                  ? `<a href="${esc(r.prev_drive_file_url)}" target="_blank" rel="noopener" title="Abrir copia anterior (enviada a papelera de Drive). Desaparece al pulsar Actualizar." class="text-[10px] text-slate-400 hover:text-rose-600 hover:underline transition-colors">🗑️ Ver anterior (papelera) ↗</a>`
                  : ''
              }
            </div>
          </td>
        </tr>`;
    })
    .join('');
};

window.regenerateSingleReportAdmin = async (reportType, idUnico) => {
  const row = (st.genReports.rows || []).find((r) => r.reportType === reportType && r.id_unico === idUnico);
  const label = row ? `${row.typeLabel} · ${row.codigo_curso} (Sec. ${row.seccion})` : idUnico;
  const conf = await Swal.fire({
    icon: 'question',
    title: '¿Regenerar informe desde plantilla?',
    width: 480,
    html: `<div class="text-xs text-slate-600 space-y-2 text-left">
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
        <div class="font-bold text-slate-900">${esc(label)}</div>
        ${row ? `<div class="text-[11px] text-slate-500 mt-0.5">${esc(row.docente_nombre)} · Semestre ${esc(row.semestre)}</div>` : ''}
      </div>
      <ul class="space-y-1 text-[11px] text-slate-600">
        <li>✅ Se generará un archivo nuevo usando la <strong>plantilla actual</strong> en Google Drive.</li>
        <li>✅ Reutiliza exactamente los mismos datos y firma guardados en Supabase.</li>
        <li>✅ La versión anterior del archivo se envía a la Papelera de Drive (recuperable 30 días).</li>
        <li>🔕 <strong>No se envía ningún correo ni aviso al docente.</strong></li>
      </ul>
    </div>`,
    showCancelButton: true,
    confirmButtonText: '🔄 Sí, regenerar ahora',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#0F766E'
  });
  if (!conf.isConfirmed) return;

  const btn = document.getElementById(`btnRegen_${reportType}_${idUnico}`);
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Generando...';
  }
  setTopLoading(true);
  try {
    const res = await fetch('/api/admin/regenerate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre: st.genReports.semestre, reportType, idUnico })
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')
          ? 'Publica la nueva versión de Código_Supabase_Full.gs en Apps Script para activar la regeneración desde plantilla.'
          : (json?.message || 'No se pudo regenerar el informe.')
      );
    }
    const r0 = (json.results || [])[0];
    if (!r0 || !r0.updated) throw new Error(r0?.error || 'Error generando el nuevo archivo desde plantilla.');

    applyRegeneratedResultToState(row, r0);
    renderGeneratedReportsView();

    const destFolderUrl = getDestFolderForReportType(reportType);
    Swal.fire({
      icon: 'success',
      title: 'Informe regenerado',
      html: `<div class="text-xs text-slate-600 space-y-2.5">
        <div>Se generó el nuevo archivo desde la plantilla vigente para <strong>${esc(label)}</strong> y se actualizó su enlace en la base de datos.</div>
        ${r0.trashedPrevious ? '<div class="text-[11px] text-emerald-700 font-medium">✓ La versión anterior se envió a la Papelera de Drive (sin duplicados).</div>' : ''}
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          ${r0.drive_file_url ? `<a href="${esc(r0.drive_file_url)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold">📄 Abrir nuevo informe ↗</a>` : ''}
          ${destFolderUrl ? `<a href="${esc(destFolderUrl)}" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold">📁 Ver carpeta en Drive ↗</a>` : ''}
        </div>
      </div>`,
      confirmButtonText: 'Listo',
      confirmButtonColor: '#1D4ED8'
    });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al regenerar', text: err.message });
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 Regenerar';
    }
  } finally {
    setTopLoading(false);
  }
};

window.regenerateReportsBatch = async (mode = 'selected') => {
  const visible = getFilteredGeneratedReports();
  const targets =
    mode === 'selected'
      ? visible.filter((r) => Boolean(st.genReports.selected[genRepKey(r)]))
      : visible;

  if (!targets.length) {
    Swal.fire({ icon: 'info', title: 'Sin informes seleccionados', text: 'Marca al menos un informe o ajusta los filtros.' });
    return;
  }

  const sem = st.genReports.semestre || semesterSel.value || '2026-2';
  const conf = await Swal.fire({
    icon: 'warning',
    title: `Regenerar ${targets.length} informe(s) desde plantilla`,
    width: 520,
    html: `<div class="text-xs text-slate-600 space-y-2.5 text-left">
      <div class="rounded-xl bg-blue-50/80 border border-blue-200 p-3 text-blue-950">
        Se volverán a generar <strong>${targets.length} informe(s)</strong> del semestre <strong>${esc(sem)}</strong> usando las plantillas vigentes en Google Drive.
      </div>
      <ul class="space-y-1 text-[11px] text-slate-600">
        <li>✅ Reutiliza todos los datos y firmas ya guardados en Supabase.</li>
        <li>✅ Envía cada archivo anterior a la Papelera de Drive y guarda el nuevo enlace.</li>
        <li>🔕 <strong>No se envía ningún correo ni notificación a los docentes.</strong></li>
        <li>⏱️ Se ejecuta de uno en uno con progreso en vivo (puedes detenerlo en cualquier momento).</li>
      </ul>
    </div>`,
    showCancelButton: true,
    confirmButtonText: `🔄 Regenerar ${targets.length} informe(s)`,
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#0F766E'
  });
  if (!conf.isConfirmed) return;

  let stopRequested = false;
  let processed = 0;
  let okCount = 0;
  let errCount = 0;
  const errItems = [];
  const regeneratedItems = [];

  Swal.fire({
    title: `Regenerando informes (${sem})...`,
    width: 500,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    showCancelButton: true,
    cancelButtonText: 'Detener después de este informe',
    cancelButtonColor: '#64748B',
    html: `<div class="space-y-3 text-xs text-slate-600">
      <div id="regenBatchStatus" class="font-semibold text-slate-800">Iniciando regeneración desde plantilla...</div>
      <div class="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
        <div id="regenBatchBar" class="h-full bg-gradient-to-r from-blue-500 to-teal-500 rounded-full transition-all duration-300" style="width:2%"></div>
      </div>
      <div id="regenBatchMeta" class="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
        <span>0 / ${targets.length} informes</span>
        <span>0 actualizados</span>
      </div>
    </div>`,
    didOpen: () => {
      const cancelBtn = Swal.getCancelButton();
      if (cancelBtn) {
        cancelBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          stopRequested = true;
          cancelBtn.disabled = true;
          cancelBtn.textContent = 'Deteniendo...';
        });
      }
    }
  });

  setTopLoading(true);
  try {
    for (let i = 0; i < targets.length; i++) {
      if (stopRequested) break;
      const item = targets[i];
      const statusEl = document.getElementById('regenBatchStatus');
      if (statusEl) statusEl.textContent = `Regenerando ${item.typeLabel} · ${item.codigo_curso} (${item.seccion})...`;

      const res = await fetch('/api/admin/regenerate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          semestre: sem,
          isBatch: true,
          items: [{ reportType: item.reportType, idUnico: item.id_unico }]
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        if (res.status === 404 && String(json?.message || '').toLowerCase().includes('ruta')) {
          throw new Error('Publica la nueva versión de Código_Supabase_Full.gs en Apps Script para activar la regeneración desde plantilla.');
        }
        errCount++;
        errItems.push(`${item.codigo_curso} (${item.seccion}): ${json?.message || 'Error'}`);
      } else {
        const r0 = (json.results || [])[0];
        if (r0 && r0.updated) {
          okCount++;
          applyRegeneratedResultToState(item, r0);
          regeneratedItems.push({ reportType: item.reportType, idUnico: item.id_unico });
          renderGeneratedReportsView();
        } else {
          errCount++;
          errItems.push(`${item.codigo_curso} (${item.seccion}): ${r0?.error || 'Error'}`);
        }
      }

      processed++;
      const pct = Math.min(100, Math.round((processed / targets.length) * 100));
      const barEl = document.getElementById('regenBatchBar');
      const metaEl = document.getElementById('regenBatchMeta');
      if (barEl) barEl.style.width = `${pct}%`;
      if (metaEl) metaEl.innerHTML = `<span>${processed} / ${targets.length} informes (${pct}%)</span><span>${okCount} regenerados${errCount ? ` · ${errCount} error(es)` : ''}</span>`;
    }

    if (okCount > 0) {
      try {
        await fetch('/api/admin/regenerate-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            semestre: sem,
            logOnly: true,
            summaryText: `Regeneró ${okCount} informe(s) desde plantilla (${sem})`,
            detalle: { okCount, errCount, totalRequested: targets.length, stoppedEarly: stopRequested, regeneratedItems }
          })
        });
      } catch {}
    }

    st.genReports.selected = {};
    renderGeneratedReportsView();

    Swal.fire({
      icon: errCount && !okCount ? 'error' : 'success',
      title: stopRequested ? 'Regeneración detenida' : 'Regeneración completada',
      html: `<div class="text-xs text-slate-600 space-y-2">
        <div><strong>${okCount}</strong> de <strong>${targets.length}</strong> informe(s) regenerados desde plantilla en <strong>${esc(sem)}</strong>.</div>
        ${errCount ? `<div class="text-rose-600 text-left max-h-28 overflow-y-auto border border-rose-200 rounded-lg p-2 bg-rose-50/70">${errItems.map((e) => `<div>• ${esc(e)}</div>`).join('')}</div>` : ''}
      </div>`,
      confirmButtonColor: '#1D4ED8'
    });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'No se pudo completar', text: err.message });
  } finally {
    setTopLoading(false);
  }
};

// ---- EXPORTACIÓN REAL A EXCEL (.xlsx) EN TODOS LOS REPORTES Y CONSULTAS ----
function downloadExcelWorkbook(filename, sheets) {
  if (typeof XLSX === 'undefined') {
    Swal.fire({
      icon: 'warning',
      title: 'Librería Excel no disponible',
      text: 'No se pudo cargar SheetJS (XLSX). Verifica tu conexión a internet o usa el botón CSV.'
    });
    return;
  }
  const wb = XLSX.utils.book_new();
  const usedNames = new Set();
  (sheets || []).forEach((s, idx) => {
    const rawName = String(s.name || `Hoja${idx + 1}`).replace(/[\\/*?:[\]]/g, '').trim() || `Hoja${idx + 1}`;
    let sheetName = rawName.slice(0, 31);
    let suffix = 2;
    while (usedNames.has(sheetName)) {
      sheetName = `${rawName.slice(0, 28)}_${suffix++}`;
    }
    usedNames.add(sheetName);

    const dataRows = Array.isArray(s.rows) && s.rows.length ? s.rows : [{ Información: 'Sin registros para los filtros seleccionados' }];
    const ws = XLSX.utils.json_to_sheet(dataRows);
    const keys = Object.keys(dataRows[0] || {});
    ws['!cols'] = keys.map((k) => {
      let maxLen = String(k).length;
      dataRows.forEach((row) => {
        const len = String(row[k] ?? '').length;
        if (len > maxLen) maxLen = len;
      });
      return { wch: Math.min(Math.max(maxLen + 3, 10), 54) };
    });
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });
  XLSX.writeFile(wb, filename);
}

window.exportCumplimientoExcel = () => {
  const rows = getFilteredRows();
  const sem = semesterSel.value || st.defaultSemestre || '2026-2';
  const typeVal = reportTypeSel.value || 'cumplimiento';
  const typeLabel = reportTypeSel.options[reportTypeSel.selectedIndex]?.text || typeVal;

  const byDoc = {};
  rows.forEach((r) => {
    if (!byDoc[r.docente]) byDoc[r.docente] = [];
    byDoc[r.docente].push(r);
  });
  const resumenDocentes = Object.entries(byDoc)
    .sort((a, b) => compareValues(a[0], b[0], 'asc'))
    .map(([docente, list]) => {
      const done = list.filter((x) => x.estado === 'Completado').length;
      const pend = list.filter((x) => x.estado === 'Pendiente').length;
      const none = list.filter((x) => x.estado === 'Sin Registro').length;
      const pct = list.length ? Math.round((done / list.length) * 100) : 0;
      return {
        Semestre: sem,
        Entregable: typeLabel,
        Docente: docente,
        'Total Secciones': list.length,
        Completados: done,
        Pendientes: pend,
        'Sin Registro': none,
        '% Avance': `${pct}%`
      };
    });

  const detalleCursos = [...rows]
    .sort((a, b) => compareValues(a.docente, b.docente, 'asc') || compareValues(a.codigo, b.codigo, 'asc'))
    .map((r) => ({
      Semestre: sem,
      Entregable: typeLabel,
      Docente: r.docente,
      Código: r.codigo,
      Asignatura: r.curso,
      Sección: r.seccion,
      Ciclo: r.ciclo || '',
      Estado: r.estado,
      'Enlace Drive': r.drive_file_url || ''
    }));

  const sheets = [
    { name: 'Resumen por Docente', rows: resumenDocentes },
    { name: 'Detalle por Curso', rows: detalleCursos }
  ];
  if (st.moduleStats?.length) {
    sheets.push({
      name: 'Comparativa Entregables',
      rows: st.moduleStats.map((m) => ({
        Semestre: sem,
        Entregable: m.label,
        Completados: m.done,
        Total: m.total,
        '% Cumplimiento': m.failed ? '—' : `${m.pct.toFixed(1)}%`
      }))
    });
  }
  downloadExcelWorkbook(`cumplimiento_${typeVal}_${sem}.xlsx`, sheets);
};

window.exportAuditExcel = () => {
  const sem = semesterSel.value || st.defaultSemestre || '2026-2';
  const q = (st.searchQuery || document.getElementById('auditSearchInput')?.value || '').trim().toLowerCase();

  if (st.subTabs.auditoria_drive === 'silabos') {
    const filtered = st.auditRows
      .map((r) => {
        const upt = r.carpetas?.url_silabo_upt || {};
        const ic = r.carpetas?.url_silabo_icacit || {};
        const okU = Number(upt.count || 0) > 0 || !!upt.na;
        const okI = Number(ic.count || 0) > 0 || !!ic.na;
        const estado = r.estado_general === 'Sin Registro' ? 'Sin Registro' : okU && okI ? 'Completado' : 'Pendiente';
        return { r, upt, ic, okU, okI, estado };
      })
      .filter(({ r, estado }) => !q || `${r.docente} ${r.codigo} ${r.curso} ${r.seccion} ${estado}`.toLowerCase().includes(q));

    const rowsOut = filtered.map(({ r, upt, ic, okU, okI, estado }) => ({
      Semestre: sem,
      Docente: r.docente,
      Código: r.codigo,
      Asignatura: r.curso,
      Sección: r.seccion,
      'Sílabo UPT': upt.na ? 'N/A' : okU ? `OK (${upt.count})` : 'Falta',
      'URL Sílabo UPT': upt.url && upt.url !== '#' ? upt.url : '',
      'Sílabo ICACIT': ic.na ? 'N/A' : okI ? `OK (${ic.count})` : 'Falta',
      'URL Sílabo ICACIT': ic.url && ic.url !== '#' ? ic.url : '',
      'Estado Global': estado
    }));
    downloadExcelWorkbook(`silabos_${sem}.xlsx`, [{ name: 'Control de Sílabos', rows: rowsOut }]);
    return;
  }

  const cols = getVisibleMatrixCols();
  const filtered = q
    ? st.auditRows.filter((r) => `${r.docente} ${r.codigo} ${r.curso} ${r.seccion} ${getAuditRowStatus(r)}`.toLowerCase().includes(q))
    : st.auditRows;

  const groups = [];
  cols.forEach((c) => {
    let g = groups.find((x) => x.cat === c.categoria);
    if (!g) {
      g = { cat: c.categoria, items: [] };
      groups.push(g);
    }
    g.items.push(c);
  });

  const etapasRows = filtered.map((r) => {
    const doneAll = cols.filter((c) => Number(r.carpetas?.[c.key]?.count || 0) > 0 || r.carpetas?.[c.key]?.na).length;
    const pct = cols.length ? Math.round((doneAll / cols.length) * 100) : 0;
    const obj = {
      Semestre: sem,
      Docente: r.docente,
      Código: r.codigo,
      Asignatura: r.curso,
      Sección: r.seccion,
      Estado: getAuditRowStatus(r),
      'Avance': `${doneAll}/${cols.length}`,
      '% Avance': `${pct}%`
    };
    groups.forEach((g) => {
      const doneCat = g.items.filter((c) => Number(r.carpetas?.[c.key]?.count || 0) > 0 || r.carpetas?.[c.key]?.na).length;
      obj[g.cat] = r.estado_general === 'Sin Registro' ? 'Sin carpeta' : `${doneCat}/${g.items.length}`;
    });
    obj['Carpeta Drive'] = r.drive_course_folder_url || '';
    return obj;
  });

  const matrizRows = filtered.map((r) => {
    const obj = {
      Semestre: sem,
      Docente: r.docente,
      Código: r.codigo,
      Asignatura: r.curso,
      Sección: r.seccion,
      Estado: getAuditRowStatus(r)
    };
    cols.forEach((c) => {
      const f = r.carpetas?.[c.key];
      obj[c.etiqueta_corta || c.etiqueta] =
        r.estado_general === 'Sin Registro' ? 'Sin carpeta' : f?.na ? 'N/A' : Number(f?.count || 0) > 0 ? `OK (${f.count})` : 'Vacío';
    });
    return obj;
  });

  downloadExcelWorkbook(`evidencias_${st.matrixScope}_${sem}.xlsx`, [
    { name: 'Resumen por Etapas', rows: etapasRows },
    { name: 'Matriz Carpetas', rows: matrizRows }
  ]);
};

window.exportGeneratedReportsExcel = () => {
  const visible = getFilteredGeneratedReports();
  const sem = st.genReports.semestre || semesterSel.value || '2026-2';
  const rowsOut = visible.map((r) => {
    const dt = r.updated_at ? formatLimaDateTime(r.updated_at) : null;
    return {
      Semestre: r.semestre || sem,
      Tipo: r.typeLabel || r.reportType,
      Código: r.codigo_curso,
      Asignatura: r.nombre_curso,
      Sección: r.seccion,
      Ciclo: r.ciclo || '',
      Docente: r.docente_nombre,
      Estado: r.estado_informe,
      Firma: r.hasFirma === false ? 'Sin firma' : 'Con firma',
      Actualizado: dt ? `${dt.fecha} ${dt.hora}`.trim() : '',
      'URL Informe Drive': r.drive_file_url || ''
    };
  });
  downloadExcelWorkbook(`informes_generados_${sem}.xlsx`, [{ name: 'Informes Generados', rows: rowsOut }]);
};

window.exportHistoryExcel = () => {
  const events = getFilteredHistoryEvents();
  const label = st.history.selectedDate || st.history.month || 'epis';
  const rowsOut = events.map((ev) => {
    const { fecha, hora } = formatLimaDateTime(ev.created_at);
    return {
      Fecha: fecha,
      Hora: hora,
      Rol: ev.actor_rol || '',
      Usuario: ev.actor_nombre || '',
      Categoría: ev.categoria || '',
      Acción: ev.accion || '',
      Semestre: ev.semestre || '',
      'Entidad ID': ev.entidad_id || '',
      Resumen: formatReadableSummary(ev)
    };
  });
  downloadExcelWorkbook(`historial_cambios_${label}.xlsx`, [{ name: 'Historial', rows: rowsOut }]);
};

window.exportCursosRevisionExcel = () => {
  const rows = st.cursosRev.rows || [];
  const sem = st.cursosRev.semestre || semesterSel.value || '2026-2';
  const q = (document.getElementById('cursosRevSearch')?.value || '').trim().toLowerCase();
  const cicloFilter = document.getElementById('cursosRevCicloSelect')?.value || '';
  const areaFilter = document.getElementById('cursosRevAreaSelect')?.value || '';
  const mode = st.cursosRev.filter || 'all';

  const filtered = rows.filter((r) => {
    const isRev = r.requiere_revision !== false;
    if (mode === 'active' && !isRev) return false;
    if (mode === 'exempt' && isRev) return false;
    if (cicloFilter && r.ciclo !== cicloFilter) return false;
    if (areaFilter && r.area_academica !== areaFilter) return false;
    if (q) {
      const hay = `${r.codigo_curso} ${r.nombre_curso} ${r.ciclo || ''} ${r.seccion} ${r.docente_nombre} ${r.area_academica || ''} ${r.motivo_no_revision || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const rowsOut = filtered.map((r) => ({
    Semestre: sem,
    Código: r.codigo_curso,
    Asignatura: r.nombre_curso,
    'Área Académica': r.area_academica || '',
    Ciclo: r.ciclo || '',
    Sección: r.seccion,
    Docente: r.docente_nombre,
    'Estado Revisión': r.requiere_revision !== false ? 'Corresponde' : 'No corresponde',
    'Aviso / Motivo': r.motivo_no_revision || ''
  }));
  downloadExcelWorkbook(`cursos_revision_${sem}.xlsx`, [{ name: 'Cursos y Revisión', rows: rowsOut }]);
};

window.exportTeacherHistoryExcel = () => {
  const { teacherName, semesters, activeSem } = teacherReportState;
  const visible = activeSem === 'ALL' ? semesters : semesters.filter((s) => s.semestre === activeSem);
  const safeName = String(teacherName || 'docente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);

  const resumenRows = visible.map((s) => ({
    Docente: teacherName,
    Semestre: s.semestre,
    Secciones: s.totalCourses,
    'Secciones Evaluables': s.reviewableCourses,
    'Entregables Listos': s.doneDeliverables,
    'Total Entregables': s.totalDeliverables,
    '% Cumplimiento': `${s.pct}%`
  }));

  const detalleRows = [];
  visible.forEach((s) => {
    s.courses.forEach((c) => {
      detalleRows.push({
        Docente: teacherName,
        Semestre: s.semestre,
        Código: c.codigo,
        Asignatura: c.curso,
        Sección: c.seccion,
        Revisión: c.requiere_revision ? 'Corresponde' : 'Exonerado',
        'Prueba de Entrada': c.requiere_revision ? c.mods.entrada.status : 'N/A',
        'Portafolio U1': c.requiere_revision ? c.mods.u1.status : 'N/A',
        'Portafolio U2': c.requiere_revision ? c.mods.u2.status : 'N/A',
        'Portafolio U3': c.requiere_revision ? c.mods.u3.status : 'N/A',
        'Evidencias Drive': c.requiere_revision ? c.mods.drive.status : 'N/A',
        'Informe Final': c.requiere_revision ? c.mods.final.status : 'N/A',
        'Listos / 6': c.requiere_revision ? `${c.doneCount}/6` : '—',
        '% Avance': c.requiere_revision ? `${c.pct}%` : 'No aplica'
      });
    });
  });

  downloadExcelWorkbook(`reporte_docente_${safeName || 'epis'}.xlsx`, [
    { name: 'Resumen Semestres', rows: resumenRows },
    { name: 'Detalle Cursos', rows: detalleRows }
  ]);
};

initAdminDrawerResize();
checkAdminAuth();
