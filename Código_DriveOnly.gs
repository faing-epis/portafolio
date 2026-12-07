// =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=
// EPIS / ICACIT - Puente Exclusivo de Google Drive (Apps Script Web App)
//
// USO:
// 1. Crea un proyecto NUEVO en script.google.com (sin tocar tu script actual).
// 2. Pega este archivo completo en Code.gs.
// 3. Opcional: agrega Script Property "DRIVE_BRIDGE_SECRET" para autenticar llamadas.
// 4. Implementar -> Nueva implementación -> Aplicación web ->
//      Ejecutar como: Yo | Quién tiene acceso: Cualquier usuario.
// 5. Pega la URL Web App resultante en Panel Admin -> Configuración Drive.
//
// IMPORTANTE: Este script NO usa Google Sheets como base de datos.
// Toda la data tabular vive en tu servidor; aquí SOLO se operan carpetas,
// plantillas de documentos, firmas PNG en Google Drive y correos opcionales.
// =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=

const TEMPLATE_ID = "1VSfHlpQXLuyOMct8tRBkT91q1Ht9MBwXi265R56OqbQ";
const DESTINATION_FOLDER_ID = "1X0TpOw3vbSklMfqcO3uMSBppfa37YRUm";
const SIGNATURES_FOLDER_ID = "1fBTKMj2hO7QjH5SzdjetNQTI1qn6ywf_";
const PORTFOLIO_TEMPLATE_ID = "1KRK5p70sjVtM_z3TzKHqNdWxmvK_auOd7EWs1uvRhLo";
const PORTFOLIO_DESTINATION_FOLDER_ID = "1BQme41sYmN40CexcAU6qCaM9HREqQEUx";
const DOC_PORTFOLIO_EVIDENCE_FOLDER_ID = "1zn6jXoRdU92IN9lZ8cH2bunKoEJMvztY";
const FINAL_REPORT_TEMPLATE_ID = "1Th0tW9Zaq9a9wQaRnuiiboXDH8iVQG5Na9C3qkxFnP0";
const FINAL_REPORT_DESTINATION_FOLDER_ID = "1JNntsaIo9qGhClG0fzGvK5dEQH-xp0Od";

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

function doGet() {
  try {
    const rootName = DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName();
    return jsonOut({ success: true, service: "EPIS Drive Bridge", rootFolder: rootName });
  } catch (err) {
    return jsonOut({ success: false, message: err.message });
  }
}

// Ejecuta esta función UNA VEZ desde el editor de Apps Script ("Ejecutar")
// si agregaste envío de correos para aceptar el permiso script.send_mail.
function autorizarPermisosCorreoYDrive() {
  const rootName = DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName();
  const quota = MailApp.getRemainingDailyQuota();
  Logger.log("Permisos OK. Carpeta raíz: %s | Cuota diaria MailApp: %s", rootName, quota);
  return { rootName, quota };
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const req = JSON.parse(e.postData.contents || "{}");
    const expectedSecret = PropertiesService.getScriptProperties().getProperty("DRIVE_BRIDGE_SECRET") || "";
    if (expectedSecret && req.bridgeSecret !== expectedSecret) {
      return jsonOut({ success: false, message: "No autorizado en Drive Bridge." });
    }

    switch (req.action) {
      case "ping":
        return jsonOut({
          success: true,
          data: { rootFolder: DriveApp.getFolderById(DOC_PORTFOLIO_EVIDENCE_FOLDER_ID).getName() }
        });
      case "ensureCourseFolders":
        return jsonOut({ success: true, data: ensureCourseFoldersInDrive(req.data) });
      case "scanFolderStatuses":
        return jsonOut({ success: true, data: scanFolderStatusesInDrive(req.data.carpetas || {}) });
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
  } catch (err) {
    return jsonOut({ success: false, message: err.message, stack: err.stack });
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateFolderByPath(baseFolderId, path) {
  let currentFolder = DriveApp.getFolderById(baseFolderId);
  const parts = String(path || "").split("/");
  for (const part of parts) {
    if (!part) continue;
    const it = currentFolder.getFoldersByName(part);
    currentFolder = it.hasNext() ? it.next() : currentFolder.createFolder(part);
  }
  return currentFolder;
}

function ensureCourseFoldersInDrive(data) {
  const rootId = data.rootFolderId || DOC_PORTFOLIO_EVIDENCE_FOLDER_ID;
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto;
  const courseFolderName = `${data.course.codigo} - ${data.course.nombre} (${data.course.seccion})`;
  const basePath = `${data.semestre}/${teacherName}/${courseFolderName}`;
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
  const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), "image/png", `firma_${data.prefix || "rep"}_${data.uniqueId}.png`);
  const folder = DriveApp.getFolderById(SIGNATURES_FOLDER_ID);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { firma_drive_url: `https://drive.google.com/uc?id=${file.getId()}` };
}

function generateOrUpdateReportFileInDrive(data) {
  const sig = uploadSignatureFile(data);
  const firmaUrl = sig.firma_drive_url || data.existingSignatureUrl || null;
  let templateId = TEMPLATE_ID;
  let destFolderId = DESTINATION_FOLDER_ID;
  let fileName = `${data.semestre} - Informe Prueba de Entrada - ${data.course.nombre} - ${data.course.seccion}`;

  if (data.reportType === "portfolio") {
    templateId = PORTFOLIO_TEMPLATE_ID;
    destFolderId = PORTFOLIO_DESTINATION_FOLDER_ID;
    fileName = `${data.semestre} - Portafolio Unidad ${data.unit} - ${data.course.nombre} - ${data.course.seccion}`;
  } else if (data.reportType === "finalReport") {
    templateId = FINAL_REPORT_TEMPLATE_ID;
    destFolderId = FINAL_REPORT_DESTINATION_FOLDER_ID;
    fileName = `${data.semestre} - Informe Final - ${data.course.nombre} - ${data.course.seccion}`;
  }

  let reportSpreadsheet;
  if (data.existingReportUrl && data.existingReportUrl.indexOf("SIM_") === -1 && data.existingReportUrl.indexOf("docs.google.com") !== -1) {
    reportSpreadsheet = SpreadsheetApp.openByUrl(data.existingReportUrl);
  } else {
    const newFile = DriveApp.getFileById(templateId).makeCopy(fileName, DriveApp.getFolderById(destFolderId));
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

  (data.skills || []).forEach((skill, idx) => {
    if (idx < 5) {
      const row = 22 + idx;
      s.getRange(`C${row}`).setValue(skill.name);
      s.getRange(`F${row}`).setValue(skill.deficiente_cantidad);
      s.getRange(`G${row}`).setValue(skill.deficiente_porcentaje).setNumberFormat("0.00%");
      s.getRange(`H${row}`).setValue(skill.suficiente_cantidad);
      s.getRange(`J${row}`).setValue(skill.suficiente_porcentaje).setNumberFormat("0.00%");
      s.getRange(`K${row}`).setValue(skill.bueno_cantidad);
      s.getRange(`L${row}`).setValue(skill.bueno_porcentaje).setNumberFormat("0.00%");
      s.getRange(`M${row}`).setValue(skill.total_porcentaje).setNumberFormat("0.00%");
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
    sigCell.setFormula(`=IMAGE("${signatureImageUrl}")`);
  }
}

function populatePortfolioSheet(spreadsheet, data, unit, signatureImageUrl) {
  const s = spreadsheet.getSheets()[0];
  const teacherName = data.docente.nombre_completo || data.docente.NombreCompleto || "";
  s.getRange("B8").setValue(`${data.semestre} - UNIDAD ${unit}`);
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
  const pct = (v) => (mat > 0 ? v / mat : 0);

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
  teacherMaterials.forEach((m) => {
    const item = mats[m.key] || {};
    s.getRange(`D${m.row}`).setValue(item.dig ? "X" : "");
    s.getRange(`E${m.row}`).setValue(item.imp ? "X" : "");
    s.getRange(`F${m.row}`).setValue(item.cant || 0);
    s.getRange(`G${m.row}`).clearContent();
  });

  const studentMaterials = [
    { key: "est_cuadernos", row: 58 }, { key: "est_examenes", row: 59 }, { key: "est_eval_practicas", row: 60 },
    { key: "est_inf_lab", row: 61 }, { key: "est_trabajos", row: 62 }, { key: "est_proyectos", row: 63 }
  ];
  studentMaterials.forEach((m) => {
    const item = mats[m.key] || {};
    s.getRange(`D${m.row}`).setValue(item.dig ? "X" : "");
    s.getRange(`E${m.row}`).setValue(item.imp ? "X" : "");
    s.getRange(`F${m.row}`).setValue(item.cant || 0);
    s.getRange(`G${m.row}`).clearContent();
  });

  const fecha = data.fecha_entrega ? new Date(data.fecha_entrega + "T12:00:00") : new Date();
  s.getRange("E70").setValue(fecha).setNumberFormat("dd/mm/yyyy");
  s.getRange("E71").setValue(fecha).setNumberFormat("dd/mm/yyyy");
  s.getRange("C70").setValue(teacherName);
  const sigCell = s.getRange("F70");
  sigCell.clearContent();
  if (signatureImageUrl && signatureImageUrl.indexOf("http") === 0) {
    sigCell.setFormula(`=IMAGE("${signatureImageUrl}")`);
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
  ["ra1", "ra2", "ra3", "ra4", "ra5"].forEach((k) => {
    const ra = (data.logros && data.logros[k]) || {};
    const row = raRows[k];
    s.getRange(`B${row}`).setValue(ra.nombre || "");
    s.getRange(`E${row}:I${row}`).clearContent();
    if (ra.nivel && nivelCols[ra.nivel]) {
      s.getRange(`${nivelCols[ra.nivel]}${row}`).setValue("X");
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
    sigCell.setFormula(`=IMAGE("${signatureImageUrl}")`);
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
  return { count, names, items };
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
  const b64 = data.fileBase64.includes(",") ? data.fileBase64.split(",")[1] : data.fileBase64;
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
      const f = DriveApp.getFileById(String(data.fileId));
      f.setTrashed(true);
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
  if (!to || to.indexOf("@") === -1) {
    throw new Error("Correo de destino inválido.");
  }
  const subject = String(data.subject || "EPIS - UPT | Restablecimiento de contraseña");
  const textBody = String(data.text || ("Ingresa al siguiente enlace para definir tu contraseña: " + (data.resetUrl || "")));
  const htmlBody = String(data.html || "");

  MailApp.sendEmail({
    to: to,
    subject: subject,
    body: textBody,
    htmlBody: htmlBody || undefined,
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
