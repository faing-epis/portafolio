// Matriz Detallada de 45 Carpetas Google Drive servida desde Supabase RPC

const state = {
  rows: [],
  catalog: [],
  scope: 'mandatory' // 'mandatory' (30) | 'all' (45) | 'silabos' (2)
};

const CAT_BADGES = {
  '1. Info General': 'bg-sky-50 text-sky-800',
  '2. Prueba de Entrada': 'bg-amber-50 text-amber-800',
  '3. Sílabos': 'bg-emerald-50 text-emerald-800',
  '4. Unidad I': 'bg-indigo-50 text-indigo-800',
  '5. Unidad II': 'bg-violet-50 text-violet-800',
  '6. Unidad III': 'bg-teal-50 text-teal-800'
};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function hideSplash() {
  const s = document.getElementById('splashScreen');
  s.classList.add('opacity-0', 'pointer-events-none');
  setTimeout(() => s.classList.add('hidden'), 260);
}

window.toggleSidebar = (show) => {
  document.getElementById('sidebar').classList.toggle('lg:hidden', !show);
  document.getElementById('showSidebarBtn').classList.toggle('hidden', show);
};

window.toggleMobileSidebar = (open) => {
  document.getElementById('sidebar').classList.toggle('-translate-x-full', !open);
  document.getElementById('mobileSidebarBackdrop').classList.toggle('hidden', !open);
};

window.setMatrixScope = (scope) => {
  state.scope = scope;
  document.querySelectorAll('.scope-btn').forEach((b) => {
    const act = b.dataset.scope === scope;
    b.className = act
      ? 'scope-btn w-full text-left px-3 py-2.5 rounded-xl bg-[#1D4ED8] text-white transition-all flex items-center justify-between'
      : 'scope-btn w-full text-left px-3 py-2.5 rounded-xl text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-between';
    const sub = b.querySelector('div > div:nth-child(2)');
    if (sub) sub.className = act ? 'text-[10px] text-blue-100' : 'text-[10px] text-slate-400';
  });
  renderMatrix();
};

async function loadDetailedData() {
  const sem = document.getElementById('semester-selector').value;
  try {
    const res = await fetch(`/api/reports/detailed?semestre=${encodeURIComponent(sem)}`);
    if (res.status === 401) {
      window.location.href = 'reporte.html';
      return;
    }
    const json = await res.json();
    if (!json.success) throw new Error(json.message);
    state.rows = json.data || [];
    state.catalog = json.catalog || [];
    renderMatrix();
  } catch (err) {
    alert('Error cargando matriz: ' + err.message);
  } finally {
    hideSplash();
  }
}

function getVisibleColumns() {
  if (state.scope === 'silabos') return state.catalog.filter((c) => c.key === 'url_silabo_upt' || c.key === 'url_silabo_icacit');
  if (state.scope === 'mandatory') return state.catalog.filter((c) => c.obligatorio);
  return state.catalog;
}

function getCourseComputedStatus(row) {
  if (state.scope === 'silabos') {
    if (row.estado_general === 'Sin Registro') return 'Sin Registro';
    const u = row.carpetas?.url_silabo_upt;
    const i = row.carpetas?.url_silabo_icacit;
    const okU = (u?.count > 0) || u?.na;
    const okI = (i?.count > 0) || i?.na;
    return okU && okI ? 'Completado' : 'Pendiente';
  }
  return row.estado_general;
}

function renderMatrix() {
  const q = (document.getElementById('matrixSearch').value || '').trim().toLowerCase();
  const rows = q ? state.rows.filter((r) => `${r.docente} ${r.codigo} ${r.curso}`.toLowerCase().includes(q)) : state.rows;
  const cols = getVisibleColumns();

  const total = rows.length;
  const done = rows.filter((r) => getCourseComputedStatus(r) === 'Completado').length;
  const pend = rows.filter((r) => getCourseComputedStatus(r) === 'Pendiente').length;
  const none = rows.filter((r) => getCourseComputedStatus(r) === 'Sin Registro').length;

  document.getElementById('kpiGrid').innerHTML = [
    { label: 'Total Cursos en Carga', val: total, pill: 'bg-blue-50 text-blue-700 border-blue-200', sub: `${cols.length} carpetas evaluadas` },
    { label: 'Completados', val: done, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', sub: total ? `${((done / total) * 100).toFixed(1)}%` : '0%' },
    { label: 'Pendientes', val: pend, pill: 'bg-amber-50 text-amber-700 border-amber-200', sub: 'En progreso' },
    { label: 'Sin Registro', val: none, pill: 'bg-rose-50 text-rose-600 border-rose-200', sub: 'Carpetas no iniciadas' }
  ]
    .map(
      (k) => `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-5">
        <div class="text-xs font-medium text-slate-500">${k.label}</div>
        <div class="text-2xl font-bold text-slate-900 mt-1 tabular-nums">${k.val}</div>
        <span class="inline-block mt-2 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${k.pill} tabular-nums">${k.sub}</span>
      </div>`
    )
    .join('');

  const thead = document.querySelector('#report-table thead');
  const tbody = document.querySelector('#report-table tbody');

  // Agrupar encabezados por categoría
  const groups = [];
  cols.forEach((c) => {
    let g = groups.find((x) => x.cat === c.categoria);
    if (!g) {
      g = { cat: c.categoria, items: [] };
      groups.push(g);
    }
    g.items.push(c);
  });

  thead.innerHTML = `
    <tr class="border-b border-slate-200 text-[11px] font-bold text-slate-700">
      <th rowspan="2" class="py-2.5 px-3 bg-slate-50 sticky left-0 z-20 border-r min-w-[200px]">Docente / Asignatura</th>
      <th rowspan="2" class="py-2.5 px-3 bg-slate-50 border-r text-center">Estado</th>
      ${groups.map((g) => `<th colspan="${g.items.length}" class="py-2 px-2 text-center border-r ${CAT_BADGES[g.cat] || 'bg-slate-100'}">${esc(g.cat)}</th>`).join('')}
    </tr>
    <tr class="border-b border-slate-200 text-[10px] font-semibold text-slate-500 bg-white">
      ${cols.map((c) => `<th class="py-2 px-2 text-center border-r whitespace-nowrap" title="${esc(c.etiqueta)}">${esc(c.etiqueta_corta)}</th>`).join('')}
    </tr>`;

  tbody.innerHTML = rows
    .map((r) => {
      const stTxt = getCourseComputedStatus(r);
      const stBadge =
        stTxt === 'Completado'
          ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Completado</span>`
          : stTxt === 'Pendiente'
          ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pendiente</span>`
          : `<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">Sin Registro</span>`;

      const cells = cols
        .map((c) => {
          const folder = r.carpetas?.[c.key];
          let icon = '❌';
          if (r.estado_general !== 'Sin Registro') {
            if (folder?.na) icon = '➖';
            else if (Number(folder?.count || 0) > 0) icon = '✅';
            else icon = '🟡';
          }
          return `<td class="py-2 px-2 text-center border-r cursor-pointer hover:bg-blue-50/60" onclick="openEvidenceDrawer('${esc(r.id_unico)}','${c.key}')">${icon}</td>`;
        })
        .join('');

      return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-2.5 px-3 sticky left-0 bg-white border-r cursor-pointer hover:text-blue-700" onclick="openEvidenceDrawer('${esc(r.id_unico)}')">
            <div class="font-semibold text-slate-900 truncate max-w-[230px]">${esc(r.codigo)} · ${esc(r.curso)} (${esc(r.seccion)})</div>
            <div class="text-[11px] text-slate-500 truncate max-w-[230px]">${esc(r.docente)}</div>
          </td>
          <td class="py-2.5 px-3 border-r text-center whitespace-nowrap">${stBadge}</td>
          ${cells}
        </tr>`;
    })
    .join('');
}

window.openEvidenceDrawer = (idUnico, highlightKey = null) => {
  const row = state.rows.find((r) => r.id_unico === idUnico);
  if (!row) return;
  document.getElementById('drawerTitle').textContent = `${row.codigo} · ${row.curso} (Sec. ${row.seccion})`;
  document.getElementById('drawerSubtitle').textContent = `${row.docente} · Estado: ${row.estado_general}`;
  document.getElementById('drawerBackdrop').classList.remove('hidden');
  document.getElementById('slideDrawer').classList.remove('hidden');

  const cols = getVisibleColumns();
  document.getElementById('drawerBody').innerHTML = cols
    .map((c) => {
      const f = row.carpetas?.[c.key];
      const count = Number(f?.count || 0);
      const isNa = !!f?.na;
      const isHi = c.key === highlightKey;
      return `
        <div class="p-3.5 rounded-xl border ${isHi ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200/80 bg-[#F7F9FC]'} space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-slate-800">${esc(c.etiqueta)}</span>
              <span class="ml-1.5 text-[10px] text-slate-400">${esc(c.categoria)}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                isNa ? 'bg-slate-200 text-slate-700' : count > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-600 border border-rose-200'
              }">${isNa ? 'No Aplica' : count > 0 ? `${count} archivo(s)` : 'Vacío'}</span>
              ${f?.url ? `<a href="${esc(f.url)}" target="_blank" class="text-blue-700 font-semibold hover:underline">Drive ↗</a>` : ''}
            </div>
          </div>
          ${count > 0 && Array.isArray(f.names) ? `<div class="text-[11px] text-slate-600 pl-2 border-l-2 border-teal-400 space-y-0.5">${f.names.map((n) => `<div>${esc(n)}</div>`).join('')}</div>` : ''}
          ${isNa && f.na_reason ? `<div class="text-[11px] text-slate-500 italic">Motivo N/A: ${esc(f.na_reason)}</div>` : ''}
        </div>`;
    })
    .join('');
};

window.closeDrawer = () => {
  document.getElementById('drawerBackdrop').classList.add('hidden');
  document.getElementById('slideDrawer').classList.add('hidden');
};

window.exportMatrixCsv = () => {
  const cols = getVisibleColumns();
  const hdr = ['Docente', 'Codigo', 'Curso', 'Seccion', 'Estado', ...cols.map((c) => c.etiqueta_corta)].map((x) => `"${x}"`).join(';');
  const lines = state.rows.map((r) => {
    const vals = [r.docente, r.codigo, r.curso, r.seccion, getCourseComputedStatus(r), ...cols.map((c) => {
      const f = r.carpetas?.[c.key];
      if (f?.na) return 'N/A';
      return Number(f?.count || 0) > 0 ? 'OK' : 'Falta';
    })];
    return vals.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';');
  });
  const blob = new Blob(['\uFEFF' + hdr + '\r\n' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `matriz_${state.scope}_${document.getElementById('semester-selector').value}.csv`;
  a.click();
};

document.getElementById('semester-selector').addEventListener('change', loadDetailedData);
loadDetailedData();
