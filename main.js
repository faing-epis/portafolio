// EPIS / ICACIT - Portal Docente conectado a Supabase Local + Google Drive Bridge

const REPORT_TYPES = [
  { id: 'docPortfolio', icon: '📁', num: null, label: 'Evidencias Drive', short: 'Evidencias' },
  { id: 'all', icon: '📋', num: null, label: 'Mis Cursos', short: 'Cursos' },
  { id: 'entryTest', icon: null, num: 1, label: 'Prueba de Entrada', short: 'Entrada' },
  { id: 'portfolio_I', icon: null, num: 2, label: 'Portafolio Unidad I', short: 'Unidad I' },
  { id: 'portfolio_II', icon: null, num: 3, label: 'Portafolio Unidad II', short: 'Unidad II' },
  { id: 'portfolio_III', icon: null, num: 4, label: 'Portafolio Unidad III', short: 'Unidad III' },
  { id: 'finalReport', icon: null, num: 5, label: 'Informe Final', short: 'Final' }
];

const MATERIAL_ITEMS_DOCENTE = [
  { key: 'silabo_upt', label: 'Sílabo formato UPT', mandatory: true },
  { key: 'silabo_icacit', label: 'Sílabo formato ICACIT', mandatory: true },
  { key: 'cv_icacit', label: 'Curriculum Vitae ICACIT', mandatory: true },
  { key: 'material_curso', label: 'Material del Curso (Texto, Diapos)', mandatory: true },
  { key: 'guias_lab', label: 'Guías de laboratorio y talleres', mandatory: true },
  { key: 'examenes', label: 'Enunciado y resolución de exámenes', mandatory: true },
  { key: 'practicas', label: 'Prácticas o casos prácticos', mandatory: false },
  { key: 'asistencia', label: 'Registro de Asistencia', mandatory: true },
  { key: 'notas', label: 'Registro de Notas', mandatory: true },
  { key: 'evaluaciones', label: 'Fichas de evaluación (Rúbricas)', mandatory: false }
];

const MATERIAL_ITEMS_ESTUDIANTE = [
  { key: 'est_cuadernos', label: 'Copias de cuadernos o apuntes', mandatory: false },
  { key: 'est_examenes', label: 'Original de exámenes de unidad', mandatory: true },
  { key: 'est_eval_practicas', label: 'Original de evaluaciones prácticas', mandatory: false },
  { key: 'est_inf_lab', label: 'Original de informes de laboratorio', mandatory: false },
  { key: 'est_trabajos', label: 'Trabajos encargados', mandatory: false },
  { key: 'est_proyectos', label: 'Trabajos y/o proyectos finales', mandatory: true }
];

const ALL_MATERIAL_KEYS = [...MATERIAL_ITEMS_DOCENTE, ...MATERIAL_ITEMS_ESTUDIANTE].map((m) => m.key);

// Estado global
const state = {
  semester: '2026-2',
  allTeachers: [],
  folderCatalog: [],
  driveMode: 'simulacion_local',
  isAdmin: false,
  teacher: null,
  courses: [],
  entryReports: {},
  portfolioReports: {},
  docPortfolioReports: {},
  finalReports: {},
  selectedReportType: 'all',
  statusFilter: 'all',
  courseQuery: '',
  currentCourse: null,
  currentReportId: null,
  currentPortfolioUnit: null,
  docFilterTab: 'all',
  openDocCategories: { '1. Info General': true, '2. Prueba de Entrada': true, '3. Sílabos': true },
  refreshOnClose: false
};

// Signature pads
let entrySignaturePad = null;
let portfolioSignaturePad = null;
let docPortfolioSignaturePad = null;
let finalReportSignaturePad = null;

// ---- Helpers ----
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name) {
  const clean = String(name || '').replace(/^(DR\.|DRA\.|MAG\.|MTRO\.|MTRA\.|ING\.|MSC\.|LIC\.)\s+/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (clean.slice(0, 2) || 'EP').toUpperCase();
}

function hideSplash() {
  const s = document.getElementById('splashScreen');
  if (!s) return;
  s.classList.add('opacity-0', 'pointer-events-none');
  setTimeout(() => s.classList.add('hidden'), 280);
}

function showSplash(msg) {
  const s = document.getElementById('splashScreen');
  const txt = document.getElementById('splashText');
  if (txt && msg) txt.textContent = msg;
  if (s) {
    s.classList.remove('hidden', 'opacity-0', 'pointer-events-none');
  }
}

function resizeCanvas(canvas, pad, preserve = false) {
  if (!canvas || !pad) return;
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w < 10 || h < 10) return;
  const targetW = Math.round(w * ratio);
  const targetH = Math.round(h * ratio);
  if (canvas.width === targetW && canvas.height === targetH && preserve) return;

  const prevData = preserve && !pad.isEmpty() ? pad.toData() : null;
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  if (prevData && prevData.length) {
    pad.fromData(prevData);
  } else {
    pad.clear();
  }
}

function setupSignatureCanvasSync() {
  const pairs = [
    ['signature_pad_wrapper', 'signature_canvas', () => entrySignaturePad],
    ['signature_pad_wrapper_portfolio', 'signature_canvas_portfolio', () => portfolioSignaturePad],
    ['signature_pad_wrapper_doc', 'signature_canvas_doc', () => docPortfolioSignaturePad],
    ['signature_pad_wrapper_final', 'signature_canvas_final', () => finalReportSignaturePad]
  ];
  pairs.forEach(([wrapId, canvasId, getPad]) => {
    const wrap = document.getElementById(wrapId);
    const canvas = document.getElementById(canvasId);
    if (!wrap || !canvas) return;
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        const pad = getPad();
        if (pad && !wrap.classList.contains('hidden')) resizeCanvas(canvas, pad, true);
      });
      ro.observe(wrap);
    }
    canvas.addEventListener('pointerdown', () => {
      const pad = getPad();
      if (pad) resizeCanvas(canvas, pad, true);
    });
  });
}

function extractDriveFileId(url) {
  if (!url) return null;
  const s = String(url);
  const byParam = s.match(/[?&]id=([-\w]{20,})/);
  if (byParam) return byParam[1];
  const byPath = s.match(/\/d\/([-\w]{20,})/);
  if (byPath) return byPath[1];
  const generic = s.match(/[-\w]{25,}/);
  return generic ? generic[0] : null;
}

function getDriveImgSrc(url, size = 600) {
  if (!url) return '';
  if (url.startsWith('/local_signatures/') || url.startsWith('data:image')) return url;
  if (url.includes('drive.google.com')) {
    const id = extractDriveFileId(url);
    if (id) return `https://lh3.googleusercontent.com/d/${id}=w${size}`;
  }
  return url;
}

function getDrivePreviewUrl(url) {
  if (!url) return '';
  const id = extractDriveFileId(url);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return url.replace('/uc?id=', '/file/d/') + '/preview';
}

function setModalDriveLink(elId, url, isFolder = false) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (url) {
    el.href = url;
    el.textContent = isFolder ? '📁 Carpeta Drive ↗' : '📄 Ver Informe ↗';
    el.classList.remove('hidden');
  } else {
    el.removeAttribute('href');
    el.classList.add('hidden');
  }
}

function renderExistingSignature(sigUrl, padWrapper, existingWrapper, imgEl, iframeEl, clearBtn) {
  if (sigUrl) {
    existingWrapper.classList.remove('hidden');
    padWrapper.classList.add('hidden');
    clearBtn.textContent = 'Firmar de Nuevo';
    const isDrive = sigUrl.includes('drive.google.com');
    const imgSrc = getDriveImgSrc(sigUrl, 800);
    imgEl.onerror = null;
    imgEl.referrerPolicy = 'no-referrer';
    if (isDrive) {
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.classList.add('hidden');
        iframeEl.src = getDrivePreviewUrl(sigUrl);
        iframeEl.classList.remove('hidden');
      };
    }
    imgEl.src = imgSrc;
    imgEl.classList.remove('hidden');
    iframeEl.classList.add('hidden');
    iframeEl.removeAttribute('src');
  } else {
    existingWrapper.classList.add('hidden');
    padWrapper.classList.remove('hidden');
    clearBtn.textContent = 'Limpiar Firma';
  }
}

const signatureState = {
  entry: { existingUrl: null, uploadedBase64: null },
  portfolio: { existingUrl: null, uploadedBase64: null },
  doc: { existingUrl: null, uploadedBase64: null },
  final: { existingUrl: null, uploadedBase64: null }
};

function getSigFormDom(formKey) {
  const map = {
    entry: {
      pad: () => entrySignaturePad,
      padWrap: document.getElementById('signature_pad_wrapper'),
      existWrap: document.getElementById('existing_signature_wrapper'),
      img: document.getElementById('existing_signature_img'),
      iframe: document.getElementById('existing_signature_iframe'),
      clearBtn: document.getElementById('clear_signature_btn'),
      onChange: () => recalculateEntryTest()
    },
    portfolio: {
      pad: () => portfolioSignaturePad,
      padWrap: document.getElementById('signature_pad_wrapper_portfolio'),
      existWrap: document.getElementById('existing_signature_wrapper_portfolio'),
      img: document.getElementById('existing_signature_img_portfolio'),
      iframe: document.getElementById('existing_signature_iframe_portfolio'),
      clearBtn: document.getElementById('clear_signature_btn_portfolio'),
      onChange: () => calculatePortfolio()
    },
    doc: {
      pad: () => docPortfolioSignaturePad,
      padWrap: document.getElementById('signature_pad_wrapper_doc'),
      existWrap: document.getElementById('existing_signature_wrapper_doc'),
      img: document.getElementById('existing_signature_img_doc'),
      iframe: document.getElementById('existing_signature_iframe_doc'),
      clearBtn: document.getElementById('clear_signature_btn_doc'),
      onChange: null
    },
    final: {
      pad: () => finalReportSignaturePad,
      padWrap: document.getElementById('signature_pad_wrapper_final'),
      existWrap: document.getElementById('existing_signature_wrapper_final'),
      img: document.getElementById('existing_signature_img_final'),
      iframe: document.getElementById('existing_signature_iframe_final'),
      clearBtn: document.getElementById('clear_signature_btn_final'),
      onChange: () => calculateFinalSummary()
    }
  };
  return map[formKey];
}

function initFormSignatureState(formKey, existingUrl) {
  signatureState[formKey] = { existingUrl: existingUrl || null, uploadedBase64: null };
  const dom = getSigFormDom(formKey);
  if (dom) renderExistingSignature(existingUrl, dom.padWrap, dom.existWrap, dom.img, dom.iframe, dom.clearBtn);
}

function getSignaturePayload(formKey, recordExistingUrl) {
  const dom = getSigFormDom(formKey);
  const stSig = signatureState[formKey] || { existingUrl: null, uploadedBase64: null };
  const pad = dom?.pad?.();
  if (dom && !dom.existWrap.classList.contains('hidden')) {
    return {
      signatureBase64: stSig.uploadedBase64 || null,
      existingSignatureUrl: stSig.uploadedBase64 ? null : stSig.existingUrl || recordExistingUrl || null
    };
  }
  return {
    signatureBase64: dom && !dom.padWrap.classList.contains('hidden') && pad && !pad.isEmpty() ? pad.toDataURL('image/png') : null,
    existingSignatureUrl: recordExistingUrl || null
  };
}

let pendingSigUploadKey = null;
window.triggerUploadSignature = (formKey) => {
  pendingSigUploadKey = formKey;
  const input = document.getElementById('sharedSignatureFileInput');
  if (!input) return;
  input.value = '';
  input.click();
};

document.getElementById('sharedSignatureFileInput')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  const formKey = pendingSigUploadKey;
  pendingSigUploadKey = null;
  if (!file || !formKey) return;
  if (!file.type.startsWith('image/')) {
    Swal.fire({ icon: 'warning', title: 'Archivo no válido', text: 'Selecciona una imagen PNG, JPG o WEBP de tu firma.' });
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxW = 640;
      const maxH = 220;
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngDataUrl = canvas.toDataURL('image/png');
      signatureState[formKey] = { existingUrl: null, uploadedBase64: pngDataUrl };
      const dom = getSigFormDom(formKey);
      if (dom) {
        renderExistingSignature(pngDataUrl, dom.padWrap, dom.existWrap, dom.img, dom.iframe, dom.clearBtn);
        dom.onChange?.();
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

function collectSavedSignatures() {
  const seen = new Set();
  const list = [];
  const pushSig = (url, label, sub) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    list.push({ url, label, sub });
  };
  Object.entries(state.entryReports || {}).forEach(([id, r]) => pushSig(r?.firma_drive_url, `Prueba de Entrada`, id));
  Object.entries(state.portfolioReports || {}).forEach(([id, r]) => pushSig(r?.firma_drive_url, `Portafolio Unidad`, id));
  Object.entries(state.docPortfolioReports || {}).forEach(([id, r]) => pushSig(r?.firma_drive_url, `Evidencias Drive`, id));
  Object.entries(state.finalReports || {}).forEach(([id, r]) => pushSig(r?.firma_drive_url, `Informe Final`, id));
  return list;
}

let reuseTargetFormKey = null;
window.openReuseSignatureModal = (formKey) => {
  reuseTargetFormKey = formKey;
  const modal = document.getElementById('reuseSignatureModal');
  const grid = document.getElementById('reuseSignatureGrid');
  if (!modal || !grid) return;
  const saved = collectSavedSignatures();
  window.__reusableSigCache = saved;

  if (!saved.length) {
    grid.innerHTML = `<div class="sm:col-span-2 p-8 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-600 text-sm">Todavía no tienes firmas guardadas en otros informes. Dibuja o sube tu firma una vez y luego podrás reutilizarla en todos tus cursos.</div>`;
  } else {
    grid.innerHTML = saved
      .map((s, idx) => {
        const imgSrc = getDriveImgSrc(s.url, 600);
        const fallbackPreview = s.url.includes('drive.google.com') ? getDrivePreviewUrl(s.url) : '';
        const preview = fallbackPreview
          ? `<img src="${escapeHtml(imgSrc)}" alt="Firma" referrerpolicy="no-referrer" class="max-h-24 w-auto mx-auto rounded bg-white object-contain" onerror="this.classList.add('hidden');var f=this.nextElementSibling;if(f){f.src='${escapeHtml(fallbackPreview)}';f.classList.remove('hidden');}" /><iframe src="" class="hidden w-full h-24 rounded border bg-white pointer-events-none" allow="autoplay"></iframe>`
          : `<img src="${escapeHtml(imgSrc)}" alt="Firma" class="max-h-24 w-auto mx-auto rounded bg-white object-contain" />`;
        return `
          <div class="rounded-xl border border-slate-200 bg-[#F7F9FC] p-3 flex flex-col justify-between gap-2.5">
            <div>
              <div class="text-xs font-bold text-slate-800">${escapeHtml(s.label)}</div>
              <div class="text-[11px] text-slate-500 mb-2">${escapeHtml(s.sub)}</div>
              <div class="bg-white rounded-lg border border-slate-200 p-2 min-h-[104px] flex items-center justify-center overflow-hidden">${preview}</div>
            </div>
            <button type="button" onclick="applyReusedSignature(${idx})" class="w-full py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold shadow-xs">Usar esta firma</button>
          </div>`;
      })
      .join('');
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
};

window.closeReuseSignatureModal = () => {
  const modal = document.getElementById('reuseSignatureModal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
};

window.applyReusedSignature = (idx) => {
  const item = (window.__reusableSigCache || [])[idx];
  const formKey = reuseTargetFormKey;
  if (!item || !formKey) return;
  signatureState[formKey] = { existingUrl: item.url, uploadedBase64: null };
  const dom = getSigFormDom(formKey);
  if (dom) {
    renderExistingSignature(item.url, dom.padWrap, dom.existWrap, dom.img, dom.iframe, dom.clearBtn);
    dom.onChange?.();
  }
  closeReuseSignatureModal();
};

function updateBadgeIndicator(el, isComplete) {
  el.textContent = isComplete ? 'Completado' : 'Pendiente';
  el.className = isComplete
    ? 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80'
    : 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80';
}

function getCourseReportStatus(course, type) {
  const baseId = `${state.semester}-${course.codigo_curso}-${course.seccion}`;
  if (type === 'entryTest') {
    const r = state.entryReports[baseId];
    return { status: r ? r.estado_informe : 'Sin Registro', url: r?.drive_file_url || null, data: r || null };
  }
  if (type.startsWith('portfolio_')) {
    const unit = type.split('_')[1];
    const r = state.portfolioReports[`${baseId}-${unit}`];
    return { status: r ? r.estado_informe : 'Sin Registro', url: r?.drive_file_url || null, data: r || null };
  }
  if (type === 'finalReport') {
    const r = state.finalReports[baseId];
    return { status: r ? r.estado_informe : 'Sin Registro', url: r?.drive_file_url || null, data: r || null };
  }
  if (type === 'docPortfolio') {
    const r = state.docPortfolioReports[baseId];
    return { status: r ? r.estado_informe : 'Sin Registro', url: r?.drive_course_folder_url || null, data: r || null };
  }
  return { status: 'Sin Registro', url: null, data: null };
}

function getCourseOverallStatus(course) {
  const statuses = ['entryTest', 'portfolio_I', 'portfolio_II', 'portfolio_III', 'finalReport', 'docPortfolio'].map(
    (t) => getCourseReportStatus(course, t).status
  );
  if (statuses.every((s) => s === 'Completado')) return 'Completado';
  if (statuses.some((s) => s === 'Completado' || s === 'Pendiente')) return 'Pendiente';
  return 'Sin Registro';
}

// ---- Carga Inicial y Autenticación ----
async function loadSemesterContext(semestre) {
  const qs = semestre ? `?semestre=${encodeURIComponent(semestre)}` : '';
  const res = await fetch(`/api/initial-data${qs}`);
  const json = await res.json();
  if (!json.success) throw new Error(json.message || 'No se pudo cargar el semestre.');

  const resolvedSem = json.data.activeSemestre || semestre || json.data.defaultSemestre || '2026-2';
  const defSem = json.data.defaultSemestre || resolvedSem;
  state.semester = resolvedSem;

  const semList = Array.isArray(json.data.semestres) && json.data.semestres.length
    ? json.data.semestres
    : [{ codigo: resolvedSem, nombre: `Semestre ${resolvedSem}` }];

  const semSel = document.getElementById('semesterSelector');
  const sideSemSel = document.getElementById('sidebarSemesterSelector');
  if (semSel) {
    semSel.innerHTML = semList
      .map((s) => `<option value="${escapeHtml(s.codigo)}">${escapeHtml(s.codigo)}${s.codigo === defSem ? ' (Actual)' : ''}</option>`)
      .join('');
    semSel.value = resolvedSem;
  }
  if (sideSemSel) {
    sideSemSel.innerHTML = semList
      .map((s) => `<option value="${escapeHtml(s.codigo)}">Semestre ${escapeHtml(s.codigo)}${s.codigo === defSem ? ' (Actual)' : ''}</option>`)
      .join('');
    sideSemSel.value = resolvedSem;
  }

  const hSem = document.getElementById('heroSemLabel');
  const aSem = document.getElementById('authHeroSemLabel');
  if (hSem) hSem.textContent = resolvedSem;
  if (aSem) aSem.textContent = resolvedSem;

  state.allTeachers = json.data.teachers || [];
  state.folderCatalog = json.data.folderCatalog || [];
  state.driveMode = json.data.driveMode;

  const hT = document.getElementById('heroTeacherCount');
  const hC = document.getElementById('heroCourseCount');
  const aT = document.getElementById('authHeroTeacherCount');
  const aC = document.getElementById('authHeroCourseCount');
  if (hT) hT.textContent = state.allTeachers.length;
  if (hC) hC.textContent = json.data.totalCursosCarga || 0;
  if (aT) aT.textContent = state.allTeachers.length;
  if (aC) aC.textContent = json.data.totalCursosCarga || 0;

  if (state.isAdmin) {
    populateAdminTeacherSwitcher();
  }

  if (state.teacher) {
    const targetName =
      state.isAdmin && !state.allTeachers.includes(state.teacher.nombre_completo)
        ? state.allTeachers[0] || state.teacher.nombre_completo
        : state.teacher.nombre_completo;
    await loadTeacherWorkspace(targetName);
  }
}

function populateAdminTeacherSwitcher(preferredName = null) {
  const bar = document.getElementById('adminImpersonateBar');
  const sel = document.getElementById('adminTeacherSwitcher');
  const adminLink = document.getElementById('sidebarAdminLink');
  const footerGrid = document.getElementById('sidebarFooterActions');
  if (!bar || !sel) return;
  if (!state.isAdmin) {
    bar.classList.add('hidden');
    if (state.isSupervisor && adminLink) {
      adminLink.textContent = '🛡️ Panel Supervisor';
      adminLink.classList.remove('hidden');
      if (footerGrid) {
        footerGrid.classList.remove('grid-cols-1');
        footerGrid.classList.add('grid-cols-2');
      }
      return;
    }
    if (adminLink) adminLink.classList.add('hidden');
    if (footerGrid) {
      footerGrid.classList.remove('grid-cols-2');
      footerGrid.classList.add('grid-cols-1');
    }
    return;
  }
  bar.classList.remove('hidden');
  if (adminLink) {
    adminLink.textContent = 'Panel Admin';
    adminLink.classList.remove('hidden');
  }
  if (footerGrid) {
    footerGrid.classList.remove('grid-cols-1');
    footerGrid.classList.add('grid-cols-2');
  }
  sel.innerHTML = state.allTeachers
    .map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`)
    .join('');
  const chosen = preferredName && state.allTeachers.includes(preferredName) ? preferredName : state.teacher?.nombre_completo;
  if (chosen && state.allTeachers.includes(chosen)) sel.value = chosen;
}

async function promptDualRoleChoice(teacherObj) {
  const scope = teacherObj?.supervisor_alcance || {};
  const semTxt = scope.all_semestres !== false ? 'Todos los semestres' : `${(scope.semestres || []).length} sem.`;
  const curTxt = scope.all_cursos !== false ? 'Todos los cursos' : `${(scope.cursos || []).length} curso(s)`;
  let selectedRole = null;

  const choice = await Swal.fire({
    width: 440,
    allowOutsideClick: false,
    allowEscapeKey: false,
    padding: '1.5rem 1.5rem 1.35rem',
    html: `<div class="text-left space-y-4">
      <div class="text-center space-y-1">
        <h3 class="text-lg font-bold text-slate-900 tracking-tight">¿Cómo deseas ingresar?</h3>
        <p class="text-[11.5px] font-medium text-slate-500 truncate">${escapeHtml(teacherObj?.nombre_completo || '')}</p>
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
          <div class="mt-2 inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[9.5px] font-semibold">${escapeHtml(semTxt)} · ${escapeHtml(curTxt)}</div>
        </button>
      </div>
    </div>`,
    confirmButtonText: 'Ingresar →',
    confirmButtonColor: '#1D4ED8',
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
  return choice.value === 'supervisor' ? 'supervisor' : 'docente';
}

async function enterPortalWithTeacher(teacherObj, preferredDocente = null, returnTo = null) {
  state.isAdmin = teacherObj.rol === 'admin';
  state.isSupervisor = !state.isAdmin && (teacherObj.rol === 'supervisor' || Boolean(teacherObj.es_supervisor));

  // Supervisor puro (sin cursos de docente): ir directo al Panel de Supervisión
  if (teacherObj.rol === 'supervisor') {
    window.location.replace('reporte.html');
    return;
  }

  if (state.isAdmin) {
    if (returnTo === 'reporte') {
      window.location.replace('reporte.html');
      return;
    }
    const target =
      (preferredDocente && state.allTeachers.includes(preferredDocente) && preferredDocente) ||
      (state.allTeachers.includes('MTRO. ANTHONY ROBLES FLORES') ? 'MTRO. ANTHONY ROBLES FLORES' : state.allTeachers[0]);
    populateAdminTeacherSwitcher(target);
    if (target) await loadTeacherWorkspace(target);
  } else {
    if (returnTo === 'reporte' && state.isSupervisor) {
      window.location.replace('reporte.html');
      return;
    }
    populateAdminTeacherSwitcher();
    state.teacher = teacherObj;
    await loadTeacherWorkspace(state.teacher.nombre_completo);
  }
}

const EYE_OPEN_SVG = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"/></svg>`;

window.togglePasswordEye = (inputId, btn, forceShow = null) => {
  const input = document.getElementById(inputId);
  if (!input) return;
  const show = forceShow !== null ? forceShow : input.type === 'password';
  input.type = show ? 'text' : 'password';
  if (btn) {
    btn.innerHTML = show ? EYE_OFF_SVG : EYE_OPEN_SVG;
    btn.title = show ? 'Ocultar contraseña' : 'Mostrar contraseña';
  }
};

window.requestSelfPasswordReset = async () => {
  const prefill = document.getElementById('teacherInput')?.value.trim() || '';
  const ask = await Swal.fire({
    icon: 'question',
    title: '¿Olvidaste tu contraseña?',
    html: `<div class="text-left text-xs text-slate-600 space-y-2.5">
      <p>Ingresa tu <strong>nombre completo</strong>, <strong>usuario</strong> o <strong>correo institucional</strong> y te enviaremos un enlace para definir una nueva contraseña.</p>
      <input id="swalSelfResetIdent" type="text" value="${escapeHtml(prefill)}" placeholder="Ej: lfernandez o apellido..." class="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-blue-500" />
    </div>`,
    showCancelButton: true,
    confirmButtonText: 'Enviar enlace a mi correo',
    cancelButtonText: 'Cancelar',
    focusConfirm: false,
    preConfirm: () => {
      const val = document.getElementById('swalSelfResetIdent')?.value.trim();
      if (!val) {
        Swal.showValidationMessage('Escribe tu usuario, nombre o correo.');
        return false;
      }
      return val;
    }
  });
  if (!ask.isConfirmed || !ask.value) return;

  try {
    const res = await fetch('/api/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: ask.value })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo procesar la solicitud.');

    await Swal.fire({
      icon: 'success',
      title: 'Revisa tu correo',
      html: `<div class="text-xs text-slate-600 space-y-2">
        <p>${json.emailSent ? `Enviamos el enlace de restablecimiento a <strong>${escapeHtml(json.maskedEmail)}</strong>.` : `Enlace enviado al buzón local de pruebas para <strong>${escapeHtml(json.maskedEmail)}</strong>.`}</p>
        <p class="text-[11px] text-slate-400">Al abrir el enlace, podrás crear tu nueva contraseña de inmediato. Si no llega en 2 minutos, revisa Spam o solicita el enlace al Administrador EPIS.</p>
      </div>`
    });
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'No se pudo enviar', text: err.message });
  }
};

const forcePwState = { mode: 'session', token: null, user: null, returnTo: null };

function openForcePasswordModal({ mode = 'session', token = null, user = null, returnTo = null }) {
  forcePwState.mode = mode;
  forcePwState.token = token;
  forcePwState.user = user;
  forcePwState.returnTo = returnTo;

  const m = document.getElementById('forcePasswordModal');
  if (!m) return;
  document.getElementById('fpTitle').textContent = mode === 'token' ? 'Restablece tu contraseña' : 'Actualiza tu contraseña';
  document.getElementById('fpUserInfo').textContent = user ? `${user.nombre_completo} (${user.usuario || ''})` : '';
  document.getElementById('fpReasonNotice').textContent = mode === 'token'
    ? 'Ingresaste desde un enlace de restablecimiento. Define ahora tu nueva contraseña personal (mínimo 6 caracteres).'
    : 'El administrador solicitó que definas una nueva contraseña personal antes de ingresar (mínimo 6 caracteres).';
  document.getElementById('fpNewPassword').value = '';
  document.getElementById('fpConfirmPassword').value = '';
  window.togglePasswordEye('fpNewPassword', document.getElementById('fpNewPassToggleBtn'), false);
  window.togglePasswordEye('fpConfirmPassword', document.getElementById('fpConfirmPassToggleBtn'), false);
  document.getElementById('fpError').textContent = '';

  const secBtn = document.getElementById('fpSecondaryBtn');
  if (secBtn) {
    secBtn.textContent = mode === 'token' ? 'Ir al login' : 'Cerrar sesión';
    secBtn.onclick = async () => {
      closeForcePasswordModal();
      if (mode === 'token') {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('reset');
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search);
      } else {
        await performLogout();
      }
    };
  }

  m.classList.remove('hidden');
  m.classList.add('flex');
  setTimeout(() => document.getElementById('fpNewPassword')?.focus(), 60);
}

function closeForcePasswordModal() {
  const m = document.getElementById('forcePasswordModal');
  if (!m) return;
  m.classList.add('hidden');
  m.classList.remove('flex');
}

window.submitForcePasswordChange = async () => {
  const newPassword = document.getElementById('fpNewPassword').value;
  const confirmPassword = document.getElementById('fpConfirmPassword').value;
  const errEl = document.getElementById('fpError');
  const btn = document.getElementById('fpSubmitBtn');
  errEl.textContent = '';

  if (newPassword.trim().length < 6) {
    errEl.textContent = 'La contraseña debe tener al menos 6 caracteres.';
    return;
  }
  if (newPassword !== confirmPassword) {
    errEl.textContent = 'Las contraseñas no coinciden.';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Guardando...';
  try {
    const res = await fetch('/api/password-reset/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: forcePwState.mode === 'token' ? forcePwState.token : undefined,
        newPassword
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo actualizar la contraseña.');

    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('reset');
    cleanUrl.searchParams.delete('returnTo');
    window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search);

    closeForcePasswordModal();
    await Swal.fire({
      icon: 'success',
      title: 'Contraseña actualizada',
      text: 'Ya puedes ingresar con tu nueva clave.',
      timer: 1500,
      showConfirmButton: false
    });

    await enterPortalWithTeacher(json.teacher, null, forcePwState.returnTo);
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Guardar y Entrar →';
  }
};

document.getElementById('fpConfirmPassword')?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') window.submitForcePasswordChange();
});

async function initApp() {
  try {
    buildMaterialLists();
    renderReportTypeControls();
    const params = new URLSearchParams(window.location.search);
    const urlSem = params.get('semestre');
    const urlDocente = params.get('docente');
    const resetToken = params.get('reset');
    const returnTo = params.get('returnTo');

    await loadSemesterContext(urlSem || '');

    if (resetToken) {
      const verifyRes = await fetch(`/api/password-reset/verify?token=${encodeURIComponent(resetToken)}`).then((r) => r.json());
      if (verifyRes.success && verifyRes.user) {
        openForcePasswordModal({ mode: 'token', token: resetToken, user: verifyRes.user, returnTo });
        return;
      }
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('reset');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search);
      await Swal.fire({
        icon: 'error',
        title: 'Enlace inválido o expirado',
        text: verifyRes.message || 'Solicita al administrador un nuevo enlace de restablecimiento.'
      });
      return;
    }

    const sessRes = await fetch('/api/session').then((r) => r.json());
    if (sessRes.authenticated && sessRes.teacher) {
      if (sessRes.teacher.must_change_password) {
        openForcePasswordModal({ mode: 'session', user: sessRes.teacher, returnTo });
        return;
      }
      await enterPortalWithTeacher(sessRes.teacher, urlDocente, returnTo);
    }
  } catch (err) {
    console.error(err);
    Swal.fire({ icon: 'error', title: 'Error de conexión', text: err.message });
  } finally {
    hideSplash();
  }
}

function buildMaterialLists() {
  const makeRows = (items) =>
    items
      .map(
        (m) => `
      <tr class="divide-x divide-slate-100 hover:bg-slate-50/70 transition-colors">
        <td class="py-2 px-3 font-medium text-slate-800">${escapeHtml(m.label)} ${m.mandatory ? '<span class="text-rose-500 font-bold">*</span>' : ''}</td>
        <td class="p-0 w-16"><label class="flex items-center justify-center w-full h-10 cursor-pointer hover:bg-blue-50/80 has-[:checked]:bg-blue-100/75 transition-colors"><input type="checkbox" id="dig_${m.key}" class="w-4 h-4 accent-blue-700 cursor-pointer" /></label></td>
        <td class="p-0 w-16"><label class="flex items-center justify-center w-full h-10 cursor-pointer hover:bg-blue-50/80 has-[:checked]:bg-blue-100/75 transition-colors"><input type="checkbox" id="imp_${m.key}" class="w-4 h-4 accent-blue-700 cursor-pointer" /></label></td>
        <td class="py-1.5 px-2 w-20 text-center"><input type="number" id="cant_${m.key}" min="0" placeholder="0" class="w-14 px-2 py-1 rounded-lg border border-slate-300 text-xs text-center tabular-nums" /></td>
      </tr>`
      )
      .join('');
  document.getElementById('material-docente-list').innerHTML = makeRows(MATERIAL_ITEMS_DOCENTE);
  document.getElementById('material-estudiante-list').innerHTML = makeRows(MATERIAL_ITEMS_ESTUDIANTE);
}

// Buscador de docentes
const teacherInput = document.getElementById('teacherInput');
const suggestionsDiv = document.getElementById('suggestions');

function normSearchStr(s) {
  return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function renderTeacherSuggestions(showAllIfEmpty = false) {
  const q = normSearchStr(teacherInput.value);
  if (!q && !showAllIfEmpty) {
    suggestionsDiv.classList.add('hidden');
    return;
  }
  const matches = q
    ? state.allTeachers.filter((t) => normSearchStr(t).includes(q)).slice(0, 14)
    : state.allTeachers.slice(0, 20);
  if (matches.length === 0) {
    suggestionsDiv.classList.add('hidden');
    return;
  }
  suggestionsDiv.innerHTML = matches
    .map(
      (t) =>
        `<button type="button" class="w-full text-left px-4 py-2.5 text-sm text-slate-800 hover:bg-blue-50 hover:text-blue-700 transition-colors font-semibold" onclick="selectTeacherFromAutocomplete('${escapeHtml(t).replace(/'/g, "\\'")}')">${escapeHtml(t)}</button>`
    )
    .join('');
  suggestionsDiv.classList.remove('hidden');
}

window.toggleTeacherSuggestions = () => {
  if (!suggestionsDiv.classList.contains('hidden')) {
    suggestionsDiv.classList.add('hidden');
  } else {
    renderTeacherSuggestions(true);
    teacherInput.focus();
  }
};

teacherInput.addEventListener('input', () => renderTeacherSuggestions(false));
teacherInput.addEventListener('focus', () => {
  if (teacherInput.value.trim()) renderTeacherSuggestions(false);
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#teacherInput') && !e.target.closest('#suggestions') && !e.target.closest('[onclick="toggleTeacherSuggestions()"]')) {
    suggestionsDiv.classList.add('hidden');
  }
});

window.selectTeacherFromAutocomplete = (name) => {
  teacherInput.value = name;
  suggestionsDiv.classList.add('hidden');
  document.getElementById('guestPasswordInput')?.focus();
};

document.getElementById('searchButton').addEventListener('click', () => handleLoginSubmit());

teacherInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    suggestionsDiv.classList.add('hidden');
    const pwEl = document.getElementById('guestPasswordInput');
    if (pwEl && !pwEl.value) pwEl.focus();
    else handleLoginSubmit();
  }
});

async function handleLoginSubmit() {
  const teacherName = teacherInput.value.trim();
  const pwEl = document.getElementById('guestPasswordInput');
  const password = pwEl ? pwEl.value : '';
  const errEl = document.getElementById('guestLoginError');
  const btn = document.getElementById('searchButton');
  if (!teacherName || !password) {
    if (errEl) errEl.textContent = 'Ingresa tu usuario (o apellido) y contraseña.';
    return;
  }
  const origCls = btn.dataset.origCls || btn.className;
  const origHtml = btn.dataset.origHtml || btn.innerHTML;
  btn.dataset.origCls = origCls;
  btn.dataset.origHtml = origHtml;

  btn.disabled = true;
  teacherInput.disabled = true;
  if (pwEl) pwEl.disabled = true;
  teacherInput.classList.add('opacity-60');
  pwEl?.classList.add('opacity-60');
  btn.className = 'inline-flex items-center justify-center gap-2.5 min-w-[220px] px-8 py-3 rounded-full bg-amber-500 text-white text-sm font-bold shadow-md ring-4 ring-amber-300/60 cursor-wait transition-all';
  btn.innerHTML = `${SAVING_SPINNER_SVG}<span>Iniciando sesión...</span>`;
  if (errEl) errEl.textContent = '';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherName, password })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'Credenciales inválidas.');

    if (json.teacher.must_change_password) {
      openForcePasswordModal({ mode: 'session', user: json.teacher });
      return;
    }
    if (json.teacher.rol === 'supervisor') {
      window.location.replace('reporte.html');
      return;
    }
    if (json.teacher.rol === 'docente' && json.teacher.es_supervisor) {
      const picked = await promptDualRoleChoice(json.teacher);
      if (picked === 'supervisor') {
        window.location.replace('reporte.html');
        return;
      }
    }
    await enterPortalWithTeacher(json.teacher);
  } catch (err) {
    if (errEl) errEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    teacherInput.disabled = false;
    if (pwEl) pwEl.disabled = false;
    teacherInput.classList.remove('opacity-60');
    pwEl?.classList.remove('opacity-60');
    btn.className = origCls;
    btn.innerHTML = origHtml;
  }
}

document.getElementById('guestPasswordInput')?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') handleLoginSubmit();
});

async function performLogout() {
  await fetch('/api/logout', { method: 'POST' });
  state.isAdmin = false;
  state.isSupervisor = false;
  state.teacher = null;
  state.courses = [];
  populateAdminTeacherSwitcher();
  const ws = document.getElementById('authenticatedWorkspace');
  ws.classList.add('hidden');
  ws.classList.remove('flex');
  document.getElementById('guestShell').classList.remove('hidden');
  teacherInput.value = '';
  const pwEl = document.getElementById('guestPasswordInput');
  if (pwEl) pwEl.value = '';
  const errEl = document.getElementById('guestLoginError');
  if (errEl) errEl.textContent = '';
}

const adminSwitcher = document.getElementById('adminTeacherSwitcher');
if (adminSwitcher) {
  adminSwitcher.addEventListener('change', async (e) => {
    if (!state.isAdmin || !e.target.value) return;
    await loadTeacherWorkspace(e.target.value);
  });
}

document.getElementById('logoutBtn').addEventListener('click', performLogout);
const sideLogoutBtn = document.getElementById('sidebarLogoutBtn');
if (sideLogoutBtn) sideLogoutBtn.addEventListener('click', performLogout);

window.toggleTeacherSidebar = (show) => {
  const sb = document.getElementById('teacherSidebar');
  const openBtn = document.getElementById('showTeacherSidebarBtn');
  if (!sb) return;
  if (show) {
    sb.classList.remove('lg:w-0', 'lg:opacity-0', 'lg:border-r-0');
    sb.classList.add('w-[268px]', 'opacity-100');
    if (openBtn) openBtn.classList.add('hidden');
  } else {
    sb.classList.remove('w-[268px]', 'opacity-100');
    sb.classList.add('lg:w-0', 'lg:opacity-0', 'lg:border-r-0');
    if (openBtn) openBtn.classList.remove('hidden');
  }
};

window.toggleTeacherMobileSidebar = (show) => {
  const sb = document.getElementById('teacherSidebar');
  const bd = document.getElementById('mobileSidebarBackdrop');
  if (!sb || !bd) return;
  sb.classList.toggle('-translate-x-full', !show);
  bd.classList.toggle('hidden', !show);
};

document.getElementById('refreshWorkspaceBtn').addEventListener('click', () => {
  if (state.teacher) loadTeacherWorkspace(state.teacher.nombre_completo);
});

async function handleSemesterChange(val) {
  showSplash(`Cargando semestre ${val}...`);
  try {
    await loadSemesterContext(val);
  } finally {
    hideSplash();
  }
}

document.getElementById('semesterSelector').addEventListener('change', (e) => handleSemesterChange(e.target.value));
const sideSemSel = document.getElementById('sidebarSemesterSelector');
if (sideSemSel) sideSemSel.addEventListener('change', (e) => handleSemesterChange(e.target.value));

async function loadTeacherWorkspace(teacherName) {
  const res = await fetch(`/api/workspace?semestre=${encodeURIComponent(state.semester)}&teacher=${encodeURIComponent(teacherName)}`);
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Error al cargar cursos del docente.');
  }

  state.teacher = json.data.details;
  state.courses = json.data.courses || [];
  state.entryReports = json.data.existingEntryReports || {};
  state.portfolioReports = json.data.existingPortfolioReports || {};
  state.docPortfolioReports = json.data.existingDocPortfolioReports || {};
  state.finalReports = json.data.existingFinalReports || {};

  document.getElementById('guestShell').classList.add('hidden');
  const ws = document.getElementById('authenticatedWorkspace');
  ws.classList.remove('hidden');
  ws.classList.add('flex');

  document.getElementById('teacherAvatarInitials').textContent = getInitials(state.teacher.nombre_completo);
  document.getElementById('authTeacherName').textContent = state.teacher.nombre_completo;
  document.getElementById('authTeacherMeta').innerHTML = `
    <span>${escapeHtml(state.teacher.grado_academico || 'Docente EPIS')}</span>
    <span>•</span>
    <span>${escapeHtml(state.teacher.correo_institucional || 'Sin correo')}</span>
    <span>•</span>
    <span class="font-medium text-blue-700">${state.courses.length} asignatura(s) en ${escapeHtml(state.semester)}</span>
  `;

  updateTeacherStats();
  renderReportTypeControls();
  renderCourses();
  if (state.selectedReportType === 'myReport') renderTeacherReportView();
}

function isCourseReviewable(c) {
  return Boolean(c && c.requiere_revision !== false);
}

function showNoRevisionNotice(course) {
  const motivo = String(course?.motivo_no_revision || '').trim() ||
    'Dirección Académica EPIS indicó que esta asignatura no corresponde a revisión de portafolio en este semestre. No requiere subir evidencias ni llenar informes.';
  Swal.fire({
    icon: 'info',
    title: 'Curso no sujeto a revisión',
    html: `
      <div class="text-center space-y-2.5 pt-1">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold">
          ⛔ No corresponde · ${escapeHtml(state.semester)}
        </div>
        <div class="text-xs font-bold text-slate-800">${escapeHtml(course?.codigo_curso || '')} · ${escapeHtml(course?.nombre_curso || '')} (Sec. ${escapeHtml(course?.seccion || '')})</div>
        <p class="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">${escapeHtml(motivo)}</p>
      </div>`,
    confirmButtonText: 'Entendido',
    confirmButtonColor: '#1D4ED8'
  });
}

function updateTeacherStats() {
  const reviewable = state.courses.filter(isCourseReviewable);
  let done = 0;
  let pending = 0;
  let none = 0;
  const activeType = state.selectedReportType === 'myReport' ? 'all' : state.selectedReportType;
  reviewable.forEach((c) => {
    const st = activeType === 'all' ? getCourseOverallStatus(c) : getCourseReportStatus(c, activeType).status;
    if (st === 'Completado') done++;
    else if (st === 'Pendiente') pending++;
    else none++;
  });
  document.getElementById('statDoneCount').textContent = done;
  document.getElementById('statPendingCount').textContent = pending;
  document.getElementById('statNewCount').textContent = none;

  const mods = ['docPortfolio', 'entryTest', 'portfolio_I', 'portfolio_II', 'portfolio_III', 'finalReport'];
  const totalDeliv = reviewable.length * mods.length;
  let doneDeliv = 0;
  reviewable.forEach((c) => {
    mods.forEach((m) => {
      if (getCourseReportStatus(c, m).status === 'Completado') doneDeliv++;
    });
  });
  const pct = totalDeliv ? Math.round((doneDeliv / totalDeliv) * 100) : 0;

  const elSem = document.getElementById('heroInlineSem');
  const elCourses = document.getElementById('heroCoursesNum');
  const elDoneD = document.getElementById('heroDoneDeliverables');
  const elPendD = document.getElementById('heroPendingDeliverables');
  const elBadge = document.getElementById('heroProgressBadge');
  const elBar = document.getElementById('heroProgressBar');

  if (elSem) elSem.textContent = state.semester;
  if (elCourses) elCourses.textContent = reviewable.length;
  if (elDoneD) elDoneD.textContent = doneDeliv;
  if (elPendD) elPendD.textContent = Math.max(0, totalDeliv - doneDeliv);
  if (elBadge) elBadge.textContent = `${pct}%`;
  if (elBar) {
    elBar.style.width = `${pct}%`;
    elBar.className = `h-full rounded-full transition-all duration-500 ${
      pct >= 100 ? 'bg-emerald-400' : pct > 0 ? 'bg-amber-400' : 'bg-sky-300/60'
    }`;
  }
}

function countCompletedForModule(modId) {
  const reviewable = state.courses.filter(isCourseReviewable);
  if (!reviewable.length) return 0;
  return reviewable.filter((c) => {
    const st = modId === 'all' ? getCourseOverallStatus(c) : getCourseReportStatus(c, modId).status;
    return st === 'Completado';
  }).length;
}

function renderReportTypeControls() {
  const docSlot = document.getElementById('docDriveSidebarSlot');
  const sidebar = document.getElementById('reportTypeSidebarList');
  const repSlot = document.getElementById('teacherReportSidebarSlot');
  const totalCourses = state.courses.filter(isCourseReviewable).length;

  const docMeta = REPORT_TYPES.find((r) => r.id === 'docPortfolio');
  if (docSlot && docMeta) {
    const activeDoc = state.selectedReportType === 'docPortfolio';
    const docDone = countCompletedForModule('docPortfolio');
    const docPct = totalCourses ? Math.round((docDone / totalCourses) * 100) : 0;
    docSlot.innerHTML = `
      <button type="button" onclick="setReportTypeFilter('docPortfolio')" class="w-full text-left p-3 rounded-xl border transition-all space-y-2 ${
        activeDoc
          ? 'bg-gradient-to-r from-teal-600 to-teal-700 border-teal-700 text-white shadow-md ring-2 ring-teal-300/80 ring-offset-1'
          : 'bg-teal-600/90 hover:bg-teal-600 border-teal-600 text-white shadow-xs opacity-95 hover:opacity-100'
      }">
        <div class="flex items-center justify-between gap-2">
          <span class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 bg-white/20 text-white">${docMeta.icon}</span>
            <span class="text-[12.5px] font-bold truncate">${docMeta.label}</span>
          </span>
          <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 ${
            activeDoc ? 'bg-white text-teal-800 shadow-2xs' : 'bg-white/20 text-white'
          }">${docDone}/${totalCourses}</span>
        </div>
        <div class="h-1.5 w-full rounded-full overflow-hidden bg-white/25">
          <div class="h-full rounded-full transition-all duration-500 bg-emerald-200" style="width:${docPct}%"></div>
        </div>
      </button>`;
  }

  if (sidebar) {
    sidebar.className = 'space-y-1 bg-slate-50/70 p-1.5 rounded-xl border border-slate-200/60';
    const reportItems = REPORT_TYPES.filter((r) => r.id !== 'docPortfolio');
    sidebar.innerHTML = reportItems
      .map((rt) => {
        const active = state.selectedReportType === rt.id;
        const doneCnt = countCompletedForModule(rt.id);
        const badgeEl = rt.num
          ? `<span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
              active ? 'bg-white text-blue-600' : 'bg-white text-blue-700 border border-slate-200'
            }">${rt.num}</span>`
          : `<span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs leading-none shrink-0 ${
              active ? 'bg-white/20 text-white' : 'bg-white text-slate-600 border border-slate-200'
            }">${rt.icon}</span>`;

        return `
          <button type="button" onclick="setReportTypeFilter('${rt.id}')" class="w-full text-left px-2.5 py-2 rounded-lg transition-all flex items-center justify-between gap-2 ${
            active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white hover:text-blue-700'
          }">
            <span class="flex items-center gap-2 min-w-0">
              ${badgeEl}
              <span class="text-[12.5px] font-semibold whitespace-nowrap">${rt.label}</span>
            </span>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums shrink-0 ${
              active ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200/70'
            }">${doneCnt}/${totalCourses}</span>
          </button>`;
      })
      .join('');
  }

  if (repSlot) {
    const activeRep = state.selectedReportType === 'myReport';
    repSlot.innerHTML = `
      <button type="button" onclick="setReportTypeFilter('myReport')" class="w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
        activeRep ? 'bg-blue-600 border-blue-600 text-white shadow-sm' : 'bg-slate-50/70 border-slate-200/60 text-slate-700 hover:bg-white hover:border-blue-200'
      }">
        <span class="flex items-center gap-2.5 min-w-0">
          <span class="w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0 ${
            activeRep ? 'bg-white/20 text-white' : 'bg-white text-teal-700 border border-slate-200'
          }">📊</span>
          <span class="text-[12.5px] font-semibold">Mi Cumplimiento</span>
        </span>
        <span class="text-[11px] ${activeRep ? 'text-blue-100' : 'text-slate-400'}">Ver →</span>
      </button>`;
  }

  const headingEl = document.getElementById('activePhaseHeading');
  if (headingEl) {
    if (state.selectedReportType === 'myReport') headingEl.textContent = 'Mi Cumplimiento';
    else {
      const activeMeta = REPORT_TYPES.find((r) => r.id === state.selectedReportType);
      if (activeMeta) headingEl.textContent = activeMeta.label;
    }
  }
}

window.setReportTypeFilter = (type) => {
  state.selectedReportType = type;
  updateTeacherStats();
  renderReportTypeControls();
  const filterBar = document.getElementById('teacherFilterBar');
  const coursesGrid = document.getElementById('courses-results');
  const reportView = document.getElementById('teacherReportView');

  if (type === 'myReport') {
    if (filterBar) filterBar.classList.add('hidden');
    if (coursesGrid) coursesGrid.classList.add('hidden');
    if (reportView) {
      reportView.classList.remove('hidden');
      renderTeacherReportView();
    }
  } else {
    if (filterBar) filterBar.classList.remove('hidden');
    if (coursesGrid) coursesGrid.classList.remove('hidden');
    if (reportView) reportView.classList.add('hidden');
    renderCourses();
  }
  if (window.innerWidth < 1024) window.toggleTeacherMobileSidebar(false);
};

document.getElementById('courseSearchInput').addEventListener('input', (e) => {
  state.courseQuery = e.target.value.trim().toLowerCase();
  renderCourses();
});

const statusSelect = document.getElementById('statusFilterSelect');
if (statusSelect) {
  statusSelect.addEventListener('change', (e) => {
    state.statusFilter = e.target.value;
    renderCourses();
  });
}

document.getElementById('resetCourseFiltersBtn').addEventListener('click', () => {
  state.statusFilter = 'all';
  state.courseQuery = '';
  document.getElementById('courseSearchInput').value = '';
  if (statusSelect) statusSelect.value = 'all';
  renderCourses();
});

function pillBadgeHtml(status, onDark = false) {
  if (onDark) {
    if (status === 'Completado') {
      return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-emerald-400/20 text-emerald-100 border border-emerald-300/30"><span class="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>Completado</span>`;
    }
    if (status === 'Pendiente') {
      return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-amber-300/20 text-amber-100 border border-amber-200/30"><span class="w-1.5 h-1.5 rounded-full bg-amber-300"></span>Pendiente</span>`;
    }
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-white/15 text-white/90 border border-white/25"><span class="w-1.5 h-1.5 rounded-full bg-rose-300"></span>Sin Registro</span>`;
  }
  if (status === 'Completado') {
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-emerald-50 text-emerald-700 border border-emerald-200/80"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Completado</span>`;
  }
  if (status === 'Pendiente') {
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-amber-50 text-amber-700 border border-amber-200/80"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Pendiente</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-rose-50 text-rose-600 border border-rose-200/80"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Sin Registro</span>`;
}

const COURSE_BANNERS = [
  {
    bg: 'bg-gradient-to-br from-sky-50 via-blue-50 to-blue-100/80 border-b border-blue-200/70',
    code: 'bg-white/95 text-blue-700 border border-blue-200',
    link: 'text-blue-700'
  },
  {
    bg: 'bg-gradient-to-br from-emerald-50 via-teal-50 to-teal-100/80 border-b border-teal-200/70',
    code: 'bg-white/95 text-teal-700 border border-teal-200',
    link: 'text-teal-700'
  }
];

function renderCourses() {
  const container = document.getElementById('courses-results');
  const filtered = state.courses.filter((c) => {
    const st = !isCourseReviewable(c)
      ? 'No corresponde'
      : state.selectedReportType === 'all'
      ? getCourseOverallStatus(c)
      : getCourseReportStatus(c, state.selectedReportType).status;
    if (state.statusFilter !== 'all' && st !== state.statusFilter) return false;
    if (state.courseQuery) {
      const hay = `${c.codigo_curso} ${c.nombre_curso} ${c.ciclo} ${c.area_academica}`.toLowerCase();
      if (!hay.includes(state.courseQuery)) return false;
    }
    return true;
  });

  document.getElementById('coursesCountLabel').textContent = `${filtered.length} curso(s)`;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">No se encontraron asignaturas con los filtros actuales.</div>`;
    return;
  }

  const allModules = [
    { type: 'docPortfolio', label: 'Evidencias Drive' },
    { type: 'entryTest', label: '1. Prueba de Entrada' },
    { type: 'portfolio_I', label: '2. Portafolio U1' },
    { type: 'portfolio_II', label: '3. Portafolio U2' },
    { type: 'portfolio_III', label: '4. Portafolio U3' },
    { type: 'finalReport', label: '5. Informe Final' }
  ];

  container.innerHTML = filtered
    .map((course, idx) => {
      const reviewable = isCourseReviewable(course);
      const banner = COURSE_BANNERS[idx % COURSE_BANNERS.length];
      const isAll = state.selectedReportType === 'all';
      const stDisplay = isAll ? getCourseOverallStatus(course) : getCourseReportStatus(course, state.selectedReportType).status;
      const singleInfo = isAll ? null : getCourseReportStatus(course, state.selectedReportType);

      if (!reviewable) {
        const motivoShort = String(course.motivo_no_revision || 'No corresponde a revisión de portafolio en este semestre.').trim();
        return `
          <article onclick="openCourseHubModal('${escapeHtml(course.id_unico)}')" class="cursor-pointer bg-slate-50/70 rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col justify-between opacity-90 hover:border-slate-300 transition-all">
            <div class="bg-slate-100/90 border-b border-slate-200/80 p-5 min-h-[120px] flex flex-col justify-between gap-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums bg-white text-slate-600 border border-slate-200">${escapeHtml(course.codigo_curso)}</span>
                  <span class="px-2 py-0.5 rounded-md bg-white/80 text-slate-600 text-[11px] font-semibold">Sec. ${escapeHtml(course.seccion)}</span>
                  <span class="text-[11px] text-slate-400 font-medium">Ciclo ${escapeHtml(course.ciclo || '-')}</span>
                </div>
                <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap bg-slate-200/80 text-slate-700 border border-slate-300/80">⛔ No corresponde</span>
              </div>
              <div>
                <h3 class="text-[15px] font-bold text-slate-700 leading-snug">${escapeHtml(course.nombre_curso)}</h3>
                <p class="text-[11px] text-slate-500 mt-1">${escapeHtml(course.area_academica || 'EPIS')} · ${course.horas || 0}h · ${course.creditos || 0} cr.</p>
              </div>
            </div>
            <div class="p-5 bg-white/80 space-y-2.5">
              <p class="text-xs text-slate-500 line-clamp-2">${escapeHtml(motivoShort)}</p>
              <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span class="text-slate-400 font-medium">Ingreso deshabilitado</span>
                <span class="font-semibold text-slate-600">Ver aviso →</span>
              </div>
            </div>
          </article>`;
      }

      const cardClick = isAll
        ? `openCourseHubModal('${escapeHtml(course.id_unico)}')`
        : `openCourseAction('${escapeHtml(course.id_unico)}','${state.selectedReportType}')`;

      let progressAndFooterHtml = '';
      if (isAll) {
        const statuses = allModules.map((m) => ({ ...m, status: getCourseReportStatus(course, m.type).status }));
        const doneMod = statuses.filter((s) => s.status === 'Completado').length;
        const pendMod = statuses.filter((s) => s.status === 'Pendiente').length;
        const pct = Math.round((doneMod / statuses.length) * 100);
        const pctColor =
          pct >= 100 ? 'text-emerald-700' : doneMod > 0 || pendMod > 0 ? 'text-amber-700' : 'text-slate-500';

        progressAndFooterHtml = `
          <div class="space-y-3">
            <div class="flex items-center justify-between text-xs">
              <span class="font-medium text-slate-500">Cumplimiento <span class="text-[10px] text-slate-400 font-normal">· acerca el cursor</span></span>
              <span class="font-bold tabular-nums ${pctColor}">${doneMod}/6 listos · ${pct}%</span>
            </div>
            <div class="grid grid-cols-6 gap-1.5">
              ${statuses
                .map((s) => {
                  const barCls =
                    s.status === 'Completado'
                      ? 'bg-emerald-500 hover:bg-emerald-600'
                      : s.status === 'Pendiente'
                      ? 'bg-amber-400 hover:bg-amber-500'
                      : 'bg-slate-200 hover:bg-slate-300';
                  return `<div role="button" tabindex="0" aria-label="${escapeHtml(s.label)}: ${escapeHtml(s.status)}" onmouseenter="showSegmentQuickMenu(event,'${escapeHtml(course.id_unico)}','${s.type}','${escapeHtml(s.label)}',false)" onmouseleave="scheduleHideSegmentQuickMenu()" onclick="event.stopPropagation();showSegmentQuickMenu(event,'${escapeHtml(course.id_unico)}','${s.type}','${escapeHtml(s.label)}',true)" oncontextmenu="event.preventDefault();event.stopPropagation();showSegmentQuickMenu(event,'${escapeHtml(course.id_unico)}','${s.type}','${escapeHtml(s.label)}',true)" class="h-3 rounded-full ${barCls} cursor-pointer transition-all hover:scale-y-125"></div>`;
                })
                .join('')}
            </div>
            <div class="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
              <span class="text-slate-400">${pendMod > 0 ? `${pendMod} en progreso` : doneMod === 6 ? 'Todo completado' : 'Clic para gestionar'}</span>
              <span class="font-bold ${banner.link}">Abrir →</span>
            </div>
          </div>`;
      } else {
        const barPct = singleInfo.status === 'Completado' ? 100 : singleInfo.status === 'Pendiente' ? 50 : 0;
        const barColor =
          singleInfo.status === 'Completado'
            ? 'bg-emerald-500'
            : singleInfo.status === 'Pendiente'
            ? 'bg-amber-400'
            : 'bg-slate-200';
        progressAndFooterHtml = `
          <div class="space-y-3">
            <div class="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full ${barColor} transition-all duration-500" style="width:${barPct}%"></div>
            </div>
            <div class="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <span class="text-xs font-medium text-slate-500">${
                singleInfo.status === 'Completado'
                  ? 'Listo · Clic para revisar'
                  : singleInfo.status === 'Pendiente'
                  ? 'En progreso'
                  : 'Clic para completar'
              }</span>
              <div class="flex items-center gap-2 shrink-0">
                ${
                  singleInfo.url
                    ? `<a href="${escapeHtml(singleInfo.url)}" target="_blank" onclick="event.stopPropagation()" class="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-semibold hover:bg-teal-100">${state.selectedReportType === 'docPortfolio' ? '📁 Carpeta Drive ↗' : '📄 Ver Informe ↗'}</a>`
                    : ''
                }
                <span class="text-xs font-bold ${banner.link}">Abrir →</span>
              </div>
            </div>
          </div>`;
      }

      return `
        <article onclick="${cardClick}" class="cursor-pointer bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md hover:border-blue-300 transition-all group">
          <div class="${banner.bg} p-5 min-h-[120px] flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${banner.code}">${escapeHtml(course.codigo_curso)}</span>
                <span class="px-2 py-0.5 rounded-md bg-white/80 text-slate-700 text-[11px] font-semibold">Sec. ${escapeHtml(course.seccion)}</span>
                <span class="text-[11px] text-slate-500 font-medium">Ciclo ${escapeHtml(course.ciclo || '-')}</span>
              </div>
              ${pillBadgeHtml(stDisplay)}
            </div>
            <div>
              <h3 class="text-[15px] font-bold text-slate-900 leading-snug group-hover:translate-x-0.5 transition-transform">${escapeHtml(course.nombre_curso)}</h3>
              <p class="text-[11px] text-slate-600 mt-1">${escapeHtml(course.area_academica || 'EPIS')} · ${course.horas || 0}h · ${course.creditos || 0} cr.</p>
            </div>
          </div>

          <div class="p-5 bg-white">
            ${progressAndFooterHtml}
          </div>
        </article>`;
    })
    .join('');
}

let segMenuHideTimer = null;
let segMenuPinned = false;

window.scheduleHideSegmentQuickMenu = () => {
  if (segMenuPinned) return;
  clearTimeout(segMenuHideTimer);
  segMenuHideTimer = setTimeout(() => {
    const m = document.getElementById('segmentQuickMenu');
    if (m && !segMenuPinned) m.classList.add('hidden');
  }, 180);
};

window.hideSegmentQuickMenu = () => {
  clearTimeout(segMenuHideTimer);
  segMenuPinned = false;
  document.getElementById('segmentQuickMenu')?.classList.add('hidden');
};

window.showSegmentQuickMenu = (ev, idUnico, type, label, pinned = false) => {
  const menu = document.getElementById('segmentQuickMenu');
  const course = state.courses.find((c) => c.id_unico === idUnico);
  if (!menu || !course) return;

  clearTimeout(segMenuHideTimer);
  if (pinned) segMenuPinned = true;

  const info = getCourseReportStatus(course, type);
  const isDoc = type === 'docPortfolio';
  const driveBtn = info.url
    ? `<a href="${escapeHtml(info.url)}" target="_blank" rel="noopener" onclick="hideSegmentQuickMenu()" class="flex items-center justify-between gap-2 w-full px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold transition-colors">
         <span>${isDoc ? '📁 Ver Carpeta Drive' : '📄 Ver Informe en Drive'}</span>
         <span aria-hidden="true">↗</span>
       </a>`
    : `<div class="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500">Sin documento en Drive todavía.</div>`;

  menu.innerHTML = `
    <div class="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
      <div class="font-bold text-slate-900 truncate">${escapeHtml(label)}</div>
      ${pillBadgeHtml(info.status)}
    </div>
    <div class="space-y-1.5">
      ${driveBtn}
      <button type="button" onclick="hideSegmentQuickMenu();openCourseAction('${escapeHtml(course.id_unico)}','${type}')" class="flex items-center justify-between gap-2 w-full px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200/80 font-semibold transition-colors">
        <span>${info.status === 'Sin Registro' ? '✏️ Completar ahora' : '✏️ Abrir / Editar'}</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>`;

  menu.classList.remove('hidden');

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const rect = ev?.currentTarget?.getBoundingClientRect?.();
  const mw = 256;
  const mh = menu.offsetHeight || 135;

  let left = pinned && ev?.clientX ? ev.clientX - mw / 2 : rect ? rect.left + rect.width / 2 - mw / 2 : 16;
  let top = pinned && ev?.clientY ? ev.clientY + 10 : rect ? rect.top - mh - 8 : 16;
  if (top < 12 && rect) top = rect.bottom + 8;
  left = Math.max(12, Math.min(vw - mw - 12, left));
  top = Math.max(12, Math.min(vh - mh - 12, top));

  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
};

(function bindSegmentQuickMenuEvents() {
  const m = document.getElementById('segmentQuickMenu');
  if (!m) return;
  m.addEventListener('mouseenter', () => clearTimeout(segMenuHideTimer));
  m.addEventListener('mouseleave', () => scheduleHideSegmentQuickMenu());
  document.addEventListener('click', (e) => {
    if (segMenuPinned && !m.contains(e.target)) hideSegmentQuickMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideSegmentQuickMenu();
  });
})();

window.openCourseHubModal = (idUnico) => {
  hideSegmentQuickMenu();
  const course = state.courses.find((c) => c.id_unico === idUnico);
  if (!course) return;
  if (!isCourseReviewable(course)) {
    showNoRevisionNotice(course);
    return;
  }
  document.getElementById('courseHubCode').textContent = `${course.codigo_curso} · Sec. ${course.seccion} · Ciclo ${course.ciclo || '-'}`;
  document.getElementById('courseHubTitle').textContent = course.nombre_curso;

  const docInfo = getCourseReportStatus(course, 'docPortfolio');
  const items = [
    { num: 1, type: 'entryTest', label: 'Prueba de Entrada' },
    { num: 2, type: 'portfolio_I', label: 'Portafolio Unidad I' },
    { num: 3, type: 'portfolio_II', label: 'Portafolio Unidad II' },
    { num: 4, type: 'portfolio_III', label: 'Portafolio Unidad III' },
    { num: 5, type: 'finalReport', label: 'Informe Final' }
  ];

  const closeHubAndOpen = (type) => `document.getElementById('courseHubModal').classList.add('hidden');document.getElementById('courseHubModal').classList.remove('flex');openCourseAction('${escapeHtml(course.id_unico)}','${type}');`;

  document.getElementById('courseHubBody').innerHTML = `
    <div onclick="${closeHubAndOpen('docPortfolio')}" role="button" tabindex="0" class="cursor-pointer w-full p-3.5 rounded-xl border border-teal-300 bg-teal-50/70 hover:bg-teal-100/80 flex items-center justify-between gap-2 text-left transition-colors">
      <div class="flex items-center gap-3 min-w-0">
        <span class="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center text-sm shrink-0">📁</span>
        <div class="text-xs font-bold text-teal-950 truncate">Evidencias Drive (45)</div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        ${docInfo.url ? `<a href="${escapeHtml(docInfo.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Abrir carpeta en Google Drive" class="px-2 py-0.5 rounded-lg bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 text-[11px] font-bold">Drive ↗</a>` : ''}
        ${pillBadgeHtml(docInfo.status)}
      </div>
    </div>

    <div class="pt-1 space-y-1.5">
      ${items
        .map((m) => {
          const info = getCourseReportStatus(course, m.type);
          return `
            <div onclick="${closeHubAndOpen(m.type)}" role="button" tabindex="0" class="cursor-pointer w-full px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 flex items-center justify-between gap-2 text-left transition-colors">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center text-xs font-extrabold shrink-0">${m.num}</span>
                <span class="text-xs font-bold text-slate-800 truncate">${m.label}</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${info.url ? `<a href="${escapeHtml(info.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Ver informe generado en Drive" class="px-2 py-0.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold">📄 Ver Informe ↗</a>` : ''}
                ${pillBadgeHtml(info.status)}
              </div>
            </div>`;
        })
        .join('')}
    </div>`;

  const modal = document.getElementById('courseHubModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
};

function buildTeacherComplianceHtml(includeKpis = true) {
  const mods = [
    { type: 'docPortfolio', label: 'Evidencias Drive', short: 'Evidencias', hex: '#0D9488' },
    { type: 'entryTest', label: '1. Entrada', short: '1. Entrada', hex: '#2563EB' },
    { type: 'portfolio_I', label: '2. Unidad I', short: '2. U1', hex: '#3B82F6' },
    { type: 'portfolio_II', label: '3. Unidad II', short: '3. U2', hex: '#6366F1' },
    { type: 'portfolio_III', label: '4. Unidad III', short: '4. U3', hex: '#0EA5E9' },
    { type: 'finalReport', label: '5. Final', short: '5. Final', hex: '#10B981' }
  ];

  const reviewable = state.courses.filter(isCourseReviewable);
  const totalDeliverables = reviewable.length * mods.length;
  let doneCount = 0;
  let pendingCount = 0;
  const modStats = mods.map((m) => ({ ...m, done: 0, total: reviewable.length }));

  reviewable.forEach((c) => {
    mods.forEach((m, idx) => {
      const st = getCourseReportStatus(c, m.type).status;
      if (st === 'Completado') {
        doneCount++;
        modStats[idx].done++;
      } else if (st === 'Pendiente') {
        pendingCount++;
      }
    });
  });
  const missingCount = Math.max(0, totalDeliverables - doneCount - pendingCount);
  const pct = totalDeliverables ? Math.round((doneCount / totalDeliverables) * 100) : 0;

  // Donut SVG math
  const r = 44;
  const circ = 2 * Math.PI * r;
  const donutSegs = [
    { label: 'Completados', count: doneCount, color: '#10B981', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { label: 'En progreso', count: pendingCount, color: '#F59E0B', pill: 'bg-amber-50 text-amber-700 border-amber-200' },
    { label: 'Sin iniciar', count: missingCount, color: '#F43F5E', pill: 'bg-rose-50 text-rose-600 border-rose-200' }
  ];
  let offset = 0;
  const donutCircles = donutSegs
    .map((s) => {
      const len = (totalDeliverables > 0 ? s.count / totalDeliverables : 0) * circ;
      const circle = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${s.color}" stroke-width="14" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" />`;
      offset += len;
      return circle;
    })
    .join('');

  const badgeCell = (courseId, type, st) => {
    const cls =
      st === 'Completado'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
        : st === 'Pendiente'
        ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
        : 'bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100';
    const txt = st === 'Completado' ? '✓ Listo' : st === 'Pendiente' ? '• Pendiente' : '— Falta';
    return `<button type="button" onclick="openCourseAction('${escapeHtml(courseId)}','${type}')" class="whitespace-nowrap px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors ${cls}">${txt}</button>`;
  };

  const kpisHtml = includeKpis
    ? `
    <div class="grid sm:grid-cols-3 gap-4">
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4">
        <div class="text-xs font-medium text-slate-500">Avance General (${escapeHtml(state.semester)})</div>
        <div class="mt-2 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-slate-900 tabular-nums">${pct}%</span>
          <span class="text-xs text-slate-500 tabular-nums">${doneCount} de ${totalDeliverables} entregas</span>
        </div>
        <div class="mt-2.5 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div class="h-full bg-teal-600 rounded-full transition-all duration-500" style="width:${pct}%"></div>
        </div>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4">
        <div class="text-xs font-medium text-slate-500">Completados</div>
        <div class="text-2xl font-bold text-emerald-700 mt-2 tabular-nums">${doneCount}</div>
        <div class="text-[11px] text-slate-400 mt-1">Listos para revisión</div>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4">
        <div class="text-xs font-medium text-slate-500">Por Completar</div>
        <div class="text-2xl font-bold text-amber-600 mt-2 tabular-nums">${pendingCount + missingCount}</div>
        <div class="text-[11px] text-slate-400 mt-1">${pendingCount} en progreso · ${missingCount} sin iniciar</div>
      </div>
    </div>

    <div class="grid lg:grid-cols-12 gap-5">
      <!-- GRÁFICO CIRCULAR DONUT -->
      <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Estado de Mis Entregas</h3>
          <p class="text-[11px] text-slate-500">Distribución global del semestre</p>
        </div>
        <div class="my-4 flex flex-col sm:flex-row items-center gap-6">
          <div class="relative w-40 h-40 shrink-0">
            <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">${donutCircles}</svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span class="text-[11px] text-slate-400">Listo</span>
              <span class="text-lg font-bold text-slate-900 tabular-nums">${pct}%</span>
              <span class="text-[11px] font-semibold text-teal-600 tabular-nums">${doneCount}/${totalDeliverables}</span>
            </div>
          </div>
          <div class="flex-1 w-full space-y-2">
            ${donutSegs
              .map(
                (s) => `
              <div class="flex items-center justify-between p-2 rounded-xl bg-slate-50/70 text-xs">
                <div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full" style="background:${s.color}"></span><span class="font-semibold text-slate-700">${s.label}</span></div>
                <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${s.pill} tabular-nums">${s.count}</span>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <!-- GRÁFICO DE BARRAS POR MÓDULO -->
      <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between">
        <div>
          <h3 class="text-sm font-bold text-slate-900">Avance por Módulo</h3>
          <p class="text-[11px] text-slate-500">Clic en cualquier barra para ir directo a ese módulo</p>
        </div>
        <div class="h-48 flex items-end justify-between gap-3 pt-6 px-2">
          ${modStats
            .map((m) => {
              const mpct = m.total ? Math.round((m.done / m.total) * 100) : 0;
              const h = Math.max(8, mpct);
              return `
                <button type="button" onclick="setReportTypeFilter('${m.type}')" class="flex-1 flex flex-col items-center gap-2 group">
                  <span class="text-[11px] font-bold tabular-nums text-slate-700 group-hover:text-blue-700">${mpct}%</span>
                  <div class="w-full max-w-[46px] h-32 bg-slate-100 rounded-xl flex items-end overflow-hidden p-1 group-hover:ring-2 group-hover:ring-blue-400/50 transition-all">
                    <div class="w-full rounded-lg transition-all duration-500" style="height:${h}%; background:${m.hex}"></div>
                  </div>
                  <span class="text-[11px] font-semibold text-slate-600 group-hover:text-blue-700 truncate">${m.short}</span>
                </button>`;
            })
            .join('')}
        </div>
      </div>
    </div>`
    : '';

  return `
    ${kpisHtml}
    <div class="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
      <div class="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div>
            <h3 class="text-sm font-bold text-slate-900">Mi Cumplimiento (${pct}%)</h3>
            <p class="text-[11px] text-slate-500">Haz clic en cualquier estado para abrir ese módulo</p>
          </div>
          <div class="hidden sm:block w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full bg-teal-600 rounded-full transition-all duration-500" style="width:${pct}%"></div>
          </div>
        </div>
        <button type="button" onclick="exportTeacherReportCsv()" class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 text-xs font-semibold text-slate-700">Exportar CSV</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-xs">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
              <th class="py-3 pl-5 pr-3">Asignatura</th>
              ${mods.map((m) => `<th class="py-3 px-2.5 text-center whitespace-nowrap">${m.label}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${state.courses
              .map((c) => {
                if (!isCourseReviewable(c)) {
                  return `
                    <tr class="bg-slate-50/60">
                      <td class="py-3 pl-5 pr-3">
                        <div class="font-bold text-slate-600">${escapeHtml(c.codigo_curso)} · ${escapeHtml(c.nombre_curso)}</div>
                        <div class="text-[11px] text-slate-400">Sec. ${escapeHtml(c.seccion)} · Ciclo ${escapeHtml(c.ciclo || '-')}</div>
                      </td>
                      <td colspan="${mods.length}" class="py-3 px-3 text-center">
                        <button type="button" onclick="openCourseHubModal('${escapeHtml(c.id_unico)}')" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 text-[11px] font-semibold">⛔ No corresponde a revisión en ${escapeHtml(state.semester)} · Ver aviso</button>
                      </td>
                    </tr>`;
                }
                return `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-3 pl-5 pr-3">
                    <div class="font-bold text-slate-800">${escapeHtml(c.codigo_curso)} · ${escapeHtml(c.nombre_curso)}</div>
                    <div class="text-[11px] text-slate-400">Sec. ${escapeHtml(c.seccion)} · Ciclo ${escapeHtml(c.ciclo || '-')}</div>
                  </td>
                  ${mods
                    .map((m) => `<td class="py-3 px-2.5 text-center">${badgeCell(c.id_unico, m.type, getCourseReportStatus(c, m.type).status)}</td>`)
                    .join('')}
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function renderTeacherReportView() {
  const el = document.getElementById('teacherReportView');
  if (!el) return;
  el.innerHTML = buildTeacherComplianceHtml(true);
}

window.exportTeacherReportCsv = () => {
  const mods = ['docPortfolio', 'entryTest', 'portfolio_I', 'portfolio_II', 'portfolio_III', 'finalReport'];
  const header = ['Codigo', 'Curso', 'Seccion', 'Carpetas Drive', 'Prueba Entrada', 'Unidad I', 'Unidad II', 'Unidad III', 'Informe Final'];
  const rows = state.courses.map((c) => [
    c.codigo_curso,
    c.nombre_curso,
    c.seccion,
    ...mods.map((m) => getCourseReportStatus(c, m).status)
  ]);
  const csv = [header, ...rows].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `mi_cumplimiento_${state.semester}.csv`;
  a.click();
};

window.openCourseAction = (idUnico, reportType) => {
  const course = state.courses.find((c) => c.id_unico === idUnico);
  if (!course) return;
  if (!isCourseReviewable(course)) {
    showNoRevisionNotice(course);
    return;
  }
  state.currentCourse = course;
  if (reportType === 'entryTest') {
    openReportModal(state.entryReports[idUnico] || null);
  } else if (reportType.startsWith('portfolio_')) {
    const unit = reportType.split('_')[1];
    state.currentPortfolioUnit = unit;
    openPortfolioModal(state.portfolioReports[`${idUnico}-${unit}`] || null, unit);
  } else if (reportType === 'docPortfolio') {
    openDocPortfolioModal();
  } else if (reportType === 'finalReport') {
    openFinalReportModal(state.finalReports[idUnico] || null);
  }
};

const SAVING_SPINNER_SVG = `<svg class="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle><path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"></path></svg>`;

function setSavingBtnState(btn, statusEl, isSaving, btnText = 'Guardando...', statusMsg = 'Guardando información y generando archivo en Drive...') {
  if (!btn) return;
  if (isSaving) {
    btn.dataset.origHtml = btn.innerHTML;
    btn.dataset.origClass = btn.className;
    btn.disabled = true;
    btn.className = 'inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-amber-500 text-white text-xs sm:text-sm font-bold shadow-md ring-4 ring-amber-300/60 cursor-wait transition-all shrink-0';
    btn.innerHTML = `${SAVING_SPINNER_SVG}<span>${escapeHtml(btnText)}</span>`;
    if (statusEl) {
      statusEl.innerHTML = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">${SAVING_SPINNER_SVG}<span>${escapeHtml(statusMsg)}</span></span>`;
    }
  } else {
    btn.disabled = false;
    if (btn.dataset.origHtml !== undefined) btn.innerHTML = btn.dataset.origHtml;
    if (btn.dataset.origClass !== undefined) btn.className = btn.dataset.origClass;
  }
}

function getPortfolioPendingHint(materiales, hasSig, hasApr) {
  const missing = [];
  if (!hasSig) missing.push('Firma digital');
  if (!hasApr) missing.push('Cantidad de aprobados');
  [...MATERIAL_ITEMS_DOCENTE, ...MATERIAL_ITEMS_ESTUDIANTE]
    .filter((m) => m.mandatory)
    .forEach((m) => {
      const it = materiales?.[m.key];
      if (!it || (!(it.dig || it.imp)) || !(Number(it.cant) > 0)) {
        missing.push(m.label);
      }
    });
  return missing.length
    ? `Falta completar (marcar Digital/Impreso y Cantidad > 0): ${missing.join(', ')}.`
    : '';
}

async function showSaveSuccessAndReturn({ modalId = null, isDocDrawer = false, reportLabel, course, status, fileUrl = null, isFolderUrl = false, customMessage = '', pendingHint = '' }) {
  if (isDocDrawer) {
    const bd = document.getElementById('docDrawerBackdrop');
    const dr = document.getElementById('docPortfolioModal');
    if (bd) { bd.classList.add('opacity-0'); bd.classList.add('hidden'); }
    if (dr) { dr.classList.add('translate-x-full'); dr.classList.add('hidden'); }
  }
  if (modalId) {
    const m = document.getElementById(modalId);
    if (m) {
      m.classList.add('hidden');
      m.classList.remove('flex');
    }
  }
  state.refreshOnClose = false;
  if (state.teacher?.nombre_completo) {
    try { await loadTeacherWorkspace(state.teacher.nombre_completo); } catch { renderCourses(); }
  } else {
    renderCourses();
  }

  const isDone = status === 'Completado';
  const courseTitle = course ? `${course.codigo_curso || course.codigo || ''} · ${course.nombre_curso || course.nombre || ''} (Sec. ${course.seccion || ''})` : '';
  const desc = customMessage || (isFolderUrl
    ? (isDone ? 'Tus carpetas obligatorias y firma quedaron verificadas al 100%.' : 'Tu firma quedó registrada. Puedes completar luego las carpetas pendientes.')
    : (isDone ? 'El informe quedó completado y se generó/actualizó su plantilla oficial en Google Drive.' : 'Se guardó el avance y su plantilla borrador en Google Drive.'));

  const driveBtnHtml = fileUrl
    ? `<a href="${escapeHtml(fileUrl)}" target="_blank" rel="noopener" class="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition-colors">
        ${isFolderUrl ? '📁 Abrir Carpeta en Google Drive ↗' : '📄 Abrir Plantilla / Informe en Drive ↗'}
      </a>`
    : '';

  const hintHtml = !isDone && pendingHint
    ? `<div class="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 text-left leading-relaxed"><strong>¿Por qué sigue Pendiente?</strong><br/>${escapeHtml(pendingHint)}</div>`
    : '';

  await Swal.fire({
    icon: isDone ? 'success' : 'info',
    title: isDone ? '¡Finalizado y Guardado!' : 'Avance Guardado',
    html: `
      <div class="text-center space-y-3 pt-1">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${isDone ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">
          ${isDone ? '✓ Completado' : '⏳ Pendiente'} · ${escapeHtml(reportLabel)}
        </div>
        ${courseTitle ? `<div class="text-xs font-semibold text-slate-700">${escapeHtml(courseTitle)}</div>` : ''}
        <p class="text-xs text-slate-500 leading-relaxed">${escapeHtml(desc)}</p>
        ${hintHtml}
        ${driveBtnHtml ? `<div class="pt-1">${driveBtnHtml}</div>` : ''}
      </div>
    `,
    confirmButtonText: 'Volver a Mis Cursos ✓',
    confirmButtonColor: '#1D4ED8'
  });
}

// Cerrar modales
document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.addEventListener('click', () => {
    const modal = btn.closest('.modal-overlay');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    if (state.refreshOnClose && state.teacher) {
      state.refreshOnClose = false;
      loadTeacherWorkspace(state.teacher.nombre_completo);
    }
  });
});

// ============================================================================
// MODAL 1: INFORME DE PRUEBA DE ENTRADA
// ============================================================================
const matriculadosInput = document.getElementById('matriculados');
const evaluadosInput = document.getElementById('evaluados');
const skillsContainer = document.getElementById('skills-container');

function openReportModal(reportInfo) {
  const modal = document.getElementById('reportModal');
  const c = state.currentCourse;
  state.currentReportId = c.id_unico;
  document.getElementById('modalTitle').textContent = 'Informe de Prueba de Entrada';
  document.getElementById('modalSubtitle').textContent = `${c.codigo_curso} - ${c.nombre_curso} (Sec. ${c.seccion}) · ${state.teacher.nombre_completo}`;
  document.getElementById('final-response').innerHTML = '';
  setModalDriveLink('entryModalDriveLink', reportInfo?.drive_file_url || null);

  matriculadosInput.value = reportInfo ? reportInfo.matriculados : '';
  evaluadosInput.value = reportInfo ? reportInfo.evaluados : '';
  const mc = reportInfo?.medidas_correctivas || {};
  document.getElementById('repaso_clase').checked = !!mc.repaso_clase;
  document.getElementById('repaso_adicional').checked = !!mc.repaso_adicional;
  document.getElementById('ejercicios_casa').checked = !!mc.ejercicios_casa;
  document.getElementById('entrega_material').checked = !!mc.entrega_material;
  document.getElementById('recomendacion_biblio').checked = !!mc.recomendacion_biblio;
  document.getElementById('otros_check').checked = !!mc.otros_check;
  document.getElementById('otros_descripcion').value = mc.otros_descripcion || '';
  document.getElementById('fecha_informe').value = reportInfo?.fecha_informe
    ? String(reportInfo.fecha_informe).slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  skillsContainer.innerHTML = '';
  const habilidades = reportInfo?.habilidades || [];
  if (habilidades.length > 0) habilidades.forEach((h) => addSkillRow(h));
  else addSkillRow();

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  setTimeout(() => {
    const canvas = document.getElementById('signature_canvas');
    entrySignaturePad = new SignaturePad(canvas, { backgroundColor: 'rgb(255,255,255)' });
    resizeCanvas(canvas, entrySignaturePad);
    entrySignaturePad.addEventListener('endStroke', recalculateEntryTest);
    initFormSignatureState('entry', reportInfo?.firma_drive_url);
    recalculateEntryTest();
  }, 60);
}

function addSkillRow(skill = null) {
  if (skillsContainer.children.length >= 5) return;
  const row = document.createElement('div');
  row.className = 'skill-row grid grid-cols-12 gap-2.5 items-center py-1.5 text-sm';
  row.innerHTML = `
    <input type="text" placeholder="Nombre del conocimiento o habilidad..." value="${escapeHtml(skill?.name || '')}" class="col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-sm" />
    <div class="col-span-2 flex items-center gap-1.5"><input type="number" min="0" data-level="deficiente" value="${skill?.deficiente_cantidad ?? ''}" class="level-input w-full px-2.5 py-2 rounded-lg border border-slate-300 text-center text-sm tabular-nums" /><span data-level="deficiente-p" class="text-xs font-semibold text-slate-500 w-10 text-right tabular-nums">0%</span></div>
    <div class="col-span-2 flex items-center gap-1.5"><input type="number" min="0" data-level="suficiente" value="${skill?.suficiente_cantidad ?? ''}" class="level-input w-full px-2.5 py-2 rounded-lg border border-slate-300 text-center text-sm tabular-nums" /><span data-level="suficiente-p" class="text-xs font-semibold text-slate-500 w-10 text-right tabular-nums">0%</span></div>
    <div class="col-span-2 flex items-center gap-1.5"><input type="number" min="0" data-level="bueno" value="${skill?.bueno_cantidad ?? ''}" class="level-input w-full px-2.5 py-2 rounded-lg border border-slate-300 text-center text-sm tabular-nums" /><span data-level="bueno-p" class="text-xs font-semibold text-slate-500 w-10 text-right tabular-nums">0%</span></div>
    <span data-level="total-p" class="col-span-1 text-center py-1.5 rounded-lg text-xs font-bold tabular-nums">0%</span>
    <button type="button" class="btn-remove-skill col-span-1 text-slate-500 hover:text-rose-600 font-bold text-base py-1">✕</button>`;
  skillsContainer.appendChild(row);
}

document.getElementById('addSkillBtn').addEventListener('click', () => { addSkillRow(); recalculateEntryTest(); });
skillsContainer.addEventListener('click', (e) => {
  if (e.target.classList.contains('btn-remove-skill') && skillsContainer.children.length > 1) {
    e.target.closest('.skill-row').remove();
    recalculateEntryTest();
  }
});
document.getElementById('reportModal').addEventListener('input', recalculateEntryTest);

document.getElementById('clear_signature_btn').addEventListener('click', () => {
  const wrap = document.getElementById('signature_pad_wrapper');
  const existWrap = document.getElementById('existing_signature_wrapper');
  signatureState.entry = { existingUrl: null, uploadedBase64: null };
  if (!wrap.classList.contains('hidden') && entrySignaturePad) {
    entrySignaturePad.clear();
  } else {
    existWrap.classList.add('hidden');
    wrap.classList.remove('hidden');
    document.getElementById('clear_signature_btn').textContent = 'Limpiar Firma';
    setTimeout(() => {
      entrySignaturePad = new SignaturePad(document.getElementById('signature_canvas'), { backgroundColor: 'rgb(255,255,255)' });
      resizeCanvas(document.getElementById('signature_canvas'), entrySignaturePad);
      entrySignaturePad.addEventListener('endStroke', recalculateEntryTest);
    }, 40);
  }
  recalculateEntryTest();
});

function recalculateEntryTest() {
  const mat = parseInt(matriculadosInput.value) || 0;
  const eva = parseInt(evaluadosInput.value) || 0;
  if (evaluadosInput) evaluadosInput.max = Math.max(0, mat);

  const evaHint = document.getElementById('entrada_evaluados_hint');
  if (evaHint) {
    evaHint.textContent = `${eva} de ${mat}`;
    evaHint.className = `text-[11px] font-semibold tabular-nums ${eva > mat && mat > 0 ? 'text-rose-600' : 'text-blue-700'}`;
  }

  const valMsg = document.getElementById('validation-message');
  let valid = true;
  let complete = eva > 0 && skillsContainer.children.length > 0;
  if (document.getElementById('existing_signature_wrapper').classList.contains('hidden') && (!entrySignaturePad || entrySignaturePad.isEmpty())) {
    complete = false;
  }

  valMsg.textContent = '';
  if (eva > mat && mat > 0) {
    valid = false;
    valMsg.textContent = 'Evaluados no puede superar a Matriculados.';
  }

  let rowIncomplete = false;
  document.querySelectorAll('.skill-row').forEach((row) => {
    const defIn = row.querySelector('[data-level="deficiente"]');
    const sufIn = row.querySelector('[data-level="suficiente"]');
    const bueIn = row.querySelector('[data-level="bueno"]');
    const def = parseInt(defIn.value) || 0;
    const suf = parseInt(sufIn.value) || 0;
    const bue = parseInt(bueIn.value) || 0;
    const sum = def + suf + bue;
    if (eva > 0) {
      defIn.max = Math.max(0, eva - suf - bue);
      sufIn.max = Math.max(0, eva - def - bue);
      bueIn.max = Math.max(0, eva - def - suf);
    }

    const pDef = eva > 0 ? (def / eva) * 100 : 0;
    const pSuf = eva > 0 ? (suf / eva) * 100 : 0;
    const pBue = eva > 0 ? (bue / eva) * 100 : 0;
    const pTot = pDef + pSuf + pBue;

    row.querySelector('[data-level="deficiente-p"]').textContent = pDef.toFixed(0) + '%';
    row.querySelector('[data-level="suficiente-p"]').textContent = pSuf.toFixed(0) + '%';
    row.querySelector('[data-level="bueno-p"]').textContent = pBue.toFixed(0) + '%';
    const totEl = row.querySelector('[data-level="total-p"]');
    totEl.textContent = eva > 0 ? `${sum}/${eva}` : `${pTot.toFixed(0)}%`;
    totEl.title = `${pTot.toFixed(0)}% (${sum} de ${eva} evaluados)`;
    totEl.className = 'col-span-1 text-center py-1.5 rounded-lg text-xs font-bold tabular-nums ' +
      (pTot > 100.1 ? 'pct-bg-red' : pTot >= 99.9 ? 'pct-bg-green' : pTot > 0 ? 'pct-bg-yellow' : 'bg-slate-100 text-slate-500');

    if (eva > 0 && sum > eva) valid = false;
    if (eva > 0 && sum < eva) rowIncomplete = true;
    if (eva === 0 || sum !== eva || !row.querySelector('input[type="text"]').value.trim()) complete = false;
  });

  if (valid && mat > 0 && eva < mat) {
    const diff = mat - eva;
    setStudentNotice('entryStudentNotice', 'warn',
      `⚠️ Evaluados: <strong>${eva}</strong> de <strong>${mat}</strong> matriculados (${diff} alumno(s) pendiente(s) o no evaluado(s))${rowIncomplete ? ` · Además, falta distribuir los <strong>${eva}</strong> evaluados en los niveles de Conocimiento.` : '.'}`);
  } else if (valid && eva > 0 && rowIncomplete) {
    setStudentNotice('entryStudentNotice', 'warn',
      `⚠️ Evaluados completos (<strong>${eva}</strong> de <strong>${mat}</strong>), pero falta distribuir alumnos en los niveles de Conocimiento (<strong>Deficiente + Suficiente + Bueno = ${eva}</strong>).`);
  } else if (valid && mat > 0 && eva === mat && !rowIncomplete && skillsContainer.children.length > 0) {
    setStudentNotice('entryStudentNotice', 'ok',
      `✅ Distribución completa: <strong>${eva}</strong> de <strong>${mat}</strong> alumnos evaluados y asignados correctamente en cada nivel.`);
  } else {
    setStudentNotice('entryStudentNotice', 'hidden');
  }

  if (!valMsg.textContent && !valid) valMsg.textContent = 'La suma por fila supera al total de evaluados.';
  updateBadgeIndicator(document.getElementById('entryTestStatusIndicator'), complete);
  const firstSkill = skillsContainer.querySelector('input[type="text"]')?.value.trim();
  document.getElementById('saveReportBtn').disabled = !valid || eva <= 0 || mat <= 0 || !firstSkill;
}

document.getElementById('saveReportBtn').addEventListener('click', async () => {
  const btn = document.getElementById('saveReportBtn');
  const statusEl = document.getElementById('final-response');
  setSavingBtnState(btn, statusEl, true, 'Guardando informe...', 'Guardando datos y generando plantilla en Google Drive...');
  const eva = parseInt(evaluadosInput.value) || 0;
  const existing = state.entryReports[state.currentCourse.id_unico];

  const payload = {
    reportType: 'entryTest',
    data: {
      semestre: state.semester,
      course: state.currentCourse,
      docente: state.teacher,
      matriculados: matriculadosInput.value,
      evaluados: evaluadosInput.value,
      skills: Array.from(document.querySelectorAll('.skill-row'))
        .map((r) => {
          const def = parseInt(r.querySelector('[data-level="deficiente"]').value) || 0;
          const suf = parseInt(r.querySelector('[data-level="suficiente"]').value) || 0;
          const bue = parseInt(r.querySelector('[data-level="bueno"]').value) || 0;
          return {
            name: r.querySelector('input[type="text"]').value.trim(),
            deficiente_cantidad: def,
            deficiente_porcentaje: eva > 0 ? def / eva : 0,
            suficiente_cantidad: suf,
            suficiente_porcentaje: eva > 0 ? suf / eva : 0,
            bueno_cantidad: bue,
            bueno_porcentaje: eva > 0 ? bue / eva : 0,
            total_porcentaje: eva > 0 ? (def + suf + bue) / eva : 0
          };
        })
        .filter((s) => s.name),
      correctiveMeasures: {
        repaso_clase: document.getElementById('repaso_clase').checked,
        repaso_adicional: document.getElementById('repaso_adicional').checked,
        ejercicios_casa: document.getElementById('ejercicios_casa').checked,
        entrega_material: document.getElementById('entrega_material').checked,
        recomendacion_biblio: document.getElementById('recomendacion_biblio').checked,
        otros_check: document.getElementById('otros_check').checked,
        otros_descripcion: document.getElementById('otros_descripcion').value,
        fecha: document.getElementById('fecha_informe').value
      },
      ...getSignaturePayload('entry', existing?.firma_drive_url)
    }
  };

  try {
    const res = await fetch('/api/reports/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);
    state.entryReports[state.currentCourse.id_unico] = json.record;
    updateBadgeIndicator(document.getElementById('entryTestStatusIndicator'), json.status === 'Completado');
    await showSaveSuccessAndReturn({
      modalId: 'reportModal',
      reportLabel: 'Prueba de Entrada',
      course: state.currentCourse,
      status: json.status,
      fileUrl: json.url || json.record?.drive_file_url || null,
      isFolderUrl: false
    });
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span class="text-rose-600">${escapeHtml(err.message)}</span>`;
  } finally {
    setSavingBtnState(btn, statusEl, false);
  }
});

// ============================================================================
// MODAL 2: PORTAFOLIO POR UNIDAD
// ============================================================================
function openPortfolioModal(reportInfo, unit) {
  const modal = document.getElementById('portfolioModal');
  const c = state.currentCourse;
  state.currentPortfolioUnit = unit;
  state.currentReportId = `${c.id_unico}-${unit}`;

  document.getElementById('portfolioModalTitle').textContent = `Portafolio por Unidad ${unit}`;
  document.getElementById('portfolioModalSubtitle').textContent = `${c.codigo_curso} - ${c.nombre_curso} (Sec. ${c.seccion}) · ${state.teacher.nombre_completo}`;
  document.getElementById('final-response-portfolio').innerHTML = '';
  setModalDriveLink('portfolioModalDriveLink', reportInfo?.drive_file_url || null);

  document.getElementById('p_matriculados').value = reportInfo ? reportInfo.matriculados : '';
  document.getElementById('p_retirados').value = reportInfo ? reportInfo.retirados : '';
  document.getElementById('p_abandono').value = reportInfo ? reportInfo.abandono : '';
  document.getElementById('p_aprobados').value = reportInfo ? reportInfo.aprobados : '';
  document.getElementById('fecha_entrega_portfolio').value = reportInfo?.fecha_entrega
    ? String(reportInfo.fecha_entrega).slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const mats = reportInfo?.materiales || {};
  ALL_MATERIAL_KEYS.forEach((k) => {
    const m = mats[k] || {};
    document.getElementById(`dig_${k}`).checked = !!m.dig;
    document.getElementById(`imp_${k}`).checked = !!m.imp;
    document.getElementById(`cant_${k}`).value = m.cant || '';
  });

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  setTimeout(() => {
    const canvas = document.getElementById('signature_canvas_portfolio');
    portfolioSignaturePad = new SignaturePad(canvas, { backgroundColor: 'rgb(255,255,255)' });
    resizeCanvas(canvas, portfolioSignaturePad);
    portfolioSignaturePad.addEventListener('endStroke', calculatePortfolio);
    initFormSignatureState('portfolio', reportInfo?.firma_drive_url);
    calculatePortfolio();
  }, 60);
}

document.getElementById('portfolioModal').addEventListener('input', calculatePortfolio);

document.getElementById('clear_signature_btn_portfolio').addEventListener('click', () => {
  const wrap = document.getElementById('signature_pad_wrapper_portfolio');
  const existWrap = document.getElementById('existing_signature_wrapper_portfolio');
  signatureState.portfolio = { existingUrl: null, uploadedBase64: null };
  if (!wrap.classList.contains('hidden') && portfolioSignaturePad) {
    portfolioSignaturePad.clear();
  } else {
    existWrap.classList.add('hidden');
    wrap.classList.remove('hidden');
    document.getElementById('clear_signature_btn_portfolio').textContent = 'Limpiar Firma';
    setTimeout(() => {
      portfolioSignaturePad = new SignaturePad(document.getElementById('signature_canvas_portfolio'), { backgroundColor: 'rgb(255,255,255)' });
      resizeCanvas(document.getElementById('signature_canvas_portfolio'), portfolioSignaturePad);
      portfolioSignaturePad.addEventListener('endStroke', calculatePortfolio);
    }, 40);
  }
  calculatePortfolio();
});

function updateDistributionHints(prefix, mat, ret, aba, apr) {
  const asis = Math.max(0, mat - ret - aba);
  const des = Math.max(0, asis - apr);
  const maxRet = Math.max(0, mat - aba);
  const maxAba = Math.max(0, mat - ret);

  const retIn = document.getElementById(`${prefix}_retirados`);
  const abaIn = document.getElementById(`${prefix}_abandono`);
  const aprIn = document.getElementById(`${prefix}_aprobados`);
  if (retIn) retIn.max = maxRet;
  if (abaIn) abaIn.max = maxAba;
  if (aprIn) aprIn.max = asis;

  const setHint = (id, txt, cls) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt;
    el.className = `text-[11px] font-semibold tabular-nums ${cls}`;
  };

  setHint(`${prefix}_retirados_hint`, `${ret} de ${maxRet}`, ret > maxRet ? 'text-rose-600' : 'text-blue-700');
  setHint(`${prefix}_abandono_hint`, `${aba} de ${maxAba}`, aba > maxAba ? 'text-rose-600' : 'text-blue-700');
  setHint(`${prefix}_asisten_hint`, `${asis} de ${mat}`, 'text-teal-700');
  setHint(`${prefix}_aprobados_hint`, `${apr} de ${asis}`, apr > asis ? 'text-rose-600' : 'text-blue-700');
  setHint(`${prefix}_desaprobados_hint`, `${des} de ${asis}`, 'text-slate-500');
}

function setStudentNotice(id, tone, html = '') {
  const el = document.getElementById(id);
  if (!el) return;
  if (tone === 'hidden') {
    el.classList.add('hidden');
    return;
  }
  const palette = tone === 'ok'
    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
    : 'bg-amber-50 border-amber-200 text-amber-900';
  el.className = `rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${palette}`;
  el.innerHTML = html;
}

function updateSummaryStudentNotice(noticeId, { valid, mat, ret, aba, apr, asis, des, aprRaw }) {
  if (valid && mat > 0 && aprRaw === '') {
    setStudentNotice(noticeId, 'warn',
      `⚠️ Declaraste <strong>${mat}</strong> matriculados (<strong>${asis}</strong> asisten): falta completar cuántos alumnos aprobaron (<strong>${asis}</strong> por distribuir).`);
  } else if (valid && mat > 0 && aprRaw !== '') {
    const off = (ret || aba) ? ` + <strong>${ret}</strong> retirados + <strong>${aba}</strong> abandono` : '';
    setStudentNotice(noticeId, 'ok',
      `✅ Distribución completa: <strong>${mat}</strong> matriculados = <strong>${asis}</strong> asisten (<strong>${apr}</strong> aprobados + <strong>${des}</strong> desaprobados)${off}.`);
  } else {
    setStudentNotice(noticeId, 'hidden');
  }
}

function calculatePortfolio() {
  const mat = parseInt(document.getElementById('p_matriculados').value) || 0;
  const ret = parseInt(document.getElementById('p_retirados').value) || 0;
  const aba = parseInt(document.getElementById('p_abandono').value) || 0;
  const aprRaw = document.getElementById('p_aprobados').value;
  const apr = parseInt(aprRaw) || 0;

  const asis = mat - ret - aba;
  const des = asis - apr;
  document.getElementById('p_asisten').value = asis >= 0 ? asis : 0;
  document.getElementById('p_desaprobados').value = des >= 0 ? des : 0;
  updateDistributionHints('p', mat, ret, aba, apr);

  const pct = (v) => (mat > 0 ? ((v / mat) * 100).toFixed(1) + '%' : '0%');
  document.getElementById('p_matriculados_span').textContent = pct(mat);
  document.getElementById('p_retirados_span').textContent = pct(ret);
  document.getElementById('p_abandono_span').textContent = pct(aba);
  document.getElementById('p_asisten_span').textContent = pct(Math.max(0, asis));
  document.getElementById('p_aprobados_span').textContent = pct(apr);
  document.getElementById('p_desaprobados_span').textContent = pct(Math.max(0, des));

  let valid = true;
  let msg = '';
  if (asis < 0) { valid = false; msg = 'Retirados y abandonos superan a matriculados.'; }
  else if (des < 0) { valid = false; msg = 'Aprobados superan a quienes asisten.'; }
  document.getElementById('portfolioValidationMsg').textContent = msg;
  document.getElementById('savePortfolioBtn').disabled = !valid || mat <= 0;

  updateSummaryStudentNotice('portfolioStudentNotice', { valid, mat, ret, aba, apr, asis, des, aprRaw });

  const mandatoryKeys = [...MATERIAL_ITEMS_DOCENTE, ...MATERIAL_ITEMS_ESTUDIANTE].filter((x) => x.mandatory).map((x) => x.key);
  let complete = valid && mat > 0 && aprRaw !== '';
  if (complete) {
    for (const k of mandatoryKeys) {
      const chk = document.getElementById(`dig_${k}`).checked || document.getElementById(`imp_${k}`).checked;
      const cnt = parseInt(document.getElementById(`cant_${k}`).value) || 0;
      if (!chk || cnt <= 0) { complete = false; break; }
    }
  }
  if (document.getElementById('existing_signature_wrapper_portfolio').classList.contains('hidden') && (!portfolioSignaturePad || portfolioSignaturePad.isEmpty())) {
    complete = false;
  }
  updateBadgeIndicator(document.getElementById('portfolioStatusIndicator'), complete);
}

document.getElementById('savePortfolioBtn').addEventListener('click', async () => {
  const btn = document.getElementById('savePortfolioBtn');
  const statusEl = document.getElementById('final-response-portfolio');
  setSavingBtnState(btn, statusEl, true, 'Guardando portafolio...', `Guardando Unidad ${state.currentPortfolioUnit} y generando plantilla en Drive...`);
  const existing = state.portfolioReports[state.currentReportId];

  const materiales = {};
  ALL_MATERIAL_KEYS.forEach((k) => {
    materiales[k] = {
      dig: document.getElementById(`dig_${k}`).checked,
      imp: document.getElementById(`imp_${k}`).checked,
      cant: parseInt(document.getElementById(`cant_${k}`).value) || 0
    };
  });

  try {
    const res = await fetch('/api/reports/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportType: `portfolio_${state.currentPortfolioUnit}`,
        data: {
          semestre: state.semester,
          course: state.currentCourse,
          docente: state.teacher,
          matriculados: document.getElementById('p_matriculados').value,
          retirados: document.getElementById('p_retirados').value,
          abandono: document.getElementById('p_abandono').value,
          aprobados: document.getElementById('p_aprobados').value,
          materiales,
          fecha_entrega: document.getElementById('fecha_entrega_portfolio').value,
          ...getSignaturePayload('portfolio', existing?.firma_drive_url)
        }
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);
    state.portfolioReports[state.currentReportId] = json.record;
    updateBadgeIndicator(document.getElementById('portfolioStatusIndicator'), json.status === 'Completado');
    const hasSigPort = !document.getElementById('existing_signature_wrapper_portfolio').classList.contains('hidden') || (portfolioSignaturePad && !portfolioSignaturePad.isEmpty());
    const hasAprPort = document.getElementById('p_aprobados').value.trim() !== '';
    await showSaveSuccessAndReturn({
      modalId: 'portfolioModal',
      reportLabel: `Portafolio Unidad ${state.currentPortfolioUnit}`,
      course: state.currentCourse,
      status: json.status,
      fileUrl: json.url || json.record?.drive_file_url || null,
      isFolderUrl: false,
      pendingHint: json.status === 'Pendiente' ? getPortfolioPendingHint(materiales, hasSigPort, hasAprPort) : ''
    });
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span class="text-rose-600">${escapeHtml(err.message)}</span>`;
  } finally {
    setSavingBtnState(btn, statusEl, false);
  }
});

// ============================================================================
// DRAWER 3: DOCUMENTACIÓN DE PORTAFOLIO (SUBIDA MÚLTIPLE EN 2DO PLANO + DRIVE)
// ============================================================================
const MAX_DIRECT_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB por archivo directo
const uploadState = {
  queue: [],
  active: null,
  total: 0,
  done: 0,
  errors: {},
  pickerTarget: null,
  pendingExternalSync: false,
  lastDoneMsg: ''
};

function isUploadBusy() {
  return Boolean(uploadState.active || uploadState.queue.length > 0);
}

window.addEventListener('beforeunload', (e) => {
  if (isUploadBusy()) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('focus', () => {
  const modal = document.getElementById('docPortfolioModal');
  if (modal && !modal.classList.contains('hidden') && uploadState.pendingExternalSync && !isUploadBusy()) {
    uploadState.pendingExternalSync = false;
    syncDocPortfolioQuietly();
  }
});

async function syncDocPortfolioQuietly() {
  const c = state.currentCourse;
  if (!c) return;
  const noticeEl = document.getElementById('driveActionNotice');
  if (noticeEl) {
    noticeEl.textContent = '⟳ Sincronizando cambios recientes desde Google Drive...';
    noticeEl.className = 'px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800';
  }
  try {
    const res = await fetch('/api/doc-portfolio/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre: state.semester, course: c, docente: state.teacher, forceDriveSync: true })
    });
    const json = await res.json();
    if (res.ok && json.success) {
      state.docPortfolioReports[c.id_unico] = json.reportData;
      updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
      updateTeacherStats();
      renderReportTypeControls();
      renderDocPortfolioFolders();
      renderCourses();
      if (noticeEl) {
        noticeEl.textContent = '✓ Carpetas sincronizadas desde Google Drive.';
        noticeEl.className = 'px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800';
        setTimeout(() => { if (noticeEl.textContent.includes('sincronizadas')) noticeEl.classList.add('hidden'); }, 4500);
      }
    }
  } catch (err) {
    console.error('Auto-sync error:', err);
  }
}

function renderUploadBanner() {
  const banner = document.getElementById('bgUploadBanner');
  if (!banner) return;

  if (isUploadBusy()) {
    const cur = uploadState.active;
    const pct = uploadState.total ? Math.min(99, Math.round((uploadState.done / uploadState.total) * 100)) : 10;
    const label = cur ? `${escapeHtml(cur.file.name)} (${escapeHtml(cur.folderLabel)})` : 'Preparando...';
    banner.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold text-blue-900 truncate">⬆️ Subiendo en segundo plano (${uploadState.done + 1}/${uploadState.total}): ${label}</span>
        <span class="text-[11px] font-semibold text-blue-700 shrink-0">No cierres esta pestaña</span>
      </div>
      <div class="h-1.5 w-full rounded-full bg-blue-200/80 overflow-hidden">
        <div class="h-full rounded-full bg-blue-600 transition-all duration-300" style="width:${Math.max(12, pct)}%"></div>
      </div>`;
    banner.className = 'px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1.5';
    return;
  }

  if (uploadState.lastDoneMsg) {
    banner.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="font-semibold text-emerald-800">${escapeHtml(uploadState.lastDoneMsg)}</span>
        <button type="button" onclick="uploadState.lastDoneMsg='';renderUploadBanner();" class="text-emerald-700 font-bold">✕</button>
      </div>`;
    banner.className = 'px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs';
    return;
  }

  banner.classList.add('hidden');
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`No se pudo leer el archivo "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function enqueueFilesForFolder(folderKey, folderLabel, fileList) {
  const files = Array.from(fileList || []);
  if (!files.length || !state.currentReportId) return;
  uploadState.lastDoneMsg = '';

  const oversized = [];
  const validFiles = [];
  for (const f of files) {
    if (f.size > MAX_DIRECT_UPLOAD_BYTES) {
      const mb = (f.size / (1024 * 1024)).toFixed(1);
      oversized.push(`"${f.name}" (${mb} MB) supera el límite de 15 MB. Súbelo directo usando Drive ↗.`);
    } else if (f.size === 0) {
      oversized.push(`"${f.name}" está vacío (0 bytes).`);
    } else {
      validFiles.push(f);
    }
  }

  if (oversized.length > 0) {
    uploadState.errors[folderKey] = { message: oversized.join(' '), failedItems: [] };
  } else {
    delete uploadState.errors[folderKey];
  }

  for (const f of validFiles) {
    uploadState.queue.push({
      idUnico: state.currentReportId,
      folderKey,
      folderLabel,
      file: f
    });
    uploadState.total++;
  }

  renderUploadBanner();
  renderDocPortfolioFolders();
  if (!uploadState.active) processUploadQueue();
}

async function processUploadQueue() {
  if (uploadState.active || uploadState.queue.length === 0) return;

  let uploadedOkInRun = 0;
  while (uploadState.queue.length > 0) {
    const job = uploadState.queue.shift();
    uploadState.active = job;
    renderUploadBanner();
    renderDocPortfolioFolders();

    try {
      const fileBase64 = await readFileAsBase64(job.file);
      const res = await fetch('/api/doc-portfolio/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idUnico: job.idUnico,
          folderKey: job.folderKey,
          fileName: job.file.name,
          mimeType: job.file.type || 'application/octet-stream',
          fileBase64
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Error al subir a Google Drive.');

      state.docPortfolioReports[job.idUnico] = json.reportData;
      state.refreshOnClose = true;
      uploadedOkInRun++;

      if (state.currentReportId === job.idUnico) {
        updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
      }
      updateTeacherStats();
      renderReportTypeControls();
      renderCourses();
    } catch (err) {
      const prev = uploadState.errors[job.folderKey];
      uploadState.errors[job.folderKey] = {
        message: `${job.file.name}: ${err.message}`,
        failedItems: [...(prev?.failedItems || []), job]
      };
    } finally {
      uploadState.done++;
      uploadState.active = null;
      renderUploadBanner();
      renderDocPortfolioFolders();
    }
  }

  if (uploadedOkInRun > 0 && Object.keys(uploadState.errors).length === 0) {
    uploadState.lastDoneMsg = `✓ ${uploadedOkInRun} archivo(s) subidos a Google Drive y actualizados en el sistema.`;
  }
  uploadState.total = 0;
  uploadState.done = 0;
  renderUploadBanner();
  renderDocPortfolioFolders();
}

window.triggerFolderFilePicker = (folderKey, folderLabel) => {
  uploadState.pickerTarget = { folderKey, folderLabel };
  const input = document.getElementById('docFilePickerInput');
  if (!input) return;
  input.value = '';
  input.click();
};

const docPickerInput = document.getElementById('docFilePickerInput');
if (docPickerInput) {
  docPickerInput.addEventListener('change', (e) => {
    if (uploadState.pickerTarget && e.target.files?.length) {
      enqueueFilesForFolder(uploadState.pickerTarget.folderKey, uploadState.pickerTarget.folderLabel, e.target.files);
    }
    e.target.value = '';
  });
}

window.handleFolderDrop = (e, folderKey, folderLabel) => {
  e.preventDefault();
  e.currentTarget.classList.remove('ring-2', 'ring-blue-400', 'bg-blue-50/60');
  if (e.dataTransfer?.files?.length) {
    enqueueFilesForFolder(folderKey, folderLabel, e.dataTransfer.files);
  }
};

window.retryFolderUpload = (folderKey) => {
  const errObj = uploadState.errors[folderKey];
  if (!errObj?.failedItems?.length) return;
  const items = [...errObj.failedItems];
  delete uploadState.errors[folderKey];
  for (const job of items) {
    uploadState.queue.push(job);
    uploadState.total++;
  }
  renderUploadBanner();
  renderDocPortfolioFolders();
  if (!uploadState.active) processUploadQueue();
};

window.dismissFolderError = (folderKey) => {
  delete uploadState.errors[folderKey];
  renderDocPortfolioFolders();
};

let docDrawerHideTimer = null;
async function openDocPortfolioModal(forceDriveSync = false) {
  const c = state.currentCourse;
  state.currentReportId = c.id_unico;
  if (docDrawerHideTimer) {
    clearTimeout(docDrawerHideTimer);
    docDrawerHideTimer = null;
  }
  const bd = document.getElementById('docDrawerBackdrop');
  const dr = document.getElementById('docPortfolioModal');
  bd.classList.remove('hidden');
  dr.classList.remove('hidden');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bd.classList.remove('opacity-0');
      dr.classList.remove('translate-x-full');
    });
  });
  document.getElementById('docPortfolioModalTitle').textContent = 'Evidencias en Drive';
  document.getElementById('docPortfolioModalSubtitle').textContent = `${c.codigo_curso} · ${c.nombre_curso} (Sec. ${c.seccion})`;
  document.getElementById('final-response-doc-portfolio').innerHTML = '';
  setModalDriveLink('docPortfolioDriveLink', state.docPortfolioReports[c.id_unico]?.drive_course_folder_url || null, true);

  const noticeEl = document.getElementById('driveActionNotice');
  if (noticeEl) {
    if (forceDriveSync) {
      noticeEl.textContent = 'Sincronizando archivos reales desde Google Drive...';
      noticeEl.className = 'px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-800';
    } else {
      noticeEl.classList.add('hidden');
    }
  }
  renderUploadBanner();

  const container = document.getElementById('doc-portfolio-form-container');
  container.innerHTML = `<div class="py-12 text-center text-slate-500">Cargando carpetas...</div>`;

  try {
    const res = await fetch('/api/doc-portfolio/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semestre: state.semester, course: c, docente: state.teacher, forceDriveSync })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);

    state.docPortfolioReports[c.id_unico] = json.reportData;
    setModalDriveLink('docPortfolioDriveLink', json.reportData?.drive_course_folder_url || null, true);
    updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
    renderDocPortfolioFolders();

    if (forceDriveSync && noticeEl) {
      noticeEl.textContent = '✓ Carpetas sincronizadas desde Google Drive.';
      noticeEl.className = 'px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800';
      setTimeout(() => { if (noticeEl.textContent.includes('sincronizadas')) noticeEl.classList.add('hidden'); }, 4500);
    }

    // Mantener firma abierta por defecto para comodidad del docente (y ocultable sin perder trazos)
    window.toggleDocSignaturePanel(true);
    setTimeout(() => {
      const canvas = document.getElementById('signature_canvas_doc');
      docPortfolioSignaturePad = new SignaturePad(canvas, { backgroundColor: 'rgb(255,255,255)' });
      resizeCanvas(canvas, docPortfolioSignaturePad, true);
      initFormSignatureState('doc', json.reportData.firma_drive_url);
      updateDocSigCompactPill(Boolean(json.reportData.firma_drive_url));
    }, 60);
  } catch (err) {
    container.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 text-rose-700 font-semibold">${escapeHtml(err.message)}</div>`;
  }
}

window.closeDocPortfolioModal = () => {
  if (isUploadBusy()) {
    Swal.fire({
      icon: 'warning',
      title: 'Subida en progreso',
      text: `Aún se están subiendo ${uploadState.queue.length + (uploadState.active ? 1 : 0)} archivo(s) a Google Drive. Espera un momento a que terminen para no perderlos.`,
      confirmButtonText: 'Entendido'
    });
    return;
  }
  const bd = document.getElementById('docDrawerBackdrop');
  const dr = document.getElementById('docPortfolioModal');
  bd.classList.add('opacity-0');
  dr.classList.add('translate-x-full');
  if (docDrawerHideTimer) clearTimeout(docDrawerHideTimer);
  docDrawerHideTimer = setTimeout(() => {
    bd.classList.add('hidden');
    dr.classList.add('hidden');
    docDrawerHideTimer = null;
  }, 280);
  if (state.refreshOnClose && state.teacher) {
    state.refreshOnClose = false;
    loadTeacherWorkspace(state.teacher.nombre_completo);
  }
};

window.setDocFilterTab = (tab) => {
  state.docFilterTab = tab;
  document.querySelectorAll('.doctab').forEach((b) => {
    const act = b.dataset.doctab === tab;
    b.className = act ? 'doctab px-2.5 py-1 rounded-md bg-white text-slate-900 shadow-2xs' : 'doctab px-2.5 py-1 rounded-md text-slate-600';
  });
  renderDocPortfolioFolders();
};

window.toggleDocCatAccordion = (cat) => {
  state.openDocCategories[cat] = !state.openDocCategories[cat];
  renderDocPortfolioFolders();
};

document.getElementById('refresh-doc-status').addEventListener('click', () => openDocPortfolioModal(true));

document.getElementById('clear_signature_btn_doc').addEventListener('click', () => {
  const wrap = document.getElementById('signature_pad_wrapper_doc');
  const existWrap = document.getElementById('existing_signature_wrapper_doc');
  signatureState.doc = { existingUrl: null, uploadedBase64: null };
  if (!wrap.classList.contains('hidden') && docPortfolioSignaturePad) {
    docPortfolioSignaturePad.clear();
  } else {
    existWrap.classList.add('hidden');
    wrap.classList.remove('hidden');
    document.getElementById('clear_signature_btn_doc').textContent = 'Limpiar Firma';
    setTimeout(() => {
      docPortfolioSignaturePad = new SignaturePad(document.getElementById('signature_canvas_doc'), { backgroundColor: 'rgb(255,255,255)' });
      resizeCanvas(document.getElementById('signature_canvas_doc'), docPortfolioSignaturePad);
    }, 40);
  }
});

function renderDocPortfolioFolders() {
  const report = state.docPortfolioReports[state.currentReportId];
  if (!report) return;
  const carpetas = report.carpetas || {};
  const q = (document.getElementById('docFolderSearch').value || '').trim().toLowerCase();

  const grouped = {};
  state.folderCatalog.forEach((f) => {
    const st = carpetas[f.key] || { url: '#', count: 0, names: [], na: false };
    const isOk = Number(st.count || 0) > 0 || st.na === true;
    if (state.docFilterTab === 'mandatory' && !f.obligatorio) return;
    if (state.docFilterTab === 'missing' && (!f.obligatorio || isOk)) return;
    if (q) {
      const hay = `${f.etiqueta} ${f.categoria} ${f.subcategoria} ${(st.names || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return;
    }
    if (!grouped[f.categoria]) grouped[f.categoria] = [];
    grouped[f.categoria].push({ meta: f, data: st });
  });

  const container = document.getElementById('doc-portfolio-form-container');
  const cats = Object.keys(grouped);
  if (cats.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-slate-500">No hay carpetas que coincidan con el filtro.</div>`;
    return;
  }

  container.innerHTML = cats
    .map((cat) => {
      const items = grouped[cat];
      const doneInCat = items.filter((i) => Number(i.data.count || 0) > 0 || i.data.na).length;
      const isOpen = q ? true : !!state.openDocCategories[cat];

      return `
        <div class="rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
          <button type="button" onclick="toggleDocCatAccordion('${escapeHtml(cat)}')" class="w-full px-5 py-3.5 bg-[#F7F9FC] hover:bg-blue-50/50 flex items-center justify-between text-left transition-colors">
            <div class="flex items-center flex-wrap gap-2">
              <span class="text-base font-bold text-slate-900">${escapeHtml(cat)}</span>
              <span class="text-xs font-medium text-slate-500 tabular-nums">${doneInCat}/${items.length} con evidencia</span>
            </div>
            <span class="text-slate-500 font-bold text-base">${isOpen ? '▾' : '▸'}</span>
          </button>
          <div class="${isOpen ? '' : 'hidden'} divide-y divide-slate-100">
            ${items
              .map(({ meta, data }) => {
                const count = Number(data.count || 0);
                const badge =
                  count > 0
                    ? `<span class="whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">✅ ${count} archivo(s)</span>`
                    : `<span class="whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold ${
                        meta.obligatorio ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-slate-50 text-slate-600 border border-slate-200'
                      }">${meta.obligatorio ? '❌ Falta' : 'Opcional'}</span>`;

                const rawItems =
                  Array.isArray(data.items) && data.items.length
                    ? data.items
                    : Array.isArray(data.names)
                    ? data.names.map((n) => ({ id: '', name: n, url: '' }))
                    : [];

                const filesList =
                  count > 0 && rawItems.length
                    ? `<div class="mt-2 space-y-1 pl-1">${rawItems
                        .map((item) => {
                          const fName = item.name || 'Archivo';
                          const fId = item.id || '';
                          const nameHtml = item.url
                            ? `<a href="${escapeHtml(item.url)}" target="_blank" class="text-xs text-blue-700 hover:underline truncate">${escapeHtml(fName)} ↗</a>`
                            : `<span class="text-xs text-slate-700 truncate">${escapeHtml(fName)}</span>`;
                          return `<div class="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50/90 border border-slate-200/70 max-w-md">
                            <div class="flex items-center gap-1.5 min-w-0">
                              <span class="text-[11px]">${item.isFolder ? '📁' : '📄'}</span>
                              ${nameHtml}
                            </div>
                            <button type="button" data-folder="${escapeHtml(meta.key)}" data-file-id="${escapeHtml(fId)}" data-file-name="${escapeHtml(fName)}" onclick="deleteFolderFile(this.dataset.folder, this.dataset.fileId, this.dataset.fileName)" title="Eliminar archivo de Drive" class="shrink-0 px-1.5 py-0.5 rounded text-xs text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors">🗑️</button>
                          </div>`;
                        })
                        .join('')}</div>`
                    : '';

                const safeLabel = escapeHtml(meta.etiqueta).replace(/'/g, "\\'");
                const isUploadingHere = uploadState.active?.folderKey === meta.key && uploadState.active?.idUnico === state.currentReportId;
                const queuedHere = uploadState.queue.filter((qItem) => qItem.folderKey === meta.key && qItem.idUnico === state.currentReportId).length;
                const folderErr = uploadState.errors[meta.key];

                const uploadStatusChip = isUploadingHere
                  ? `<span class="whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">⬆️ Subiendo...</span>`
                  : queuedHere > 0
                  ? `<span class="whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">⏳ ${queuedHere} en cola</span>`
                  : '';

                const errorBlock = folderErr
                  ? `<div class="mt-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
                      <span class="min-w-0">❌ ${escapeHtml(folderErr.message)}</span>
                      <div class="flex items-center gap-1.5 shrink-0">
                        ${folderErr.failedItems?.length ? `<button type="button" onclick="retryFolderUpload('${meta.key}')" class="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold hover:bg-rose-700">Reintentar</button>` : ''}
                        <button type="button" onclick="dismissFolderError('${meta.key}')" class="text-rose-500 font-bold px-1">✕</button>
                      </div>
                    </div>`
                  : '';

                return `
                  <div ondragover="event.preventDefault();this.classList.add('ring-2','ring-blue-400','bg-blue-50/60');" ondragleave="this.classList.remove('ring-2','ring-blue-400','bg-blue-50/60');" ondrop="handleFolderDrop(event,'${meta.key}','${safeLabel}')" class="px-5 py-3 flex flex-col gap-2 hover:bg-slate-50/60 transition-colors">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="text-sm font-semibold text-slate-800">${escapeHtml(meta.etiqueta)}</span>
                          ${meta.obligatorio ? '<span class="text-rose-500 font-bold">*</span>' : ''}
                          ${uploadStatusChip}
                        </div>
                        ${filesList}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                        ${badge}
                        <button type="button" onclick="triggerFolderFilePicker('${meta.key}','${safeLabel}')" class="whitespace-nowrap px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#2563EB] text-white text-xs font-semibold shadow-sm transition-colors">Subir / Arrastrar</button>
                        <button type="button" onclick="openDriveFolderForUpload('${escapeHtml(data.url || '#')}','${safeLabel}')" title="Abrir carpeta en Google Drive (para archivos > 15 MB)" class="whitespace-nowrap px-2.5 py-1.5 rounded-lg bg-teal-50 border border-teal-200 hover:bg-teal-100 text-xs font-semibold text-teal-800">Drive ↗</button>
                      </div>
                    </div>
                    ${errorBlock}
                  </div>`;
              })
              .join('')}
          </div>
        </div>`;
    })
    .join('');
}

window.deleteFolderFile = async (folderKey, fileId, fileName) => {
  const conf = await Swal.fire({
    icon: 'warning',
    title: '¿Eliminar archivo?',
    html: `<div class="text-sm text-slate-700">Se eliminará <strong>${escapeHtml(fileName)}</strong> de Google Drive y se actualizará el registro del curso.</div>`,
    showCancelButton: true,
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#DC2626'
  });
  if (!conf.isConfirmed) return;

  const noticeEl = document.getElementById('driveActionNotice');
  if (noticeEl) {
    noticeEl.textContent = `Eliminando "${fileName}" de Google Drive...`;
    noticeEl.className = 'px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900';
  }

  try {
    const res = await fetch('/api/doc-portfolio/delete-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idUnico: state.currentReportId, folderKey, fileId, fileName })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'No se pudo eliminar el archivo.');

    state.docPortfolioReports[state.currentReportId] = json.reportData;
    state.refreshOnClose = true;
    updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
    updateTeacherStats();
    renderReportTypeControls();
    renderDocPortfolioFolders();
    renderCourses();
    if (noticeEl) {
      noticeEl.textContent = `✓ Se eliminó "${fileName}" de Google Drive.`;
      noticeEl.className = 'px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-900';
      setTimeout(() => noticeEl.classList.add('hidden'), 4500);
    }
  } catch (err) {
    Swal.fire({ icon: 'error', title: 'Error al eliminar', text: err.message });
    if (noticeEl) noticeEl.className = 'hidden';
  }
};

let docDrawerWide = false;
window.toggleDocDrawerWidth = () => {
  const drawer = document.getElementById('docPortfolioModal');
  const btn = document.getElementById('docDrawerExpandBtn');
  if (!drawer) return;
  docDrawerWide = !docDrawerWide;
  drawer.style.width = docDrawerWide ? 'min(880px, 78vw)' : '700px';
  if (btn) btn.textContent = docDrawerWide ? '⤡ Normal' : '⤢ Ampliar';
};

function initDocDrawerResize() {
  const drawer = document.getElementById('docPortfolioModal');
  const handle = document.getElementById('docDrawerResizeHandle');
  if (!drawer || !handle) return;
  handle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const onMove = (ev) => {
      const maxW = Math.min(920, Math.floor(window.innerWidth * 0.8));
      const nextW = Math.min(Math.max(480, window.innerWidth - ev.clientX), maxW);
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

window.openDriveFolderForUpload = (url, label) => {
  if (!url || url === '#') {
    Swal.fire({ icon: 'info', title: 'Carpeta no vinculada', text: 'Primero presiona Sincronizar Drive para enlazar la carpeta.' });
    return;
  }
  uploadState.pendingExternalSync = true;
  window.open(url, '_blank', 'noopener');
  const noticeEl = document.getElementById('driveActionNotice');
  if (noticeEl) {
    noticeEl.innerHTML = `Se abrió <strong>${escapeHtml(label)}</strong> en Google Drive. Al volver se sincronizará solo.`;
    noticeEl.className = 'px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900';
  }
};

window.simulateDriveUpload = async (folderKey, shortLabel) => {
  const fileName = `${shortLabel.replace(/[^a-zA-Z0-9]/g, '_')}_${state.currentCourse.codigo_curso}_${state.semester}.pdf`;
  const res = await fetch('/api/doc-portfolio/simulate-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idUnico: state.currentReportId, folderKey, fileName })
  });
  const json = await res.json();
  if (json.success) {
    state.docPortfolioReports[state.currentReportId] = json.reportData;
    state.refreshOnClose = true;
    updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
    renderDocPortfolioFolders();
    renderCourses();
  }
};

window.toggleFolderNa = async (folderKey, markNa) => {
  const res = await fetch('/api/doc-portfolio/simulate-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idUnico: state.currentReportId, folderKey, markNa, naReason: markNa ? 'No aplica al curso' : '' })
  });
  const json = await res.json();
  if (json.success) {
    state.docPortfolioReports[state.currentReportId] = json.reportData;
    state.refreshOnClose = true;
    updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.reportData.estado_informe === 'Completado');
    renderDocPortfolioFolders();
    renderCourses();
  }
};

function updateDocSigCompactPill(hasSaved) {
  const pill = document.getElementById('docSigCompactPill');
  if (!pill) return;
  const open = !document.getElementById('docSignatureBody')?.classList.contains('hidden');
  if (hasSaved) {
    pill.textContent = open ? '✓ Ocultar ▴' : '✓ Mostrar ▾';
    pill.className = 'px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold';
  } else {
    pill.textContent = open ? 'Ocultar ▴' : 'Firmar ▾';
    pill.className = 'px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 text-[10px] font-bold';
  }
}

window.toggleDocSignaturePanel = (forceOpen = null) => {
  const body = document.getElementById('docSignatureBody');
  if (!body) return;
  const shouldOpen = forceOpen !== null ? forceOpen : body.classList.contains('hidden');
  body.classList.toggle('hidden', !shouldOpen);
  if (shouldOpen && docPortfolioSignaturePad) {
    const canvas = document.getElementById('signature_canvas_doc');
    if (canvas) {
      setTimeout(() => resizeCanvas(canvas, docPortfolioSignaturePad, true), 20);
    }
  }
  const existing = state.docPortfolioReports[state.currentReportId];
  updateDocSigCompactPill(Boolean(existing?.firma_drive_url) || (docPortfolioSignaturePad && !docPortfolioSignaturePad.isEmpty()));
};

document.getElementById('saveDocPortfolioBtn').addEventListener('click', async () => {
  const btn = document.getElementById('saveDocPortfolioBtn');
  const existWrap = document.getElementById('existing_signature_wrapper_doc');
  const existing = state.docPortfolioReports[state.currentReportId];
  const hasSig = !existWrap.classList.contains('hidden') || (docPortfolioSignaturePad && !docPortfolioSignaturePad.isEmpty());
  if (!hasSig) {
    window.toggleDocSignaturePanel(true);
    document.getElementById('final-response-doc-portfolio').innerHTML = `<span class="text-rose-600 font-semibold">La firma es obligatoria.</span>`;
    return;
  }

  const statusEl = document.getElementById('final-response-doc-portfolio');
  setSavingBtnState(btn, statusEl, true, 'Verificando Drive...', 'Verificando carpetas, subiendo firma y actualizando estado...');
  try {
    const res = await fetch('/api/doc-portfolio/finalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uniqueId: state.currentReportId,
        ...getSignaturePayload('doc', existing?.firma_drive_url)
      })
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);
    state.docPortfolioReports[state.currentReportId] = json.reportData;
    updateBadgeIndicator(document.getElementById('docPortfolioStatusIndicator'), json.status === 'Completado');
    await showSaveSuccessAndReturn({
      isDocDrawer: true,
      reportLabel: 'Evidencias en Drive (45 carpetas)',
      course: state.currentCourse,
      status: json.status,
      fileUrl: json.reportData?.drive_course_folder_url || null,
      isFolderUrl: true,
      customMessage: json.message
    });
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span class="text-rose-600">${escapeHtml(err.message)}</span>`;
  } finally {
    setSavingBtnState(btn, statusEl, false);
  }
});

// ============================================================================
// MODAL 4: INFORME FINAL DE CURSO
// ============================================================================
function openFinalReportModal(reportInfo) {
  const modal = document.getElementById('finalReportModal');
  const c = state.currentCourse;
  state.currentReportId = c.id_unico;

  document.getElementById('finalReportModalTitle').textContent = 'Informe Final de Curso';
  document.getElementById('finalReportModalSubtitle').textContent = `${c.codigo_curso} - ${c.nombre_curso} (Sec. ${c.seccion}) · ${state.teacher.nombre_completo}`;
  document.getElementById('final-response-final-report').innerHTML = '';
  setModalDriveLink('finalReportModalDriveLink', reportInfo?.drive_file_url || null);

  modal.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach((el) => (el.value = ''));
  modal.querySelectorAll('input[type="radio"], input[type="checkbox"]').forEach((el) => (el.checked = false));

  if (reportInfo) {
    const res = reportInfo.resumen || {};
    document.getElementById('if_matriculados').value = res.cantidad_matriculados ?? '';
    document.getElementById('if_retirados').value = res.cantidad_retirados ?? '';
    document.getElementById('if_abandono').value = res.cantidad_abandono ?? '';
    document.getElementById('if_aprobados').value = res.cantidad_aprobados ?? '';
    document.getElementById('if_porc_silabo').value = res.pct_cumplimiento_silabo ?? '';
    document.getElementById('if_practicas_realizadas').value = res.cant_practicas_realizadas ?? '';
    document.getElementById('if_lab_realizadas').value = res.cant_laboratorios_realizados ?? '';
    document.getElementById('if_proyectos_realizados').value = res.cant_proyectos_realizados ?? '';
    document.getElementById('if_nota_alta').value = res.nota_final_alta ?? '';
    document.getElementById('if_nota_promedio').value = res.nota_final_promedio ?? '';
    document.getElementById('if_nota_baja').value = res.nota_final_baja ?? '';

    const logs = reportInfo.logros || {};
    for (let i = 1; i <= 5; i++) {
      const ra = logs[`ra${i}`] || {};
      document.getElementById(`if_ra${i}_nombre`).value = ra.nombre || '';
      if (ra.nivel) {
        const rad = document.querySelector(`input[name="if_ra${i}_nivel"][value="${ra.nivel}"]`);
        if (rad) rad.checked = true;
      }
    }

    const obs = reportInfo.observaciones || {};
    Object.keys(obs).forEach((k) => {
      const el = document.getElementById(`if_${k}`);
      if (el) el.value = obs[k] || '';
    });

    const av = reportInfo.aula_virtual || {};
    Object.keys(av).forEach((k) => {
      const el = document.getElementById(`if_${k}`);
      if (!el) return;
      if (el.type === 'checkbox') {
        const raw = String(av[k] ?? '').trim().toLowerCase();
        el.checked = Boolean(raw) && !['no', '0', 'false', '-', 'n/a', 'ninguno', 'ninguna'].includes(raw);
      } else {
        el.value = av[k] || '';
      }
    });
  }

  document.getElementById('if_fecha_informe').value = reportInfo?.fecha_informe
    ? String(reportInfo.fecha_informe).slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  setTimeout(() => {
    const canvas = document.getElementById('signature_canvas_final');
    finalReportSignaturePad = new SignaturePad(canvas, { backgroundColor: 'rgb(255,255,255)' });
    resizeCanvas(canvas, finalReportSignaturePad);
    finalReportSignaturePad.addEventListener('endStroke', calculateFinalSummary);
    initFormSignatureState('final', reportInfo?.firma_drive_url);
    calculateFinalSummary();
  }, 60);
}

document.getElementById('finalReportModal').addEventListener('input', calculateFinalSummary);

document.getElementById('clear_signature_btn_final').addEventListener('click', () => {
  const wrap = document.getElementById('signature_pad_wrapper_final');
  const existWrap = document.getElementById('existing_signature_wrapper_final');
  signatureState.final = { existingUrl: null, uploadedBase64: null };
  if (!wrap.classList.contains('hidden') && finalReportSignaturePad) {
    finalReportSignaturePad.clear();
  } else {
    existWrap.classList.add('hidden');
    wrap.classList.remove('hidden');
    document.getElementById('clear_signature_btn_final').textContent = 'Limpiar Firma';
    setTimeout(() => {
      finalReportSignaturePad = new SignaturePad(document.getElementById('signature_canvas_final'), { backgroundColor: 'rgb(255,255,255)' });
      resizeCanvas(document.getElementById('signature_canvas_final'), finalReportSignaturePad);
      finalReportSignaturePad.addEventListener('endStroke', calculateFinalSummary);
    }, 40);
  }
  calculateFinalSummary();
});

function calculateFinalSummary() {
  const mat = parseInt(document.getElementById('if_matriculados').value) || 0;
  const ret = parseInt(document.getElementById('if_retirados').value) || 0;
  const aba = parseInt(document.getElementById('if_abandono').value) || 0;
  const apr = parseInt(document.getElementById('if_aprobados').value) || 0;
  const asis = mat - ret - aba;
  const des = asis - apr;

  document.getElementById('if_asisten').value = asis >= 0 ? asis : 0;
  document.getElementById('if_desaprobados').value = des >= 0 ? des : 0;
  updateDistributionHints('if', mat, ret, aba, apr);

  const pct = (v) => (mat > 0 ? ((v / mat) * 100).toFixed(1) + '%' : '0%');
  document.getElementById('if_matriculados_span').textContent = pct(mat);
  document.getElementById('if_retirados_span').textContent = pct(ret);
  document.getElementById('if_abandono_span').textContent = pct(aba);
  document.getElementById('if_asisten_span').textContent = pct(Math.max(0, asis));
  document.getElementById('if_aprobados_span').textContent = pct(apr);
  document.getElementById('if_desaprobados_span').textContent = pct(Math.max(0, des));

  let valid = true;
  let msg = '';
  if (asis < 0) { valid = false; msg = 'Retirados y abandono superan matriculados.'; }
  else if (des < 0) { valid = false; msg = 'Aprobados superan a quienes asisten.'; }
  document.getElementById('finalReportValidationMsg').textContent = msg;
  document.getElementById('saveFinalReportBtn').disabled = !valid || mat <= 0;

  const ifAprRaw = document.getElementById('if_aprobados').value;
  updateSummaryStudentNotice('finalStudentNotice', { valid, mat, ret, aba, apr, asis, des, aprRaw: ifAprRaw });

  const hasSig = !document.getElementById('existing_signature_wrapper_final').classList.contains('hidden') || (finalReportSignaturePad && !finalReportSignaturePad.isEmpty());
  const hasSilabo = document.getElementById('if_porc_silabo').value.trim() !== '';
  let hasRa = false;
  for (let i = 1; i <= 5; i++) {
    if (document.getElementById(`if_ra${i}_nombre`).value.trim() && document.querySelector(`input[name="if_ra${i}_nivel"]:checked`)) {
      hasRa = true;
      break;
    }
  }
  updateBadgeIndicator(document.getElementById('finalReportStatusIndicator'), Boolean(valid && mat > 0 && hasSig && hasSilabo && hasRa));
}

document.getElementById('saveFinalReportBtn').addEventListener('click', async () => {
  const btn = document.getElementById('saveFinalReportBtn');
  const statusEl = document.getElementById('final-response-final-report');
  setSavingBtnState(btn, statusEl, true, 'Guardando informe...', 'Guardando Informe Final y generando plantilla en Google Drive...');
  const existing = state.finalReports[state.currentReportId];

  const mat = parseInt(document.getElementById('if_matriculados').value) || 0;
  const ret = parseInt(document.getElementById('if_retirados').value) || 0;
  const aba = parseInt(document.getElementById('if_abandono').value) || 0;
  const asis = parseInt(document.getElementById('if_asisten').value) || 0;
  const apr = parseInt(document.getElementById('if_aprobados').value) || 0;
  const des = parseInt(document.getElementById('if_desaprobados').value) || 0;
  const pNum = (v) => (mat > 0 ? Number((v / mat).toFixed(4)) : 0);

  const payload = {
    reportType: 'finalReport',
    data: {
      semestre: state.semester,
      course: state.currentCourse,
      docente: state.teacher,
      fecha_informe: document.getElementById('if_fecha_informe').value,
      resumen: {
        cantidad_matriculados: mat, pct_matriculados: pNum(mat),
        cantidad_retirados: ret, pct_retirados: pNum(ret),
        cantidad_abandono: aba, pct_abandono: pNum(aba),
        cantidad_asisten: asis, pct_asisten: pNum(asis),
        cantidad_aprobados: apr, pct_aprobados: pNum(apr),
        cantidad_desaprobados: des, pct_desaprobados: pNum(des),
        pct_cumplimiento_silabo: document.getElementById('if_porc_silabo').value,
        cant_practicas_realizadas: Number(document.getElementById('if_practicas_realizadas').value) || 0,
        cant_laboratorios_realizados: Number(document.getElementById('if_lab_realizadas').value) || 0,
        cant_proyectos_realizados: Number(document.getElementById('if_proyectos_realizados').value) || 0,
        nota_final_alta: Number(document.getElementById('if_nota_alta').value) || 0,
        nota_final_promedio: Number(document.getElementById('if_nota_promedio').value) || 0,
        nota_final_baja: Number(document.getElementById('if_nota_baja').value) || 0
      },
      logros: {
        ra1: { nombre: document.getElementById('if_ra1_nombre').value, nivel: document.querySelector('input[name="if_ra1_nivel"]:checked')?.value || null },
        ra2: { nombre: document.getElementById('if_ra2_nombre').value, nivel: document.querySelector('input[name="if_ra2_nivel"]:checked')?.value || null },
        ra3: { nombre: document.getElementById('if_ra3_nombre').value, nivel: document.querySelector('input[name="if_ra3_nivel"]:checked')?.value || null },
        ra4: { nombre: document.getElementById('if_ra4_nombre').value, nivel: document.querySelector('input[name="if_ra4_nivel"]:checked')?.value || null },
        ra5: { nombre: document.getElementById('if_ra5_nombre').value, nivel: document.querySelector('input[name="if_ra5_nivel"]:checked')?.value || null }
      },
      observaciones: {
        obs_motivo_no_logro: document.getElementById('if_obs_motivo_no_logro').value,
        obs_estudiantes: document.getElementById('if_obs_estudiantes').value,
        obs_asistencia: document.getElementById('if_obs_asistencia').value,
        obs_silabo: document.getElementById('if_obs_silabo').value,
        obs_administrativas: document.getElementById('if_obs_administrativas').value,
        obs_competencias: document.getElementById('if_obs_competencias').value,
        obs_mejora_continua: document.getElementById('if_obs_mejora_continua').value,
        obs_actualizacion_docente: document.getElementById('if_obs_actualizacion_docente').value,
        obs_recomendaciones: document.getElementById('if_obs_recomendaciones').value
      },
      aula_virtual: {
        av_material_curso: document.getElementById('if_av_material_curso').checked ? 'X' : '',
        av_cuestionarios: document.getElementById('if_av_cuestionarios').checked ? 'X' : '',
        av_tareas: document.getElementById('if_av_tareas').checked ? 'X' : '',
        av_foros: document.getElementById('if_av_foros').checked ? 'X' : '',
        av_examenes: document.getElementById('if_av_examenes').checked ? 'X' : '',
        av_slideshow: document.getElementById('if_av_slideshow').checked ? 'X' : ''
      },
      ...getSignaturePayload('final', existing?.firma_drive_url)
    }
  };

  try {
    const res = await fetch('/api/reports/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message);
    state.finalReports[state.currentReportId] = json.record;
    updateBadgeIndicator(document.getElementById('finalReportStatusIndicator'), json.status === 'Completado');
    await showSaveSuccessAndReturn({
      modalId: 'finalReportModal',
      reportLabel: 'Informe Final de Curso',
      course: state.currentCourse,
      status: json.status,
      fileUrl: json.url || json.record?.drive_file_url || null,
      isFolderUrl: false
    });
  } catch (err) {
    if (statusEl) statusEl.innerHTML = `<span class="text-rose-600">${escapeHtml(err.message)}</span>`;
  } finally {
    setSavingBtnState(btn, statusEl, false);
  }
});

setupSignatureCanvasSync();
initDocDrawerResize();
initApp();
