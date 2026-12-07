// Control de Sílabos (UPT e ICACIT) conectado directo a Supabase

let silaboRows = [];

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

window.toggleMobileSidebar = (open) => {
  document.getElementById('sidebar').classList.toggle('-translate-x-full', !open);
  document.getElementById('mobileSidebarBackdrop').classList.toggle('hidden', !open);
};

async function loadSilaboData() {
  const sem = document.getElementById('semester-selector').value;
  const res = await fetch(`/api/reports/detailed?semestre=${encodeURIComponent(sem)}`);
  if (res.status === 401) {
    window.location.href = 'reporte.html';
    return;
  }
  const json = await res.json();
  if (!json.success) {
    alert(json.message || 'No se pudieron cargar los datos.');
    return;
  }
  silaboRows = (json.data || []).map((r) => {
    const upt = r.carpetas?.url_silabo_upt || { count: 0, url: '#', names: [] };
    const icacit = r.carpetas?.url_silabo_icacit || { count: 0, url: '#', names: [] };
    const okU = Number(upt.count || 0) > 0 || !!upt.na;
    const okI = Number(icacit.count || 0) > 0 || !!icacit.na;
    let estado = 'Pendiente';
    if (r.estado_general === 'Sin Registro') estado = 'Sin Registro';
    else if (okU && okI) estado = 'Completado';
    return { ...r, upt, icacit, okU, okI, estadoSilabo: estado };
  });
  renderSilabos();
}

function renderSilabos() {
  const q = (document.getElementById('silaboSearch').value || '').trim().toLowerCase();
  const rows = q ? silaboRows.filter((r) => `${r.docente} ${r.codigo} ${r.curso}`.toLowerCase().includes(q)) : silaboRows;

  const total = rows.length;
  const done = rows.filter((r) => r.estadoSilabo === 'Completado').length;
  const pend = rows.filter((r) => r.estadoSilabo === 'Pendiente').length;
  const none = rows.filter((r) => r.estadoSilabo === 'Sin Registro').length;

  document.getElementById('kpiGrid').innerHTML = [
    { label: 'Total Cursos', val: total, pill: 'bg-blue-50 text-blue-700 border-blue-200', sub: 'Carga académica' },
    { label: 'Sílabos Completos (Ambos)', val: done, pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', sub: total ? `${((done / total) * 100).toFixed(1)}%` : '0%' },
    { label: 'Parcial / Pendiente', val: pend, pill: 'bg-amber-50 text-amber-700 border-amber-200', sub: 'Falta UPT o ICACIT' },
    { label: 'Carpetas No Creadas', val: none, pill: 'bg-rose-50 text-rose-600 border-rose-200', sub: 'Sin Registro' }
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

  const tbody = document.querySelector('#report-table tbody');
  tbody.innerHTML = rows
    .map((r) => {
      const badge =
        r.estadoSilabo === 'Completado'
          ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">Completado</span>`
          : r.estadoSilabo === 'Pendiente'
          ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">Pendiente</span>`
          : `<span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">Sin Registro</span>`;

      const linkCell = (obj, ok) =>
        obj?.url && obj.url !== '#'
          ? `<a href="${esc(obj.url)}" target="_blank" title="${esc((obj.names || []).join('\n'))}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
              ok ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
            }">${ok ? `✅ ${obj.count || 'N/A'}` : '🟡 Vacío'} ↗</a>`
          : `<span class="text-slate-400">❌ Sin carpeta</span>`;

      return `
        <tr class="hover:bg-slate-50/70">
          <td class="py-3 pl-5 pr-3 font-medium text-slate-800">${esc(r.docente)}</td>
          <td class="py-3 px-3 font-semibold text-blue-700 tabular-nums">${esc(r.codigo)}</td>
          <td class="py-3 px-3 text-slate-700">${esc(r.curso)}</td>
          <td class="py-3 px-3 text-center"><span class="px-2 py-0.5 rounded bg-slate-100 font-semibold">${esc(r.seccion)}</span></td>
          <td class="py-3 px-3 text-center">${linkCell(r.upt, r.okU)}</td>
          <td class="py-3 px-3 text-center">${linkCell(r.icacit, r.okI)}</td>
          <td class="py-3 pl-3 pr-5 text-right">${badge}</td>
        </tr>`;
    })
    .join('');
}

window.exportSilabosCsv = () => {
  const hdr = '"Docente";"Codigo";"Curso";"Seccion";"Silabo UPT";"Silabo ICACIT";"Estado"';
  const lines = silaboRows.map((r) =>
    [r.docente, r.codigo, r.curso, r.seccion, r.okU ? 'OK' : 'Falta', r.okI ? 'OK' : 'Falta', r.estadoSilabo]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(';')
  );
  const blob = new Blob(['\uFEFF' + hdr + '\r\n' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `reporte_silabos_${document.getElementById('semester-selector').value}.csv`;
  a.click();
};

document.getElementById('semester-selector').addEventListener('change', loadSilaboData);
loadSilaboData();
