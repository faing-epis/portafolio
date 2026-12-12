// =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
// EPIS / ICACIT - Backend Completo en Google Apps Script + Supabase Cloud + Drive
//
// CONFIGURACIÓN EN APPS SCRIPT -> Configuración del proyecto ->
//   "Propiedades de las secuencias de comandos":
//     SUPABASE_URL              = https://mapoyhrirdiaclkuodvw.supabase.co
//     SUPABASE_SERVICE_ROLE_KEY = sb_secret_...
//     APP_SESSION_SECRET        = epis-icacit-cloud-secret-2026
//     PORTAL_BASE_URL           = https://faing-epis.github.io/portafolio (opcional)
//     DRIVE_BRIDGE_SECRET       = (opcional, dejar vacío si no se usa)
//
// PASOS DE DESPLIEGUE:
// 1. Pega este archivo completo en Code.gs de tu proyecto Apps Script.
// 2. Agrega las Propiedades del Script indicadas arriba.
// 3. Ejecuta UNA VEZ la función `autorizarSistemaCompleto` desde el editor para
//    conceder permisos (Drive, Sheets, MailApp y llamadas externas a Supabase).
// 4. Implementar -> Nueva implementación -> Aplicación web:
//      Ejecutar como: Yo | Quién tiene acceso: Cualquier usuario.
// 5. Pega la URL Web App (/exec) resultante en config.js (GAS_API_URL).
// =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=

const TEMPLATE_ID = "1VSfHlpQXLuyOMct8tRBkT91q1Ht9MBwXi265R56OqbQ";
const DESTINATION_FOLDER_ID = "1X0TpOw3vbSklMfqcO3uMSBppfa37YRUm";
const SIGNATURES_FOLDER_ID = "1fBTKMj2hO7QjH5SzdjetNQTI1qn6ywf_";
const PORTFOLIO_TEMPLATE_ID = "1KRK5p70sjVtM_z3TzKHqNdWxmvK_auOd7EWs1uvRhLo";
const PORTFOLIO_DESTINATION_FOLDER_ID = "1BQme41sYmN40CexcAU6qCaM9HREqQEUx";
const DOC_PORTFOLIO_EVIDENCE_FOLDER_ID = "1zn6jXoRdU92IN9lZ8cH2bunKoEJMvztY";
const FINAL_REPORT_TEMPLATE_ID = "1Th0tW9Zaq9a9wQaRnuiiboXDH8iVQG5Na9C3qkxFnP0";
const FINAL_REPORT_DESTINATION_FOLDER_ID = "1JNntsaIo9qGhClG0fzGvK5dEQH-xp0Od";

const DOC_PORTFOLIO_MANDATORY = [
  "url_cv_personal", "url_cv_icacit", "url_examen_entrada", "url_notas_entrada",
  "url_silabo_upt", "url_silabo_icacit",
  "url_notas_u1", "url_asistencia_u1", "url_solucion_examen_u1", "url_presentaciones_u1",
  "url_examenes_estudiante_u1", "url_proyecto_final_u1", "url_trabajos_encargados_docente_u1", "url_trabajos_encargados_estudiante_u1",
  "url_notas_u2", "url_asistencia_u2", "url_solucion_examen_u2", "url_presentaciones_u2",
  "url_examenes_estudiante_u2", "url_proyecto_final_u2", "url_trabajos_encargados_docente_u2", "url_trabajos_encargados_estudiante_u2",
  "url_notas_u3", "url_asistencia_u3", "url_solucion_examen_u3", "url_presentaciones_u3",
  "url_examenes_estudiante_u3", "url_proyectos_finales_u3", "url_trabajos_encargados_docente_u3", "url_trabajos_encargados_estudiante_u3"
];

const FOLDER_MAP_45 = {
  url_cv_personal: "1. Información General/Curriculum Personal",
  url_cv_icacit: "1. Información General/Curriculum ICACIT",
  url_examen_entrada: "2. Prueba de Entrada/Examen",
  url_notas_entrada: "2. Prueba de Entrada/Notas",
  url_silabo_upt: "3. Sílabos/Silabo UPT",
  url_silabo_icacit: "3. Sílabos/Silabo ICACIT",
  url_notas_u1: "4. Unidad I/4.1. Notas Asistencia/Notas (U1)",
  url_asistencia_u1: "4. Unidad I/4.1. Notas Asistencia/Asistencia (U1)",
  url_solucion_examen_u1: "4. Unidad I/4.2. Recursos Docente/Solución Examen (U1)",
  url_practica_calificada_docente_u1: "4. Unidad I/4.2. Recursos Docente/Practica Calificada (U1)",
  url_trabajos_encargados_docente_u1: "4. Unidad I/4.2. Recursos Docente/Trabajos Encargados (U1)",
  url_presentaciones_u1: "4. Unidad I/4.2. Recursos Docente/Presentaciones (Diapositivas) (U1)",
  url_guias_lab_u1: "4. Unidad I/4.2. Recursos Docente/Guías de Laboratorios (U1)",
  url_otros_recursos_docente_u1: "4. Unidad I/4.2. Recursos Docente/Otros Recursos (U1)",
  url_examenes_estudiante_u1: "4. Unidad I/4.3. Recursos Estudiante/Examenes (U1)",
  url_practicas_calificadas_u1: "4. Unidad I/4.3. Recursos Estudiante/Practicas Calificadas (U1)",
  url_trabajos_encargados_estudiante_u1: "4. Unidad I/4.3. Recursos Estudiante/Trabajos Encargados (U1)",
  url_proyecto_final_u1: "4. Unidad I/4.3. Recursos Estudiante/Proyecto Final (U1)",
  url_otros_recursos_estudiante_u1: "4. Unidad I/4.3. Recursos Estudiante/Otros Recursos (U1)",
  url_notas_u2: "5. Unidad II/5.1. Notas Asistencia/Notas (U2)",
  url_asistencia_u2: "5. Unidad II/5.1. Notas Asistencia/Asistencia (U2)",
  url_solucion_examen_u2: "5. Unidad II/5.2. Recursos Docente/Solución Examen (U2)",
  url_practica_calificada_docente_u2: "5. Unidad II/5.2. Recursos Docente/Practica Calificada (U2)",
  url_trabajos_encargados_docente_u2: "5. Unidad II/5.2. Recursos Docente/Trabajos Encargados (U2)",
  url_presentaciones_u2: "5. Unidad II/5.2. Recursos Docente/Presentaciones (Diapositivas) (U2)",
  url_guias_lab_u2: "5. Unidad II/5.2. Recursos Docente/Guías de Laboratorios (U2)",
  url_otros_recursos_docente_u2: "5. Unidad II/5.2. Recursos Docente/Otros Recursos (U2)",
  url_examenes_estudiante_u2: "5. Unidad II/5.3. Recursos Estudiante/Examenes (U2)",
  url_practicas_calificadas_u2: "5. Unidad II/5.3. Recursos Estudiante/Practicas Calificadas (U2)",
  url_trabajos_encargados_estudiante_u2: "5. Unidad II/5.3. Recursos Estudiante/Trabajos Encargados (U2)",
  url_proyecto_final_u2: "5. Unidad II/5.3. Recursos Estudiante/Proyecto Final (U2)",
  url_otros_recursos_estudiante_u2: "5. Unidad II/5.3. Recursos Estudiante/Otros Recursos (U2)",
  url_notas_u3: "6. Unidad III/6.1. Notas Asistencia/Notas (U3)",
  url_asistencia_u3: "6. Unidad III/6.1. Notas Asistencia/Asistencia (U3)",
  url_solucion_examen_u3: "6. Unidad III/6.2. Recursos Docente/Solución Examen (U3)",
  url_practica_calificada_docente_u3: "6. Unidad III/6.2. Recursos Docente/Practica Calificada (U3)",
  url_trabajos_encargados_docente_u3: "6. Unidad III/6.2. Recursos Docente/Trabajos Encargados (U3)",
  url_presentaciones_u3: "6. Unidad III/6.2. Recursos Docente/Presentaciones (Diapositivas) (U3)",
  url_guias_lab_u3: "6. Unidad III/6.2. Recursos Docente/Guías de Laboratorios (U3)",
  url_otros_recursos_docente_u3: "6. Unidad III/6.2. Recursos Docente/Otros Recursos (U3)",
  url_examenes_estudiante_u3: "6. Unidad III/6.3. Recursos Estudiante/Examenes (U3)",
  url_practicas_calificadas_u3: "6. Unidad III/6.3. Recursos Estudiante/Practicas Calificadas (U3)",
  url_trabajos_encargados_estudiante_u3: "6. Unidad III/6.3. Recursos Estudiante/Trabajos Encargados (U3)",
  url_otros_recursos_estudiante_u3: "6. Unidad III/6.3. Recursos Estudiante/Otros Recursos",
  url_proyectos_finales_u3: "6. Unidad III/6.4. Proyectos Finales"
};

// ---- Configuración y utilidades ----

function getEnvProp(name, fallback) {
  const v = PropertiesService.getScriptProperties().getProperty(name);
  return v ? String(v).trim() : (fallback || "");
}

function getSupabaseEnv() {
  const url = getEnvProp("SUPABASE_URL").replace(/\/$/, "");
  const key = getEnvProp("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Propiedades del Script de Apps Script.");
  }
  return {
    url,
    key,
    sessionSecret: getEnvProp("APP_SESSION_SECRET", "epis-icacit-cloud-secret-2026"),
    portalBaseUrl: getEnvProp("PORTAL_BASE_URL", "https://faing-epis.github.io/portafolio").replace(/\/$/, "")
  };
}

function base64UrlEncodeBytes(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, "");
}

function base64UrlEncodeStr(str) {
  return Utilities.base64EncodeWebSafe(Utilities.newBlob(String(str), "text/plain", "utf-8").getBytes()).replace(/=+$/, "");
}

function base64UrlDecodeStr(b64u) {
  const norm = String(b64u || "").replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Utilities.base64Decode(norm);
  return Utilities.newBlob(bytes).getDataAsString("UTF-8");
}

function sha256Hex(raw) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(raw || ""), Utilities.Charset.UTF_8);
  return digest.map(function (b) {
    return ((b < 0 ? b + 256 : b)).toString(16).padStart(2, "0");
  }).join("");
}

function randomTokenUrlSafe() {
  const seed = Utilities.getUuid() + ":" + Date.now() + ":" + Math.random();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
  return base64UrlEncodeBytes(digest);
}

function signSession(payload) {
  const env = getSupabaseEnv();
  const encoded = base64UrlEncodeStr(JSON.stringify(payload));
  const sigBytes = Utilities.computeHmacSha256Signature(encoded, env.sessionSecret);
  const sig = base64UrlEncodeBytes(sigBytes);
  return encoded + "." + sig;
}

function verifySession(token) {
  if (!token || String(token).indexOf(".") === -1) return null;
  const parts = String(token).split(".");
  if (parts.length !== 2) return null;
  const encoded = parts[0];
  const sig = parts[1];
  const env = getSupabaseEnv();
  const expectedSig = base64UrlEncodeBytes(Utilities.computeHmacSha256Signature(encoded, env.sessionSecret));
  if (sig !== expectedSig) return null;
  try {
    const data = JSON.parse(base64UrlDecodeStr(encoded));
    if (!data || (data.exp && Date.now() > Number(data.exp))) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function requireTeacherSession(req, expectedTeacher) {
  const session = verifySession(req.token);
  if (!session) return null;
  if (session.rol === "admin") return session;
  if (expectedTeacher && String(session.nombre_completo || "").trim().toLowerCase() !== String(expectedTeacher).trim().toLowerCase()) {
    return null;
  }
  return session;
}

function checkCourseRevisionAllowed(idUnico) {
  if (!idUnico) return { allowed: true };
  try {
    const arr = supaFetch("/carga_academica?select=id_unico,codigo_curso,nombre_curso,seccion,requiere_revision,motivo_no_revision&id_unico=eq." + encodeURIComponent(idUnico) + "&limit=1");
    const row = arr && arr[0];
    if (row && row.requiere_revision === false) {
      return {
        allowed: false,
        message: row.motivo_no_revision || ("El curso " + row.codigo_curso + " (Sec. " + row.seccion + ") no corresponde a revisión de portafolio en este semestre.")
      };
    }
  } catch (e) {}
  return { allowed: true };
}

function requireAdminSession(req) {
  const session = verifySession(req.token);
  if (!session || session.rol !== "admin") return null;
  return session;
}

// ---- Cliente HTTP para Supabase REST API ----

function buildSupaRequest(pathname, opts) {
  const o = opts || {};
  const env = getSupabaseEnv();
  const headers = {
    "apikey": env.key,
    "Content-Type": "application/json"
  };
  if (env.key && String(env.key).indexOf("sb_") !== 0) {
    headers["Authorization"] = "Bearer " + env.key;
  }
  if (o.headers) {
    for (const k in o.headers) headers[k] = o.headers[k];
  }
  const reqObj = {
    url: env.url + "/rest/v1" + pathname,
    method: (o.method || "GET").toLowerCase(),
    headers: headers,
    muteHttpExceptions: true
  };
  if (o.body !== undefined && o.body !== null) {
    reqObj.payload = typeof o.body === "string" ? o.body : JSON.stringify(o.body);
  }
  return reqObj;
}

function parseSupaResponse(res) {
  const code = res.getResponseCode();
  const text = res.getContentText() || "";
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (e) { json = text; }
  if (code < 200 || code >= 300) {
    const msg = (json && (json.message || json.hint || json.details)) || ("Error Supabase (" + code + ")");
    throw new Error(msg);
  }
  return json;
}

function supaFetch(pathname, opts) {
  const reqObj = buildSupaRequest(pathname, opts);
  const res = UrlFetchApp.fetch(reqObj.url, reqObj);
  return parseSupaResponse(res);
}

function supaFetchAll(items) {
  const reqs = items.map(function (it) {
    return buildSupaRequest(it.path, it.opts || {});
  });
  const responses = UrlFetchApp.fetchAll(reqs);
  return responses.map(parseSupaResponse);
}

function getRuntimeConfig() {
  try {
    const rows = supaFetch("/app_config?select=key,value");
    const map = {};
    (rows || []).forEach(function (r) { map[r.key] = r.value || ""; });
    return {
      webhookUrl: String(map.gas_drive_webhook_url || "").trim(),
      bridgeSecret: String(map.drive_bridge_secret || "").trim(),
      rootFolderId: String(map.drive_evidence_root_id || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).trim(),
      defaultSemestre: String(map.default_semestre || "2026-2").trim()
    };
  } catch (e) {
    return {
      webhookUrl: "",
      bridgeSecret: "",
      rootFolderId: DOC_PORTFOLIO_EVIDENCE_FOLDER_ID,
      defaultSemestre: "2026-2"
    };
  }
}

function runWithDriveLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function evaluateDocPortfolioCompleteness(carpetas, firmaUrl) {
  if (!firmaUrl) return false;
  for (let i = 0; i < DOC_PORTFOLIO_MANDATORY.length; i++) {
    const key = DOC_PORTFOLIO_MANDATORY[i];
    const f = carpetas ? carpetas[key] : null;
    if (!f) return false;
    if (!(Number(f.count || 0) > 0 || f.na === true)) return false;
  }
  return true;
}

function logHistorial(opts) {
  const o = opts || {};
  try {
    supaFetch("/historial_cambios", {
      method: "POST",
      body: {
        actor_usuario: o.actorUsuario || null,
        actor_nombre: o.actorNombre || "Sistema",
        actor_rol: ["admin", "docente", "sistema"].indexOf(o.actorRol) !== -1 ? o.actorRol : "sistema",
        categoria: o.categoria || "informe",
        accion: o.accion || "actualizado",
        entidad_tipo: o.entidadTipo || "sistema",
        entidad_id: o.entidadId ? String(o.entidadId) : null,
        semestre: o.semestre ? String(o.semestre) : null,
        resumen: String(o.resumen || (o.accion + " (" + o.entidadTipo + ")")),
        detalle: (o.detalle && typeof o.detalle === "object") ? o.detalle : {}
      }
    });
  } catch (e) {
    Logger.log("Error logHistorial: %s", e.message);
  }
}

function logDriveSync(idUnico, tipoInforme, accion, modoDrive, docenteNombre, detalle) {
  const det = detalle || {};
  try {
    supaFetch("/drive_sync_log", {
      method: "POST",
      body: {
        id_unico: idUnico,
        tipo_informe: tipoInforme,
        accion: accion,
        modo_drive: modoDrive || "google_drive_live",
        docente_nombre: docenteNombre,
        detalle: det
      }
    });
  } catch (e) {
    Logger.log("Error logDriveSync: %s", e.message);
  }
  const isAdminAction = String(accion || "").indexOf("admin_") === 0;
  const semMatch = String(idUnico || "").match(/^(20\d{2}-[12])-/);
  const categoria = (tipoInforme === "docPortfolio" || isAdminAction) ? "drive" : "informe";
  const labels = {
    save: "Guardó informe",
    init_folders: "Inicializó 45 carpetas Drive",
    sync_drive: "Sincronizó carpetas Drive",
    upload_file: "Subió archivo en Drive",
    delete_file: "Eliminó archivo en Drive",
    toggle_na: "Marcó estado No Aplica",
    simulate_drive_upload: "Registró evidencia",
    finalize: "Firmó y finalizó portafolio",
    admin_generate_folders: "Generó carpetas Drive"
  };
  logHistorial({
    actorNombre: docenteNombre || (isAdminAction ? "ADMINISTRADOR EPIS" : "Docente"),
    actorRol: isAdminAction ? "admin" : "docente",
    categoria: categoria,
    accion: accion,
    entidadTipo: tipoInforme,
    entidadId: idUnico,
    semestre: semMatch ? semMatch[1] : null,
    resumen: (labels[accion] || accion) + " · " + idUnico,
    detalle: Object.assign({}, det, { modo_drive: modoDrive || "google_drive_live" })
  });
}

function normalizeStr(s) {
  return String(s || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function resolveBaseUrl(req) {
  const clientBase = String(req.portalBaseUrl || "").trim().replace(/\/$/, "");
  if (clientBase && clientBase.indexOf("http") === 0) return clientBase;
  return getSupabaseEnv().portalBaseUrl;
}

function buildResetEmailContent(nombre, usuario, resetUrl, expiresHours) {
  const safeName = String(nombre || usuario || "Docente").replace(/[<>&"]/g, "");
  const safeUser = String(usuario || "").replace(/[<>&"]/g, "");
  const hrs = expiresHours || 48;
  const subject = "EPIS - UPT | Restablecimiento de contraseña del Portal Académico";
  const text =
    "Hola " + safeName + ",\n\n" +
    "La Dirección Académica EPIS generó un enlace para que configures tu contraseña en el Portafolio Académico ICACIT.\n" +
    (safeUser ? ("Usuario de acceso: " + safeUser + "\n") : "") +
    "\nHaz clic en el siguiente enlace (válido por " + hrs + " horas):\n" + resetUrl + "\n\n" +
    "Al abrirlo, el sistema te pedirá crear tu nueva contraseña de inmediato.\n";
  const html =
    '<div style="font-family:Inter,Arial,sans-serif;background:#f8fafc;padding:28px 16px;color:#0f172a;">' +
    '<div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;overflow:hidden;">' +
    '<div style="background:linear-gradient(120deg,#0f294a,#1d4ed8);padding:20px 24px;color:#ffffff;">' +
    '<div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.85;">Escuela Profesional de Ingeniería de Sistemas · UPT</div>' +
    '<div style="font-size:18px;font-weight:700;margin-top:4px;">Restablecimiento de Contraseña</div></div>' +
    '<div style="padding:24px;font-size:14px;line-height:1.55;color:#334155;">' +
    '<p style="margin-top:0;">Hola <strong>' + safeName + '</strong>,</p>' +
    '<p>Se generó un enlace directo para que definas una nueva contraseña en el <strong>Portal Docente EPIS</strong>' + (safeUser ? (' (usuario: <code>' + safeUser + '</code>)') : '') + '.</p>' +
    '<div style="margin:22px 0;text-align:center;">' +
    '<a href="' + resetUrl + '" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:12px;">Cambiar mi contraseña →</a></div>' +
    '<p style="font-size:12px;color:#64748b;">Enlace válido por ' + hrs + ' horas. Si el botón no abre, copia y pega esta dirección en tu navegador:<br/>' +
    '<span style="word-break:break-all;color:#1d4ed8;">' + resetUrl + '</span></p>' +
    '</div></div></div>';
  return { subject, text, html };
}

// ---- Entry Points Web App ----

function doGet(e) {
  try {
    const rootName = DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName();
    return jsonOut({ success: true, service: "EPIS Full Apps Script Backend + Supabase", rootFolder: rootName });
  } catch (err) {
    return jsonOut({ success: false, message: err.message });
  }
}

// Ejecuta esta función UNA VEZ en el editor de Apps Script ("Ejecutar")
// para conceder todos los permisos (Drive, Sheets, MailApp y Supabase REST).
function autorizarSistemaCompleto() {
  const rootName = DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName();
  const quota = MailApp.getRemainingDailyQuota();
  const sems = supaFetch("/semestres?select=codigo&limit=5");
  const checkTemplate = function (label, ids) {
    for (let i = 0; i < ids.length; i++) {
      try { return label + ":OK(" + DriveApp.getFileById(ids[i]).getName() + ")"; } catch (e) {}
    }
    return label + ":SIN_ACCESO";
  };
  const t1 = checkTemplate("Entrada", [TEMPLATE_ID, "1jKJxcuslUGhtJRIeV4p-tMY2iAhFiGE5mbkA5IObpYs"]);
  const t2 = checkTemplate("Unidad", [PORTFOLIO_TEMPLATE_ID, "1hYSZNeFDCyZsHm3EdKu3wXkojMl7SH0uDvyDxPMoRQA"]);
  const t3 = checkTemplate("Final", [FINAL_REPORT_TEMPLATE_ID, "1AJcVrQlngUnqcXFOqmzbq6mXh-Li3clhkjqFVNL9BUk"]);
  Logger.log("Autorización OK | Drive: %s | Cuota MailApp: %s | Semestres Supabase: %s | %s | %s | %s", rootName, quota, (sems || []).length, t1, t2, t3);
  return { ok: true, rootName: rootName, quota: quota, semestresCount: (sems || []).length, templates: [t1, t2, t3] };
}

function autorizarPermisosCorreoYDrive() {
  return autorizarSistemaCompleto();
}

function doPost(e) {
  try {
    const rawText = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const req = JSON.parse(rawText);

    // 1) Formato nuevo desde Frontend estático / GitHub Pages ({ route, method, query, body, token })
    if (req && req.route) {
      return jsonOut(handleFrontendRoute(req));
    }

    // 2) Formato legacy / Drive Bridge ({ action, data })
    const expectedSecret = getEnvProp("DRIVE_BRIDGE_SECRET", "");
    if (expectedSecret && req.bridgeSecret !== expectedSecret) {
      return jsonOut({ success: false, message: "No autorizado en Drive Bridge." });
    }

    return runWithDriveLock(function () {
      switch (req.action) {
        case "ping":
          return jsonOut({
            success: true,
            data: { rootFolder: DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName() }
          });
        case "ensureCourseFolders":
          return jsonOut({ success: true, data: ensureCourseFoldersInDrive(req.data) });
        case "scanFolderStatuses":
          return jsonOut({ success: true, data: scanFolderStatusesInDrive((req.data && req.data.carpetas) || {}) });
        case "uploadSignature":
          return jsonOut({ success: true, data: uploadSignatureFile(req.data) });
        case "uploadFile":
          return jsonOut({ success: true, data: uploadEvidenceFileToDrive(req.data) });
        case "deleteFile":
          return jsonOut({ success: true, data: deleteEvidenceFileFromDrive(req.data) });
        case "sendResetEmail":
          return jsonOut({ success: true, data: sendPasswordResetEmail(req.data) });
        case "generateReportFile":
          return jsonOut({ success: true, data: generateOrUpdateReportFileInDrive(req.data) });
        default:
          throw new Error("Acción Drive no reconocida: " + req.action);
      }
    });
  } catch (err) {
    return jsonOut({ status: 500, success: false, data: { success: false, message: err.message }, message: err.message });
  }
}

// ---- Router completo equivalente a server.mjs ----

function apiResp(status, data, extra) {
  const out = { status: status, data: data };
  if (extra) {
    if (extra.sessionToken !== undefined) out.sessionToken = extra.sessionToken;
    if (extra.clearSession) out.clearSession = true;
  }
  return out;
}

function handleFrontendRoute(req) {
  const route = String(req.route || "");
  const method = String(req.method || "GET").toUpperCase();
  const q = req.query || {};
  const b = req.body || {};

  try {
    if (method === "GET" && route === "/api/health") {
      const env = getSupabaseEnv();
      const sems = supaFetch("/semestres?select=codigo,nombre,activo&order=orden.desc");
      return apiResp(200, {
        ok: true,
        backend: "google_apps_script",
        supabaseUrl: env.url,
        semestres: (sems || []).length
      });
    }

    if (method === "GET" && route === "/api/session") {
      const session = verifySession(req.token);
      if (!session) return apiResp(200, { success: true, authenticated: false, teacher: null });
      let freshTeacher = session;
      if (session.id) {
        try {
          const fresh = supaFetch("/docentes_public?id=eq." + encodeURIComponent(session.id) + "&select=must_change_password,activo,rol,nombre_completo,usuario,correo_institucional,correo_alternativo,telefono,grado_academico&limit=1");
          if (fresh && fresh[0]) {
            if (!fresh[0].activo) return apiResp(200, { success: true, authenticated: false, teacher: null });
            freshTeacher = Object.assign({}, session, fresh[0]);
          }
        } catch (e) {}
      }
      return apiResp(200, { success: true, authenticated: true, teacher: freshTeacher });
    }

    if (method === "GET" && route === "/api/password-reset/verify") {
      const token = String(q.token || "").trim();
      if (!token) return apiResp(400, { success: false, message: "Token de restablecimiento requerido." });
      const verified = supaFetch("/rpc/rpc_verify_password_reset_token", {
        method: "POST",
        body: { p_token_hash: sha256Hex(token) }
      });
      if (!verified || !(verified.valid || verified.success)) {
        return apiResp(400, { success: false, message: (verified && verified.message) || "El enlace de restablecimiento no es válido o ya expiró." });
      }
      return apiResp(200, { success: true, user: verified.user, expiresAt: verified.expires_at });
    }

    if (method === "POST" && route === "/api/password-reset/request") {
      const identifier = String(b.identifier || "").trim();
      if (!identifier) return apiResp(400, { success: false, message: "Ingresa tu apellido, usuario o correo institucional." });
      const identNorm = normalizeStr(identifier);
      const cache = CacheService.getScriptCache();
      if (cache.get("rst_" + identNorm)) {
        return apiResp(429, { success: false, message: "Espera unos segundos antes de volver a solicitar otro enlace." });
      }

      const users = supaFetch("/docentes_public?activo=eq.true&select=id,usuario,nombre_completo,correo_institucional,correo_alternativo");
      const matched = (users || []).find(function (u) {
        return normalizeStr(u.usuario) === identNorm || normalizeStr(u.correo_institucional) === identNorm || normalizeStr(u.nombre_completo) === identNorm;
      });
      if (!matched) {
        return apiResp(404, { success: false, message: "No encontramos un docente activo con ese nombre, usuario o correo." });
      }
      const toEmail = String(matched.correo_institucional || matched.correo_alternativo || "").trim();
      if (toEmail.indexOf("@") === -1) {
        return apiResp(400, { success: false, message: "Esta cuenta aún no tiene correo electrónico registrado. Solicita el enlace al Administrador EPIS." });
      }

      cache.put("rst_" + identNorm, "1", 45);
      const rawToken = randomTokenUrlSafe();
      const resetRes = supaFetch("/rpc/rpc_admin_create_password_reset", {
        method: "POST",
        body: { p_user_id: matched.id, p_token_hash: sha256Hex(rawToken), p_expires_hours: 24 }
      });
      if (!resetRes || !resetRes.success) {
        return apiResp(400, { success: false, message: (resetRes && resetRes.message) || "No se pudo generar el enlace." });
      }

      const resetUrl = resolveBaseUrl(req) + "/index.html?reset=" + encodeURIComponent(rawToken);
      const emailMsg = buildResetEmailContent(matched.nombre_completo, matched.usuario, resetUrl, 24);
      sendPasswordResetEmail({
        to: toEmail,
        subject: emailMsg.subject,
        text: emailMsg.text,
        html: emailMsg.html
      });

      const parts = toEmail.split("@");
      const maskedEmail = parts[0].slice(0, 2) + "***@" + parts[1];
      logHistorial({
        actorUsuario: matched.usuario,
        actorNombre: matched.nombre_completo,
        actorRol: "docente",
        categoria: "seguridad",
        accion: "solicitud_restablecimiento",
        entidadTipo: "docentes",
        entidadId: matched.usuario,
        resumen: "Solicitó enlace de restablecimiento (" + maskedEmail + ")",
        detalle: { emailSent: true }
      });
      return apiResp(200, { success: true, emailSent: true, mailpitSent: false, maskedEmail: maskedEmail });
    }

    if (method === "POST" && route === "/api/password-reset/complete") {
      const token = String(b.token || "").trim();
      const newPassword = String(b.newPassword || "");
      if (newPassword.trim().length < 6) {
        return apiResp(400, { success: false, message: "La nueva contraseña debe tener al menos 6 caracteres." });
      }
      let rpcBody;
      if (token) {
        rpcBody = { p_token_hash: sha256Hex(token), p_user_id: null, p_new_password: newPassword };
      } else {
        const session = requireTeacherSession(req);
        if (!session || !session.id) return apiResp(401, { success: false, message: "Sesión requerida para cambiar la contraseña." });
        rpcBody = { p_token_hash: null, p_user_id: session.id, p_new_password: newPassword };
      }
      const result = supaFetch("/rpc/rpc_complete_password_reset", { method: "POST", body: rpcBody });
      if (!result || !result.success) {
        return apiResp(400, { success: false, message: (result && result.message) || "No se pudo actualizar la contraseña." });
      }
      const sessionPayload = Object.assign({}, result.teacher, {
        must_change_password: false,
        exp: Date.now() + 1000 * 60 * 60 * 12
      });
      const sessionToken = signSession(sessionPayload);
      logHistorial({
        actorUsuario: result.teacher ? result.teacher.usuario : null,
        actorNombre: result.teacher ? result.teacher.nombre_completo : "Usuario",
        actorRol: (result.teacher && result.teacher.rol === "admin") ? "admin" : "docente",
        categoria: "seguridad",
        accion: "cambio_contrasena",
        entidadTipo: "docentes",
        entidadId: result.teacher ? (result.teacher.usuario || result.teacher.id) : null,
        resumen: "Actualizó su contraseña (" + (token ? "vía enlace de restablecimiento" : "cambio obligatorio") + ")"
      });
      return apiResp(200, { success: true, teacher: result.teacher }, { sessionToken: sessionToken });
    }

    if (method === "POST" && route === "/api/logout") {
      return apiResp(200, { success: true }, { clearSession: true });
    }

    if (method === "POST" && route === "/api/login") {
      const teacherName = b.teacherName;
      const password = b.password;
      if (!teacherName || !password) return apiResp(400, { success: false, message: "Docente y contraseña requeridos." });
      const result = supaFetch("/rpc/rpc_validate_teacher_login", {
        method: "POST",
        body: { p_teacher_name: teacherName, p_password: password }
      });
      if (!result || !result.success) {
        return apiResp(401, { success: false, message: (result && result.message) || "Credenciales inválidas." });
      }
      const sessionToken = signSession(Object.assign({}, result.teacher, { exp: Date.now() + 1000 * 60 * 60 * 12 }));
      return apiResp(200, { success: true, teacher: result.teacher }, { sessionToken: sessionToken });
    }

    if (method === "GET" && route === "/api/initial-data") {
      const cfg = getRuntimeConfig();
      const semestre = String(q.semestre || cfg.defaultSemestre || "2026-2").trim();
      const resArr = supaFetchAll([
        { path: "/semestres?select=codigo,nombre,activo,orden&order=orden.desc" },
        { path: "/carga_academica?select=docente_nombre,codigo_curso&semestre=eq." + encodeURIComponent(semestre) },
        { path: "/catalogo_carpetas_portafolio?select=*&order=orden.asc" }
      ]);
      const semestres = resArr[0] || [];
      const cargaRows = resArr[1] || [];
      const catalog = resArr[2] || [];
      const seen = {};
      const teachers = [];
      cargaRows.forEach(function (r) {
        if (r.docente_nombre && !seen[r.docente_nombre]) {
          seen[r.docente_nombre] = true;
          teachers.push(r.docente_nombre);
        }
      });
      teachers.sort(function (a, b) { return a.localeCompare(b); });
      return apiResp(200, {
        success: true,
        data: {
          semestres: semestres,
          defaultSemestre: cfg.defaultSemestre || "2026-2",
          activeSemestre: semestre,
          teachers: teachers,
          totalCursosCarga: cargaRows.length,
          folderCatalog: catalog,
          driveMode: "google_drive_live"
        }
      });
    }

    if (method === "GET" && route === "/api/workspace") {
      const semestre = q.semestre;
      const teacher = q.teacher;
      if (!semestre || !teacher) return apiResp(400, { success: false, message: "Faltan parámetros semestre o teacher." });
      if (!requireTeacherSession(req, teacher)) {
        return apiResp(401, { success: false, message: "Sesión requerida o expirada. Inicie sesión nuevamente." });
      }
      const encSem = encodeURIComponent(semestre);
      const encT = encodeURIComponent(teacher);
      const resArr = supaFetchAll([
        { path: "/docentes_public?nombre_completo=eq." + encT + "&limit=1" },
        { path: "/carga_academica?semestre=eq." + encSem + "&docente_nombre=eq." + encT + "&order=ciclo.asc,codigo_curso.asc,seccion.asc" },
        { path: "/informe_prueba_entrada?semestre=eq." + encSem + "&docente_nombre=eq." + encT },
        { path: "/informe_portafolio_unidad?semestre=eq." + encSem + "&docente_nombre=eq." + encT },
        { path: "/informe_documentacion_portafolio?semestre=eq." + encSem + "&docente_nombre=eq." + encT },
        { path: "/informe_final_curso?semestre=eq." + encSem + "&docente_nombre=eq." + encT }
      ]);
      const toMap = function (arr) {
        const m = {};
        (arr || []).forEach(function (it) { m[it.id_unico] = it; });
        return m;
      };
      return apiResp(200, {
        success: true,
        data: {
          details: (resArr[0] && resArr[0][0]) || { nombre_completo: teacher },
          courses: resArr[1] || [],
          existingEntryReports: toMap(resArr[2]),
          existingPortfolioReports: toMap(resArr[3]),
          existingDocPortfolioReports: toMap(resArr[4]),
          existingFinalReports: toMap(resArr[5])
        }
      });
    }

    if (method === "POST" && route === "/api/reports/save") {
      const reportType = b.reportType;
      const data = b.data;
      if (!reportType || !data || !data.semestre || !data.course || !data.docente) {
        return apiResp(400, { success: false, message: "Payload incompleto para guardar informe." });
      }
      if (!requireTeacherSession(req, data.docente.nombre_completo)) {
        return apiResp(401, { success: false, message: "Debe verificar su contraseña antes de guardar." });
      }
      const baseId = data.semestre + "-" + (data.course.codigo_curso || data.course.codigo) + "-" + data.course.seccion;
      const revCheck = checkCourseRevisionAllowed(baseId);
      if (!revCheck.allowed) {
        return apiResp(403, { success: false, message: revCheck.message });
      }

      if (reportType === "entryTest") {
        const matriculados = Number(data.matriculados) || 0;
        const evaluados = Number(data.evaluados) || 0;
        const skills = Array.isArray(data.skills) ? data.skills.filter(function (s) { return s.name && s.name.trim(); }) : [];
        if (evaluados > matriculados && matriculados > 0) {
          return apiResp(400, { success: false, message: "Evaluados no puede superar a Matriculados." });
        }
        const existing = supaFetch("/informe_prueba_entrada?id_unico=eq." + encodeURIComponent(baseId) + "&limit=1");
        const driveRes = runWithDriveLock(function () {
          return generateOrUpdateReportFileInDrive({
            reportType: "entryTest",
            prefix: "entrada",
            uniqueId: baseId,
            semestre: data.semestre,
            course: { nombre: data.course.nombre_curso || data.course.nombre, seccion: data.course.seccion },
            payload: data,
            signatureBase64: data.signatureBase64,
            existingSignatureUrl: data.existingSignatureUrl || (existing[0] && existing[0].firma_drive_url) || null,
            existingReportUrl: (existing[0] && existing[0].drive_file_url) || null
          });
        });
        const firmaUrl = driveRes.firma_drive_url;
        let skillsOk = skills.length > 0 && evaluados > 0;
        for (let i = 0; i < skills.length; i++) {
          const s = skills[i];
          const sum = (Number(s.deficiente_cantidad) || 0) + (Number(s.suficiente_cantidad) || 0) + (Number(s.bueno_cantidad) || 0);
          if (sum !== evaluados) { skillsOk = false; break; }
        }
        const estado = (firmaUrl && evaluados > 0 && skillsOk) ? "Completado" : "Pendiente";
        const record = {
          id_unico: baseId,
          semestre: data.semestre,
          codigo_curso: data.course.codigo_curso || data.course.codigo,
          nombre_curso: data.course.nombre_curso || data.course.nombre,
          seccion: data.course.seccion,
          docente_nombre: data.docente.nombre_completo,
          ciclo: data.course.ciclo || null,
          horas: Number(data.course.horas) || 0,
          creditos: Number(data.course.creditos) || 0,
          tipo: data.course.tipo || null,
          area_academica: data.course.area_academica || data.course.area || null,
          matriculados: matriculados,
          evaluados: evaluados,
          habilidades: skills,
          medidas_correctivas: data.correctiveMeasures || {},
          fecha_informe: (data.correctiveMeasures && data.correctiveMeasures.fecha) || null,
          firma_drive_url: firmaUrl,
          drive_file_url: driveRes.drive_file_url,
          drive_file_id: driveRes.drive_file_id,
          estado_informe: estado
        };
        const saved = supaFetch("/informe_prueba_entrada?on_conflict=id_unico", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: record
        });
        logDriveSync(baseId, "entryTest", "save", "google_drive_live", data.docente.nombre_completo, { estado: estado });
        return apiResp(200, { success: true, record: saved[0], url: record.drive_file_url, status: estado, driveMode: "google_drive_live" });
      }

      if (String(reportType).indexOf("portfolio_") === 0) {
        const unit = String(reportType).split("_")[1];
        if (["I", "II", "III"].indexOf(unit) === -1) return apiResp(400, { success: false, message: "Unidad no válida." });
        const unitId = baseId + "-" + unit;
        const existing = supaFetch("/informe_portafolio_unidad?id_unico=eq." + encodeURIComponent(unitId) + "&limit=1");
        const matriculados = Number(data.matriculados) || 0;
        const retirados = Number(data.retirados) || 0;
        const abandono = Number(data.abandono) || 0;
        const asisten = Math.max(0, matriculados - retirados - abandono);
        const aprobados = Number(data.aprobados) || 0;
        const desaprobados = Math.max(0, asisten - aprobados);
        if (retirados + abandono > matriculados) return apiResp(400, { success: false, message: "Retirados y abandono superan a los matriculados." });
        if (aprobados > asisten) return apiResp(400, { success: false, message: "Aprobados no puede superar a quienes asisten." });

        const driveRes = runWithDriveLock(function () {
          return generateOrUpdateReportFileInDrive({
            reportType: "portfolio",
            unit: unit,
            prefix: "portafolio_" + unit,
            uniqueId: unitId,
            semestre: data.semestre,
            course: { nombre: data.course.nombre_curso || data.course.nombre, seccion: data.course.seccion },
            payload: data,
            signatureBase64: data.signatureBase64,
            existingSignatureUrl: data.existingSignatureUrl || (existing[0] && existing[0].firma_drive_url) || null,
            existingReportUrl: (existing[0] && existing[0].drive_file_url) || null
          });
        });
        const firmaUrl = driveRes.firma_drive_url;
        const mats = data.materiales || {};
        const mandatoryKeys = ["silabo_upt", "silabo_icacit", "cv_icacit", "material_curso", "guias_lab", "examenes", "asistencia", "notas", "est_examenes", "est_proyectos"];
        let complete = Boolean(firmaUrl && matriculados > 0 && data.aprobados !== "" && data.aprobados !== null && data.aprobados !== undefined);
        if (complete) {
          for (let i = 0; i < mandatoryKeys.length; i++) {
            const item = mats[mandatoryKeys[i]];
            if (!item || (!(item.dig || item.imp)) || !(Number(item.cant) > 0)) {
              complete = false;
              break;
            }
          }
        }
        const estado = complete ? "Completado" : "Pendiente";
        const pct = function (v) { return matriculados > 0 ? Number((v / matriculados).toFixed(4)) : 0; };
        const record = {
          id_unico: unitId,
          carga_id_unico: baseId,
          semestre: data.semestre,
          unidad: unit,
          codigo_curso: data.course.codigo_curso || data.course.codigo,
          nombre_curso: data.course.nombre_curso || data.course.nombre,
          seccion: data.course.seccion,
          docente_nombre: data.docente.nombre_completo,
          ciclo: data.course.ciclo || null,
          horas: Number(data.course.horas) || 0,
          creditos: Number(data.course.creditos) || 0,
          tipo: data.course.tipo || null,
          area_academica: data.course.area_academica || data.course.area || null,
          matriculados: matriculados,
          retirados: retirados,
          abandono: abandono,
          asisten: asisten,
          aprobados: aprobados,
          desaprobados: desaprobados,
          pct_matriculados: pct(matriculados),
          pct_retirados: pct(retirados),
          pct_abandono: pct(abandono),
          pct_asisten: pct(asisten),
          pct_aprobados: pct(aprobados),
          pct_desaprobados: pct(desaprobados),
          materiales: mats,
          fecha_entrega: data.fecha_entrega || null,
          firma_drive_url: firmaUrl,
          drive_file_url: driveRes.drive_file_url,
          drive_file_id: driveRes.drive_file_id,
          estado_informe: estado
        };
        const saved = supaFetch("/informe_portafolio_unidad?on_conflict=id_unico", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: record
        });
        logDriveSync(unitId, reportType, "save", "google_drive_live", data.docente.nombre_completo, { estado: estado });
        return apiResp(200, { success: true, record: saved[0], url: record.drive_file_url, status: estado, driveMode: "google_drive_live" });
      }

      if (reportType === "finalReport") {
        const existing = supaFetch("/informe_final_curso?id_unico=eq." + encodeURIComponent(baseId) + "&limit=1");
        const driveRes = runWithDriveLock(function () {
          return generateOrUpdateReportFileInDrive({
            reportType: "finalReport",
            prefix: "final",
            uniqueId: baseId,
            semestre: data.semestre,
            course: { nombre: data.course.nombre_curso || data.course.nombre, seccion: data.course.seccion },
            payload: data,
            signatureBase64: data.signatureBase64,
            existingSignatureUrl: data.existingSignatureUrl || (existing[0] && existing[0].firma_drive_url) || null,
            existingReportUrl: (existing[0] && existing[0].drive_file_url) || null
          });
        });
        const firmaUrl = driveRes.firma_drive_url;
        const r = data.resumen || {};
        const logs = data.logros || {};
        const hasRa = Object.keys(logs).some(function (k) {
          const ra = logs[k];
          return ra && ra.nombre && ra.nombre.trim() && ra.nivel;
        });
        const complete = Boolean(firmaUrl && Number(r.cantidad_matriculados) > 0 && String(r.pct_cumplimiento_silabo || "").trim() !== "" && hasRa);
        const estado = complete ? "Completado" : "Pendiente";
        const record = {
          id_unico: baseId,
          semestre: data.semestre,
          codigo_curso: data.course.codigo_curso || data.course.codigo,
          nombre_curso: data.course.nombre_curso || data.course.nombre,
          seccion: data.course.seccion,
          docente_nombre: data.docente.nombre_completo,
          ciclo: data.course.ciclo || null,
          horas: Number(data.course.horas) || 0,
          creditos: Number(data.course.creditos) || 0,
          tipo: data.course.tipo || null,
          area_academica: data.course.area_academica || data.course.area || null,
          resumen: r,
          logros: logs,
          observaciones: data.observaciones || {},
          aula_virtual: data.aula_virtual || {},
          fecha_informe: data.fecha_informe || null,
          firma_drive_url: firmaUrl,
          drive_file_url: driveRes.drive_file_url,
          drive_file_id: driveRes.drive_file_id,
          estado_informe: estado
        };
        const saved = supaFetch("/informe_final_curso?on_conflict=id_unico", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: record
        });
        logDriveSync(baseId, "finalReport", "save", "google_drive_live", data.docente.nombre_completo, { estado: estado });
        return apiResp(200, { success: true, record: saved[0], url: record.drive_file_url, status: estado, driveMode: "google_drive_live" });
      }

      return apiResp(400, { success: false, message: "reportType no soportado." });
    }

    if (method === "POST" && route === "/api/doc-portfolio/init") {
      const semestre = b.semestre;
      const course = b.course;
      const docente = b.docente;
      const forceDriveSync = !!b.forceDriveSync;
      if (!semestre || !course || !docente) return apiResp(400, { success: false, message: "Faltan datos del curso." });
      if (!requireTeacherSession(req, docente.nombre_completo)) return apiResp(401, { success: false, message: "Sesión no válida." });

      const cfg = getRuntimeConfig();
      const idUnico = semestre + "-" + (course.codigo_curso || course.codigo) + "-" + course.seccion;
      const revCheckDoc = checkCourseRevisionAllowed(idUnico);
      if (!revCheckDoc.allowed) {
        return apiResp(403, { success: false, message: revCheckDoc.message });
      }
      const existingArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico) + "&limit=1");
      let existing = existingArr[0] || null;

      if (!existing || forceDriveSync || Object.keys(existing.carpetas || {}).length < 45) {
        const driveRes = runWithDriveLock(function () {
          return ensureCourseFoldersInDrive({
            rootFolderId: cfg.rootFolderId,
            semestre: semestre,
            course: { codigo: course.codigo_curso || course.codigo, nombre: course.nombre_curso || course.nombre, seccion: course.seccion },
            docente: docente,
            existingCarpetas: (existing && existing.carpetas) || {}
          });
        });
        const payload = {
          id_unico: idUnico,
          semestre: semestre,
          codigo_curso: course.codigo_curso || course.codigo,
          nombre_curso: course.nombre_curso || course.nombre,
          seccion: course.seccion,
          docente_nombre: docente.nombre_completo,
          ciclo: course.ciclo || null,
          horas: Number(course.horas) || 0,
          creditos: Number(course.creditos) || 0,
          tipo: course.tipo || null,
          area_academica: course.area_academica || course.area || null,
          drive_course_folder_id: driveRes.drive_course_folder_id,
          drive_course_folder_url: driveRes.drive_course_folder_url,
          carpetas: driveRes.carpetas,
          firma_drive_url: (existing && existing.firma_drive_url) || null,
          last_drive_sync_at: new Date().toISOString(),
          estado_informe: evaluateDocPortfolioCompleteness(driveRes.carpetas, existing ? existing.firma_drive_url : null) ? "Completado" : "Pendiente"
        };
        const saved = supaFetch("/informe_documentacion_portafolio?on_conflict=id_unico", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: payload
        });
        existing = saved[0];
        logDriveSync(idUnico, "docPortfolio", forceDriveSync ? "sync_drive" : "init_folders", "google_drive_live", docente.nombre_completo, {});
      }
      return apiResp(200, { success: true, reportData: existing });
    }

    if (method === "POST" && route === "/api/doc-portfolio/upload") {
      const idUnico = b.idUnico;
      const folderKey = b.folderKey;
      const fileName = b.fileName;
      const mimeType = b.mimeType;
      const fileBase64 = b.fileBase64;
      if (!idUnico || !folderKey || !fileName || !fileBase64) {
        return apiResp(400, { success: false, message: "Faltan datos del archivo a subir." });
      }
      const existingArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico) + "&limit=1");
      const existing = existingArr[0];
      if (!existing) return apiResp(404, { success: false, message: "Registro de portafolio no encontrado." });
      if (!requireTeacherSession(req, existing.docente_nombre)) return apiResp(401, { success: false, message: "Sesión expirada o no autorizada." });

      const carpetas = Object.assign({}, existing.carpetas || {});
      const cur = Object.assign({ url: "#", count: 0, names: [], na: false, na_reason: "" }, carpetas[folderKey] || {});
      const driveRes = runWithDriveLock(function () {
        return uploadEvidenceFileToDrive({
          folderId: cur.folder_id || "",
          folderUrl: cur.url || "",
          fileName: String(fileName).trim(),
          mimeType: mimeType || "application/octet-stream",
          fileBase64: fileBase64
        });
      });

      carpetas[folderKey] = {
        url: driveRes.url || cur.url || "#",
        folder_id: driveRes.folder_id || cur.folder_id || "",
        count: Number(driveRes.count || 0),
        names: Array.isArray(driveRes.names) ? driveRes.names : (cur.names || []),
        items: Array.isArray(driveRes.items) ? driveRes.items : (cur.items || []),
        na: false,
        na_reason: ""
      };
      const newStatus = evaluateDocPortfolioCompleteness(carpetas, existing.firma_drive_url) ? "Completado" : "Pendiente";
      const updated = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { carpetas: carpetas, estado_informe: newStatus, last_drive_sync_at: new Date().toISOString() }
      });
      logDriveSync(idUnico, "docPortfolio", "upload_file", "google_drive_live", existing.docente_nombre, {
        folderKey: folderKey,
        fileName: fileName,
        fileUrl: driveRes.fileUrl
      });
      return apiResp(200, { success: true, reportData: updated[0], uploadedFile: driveRes });
    }

    if (method === "POST" && route === "/api/doc-portfolio/delete-file") {
      const idUnico = b.idUnico;
      const folderKey = b.folderKey;
      const fileId = b.fileId;
      const fileName = b.fileName;
      if (!idUnico || !folderKey || (!fileId && !fileName)) {
        return apiResp(400, { success: false, message: "Faltan datos del archivo a eliminar." });
      }
      const existingArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico) + "&limit=1");
      const existing = existingArr[0];
      if (!existing) return apiResp(404, { success: false, message: "Registro de portafolio no encontrado." });
      if (!requireTeacherSession(req, existing.docente_nombre)) return apiResp(401, { success: false, message: "Sesión expirada o no autorizada." });

      const carpetas = Object.assign({}, existing.carpetas || {});
      const cur = Object.assign({ url: "#", count: 0, names: [], na: false, na_reason: "" }, carpetas[folderKey] || {});
      const driveRes = runWithDriveLock(function () {
        return deleteEvidenceFileFromDrive({
          folderId: cur.folder_id || "",
          folderUrl: cur.url || "",
          fileId: fileId || "",
          fileName: fileName || ""
        });
      });

      carpetas[folderKey] = {
        url: driveRes.url || cur.url || "#",
        folder_id: driveRes.folder_id || cur.folder_id || "",
        count: Number(driveRes.count || 0),
        names: Array.isArray(driveRes.names) ? driveRes.names : [],
        items: Array.isArray(driveRes.items) ? driveRes.items : [],
        na: false,
        na_reason: ""
      };
      const newStatus = evaluateDocPortfolioCompleteness(carpetas, existing.firma_drive_url) ? "Completado" : "Pendiente";
      const updated = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { carpetas: carpetas, estado_informe: newStatus, last_drive_sync_at: new Date().toISOString() }
      });
      logDriveSync(idUnico, "docPortfolio", "delete_file", "google_drive_live", existing.docente_nombre, {
        folderKey: folderKey,
        fileName: fileName
      });
      return apiResp(200, { success: true, reportData: updated[0] });
    }

    if (method === "POST" && route === "/api/doc-portfolio/simulate-upload") {
      const idUnico = b.idUnico;
      const folderKey = b.folderKey;
      const fileName = b.fileName;
      const markNa = b.markNa;
      const naReason = b.naReason;
      const existingArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico) + "&limit=1");
      const existing = existingArr[0];
      if (!existing) return apiResp(404, { success: false, message: "Registro no encontrado." });
      if (!requireTeacherSession(req, existing.docente_nombre)) return apiResp(401, { success: false, message: "No autorizado." });
      if (fileName && String(fileName).trim()) {
        return apiResp(400, { success: false, message: "Google Drive está conectado: sube tus archivos directamente en Drive y presiona Sincronizar." });
      }
      const carpetas = Object.assign({}, existing.carpetas || {});
      const cur = Object.assign({ url: "#", count: 0, names: [], na: false, na_reason: "" }, carpetas[folderKey] || {});
      if (typeof markNa === "boolean") {
        cur.na = markNa;
        cur.na_reason = markNa ? (naReason || "No aplica según naturaleza del curso") : "";
      }
      carpetas[folderKey] = cur;
      const newStatus = evaluateDocPortfolioCompleteness(carpetas, existing.firma_drive_url) ? "Completado" : "Pendiente";
      const updated = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(idUnico), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: { carpetas: carpetas, estado_informe: newStatus, last_drive_sync_at: new Date().toISOString() }
      });
      logDriveSync(idUnico, "docPortfolio", markNa !== undefined ? "toggle_na" : "simulate_drive_upload", "google_drive_live", existing.docente_nombre, { folderKey: folderKey, markNa: markNa });
      return apiResp(200, { success: true, reportData: updated[0] });
    }

    if (method === "POST" && route === "/api/doc-portfolio/finalize") {
      const uniqueId = b.uniqueId;
      const signatureBase64 = b.signatureBase64;
      const existingSignatureUrl = b.existingSignatureUrl;
      const naOverrides = b.naOverrides;
      const existingArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(uniqueId) + "&limit=1");
      const existing = existingArr[0];
      if (!existing) return apiResp(404, { success: false, message: "Documentación no encontrada." });
      if (!requireTeacherSession(req, existing.docente_nombre)) return apiResp(401, { success: false, message: "No autorizado." });

      const sigAndScan = runWithDriveLock(function () {
        const sigRes = uploadSignatureFile({
          prefix: "doc",
          uniqueId: uniqueId,
          signatureBase64: signatureBase64,
          existingSignatureUrl: existingSignatureUrl || existing.firma_drive_url || null
        });
        const scanned = scanFolderStatusesInDrive(Object.assign({}, existing.carpetas || {}));
        return { firma_drive_url: sigRes.firma_drive_url, carpetas: scanned };
      });
      const carpetas = sigAndScan.carpetas;
      if (naOverrides && typeof naOverrides === "object") {
        Object.keys(naOverrides).forEach(function (k) {
          if (carpetas[k]) {
            carpetas[k] = Object.assign({}, carpetas[k], { na: !!naOverrides[k].na, na_reason: naOverrides[k].na_reason || "" });
          }
        });
      }
      const firmaUrl = sigAndScan.firma_drive_url;
      const finalStatus = evaluateDocPortfolioCompleteness(carpetas, firmaUrl) ? "Completado" : "Pendiente";
      const updated = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(uniqueId), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: {
          carpetas: carpetas,
          firma_drive_url: firmaUrl,
          estado_informe: finalStatus,
          last_drive_sync_at: new Date().toISOString()
        }
      });
      logDriveSync(uniqueId, "docPortfolio", "finalize", "google_drive_live", existing.docente_nombre, { status: finalStatus });
      return apiResp(200, {
        success: true,
        status: finalStatus,
        reportData: updated[0],
        message: finalStatus === "Completado"
          ? "Portafolio verificado y completado al 100%."
          : "Firma guardada. Aún faltan evidencias obligatorias por completar."
      });
    }

    if (method === "GET" && route === "/api/reports/dashboard") {
      if (!requireAdminSession(req)) return apiResp(401, { success: false, message: "Sesión de administrador requerida." });
      const semestre = q.semestre || "2026-2";
      const reportType = q.reportType || "entryTest";
      const resArr = supaFetchAll([
        { path: "/rpc/rpc_dashboard_report", opts: { method: "POST", body: { p_semestre: semestre, p_report_type: reportType } } },
        { path: "/drive_sync_log?select=*&order=created_at.desc&limit=15" }
      ]);
      return apiResp(200, { success: true, data: resArr[0], auditLogs: resArr[1] });
    }

    if (method === "GET" && route === "/api/reports/detailed") {
      if (!requireAdminSession(req)) return apiResp(401, { success: false, message: "Sesión de administrador requerida." });
      const semestre = q.semestre || "2026-2";
      const resArr = supaFetchAll([
        { path: "/rpc/rpc_detailed_report", opts: { method: "POST", body: { p_semestre: semestre } } },
        { path: "/catalogo_carpetas_portafolio?select=*&order=orden.asc" }
      ]);
      return apiResp(200, { success: true, data: resArr[0], catalog: resArr[1] });
    }

    if (route.indexOf("/api/admin/") === 0) {
      const adminSession = requireAdminSession(req);
      if (!adminSession) return apiResp(401, { success: false, message: "Acceso restringido a administradores." });

      if (method === "GET" && route === "/api/admin/history") {
        const monthParam = String(q.month || "").trim();
        const dateParam = String(q.date || "").trim();
        const actorRol = String(q.actor_rol || "").trim();
        const categoria = String(q.categoria || "").trim();
        const semestre = String(q.semestre || "").trim();
        const limit = Math.min(400, Math.max(20, Number(q.limit || 150)));
        const limaNow = new Date(Date.now() - 5 * 60 * 60 * 1000);
        const safeMonth = /^\d{4}-\d{2}$/.test(monthParam)
          ? monthParam
          : (limaNow.getUTCFullYear() + "-" + String(limaNow.getUTCMonth() + 1).padStart(2, "0"));

        const qsParts = ["select=*", "order=created_at.desc", "limit=" + limit];
        if (actorRol) qsParts.push("actor_rol=eq." + encodeURIComponent(actorRol));
        if (categoria) qsParts.push("categoria=eq." + encodeURIComponent(categoria));
        if (semestre) qsParts.push("semestre=eq." + encodeURIComponent(semestre));
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
          const startIso = dateParam + "T00:00:00-05:00";
          const nextDay = new Date(dateParam + "T12:00:00Z");
          nextDay.setUTCDate(nextDay.getUTCDate() + 1);
          const endIso = nextDay.toISOString().slice(0, 10) + "T00:00:00-05:00";
          qsParts.push("and=" + encodeURIComponent("(created_at.gte." + startIso + ",created_at.lt." + endIso + ")"));
        }

        const resArr = supaFetchAll([
          {
            path: "/rpc/rpc_historial_calendario",
            opts: {
              method: "POST",
              body: {
                p_month: safeMonth,
                p_actor_rol: actorRol || null,
                p_categoria: categoria || null,
                p_semestre: semestre || null
              }
            }
          },
          { path: "/historial_cambios?" + qsParts.join("&") }
        ]);
        return apiResp(200, { success: true, month: safeMonth, calendarDays: resArr[0] || [], events: resArr[1] || [] });
      }

      if (method === "GET" && route === "/api/admin/users") {
        const users = supaFetch("/docentes_public?select=*&order=rol.asc,nombre_completo.asc");
        return apiResp(200, { success: true, users: users });
      }

      if (method === "POST" && route === "/api/admin/users") {
        const user = supaFetch("/rpc/rpc_admin_upsert_user", {
          method: "POST",
          body: {
            p_id: b.id || null,
            p_usuario: b.usuario || null,
            p_nombre_completo: b.nombre_completo,
            p_grado: b.grado_academico || "",
            p_correo: b.correo_institucional || "",
            p_correo2: b.correo_alternativo || "",
            p_telefono: b.telefono || "",
            p_password: b.password || null,
            p_rol: b.rol || "docente",
            p_activo: b.activo !== undefined ? !!b.activo : true,
            p_must_change_password: b.must_change_password === undefined ? null : !!b.must_change_password
          }
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "usuario",
          accion: b.id ? "usuario_actualizado" : "usuario_creado",
          entidadTipo: "docentes",
          entidadId: (user && user.usuario) || b.usuario || b.nombre_completo,
          resumen: (b.id ? "Editó usuario: " : "Creó usuario: ") + b.nombre_completo + " (" + ((user && user.usuario) || b.usuario || "sin usuario") + ")",
          detalle: { rol: b.rol || "docente", activo: b.activo !== false, correo: b.correo_institucional || "" }
        });
        return apiResp(200, { success: true, user: user });
      }

      if (method === "POST" && route === "/api/admin/users/send-reset") {
        const userId = String(b.userId || "").trim();
        const sendEmail = b.sendEmail !== false;
        const expiresHours = Number(b.expiresHours || 48);
        if (!userId) return apiResp(400, { success: false, message: "Falta el ID del usuario." });
        const rawToken = randomTokenUrlSafe();
        const resetRes = supaFetch("/rpc/rpc_admin_create_password_reset", {
          method: "POST",
          body: {
            p_user_id: userId,
            p_token_hash: sha256Hex(rawToken),
            p_expires_hours: isFinite(expiresHours) ? expiresHours : 48
          }
        });
        if (!resetRes || !resetRes.success) {
          return apiResp(400, { success: false, message: (resetRes && resetRes.message) || "No se pudo generar el restablecimiento." });
        }
        const user = resetRes.user;
        const resetUrl = resolveBaseUrl(req) + "/index.html?reset=" + encodeURIComponent(rawToken);
        const toEmail = String(b.overrideEmail || user.correo_institucional || user.correo_alternativo || "").trim();
        const emailMsg = buildResetEmailContent(user.nombre_completo, user.usuario, resetUrl, isFinite(expiresHours) ? expiresHours : 48);

        let emailSent = false;
        let emailChannel = "link_only";
        let warning = "";
        if (sendEmail && toEmail.indexOf("@") !== -1) {
          try {
            sendPasswordResetEmail({ to: toEmail, subject: emailMsg.subject, text: emailMsg.text, html: emailMsg.html });
            emailSent = true;
            emailChannel = "gmail_apps_script";
          } catch (err) {
            warning = err.message;
          }
        } else if (sendEmail && toEmail.indexOf("@") === -1) {
          warning = "El usuario no tiene correo registrado; comparte el enlace manualmente.";
        }
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "seguridad",
          accion: "enlace_restablecimiento",
          entidadTipo: "docentes",
          entidadId: user.usuario,
          resumen: "Generó enlace de restablecimiento para " + user.nombre_completo,
          detalle: { toEmail: toEmail, emailSent: emailSent, emailChannel: emailChannel }
        });
        return apiResp(200, {
          success: true,
          user: user,
          resetUrl: resetUrl,
          expiresAt: resetRes.expires_at,
          toEmail: toEmail,
          emailSent: emailSent,
          mailpitSent: false,
          emailChannel: emailChannel,
          gasNeedsUpdate: false,
          warning: warning
        });
      }

      if (method === "POST" && route === "/api/admin/users/import") {
        const rows = Array.isArray(b.rows) ? b.rows : [];
        const defaultPassword = String(b.defaultPassword || "").trim();
        if (!rows.length) return apiResp(400, { success: false, message: "No hay filas para importar." });
        const existingUsers = supaFetch("/docentes_public?select=*");
        let created = 0;
        let updated = 0;
        const skipped = [];

        for (let i = 0; i < rows.length; i++) {
          const raw = rows[i];
          const lineNum = raw.rowNum || (i + 1);
          const nombre = String(raw.nombre_completo || "").trim();
          const usuario = String(raw.usuario || "").trim();
          const correo = String(raw.correo_institucional || "").trim();
          if (!nombre) { skipped.push("Fila " + lineNum + ": falta nombre_completo."); continue; }

          const matched =
            (raw.id && existingUsers.find(function (u) { return String(u.id) === String(raw.id).trim(); })) ||
            (usuario && existingUsers.find(function (u) { return normalizeStr(u.usuario) === normalizeStr(usuario); })) ||
            (correo && existingUsers.find(function (u) { return normalizeStr(u.correo_institucional) === normalizeStr(correo); })) ||
            existingUsers.find(function (u) { return normalizeStr(u.nombre_completo) === normalizeStr(nombre); });

          const pass = String(raw.password || "").trim() || (!matched ? defaultPassword : "");
          if (!matched && !pass) { skipped.push("Fila " + lineNum + " (" + nombre + "): usuario nuevo sin contraseña."); continue; }

          const activoVal = (raw.activo === false || ["false", "0", "no", "inactivo"].indexOf(String(raw.activo !== undefined ? raw.activo : "true").trim().toLowerCase()) !== -1) ? false : true;
          const rolVal = String(raw.rol || (matched && matched.rol) || "docente").trim().toLowerCase() === "admin" ? "admin" : "docente";
          try {
            const savedUser = supaFetch("/rpc/rpc_admin_upsert_user", {
              method: "POST",
              body: {
                p_id: matched ? matched.id : null,
                p_usuario: usuario || (matched && matched.usuario) || null,
                p_nombre_completo: nombre,
                p_grado: raw.grado_academico !== undefined ? String(raw.grado_academico || "") : ((matched && matched.grado_academico) || ""),
                p_correo: correo || (matched && matched.correo_institucional) || "",
                p_correo2: (matched && matched.correo_alternativo) || "",
                p_telefono: raw.telefono !== undefined ? String(raw.telefono || "") : ((matched && matched.telefono) || ""),
                p_password: pass || null,
                p_rol: rolVal,
                p_activo: activoVal,
                p_must_change_password: (pass && !matched) ? !!b.forceChangeNewUsers : null
              }
            });
            if (matched) updated++;
            else {
              created++;
              if (savedUser) existingUsers.push(savedUser);
            }
          } catch (err) {
            skipped.push("Fila " + lineNum + " (" + nombre + "): " + err.message);
          }
        }
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "importacion",
          accion: "importacion_usuarios",
          entidadTipo: "docentes",
          resumen: "Importó usuarios desde Excel/CSV (" + created + " nuevos, " + updated + " actualizados, " + skipped.length + " omitidos)",
          detalle: { created: created, updated: updated, skipped: skipped }
        });
        return apiResp(200, { success: true, created: created, updated: updated, skipped: skipped });
      }

      if (method === "GET" && route === "/api/admin/carga") {
        const cfg = getRuntimeConfig();
        const semestre = q.semestre || cfg.defaultSemestre || "2026-2";
        const resArr = supaFetchAll([
          { path: "/semestres?select=*&order=orden.desc" },
          { path: "/cursos?select=*&order=ciclo.asc,codigo.asc" },
          { path: "/docentes_public?select=id,usuario,nombre_completo,correo_institucional,rol,activo&activo=eq.true&order=nombre_completo.asc" },
          { path: "/carga_academica?select=*&semestre=eq." + encodeURIComponent(semestre) + "&order=ciclo.asc,codigo_curso.asc,seccion.asc" },
          { path: "/informe_documentacion_portafolio?select=id_unico,estado_informe,drive_course_folder_url,last_drive_sync_at&semestre=eq." + encodeURIComponent(semestre) }
        ]);
        const folderMap = {};
        (resArr[4] || []).forEach(function (d) { folderMap[d.id_unico] = d; });
        return apiResp(200, {
          success: true,
          defaultSemestre: cfg.defaultSemestre || "2026-2",
          semestres: resArr[0] || [],
          cursos: resArr[1] || [],
          users: resArr[2] || [],
          carga: resArr[3] || [],
          folderMap: folderMap
        });
      }

      if (method === "POST" && route === "/api/admin/default-semestre") {
        const codigo = String(b.codigo || "").trim();
        if (!codigo) return apiResp(400, { success: false, message: "Código de semestre requerido." });
        const semArr = supaFetch("/semestres?codigo=eq." + encodeURIComponent(codigo) + "&limit=1");
        if (!semArr || !semArr.length) return apiResp(404, { success: false, message: "Semestre no encontrado." });
        supaFetch("/app_config?on_conflict=key", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: { key: "default_semestre", value: codigo, description: "Semestre predeterminado al abrir el Portal Docente y Panel Admin" }
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "semestre",
          accion: "semestre_predeterminado",
          entidadTipo: "app_config",
          entidadId: codigo,
          semestre: codigo,
          resumen: "Definió " + codigo + " como semestre predeterminado del sistema"
        });
        return apiResp(200, { success: true, defaultSemestre: codigo });
      }

      if (method === "POST" && route === "/api/admin/semestres") {
        if (!b.codigo || !b.nombre) return apiResp(400, { success: false, message: "Código y nombre requeridos." });
        const codigo = String(b.codigo).trim();
        const autoOrder = Number(codigo.replace(/[^0-9]/g, "")) || 100;
        const saved = supaFetch("/semestres?on_conflict=codigo", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: { codigo: codigo, nombre: String(b.nombre).trim(), activo: b.activo !== false, orden: Number(b.orden) || autoOrder }
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "semestre",
          accion: "semestre_guardado",
          entidadTipo: "semestres",
          entidadId: codigo,
          semestre: codigo,
          resumen: "Guardó semestre " + codigo + " (" + String(b.nombre).trim() + ")"
        });
        return apiResp(200, { success: true, semestre: saved[0] });
      }

      if (method === "POST" && route === "/api/admin/cursos") {
        if (!b.codigo || !b.nombre) return apiResp(400, { success: false, message: "Código y nombre de curso requeridos." });
        const saved = supaFetch("/cursos?on_conflict=codigo", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: {
            codigo: String(b.codigo).trim().toUpperCase(),
            nombre: String(b.nombre).trim().toUpperCase(),
            ciclo: String(b.ciclo || "I").trim().toUpperCase(),
            horas: Number(b.horas) || 4,
            creditos: Number(b.creditos) || 3,
            tipo: b.tipo || "Obligatorio",
            area_academica: b.area_academica || "Estudios de Especialidad"
          }
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "curso",
          accion: "curso_guardado",
          entidadTipo: "cursos",
          entidadId: saved[0] ? saved[0].codigo : null,
          resumen: "Guardó curso " + (saved[0] ? (saved[0].codigo + " · " + saved[0].nombre) : "")
        });
        return apiResp(200, { success: true, curso: saved[0] });
      }

      if (method === "POST" && route === "/api/admin/carga") {
        if (!b.semestre || !b.codigo_curso || !b.seccion || !b.docente_id) {
          return apiResp(400, { success: false, message: "Semestre, curso, sección y docente son obligatorios." });
        }
        const resArr = supaFetchAll([
          { path: "/cursos?codigo=eq." + encodeURIComponent(b.codigo_curso) + "&limit=1" },
          { path: "/docentes_public?id=eq." + encodeURIComponent(b.docente_id) + "&limit=1" }
        ]);
        const curso = resArr[0] && resArr[0][0];
        const doc = resArr[1] && resArr[1][0];
        if (!curso || !doc) return apiResp(404, { success: false, message: "Curso o docente no encontrado." });
        const sec = String(b.seccion).trim().toUpperCase().slice(0, 1);
        const saved = supaFetch("/carga_academica?on_conflict=semestre,codigo_curso,seccion", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=representation" },
          body: {
            semestre: b.semestre,
            codigo_curso: curso.codigo,
            nombre_curso: curso.nombre,
            seccion: sec,
            docente_id: doc.id,
            docente_nombre: doc.nombre_completo,
            ciclo: curso.ciclo,
            horas: curso.horas,
            creditos: curso.creditos,
            tipo: curso.tipo,
            area_academica: curso.area_academica
          }
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "carga",
          accion: "carga_asignada",
          entidadTipo: "carga_academica",
          entidadId: b.semestre + "-" + curso.codigo + "-" + sec,
          semestre: b.semestre,
          resumen: "Asignó carga " + curso.codigo + "-" + sec + " (" + curso.nombre + ") → " + doc.nombre_completo
        });
        return apiResp(200, { success: true, assignment: saved[0] });
      }

      if (method === "POST" && route === "/api/admin/carga/revision") {
        const semestre = String(b.semestre || "").trim();
        const idUnico = String(b.idUnico || "").trim();
        const codigoCurso = String(b.codigoCurso || "").trim();
        const requiereRevision = b.requiereRevision !== false;
        const motivo = requiereRevision ? null : (String(b.motivoNoRevision || "").trim() || null);

        if (!idUnico && (!semestre || !codigoCurso)) {
          return apiResp(400, { success: false, message: "Indica idUnico o semestre + codigoCurso." });
        }

        const filter = idUnico
          ? "id_unico=eq." + encodeURIComponent(idUnico)
          : "semestre=eq." + encodeURIComponent(semestre) + "&codigo_curso=eq." + encodeURIComponent(codigoCurso);

        const updated = supaFetch("/carga_academica?" + filter, {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: { requiere_revision: requiereRevision, motivo_no_revision: motivo }
        });

        const targetLabel = idUnico || (codigoCurso + " (" + semestre + ", " + (updated ? updated.length : 0) + " sec.)");
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "curso",
          accion: requiereRevision ? "curso_habilitado_revision" : "curso_exonerado_revision",
          entidadTipo: "carga_academica",
          entidadId: idUnico || (semestre + "-" + codigoCurso),
          semestre: semestre || (updated && updated[0] ? updated[0].semestre : ""),
          resumen: (requiereRevision ? "Marcó EN REVISIÓN: " : "Marcó NO CORRESPONDE a revisión: ") + targetLabel + (motivo ? " · " + motivo : "")
        });

        return apiResp(200, {
          success: true,
          updatedCount: updated ? updated.length : 0,
          rows: updated || []
        });
      }

      if (method === "POST" && route === "/api/admin/carga/clone") {
        const source = String(b.sourceSemestre || "").trim();
        const target = String(b.targetSemestre || "").trim();
        if (!source || !target) return apiResp(400, { success: false, message: "Indica el semestre origen y destino." });
        if (source === target) return apiResp(400, { success: false, message: "El semestre origen y destino deben ser distintos." });
        const srcRows = supaFetch("/carga_academica?select=*&semestre=eq." + encodeURIComponent(source));
        if (!srcRows.length) return apiResp(404, { success: false, message: "No hay asignaciones en " + source + " para copiar." });
        const payload = srcRows.map(function (r) {
          return {
            semestre: target, codigo_curso: r.codigo_curso, nombre_curso: r.nombre_curso, seccion: r.seccion,
            docente_id: r.docente_id, docente_nombre: r.docente_nombre, ciclo: r.ciclo,
            horas: r.horas, creditos: r.creditos, tipo: r.tipo, area_academica: r.area_academica
          };
        });
        supaFetch("/carga_academica?on_conflict=semestre,codigo_curso,seccion", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: payload
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "carga",
          accion: "carga_clonada",
          entidadTipo: "carga_academica",
          entidadId: target,
          semestre: target,
          resumen: "Clonó " + payload.length + " secciones de " + source + " → " + target,
          detalle: { source: source, target: target, copied: payload.length }
        });
        return apiResp(200, { success: true, copied: payload.length });
      }

      if (method === "POST" && route === "/api/admin/carga/import") {
        const semestre = String(b.semestre || "").trim();
        const rows = Array.isArray(b.rows) ? b.rows : [];
        if (!semestre || !rows.length) {
          return apiResp(400, { success: false, message: "Selecciona el semestre y envía al menos una fila válida." });
        }
        const resArr = supaFetchAll([
          { path: "/cursos?select=*" },
          { path: "/docentes_public?select=id,usuario,nombre_completo,correo_institucional,activo" }
        ]);
        const cursosArr = resArr[0] || [];
        const docsArr = resArr[1] || [];
        const cursoMap = {};
        cursosArr.forEach(function (c) { cursoMap[String(c.codigo || "").trim().toUpperCase()] = c; });
        const findDoc = function (ref) {
          const key = normalizeStr(ref);
          if (!key) return null;
          return docsArr.find(function (d) {
            return normalizeStr(d.usuario) === key || normalizeStr(d.correo_institucional) === key || normalizeStr(d.nombre_completo) === key;
          });
        };
        const toUpsert = [];
        const newCourses = [];
        const skipped = [];
        rows.forEach(function (raw, i) {
          const lineNum = raw.rowNum || (i + 1);
          const codigo = String(raw.codigo_curso || raw.codigo || "").trim().toUpperCase();
          const sec = String(raw.seccion || "").trim().toUpperCase().slice(0, 1);
          const docRef = raw.docente_ref || raw.usuario || raw.docente_nombre || raw.correo || "";
          if (!codigo || !/^[A-Z]$/.test(sec)) { skipped.push("Fila " + lineNum + ": código o sección inválida."); return; }
          const doc = findDoc(docRef);
          if (!doc) { skipped.push("Fila " + lineNum + " (" + codigo + "-" + sec + "): docente no encontrado (" + docRef + ")."); return; }
          let curso = cursoMap[codigo];
          if (!curso) {
            const nombreC = String(raw.nombre_curso || "").trim().toUpperCase();
            if (!nombreC) { skipped.push("Fila " + lineNum + " (" + codigo + "): curso nuevo sin nombre_curso."); return; }
            curso = {
              codigo: codigo, nombre: nombreC, ciclo: String(raw.ciclo || "I").trim().toUpperCase(),
              horas: Number(raw.horas) || 4, creditos: Number(raw.creditos) || 3,
              tipo: raw.tipo || "Obligatorio", area_academica: raw.area_academica || "Estudios de Especialidad"
            };
            cursoMap[codigo] = curso;
            newCourses.push(curso);
          }
          toUpsert.push({
            semestre: semestre, codigo_curso: curso.codigo, nombre_curso: curso.nombre, seccion: sec,
            docente_id: doc.id, docente_nombre: doc.nombre_completo, ciclo: curso.ciclo,
            horas: curso.horas, creditos: curso.creditos, tipo: curso.tipo, area_academica: curso.area_academica
          });
        });
        if (newCourses.length) {
          supaFetch("/cursos?on_conflict=codigo", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: newCourses });
        }
        if (toUpsert.length) {
          supaFetch("/carga_academica?on_conflict=semestre,codigo_curso,seccion", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: toUpsert });
        }
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "importacion",
          accion: "importacion_carga",
          entidadTipo: "carga_academica",
          semestre: semestre,
          resumen: "Importó carga académica (" + toUpsert.length + " secciones, " + newCourses.length + " cursos nuevos, " + skipped.length + " omitidos)",
          detalle: { imported: toUpsert.length, createdCourses: newCourses.length, skipped: skipped }
        });
        return apiResp(200, { success: true, imported: toUpsert.length, createdCourses: newCourses.length, skipped: skipped });
      }

      if (method === "DELETE" && route === "/api/admin/carga") {
        const id = q.id;
        if (!id) return apiResp(400, { success: false, message: "ID requerido." });
        const prevArr = supaFetch("/carga_academica?id=eq." + encodeURIComponent(id) + "&limit=1");
        const prev = prevArr[0];
        supaFetch("/carga_academica?id=eq." + encodeURIComponent(id), { method: "DELETE" });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "carga",
          accion: "carga_eliminada",
          entidadTipo: "carga_academica",
          entidadId: (prev && prev.id_unico) || id,
          semestre: (prev && prev.semestre) || null,
          resumen: prev ? ("Eliminó asignación " + prev.id_unico + " (" + prev.docente_nombre + ")") : ("Eliminó asignación ID " + id)
        });
        return apiResp(200, { success: true });
      }

      if (method === "GET" && route === "/api/admin/config") {
        const cfg = getRuntimeConfig();
        return apiResp(200, {
          success: true,
          config: {
            gas_drive_webhook_url: cfg.webhookUrl,
            drive_bridge_secret: cfg.bridgeSecret ? "••••••••" : "",
            hasSecret: Boolean(cfg.bridgeSecret),
            drive_evidence_root_id: cfg.rootFolderId,
            driveMode: "google_drive_live"
          }
        });
      }

      if (method === "POST" && route === "/api/admin/config") {
        const updates = [
          { key: "gas_drive_webhook_url", value: String(b.gas_drive_webhook_url || "").trim() },
          { key: "drive_evidence_root_id", value: String(b.drive_evidence_root_id || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).trim() }
        ];
        if (b.drive_bridge_secret !== undefined && b.drive_bridge_secret !== "••••••••") {
          updates.push({ key: "drive_bridge_secret", value: String(b.drive_bridge_secret || "").trim() });
        }
        updates.forEach(function (u) {
          supaFetch("/app_config?on_conflict=key", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: u });
        });
        logHistorial({
          actorUsuario: adminSession.usuario,
          actorNombre: adminSession.nombre_completo,
          actorRol: "admin",
          categoria: "config",
          accion: "config_actualizada",
          entidadTipo: "app_config",
          resumen: "Actualizó configuración de Google Drive Bridge"
        });
        return apiResp(200, { success: true });
      }

      if (method === "POST" && route === "/api/admin/test-drive") {
        const cfg = getRuntimeConfig();
        const rootName = DriveApp.getFolderById(cfg.rootFolderId || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName();
        return apiResp(200, { success: true, mode: "google_drive_live", details: { rootFolder: rootName } });
      }

      if (method === "POST" && route === "/api/admin/generate-folders") {
        const semestre = b.semestre;
        const teacherName = b.teacherName;
        const idUnico = b.idUnico;
        if (!semestre) return apiResp(400, { success: false, message: "Semestre requerido." });
        let qStr = "/carga_academica?semestre=eq." + encodeURIComponent(semestre);
        if (idUnico) qStr += "&id_unico=eq." + encodeURIComponent(idUnico);
        else if (teacherName) qStr += "&docente_nombre=eq." + encodeURIComponent(teacherName);

        const courses = supaFetch(qStr);
        if (!courses.length) return apiResp(404, { success: false, message: "No hay cursos asignados para generar." });

        const cfg = getRuntimeConfig();
        let created = 0;
        let updated = 0;
        const errors = [];

        courses.forEach(function (course) {
          try {
            const exArr = supaFetch("/informe_documentacion_portafolio?id_unico=eq." + encodeURIComponent(course.id_unico) + "&limit=1");
            const existing = exArr[0] || null;
            const driveRes = runWithDriveLock(function () {
              return ensureCourseFoldersInDrive({
                rootFolderId: cfg.rootFolderId,
                semestre: semestre,
                course: { codigo: course.codigo_curso, nombre: course.nombre_curso, seccion: course.seccion },
                docente: { nombre_completo: course.docente_nombre },
                existingCarpetas: (existing && existing.carpetas) || {}
              });
            });
            const payload = {
              id_unico: course.id_unico,
              semestre: semestre,
              codigo_curso: course.codigo_curso,
              nombre_curso: course.nombre_curso,
              seccion: course.seccion,
              docente_nombre: course.docente_nombre,
              ciclo: course.ciclo,
              horas: course.horas,
              creditos: course.creditos,
              tipo: course.tipo,
              area_academica: course.area_academica,
              drive_course_folder_id: driveRes.drive_course_folder_id,
              drive_course_folder_url: driveRes.drive_course_folder_url,
              carpetas: driveRes.carpetas,
              firma_drive_url: (existing && existing.firma_drive_url) || null,
              last_drive_sync_at: new Date().toISOString(),
              estado_informe: evaluateDocPortfolioCompleteness(driveRes.carpetas, existing ? existing.firma_drive_url : null) ? "Completado" : "Pendiente"
            };
            supaFetch("/informe_documentacion_portafolio?on_conflict=id_unico", {
              method: "POST",
              headers: { Prefer: "resolution=merge-duplicates" },
              body: payload
            });
            logDriveSync(course.id_unico, "docPortfolio", "admin_generate_folders", "google_drive_live", adminSession.nombre_completo, {
              targetTeacher: course.docente_nombre
            });
            if (existing) updated++; else created++;
          } catch (err) {
            errors.push({ id_unico: course.id_unico, error: err.message });
          }
        });
        return apiResp(200, { success: true, total: courses.length, created: created, updated: updated, errors: errors });
      }
    }

    return apiResp(404, { success: false, message: "Ruta API no encontrada: " + route });
  } catch (err) {
    return apiResp(500, { success: false, message: err.message });
  }
}

// ---- Operaciones de Google Drive, Plantillas y Correo ----

function getOrCreateFolderByPath(baseFolderId, path) {
  let currentFolder = DriveApp.getFolderById(baseFolderId);
  const parts = String(path || "").split("/");
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const it = currentFolder.getFoldersByName(part);
    currentFolder = it.hasNext() ? it.next() : currentFolder.createFolder(part);
  }
  return currentFolder;
}

function ensureCourseFoldersInDrive(data) {
  const rootId = data.rootFolderId || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID;
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto;
  const courseFolderName = data.course.codigo + " - " + data.course.nombre + " (" + data.course.seccion + ")";
  const basePath = data.semestre + "/" + teacherName + "/" + courseFolderName;
  const courseRootFolder = getOrCreateFolderByPath(rootId, basePath);
  const carpetas = {};

  for (const key in FOLDER_MAP_45) {
    const existing = (data.existingCarpetas && data.existingCarpetas[key]) || null;
    if (existing && existing.url && existing.url.indexOf("drive.google.com") !== -1 && existing.url.indexOf("SIM_") === -1) {
      carpetas[key] = existing;
      continue;
    }
    const folder = getOrCreateFolderByPath(courseRootFolder.getId(), FOLDER_MAP_45[key]);
    carpetas[key] = {
      url: folder.getUrl(),
      folder_id: folder.getId(),
      count: 0,
      names: [],
      na: existing ? !!existing.na : false,
      na_reason: existing ? (existing.na_reason || "") : ""
    };
  }

  return {
    drive_course_folder_id: courseRootFolder.getId(),
    drive_course_folder_url: courseRootFolder.getUrl(),
    carpetas: scanFolderStatusesInDrive(carpetas)
  };
}

function scanFolderStatusesInDrive(carpetas) {
  const result = {};
  for (const key in carpetas) {
    const entry = carpetas[key] || {};
    let folderId = entry.folder_id || "";
    if (!folderId && entry.url && entry.url.indexOf("SIM_") === -1) {
      const m = String(entry.url).match(/[-\w]{25,}/);
      if (m) folderId = m[0];
    }
    if (!folderId || folderId.indexOf("SIM_") === 0) {
      result[key] = entry;
      continue;
    }
    try {
      const folder = DriveApp.getFolderById(folderId);
      const summary = readFolderContentsSummary(folder);
      result[key] = {
        url: entry.url || folder.getUrl(),
        folder_id: folderId,
        count: summary.count,
        names: summary.names,
        items: summary.items,
        na: !!entry.na,
        na_reason: entry.na_reason || ""
      };
    } catch (err) {
      result[key] = {
        url: entry.url || "",
        folder_id: folderId,
        count: entry.count || 0,
        names: entry.names || [],
        na: !!entry.na,
        na_reason: entry.na_reason || "",
        error: err.message
      };
    }
  }
  return result;
}

function resolveWritableFolder(candidateIds, fallbackSubpath) {
  for (let i = 0; i < candidateIds.length; i++) {
    const id = candidateIds[i];
    if (!id) continue;
    try {
      const f = DriveApp.getFolderById(id);
      f.getName();
      return f;
    } catch (e) {}
  }
  const cfg = getRuntimeConfig();
  return getOrCreateFolderByPath(cfg.rootFolderId || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID, fallbackSubpath);
}

function makeCopyFromCandidateTemplates(candidateIds, fileName, destFolder) {
  let lastErr = null;
  for (let i = 0; i < candidateIds.length; i++) {
    const id = candidateIds[i];
    if (!id) continue;
    try {
      return DriveApp.getFileById(id).makeCopy(fileName, destFolder);
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error("No se pudo acceder a la plantilla en Google Drive (verifica que esté compartida con esta cuenta): " + (lastErr ? lastErr.message : ""));
}

function uploadSignatureFile(data) {
  if (!data.signatureBase64 || data.signatureBase64.indexOf("data:image/png;base64,") !== 0) {
    return { firma_drive_url: data.existingSignatureUrl || null };
  }
  if (data.existingSignatureUrl && data.existingSignatureUrl.indexOf("drive.google.com") !== -1) {
    try {
      const m = String(data.existingSignatureUrl).match(/[-\w]{25,}/);
      if (m) DriveApp.getFileById(m[0]).setTrashed(true);
    } catch (e) {}
  }
  const base64Data = data.signatureBase64.split(",")[1];
  const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), "image/png", "firma_" + (data.prefix || "rep") + "_" + data.uniqueId + ".png");
  const folder = resolveWritableFolder([SIGNATURES_FOLDER_ID, "1X3a4f-hDdQUlK9xhX-WGQNbhXtY6hPB7"], "_Firmas_Portafolio");
  const file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e1) {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e2) {}
  }
  return { firma_drive_url: "https://drive.google.com/uc?id=" + file.getId() };
}

function generateOrUpdateReportFileInDrive(data) {
  const sig = uploadSignatureFile(data);
  const firmaUrl = sig.firma_drive_url || data.existingSignatureUrl || null;
  let templateIds = [TEMPLATE_ID, "1jKJxcuslUGhtJRIeV4p-tMY2iAhFiGE5mbkA5IObpYs"];
  let destIds = [DESTINATION_FOLDER_ID, "1sjyPIBVPEI09V2z12w5m4zFHVyHPH9ZM"];
  let fallbackPath = "_Informes_Generados/" + data.semestre + "/Prueba_de_Entrada";
  let fileName = data.semestre + " - Informe Prueba de Entrada - " + data.course.nombre + " - " + data.course.seccion;

  if (data.reportType === "portfolio") {
    templateIds = [PORTFOLIO_TEMPLATE_ID, "1hYSZNeFDCyZsHm3EdKu3wXkojMl7SH0uDvyDxPMoRQA"];
    destIds = [PORTFOLIO_DESTINATION_FOLDER_ID, "1gGlWzAgTxiMYs_pdKHC7pp1vr1nq9jKq"];
    fallbackPath = "_Informes_Generados/" + data.semestre + "/Portafolio_Unidad_" + data.unit;
    fileName = data.semestre + " - Portafolio Unidad " + data.unit + " - " + data.course.nombre + " - " + data.course.seccion;
  } else if (data.reportType === "finalReport") {
    templateIds = [FINAL_REPORT_TEMPLATE_ID, "1AJcVrQlngUnqcXFOqmzbq6mXh-Li3clhkjqFVNL9BUk"];
    destIds = [FINAL_REPORT_DESTINATION_FOLDER_ID, "19dF0f49Jq8HRazhL4F97Oe67oKuKnOpp"];
    fallbackPath = "_Informes_Generados/" + data.semestre + "/Informe_Final";
    fileName = data.semestre + " - Informe Final - " + data.course.nombre + " - " + data.course.seccion;
  }

  let reportSpreadsheet = null;
  if (data.existingReportUrl && data.existingReportUrl.indexOf("SIM_") === -1 && data.existingReportUrl.indexOf("docs.google.com") !== -1) {
    try {
      reportSpreadsheet = SpreadsheetApp.openByUrl(data.existingReportUrl);
    } catch (e) {
      reportSpreadsheet = null;
    }
  }
  if (!reportSpreadsheet) {
    const destFolder = resolveWritableFolder(destIds, fallbackPath);
    const newFile = makeCopyFromCandidateTemplates(templateIds, fileName, destFolder);
    reportSpreadsheet = SpreadsheetApp.openById(newFile.getId());
  }

  if (data.payload) {
    if (data.reportType === "portfolio") {
      populatePortfolioSheet(reportSpreadsheet, data.payload, data.unit, firmaUrl);
    } else if (data.reportType === "finalReport") {
      populateFinalReportSheet(reportSpreadsheet, data.payload, firmaUrl);
    } else {
      populateReportSheet(reportSpreadsheet, data.payload, firmaUrl);
    }
  }

  SpreadsheetApp.flush();
  return {
    drive_file_id: reportSpreadsheet.getId(),
    drive_file_url: reportSpreadsheet.getUrl(),
    firma_drive_url: firmaUrl
  };
}

function populateReportSheet(spreadsheet, data, signatureImageUrl) {
  const s = spreadsheet.getSheets()[0];
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto || "";
  s.getRange("F6").setValue(data.semestre);
  s.getRange("B10").setValue(data.course.codigo_curso || data.course.codigo);
  s.getRange("C10").setValue(data.course.nombre_curso || data.course.nombre);
  s.getRange("C11").setValue(data.course.seccion);
  s.getRange("E11").setValue(data.course.ciclo);
  s.getRange("G11").setValue(data.course.horas);
  s.getRange("J11").setValue(data.course.creditos);
  s.getRange("L11").setValue(data.course.tipo);
  s.getRange("D14").setValue(teacherName);
  s.getRange("D15").setValue(data.docente.correo_institucional || data.docente.CorreoElectronico || "");
  s.getRange("L15").setValue(data.docente.telefono || data.docente.Telefono || "");
  s.getRange("F17").setValue(data.matriculados);
  s.getRange("K17").setValue(data.evaluados);
  s.getRange("C22:M26").clearContent();

  (data.skills || []).forEach(function (skill, idx) {
    if (idx < 5) {
      const row = 22 + idx;
      s.getRange("C" + row).setValue(skill.name);
      s.getRange("F" + row).setValue(skill.deficiente_cantidad);
      s.getRange("G" + row).setValue(skill.deficiente_porcentaje).setNumberFormat("0.00%");
      s.getRange("H" + row).setValue(skill.suficiente_cantidad);
      s.getRange("J" + row).setValue(skill.suficiente_porcentaje).setNumberFormat("0.00%");
      s.getRange("K" + row).setValue(skill.bueno_cantidad);
      s.getRange("L" + row).setValue(skill.bueno_porcentaje).setNumberFormat("0.00%");
      s.getRange("M" + row).setValue(skill.total_porcentaje).setNumberFormat("0.00%");
    }
  });

  const c = data.correctiveMeasures || {};
  s.getRange("F44").setValue(c.repaso_clase ? "X" : "");
  s.getRange("F45").setValue(c.repaso_adicional ? "X" : "");
  s.getRange("F46").setValue(c.ejercicios_casa ? "X" : "");
  s.getRange("L44").setValue(c.entrega_material ? "X" : "");
  s.getRange("L45").setValue(c.recomendacion_biblio ? "X" : "");
  s.getRange("L46").setValue(c.otros_check ? "X" : "");
  s.getRange("B49").setValue(c.otros_descripcion || "");
  const fecha = c.fecha ? new Date(c.fecha + "T12:00:00") : new Date();
  s.getRange("B54").setValue(fecha).setNumberFormat("dd/mm/yyyy");
  s.getRange("J56").setValue(teacherName);
  const sigCell = s.getRange("J51");
  sigCell.clearContent();
  if (signatureImageUrl && signatureImageUrl.indexOf("http") === 0) {
    sigCell.setFormula('=IMAGE("' + signatureImageUrl + '")');
  }
}

function populatePortfolioSheet(spreadsheet, data, unit, signatureImageUrl) {
  const s = spreadsheet.getSheets()[0];
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto || "";
  s.getRange("B8").setValue(data.semestre + " - UNIDAD " + unit);
  s.getRange("C11").setValue(data.course.codigo_curso || data.course.codigo);
  s.getRange("E11").setValue(data.course.seccion);
  s.getRange("G11").setValue(data.course.ciclo);
  s.getRange("C12").setValue(data.course.nombre_curso || data.course.nombre);
  s.getRange("C13").setValue(data.course.horas);
  s.getRange("E13").setValue(data.course.creditos);
  s.getRange("G14").setValue(data.course.tipo);
  s.getRange("C14").setValue(data.course.area_academica || data.course.area);
  s.getRange("C15").setValue(teacherName);
  s.getRange("C16").setValue(data.semestre);

  const mat = Number(data.matriculados) || 0;
  const ret = Number(data.retirados) || 0;
  const aba = Number(data.abandono) || 0;
  const asis = Math.max(0, mat - ret - aba);
  const apr = Number(data.aprobados) || 0;
  const des = Math.max(0, asis - apr);
  const pct = function (v) { return (mat > 0 ? v / mat : 0); };

  s.getRange("C20").setValue(mat); s.getRange("D20").setValue(pct(mat)).setNumberFormat("0.00%");
  s.getRange("C21").setValue(ret); s.getRange("D21").setValue(pct(ret)).setNumberFormat("0.00%");
  s.getRange("C22").setValue(aba); s.getRange("D22").setValue(pct(aba)).setNumberFormat("0.00%");
  s.getRange("C23").setValue(asis); s.getRange("D23").setValue(pct(asis)).setNumberFormat("0.00%");
  s.getRange("C24").setValue(apr); s.getRange("D24").setValue(pct(apr)).setNumberFormat("0.00%");
  s.getRange("C25").setValue(des); s.getRange("D25").setValue(pct(des)).setNumberFormat("0.00%");

  const mats = data.materiales || {};
  const teacherMaterials = [
    { key: "silabo_upt", row: 42 }, { key: "silabo_icacit", row: 43 }, { key: "cv_icacit", row: 44 },
    { key: "material_curso", row: 45 }, { key: "guias_lab", row: 46 }, { key: "examenes", row: 47 },
    { key: "practicas", row: 48 }, { key: "asistencia", row: 49 }, { key: "notas", row: 50 }, { key: "evaluaciones", row: 51 }
  ];
  teacherMaterials.forEach(function (m) {
    const item = mats[m.key] || {};
    s.getRange("D" + m.row).setValue(item.dig ? "X" : "");
    s.getRange("E" + m.row).setValue(item.imp ? "X" : "");
    s.getRange("F" + m.row).setValue(item.cant || 0);
    s.getRange("G" + m.row).clearContent();
  });

  const studentMaterials = [
    { key: "est_cuadernos", row: 58 }, { key: "est_examenes", row: 59 }, { key: "est_eval_practicas", row: 60 },
    { key: "est_inf_lab", row: 61 }, { key: "est_trabajos", row: 62 }, { key: "est_proyectos", row: 63 }
  ];
  studentMaterials.forEach(function (m) {
    const item = mats[m.key] || {};
    s.getRange("D" + m.row).setValue(item.dig ? "X" : "");
    s.getRange("E" + m.row).setValue(item.imp ? "X" : "");
    s.getRange("F" + m.row).setValue(item.cant || 0);
    s.getRange("G" + m.row).clearContent();
  });

  const fecha = data.fecha_entrega ? new Date(data.fecha_entrega + "T12:00:00") : new Date();
  s.getRange("E70").setValue(fecha).setNumberFormat("dd/mm/yyyy");
  s.getRange("E71").setValue(fecha).setNumberFormat("dd/mm/yyyy");
  s.getRange("C70").setValue(teacherName);
  const sigCell = s.getRange("F70");
  sigCell.clearContent();
  if (signatureImageUrl && signatureImageUrl.indexOf("http") === 0) {
    sigCell.setFormula('=IMAGE("' + signatureImageUrl + '")');
  }
}

function populateFinalReportSheet(spreadsheet, data, signatureImageUrl) {
  const s = spreadsheet.getSheets()[0];
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto || "";
  s.getRange("E8").setValue(data.semestre);
  s.getRange("C11").setValue(data.course.codigo_curso || data.course.codigo);
  s.getRange("C12").setValue(data.course.nombre_curso || data.course.nombre);
  s.getRange("C13").setValue(data.course.horas);
  s.getRange("C14").setValue(data.course.area_academica || data.course.area);
  s.getRange("C15").setValue(teacherName);
  s.getRange("C16").setValue(data.semestre);
  s.getRange("E11").setValue(data.course.seccion);
  s.getRange("E13").setValue(data.course.creditos);
  s.getRange("H11").setValue(data.course.ciclo);
  s.getRange("H13").setValue(data.course.tipo);

  const r = data.resumen || {};
  s.getRange("D20").setValue(r.pct_cumplimiento_silabo);
  s.getRange("D21").setValue(r.cant_practicas_realizadas);
  s.getRange("D22").setValue(r.cant_laboratorios_realizados);
  s.getRange("D23").setValue(r.cant_proyectos_realizados);
  s.getRange("D24").setValue(r.cantidad_matriculados);
  s.getRange("D25").setValue(r.cantidad_retirados);
  s.getRange("D26").setValue(r.cantidad_abandono);
  s.getRange("D27").setValue(r.cantidad_asisten);
  s.getRange("D28").setValue(r.cantidad_aprobados);
  s.getRange("D29").setValue(r.cantidad_desaprobados);
  s.getRange("D30").setValue(r.nota_final_alta);
  s.getRange("D31").setValue(r.nota_final_promedio);
  s.getRange("D32").setValue(r.nota_final_baja);

  s.getRange("E24").setValue(r.pct_matriculados).setNumberFormat("0.0%");
  s.getRange("E25").setValue(r.pct_retirados).setNumberFormat("0.0%");
  s.getRange("E26").setValue(r.pct_abandono).setNumberFormat("0.0%");
  s.getRange("E27").setValue(r.pct_asisten).setNumberFormat("0.0%");
  s.getRange("E28").setValue(r.pct_aprobados).setNumberFormat("0.0%");
  s.getRange("E29").setValue(r.pct_desaprobados).setNumberFormat("0.0%");

  const raRows = { ra1: 53, ra2: 54, ra3: 55, ra4: 56, ra5: 57 };
  const nivelCols = { N: "E", P: "F", A: "G", B: "H", M: "I" };
  ["ra1", "ra2", "ra3", "ra4", "ra5"].forEach(function (k) {
    const ra = (data.logros && data.logros[k]) || {};
    const row = raRows[k];
    s.getRange("B" + row).setValue(ra.nombre || "");
    s.getRange("E" + row + ":I" + row).clearContent();
    if (ra.nivel && nivelCols[ra.nivel]) {
      s.getRange(nivelCols[ra.nivel] + row).setValue("X");
    }
  });

  const obs = data.observaciones || {};
  s.getRange("B60").setValue(obs.obs_motivo_no_logro || "");
  s.getRange("B67").setValue(obs.obs_estudiantes || "");
  s.getRange("B72").setValue(obs.obs_asistencia || "");
  s.getRange("B77").setValue(obs.obs_silabo || "");
  s.getRange("B88").setValue(obs.obs_administrativas || "");
  s.getRange("B93").setValue(obs.obs_competencias || "");
  s.getRange("B98").setValue(obs.obs_mejora_continua || "");
  s.getRange("B103").setValue(obs.obs_actualizacion_docente || "");
  s.getRange("B108").setValue(obs.obs_recomendaciones || "");

  const av = data.aula_virtual || {};
  s.getRange("C82").setValue(av.av_material_curso || "");
  s.getRange("F82").setValue(av.av_cuestionarios || "");
  s.getRange("I82").setValue(av.av_tareas || "");
  s.getRange("C84").setValue(av.av_foros || "");
  s.getRange("F84").setValue(av.av_examenes || "");
  s.getRange("I84").setValue(av.av_slideshow || "");

  if (data.fecha_informe) s.getRange("G111").setValue(new Date(data.fecha_informe + "T12:00:00"));
  const sigCell = s.getRange("D113");
  sigCell.clearContent();
  if (signatureImageUrl && signatureImageUrl.indexOf("http") === 0) {
    sigCell.setFormula('=IMAGE("' + signatureImageUrl + '")');
  }
}

function readFolderContentsSummary(folder) {
  const names = [];
  const items = [];
  let count = 0;
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    names.push("📄 " + f.getName());
    items.push({ id: f.getId(), name: f.getName(), url: f.getUrl(), isFolder: false });
    count++;
  }
  const subFolders = folder.getFolders();
  while (subFolders.hasNext()) {
    const sf = subFolders.next();
    names.push("📁 " + sf.getName());
    items.push({ id: sf.getId(), name: sf.getName(), url: sf.getUrl(), isFolder: true });
    count++;
  }
  return { count: count, names: names, items: items };
}

function resolveDriveFolderId(folderId, folderUrl) {
  let id = String(folderId || "").trim();
  if (!id && folderUrl) {
    const m = String(folderUrl).match(/[-\w]{25,}/);
    if (m) id = m[0];
  }
  if (!id) throw new Error("No se encontró el ID de la carpeta en Google Drive.");
  return id;
}

function uploadEvidenceFileToDrive(data) {
  const folderId = resolveDriveFolderId(data.folderId, data.folderUrl);
  if (!data.fileName || !data.fileBase64) throw new Error("Faltan datos del archivo a subir.");
  const folder = DriveApp.getFolderById(folderId);
  const b64 = data.fileBase64.indexOf(",") !== -1 ? data.fileBase64.split(",")[1] : data.fileBase64;
  const bytes = Utilities.base64Decode(b64);
  const blob = Utilities.newBlob(bytes, data.mimeType || "application/octet-stream", data.fileName);
  const created = folder.createFile(blob);
  const summary = readFolderContentsSummary(folder);
  return {
    fileId: created.getId(),
    fileName: created.getName(),
    fileUrl: created.getUrl(),
    folder_id: folder.getId(),
    url: folder.getUrl(),
    count: summary.count,
    names: summary.names,
    items: summary.items
  };
}

function deleteEvidenceFileFromDrive(data) {
  const folderId = resolveDriveFolderId(data.folderId, data.folderUrl);
  const folder = DriveApp.getFolderById(folderId);
  const cleanName = String(data.fileName || "").replace(/^(📄|📁)\s*/, "").trim();
  let deleted = false;
  if (data.fileId) {
    try {
      DriveApp.getFileById(String(data.fileId)).setTrashed(true);
      deleted = true;
    } catch (e) {}
  }
  if (!deleted && cleanName) {
    const it = folder.getFilesByName(cleanName);
    if (it.hasNext()) {
      it.next().setTrashed(true);
      deleted = true;
    }
  }
  if (!deleted) throw new Error("No se encontró el archivo en la carpeta de Drive.");
  const summary = readFolderContentsSummary(folder);
  return {
    deleted: true,
    folder_id: folder.getId(),
    url: folder.getUrl(),
    count: summary.count,
    names: summary.names,
    items: summary.items
  };
}

function sendPasswordResetEmail(data) {
  const to = String(data.to || "").trim();
  if (!to || to.indexOf("@") === -1) throw new Error("Correo de destino inválido.");
  MailApp.sendEmail({
    to: to,
    subject: String(data.subject || "EPIS - UPT | Restablecimiento de contraseña"),
    body: String(data.text || ("Ingresa al siguiente enlace: " + (data.resetUrl || ""))),
    htmlBody: data.html ? String(data.html) : undefined,
    name: "EPIS · Portafolio Académico UPT"
  });
  return {
    sent: true,
    to: to,
    remainingQuota: typeof MailApp.getRemainingDailyQuota === "function" ? MailApp.getRemainingDailyQuota() : null
  };
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
