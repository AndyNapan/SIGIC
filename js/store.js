import {
  collection,
  doc,
  getDocs,
  runTransaction,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { ASSIGNED, PROJECTS } from './catalog.js';

/* ------------------------------------------------------------------ */
/* Conexión con Firestore                                              */
/* ------------------------------------------------------------------ */

let db = null;

// main.js entrega aquí la base de datos ya inicializada.
export function initStore(database) {
  db = database;
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function formatDate(iso) {
  return iso ? iso.split('-').reverse().join('/') : '—';
}

export function formatCode(id) {
  return 'INC-' + String(id).padStart(3, '0');
}

// "María Salas" -> "maria-salas" (ID del consultor en Firestore)
export function slug(nombre) {
  return String(nombre)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-');
}

/* ------------------------------------------------------------------ */
/* Estado de la aplicación                                             */
/* ------------------------------------------------------------------ */

export const state = {
  screen: 'login',
  mode: 'individual',
  editId: null,
  profile: null,
  filters: {
    start: '2026-10-01',
    end: todayISO(),
    person: '',
    status: ''
  },
  incidents: []
};

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */

const ROLE_LABELS = {
  administrador: 'Administrador',
  analista: 'Analista',
  consulta: 'Usuario de consulta'
};

export function roleLabel(rol) {
  return ROLE_LABELS[rol] || ROLE_LABELS.consulta;
}

// Administrador y analista registran y editan; el usuario de consulta solo visualiza.
// (La protección real está en las reglas de Firestore; esto solo ordena la interfaz.)
export function canWrite() {
  return ['administrador', 'analista'].includes(state.profile?.rol);
}

/* ------------------------------------------------------------------ */
/* Lectura desde Firestore                                             */
/* ------------------------------------------------------------------ */

// Convierte un documento de Firestore al formato que usa la interfaz.
function docToIncident(docId, data, historyDocs) {
  const history = historyDocs
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((h) => {
      const x = h.data();
      return { date: x.fecha, text: x.texto, author: x.autor, status: x.estado };
    });

  return {
    id: Number(data.numero) || Number(String(docId).replace(/\D/g, '')),
    person: data.consultor,
    design: data.disenoId,
    title: data.titulo,
    description: data.descripcion,
    status: data.estado,
    priority: data.prioridad,
    date: data.fechaRegistro,
    deadline: data.plazo || '',
    action: data.accionCorrectiva || '',
    history
  };
}

// Carga las incidencias y su historial desde Firestore.
export async function loadIncidents() {
  const snap = await getDocs(collection(db, 'incidencias'));

  const incidents = await Promise.all(
    snap.docs.map(async (d) => {
      const historySnap = await getDocs(collection(d.ref, 'historial'));
      return docToIncident(d.id, d.data(), historySnap.docs);
    })
  );

  state.incidents = incidents.sort((a, b) => a.id - b.id);
}

/* ------------------------------------------------------------------ */
/* Consultas sobre los datos cargados                                  */
/* ------------------------------------------------------------------ */

export function getFilteredIncidents() {
  const { start, end, person, status } = state.filters;
  return state.incidents.filter(
    (item) =>
      (!start || item.date >= start) &&
      (!end || item.date <= end) &&
      (!person || item.person === person) &&
      (!status || item.status === status)
  );
}

export function getSummary(list) {
  return {
    total: list.length,
    open: list.filter((i) => i.status === 'Abierta').length,
    process: list.filter((i) => i.status === 'En proceso').length,
    closed: list.filter((i) => i.status === 'Cerrada').length,
    pending: list.filter((i) => i.status !== 'Cerrada').length,
    high: list.filter((i) => i.status !== 'Cerrada' && i.priority === 'Alta').length
  };
}

/* ------------------------------------------------------------------ */
/* Escritura en Firestore                                              */
/* ------------------------------------------------------------------ */

function toFirestore(record) {
  return {
    codigo: formatCode(record.id),
    numero: record.id,
    consultorId: slug(record.person),
    consultor: record.person,
    disenoId: record.design,
    titulo: record.title,
    descripcion: record.description,
    prioridad: record.priority,
    estado: record.status,
    fechaRegistro: record.date,
    plazo: record.deadline || '',
    accionCorrectiva: record.action || ''
  };
}

// Guarda la incidencia y agrega una entrada nueva a su historial.
async function persistIncident(record, entry, existing) {
  const ref = doc(db, 'incidencias', formatCode(record.id));
  const historyId = String(record.history.length).padStart(2, '0');
  const historyRef = doc(ref, 'historial', historyId);
  const historyData = {
    fecha: entry.date,
    texto: entry.text,
    autor: entry.author,
    estado: record.status
  };

  if (!existing) {
    // Incidencia nueva: se verifica que el código no exista para no pisar a otra persona.
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) throw new Error('DUPLICADO');
      tx.set(ref, toFirestore(record));
      tx.set(historyRef, historyData);
    });
    return;
  }

  const batch = writeBatch(db);
  batch.set(ref, toFirestore(record));
  batch.set(historyRef, historyData);
  await batch.commit();
}

function persistErrorMessage(error) {
  if (error?.message === 'DUPLICADO') {
    return 'Otra persona registró una incidencia al mismo tiempo. Recarga la página e inténtalo de nuevo.';
  }
  console.error('Error al guardar en Firestore:', error?.code, error?.message);
  if (error?.code === 'permission-denied') {
    return 'No se pudo guardar: tu perfil no tiene permiso o la incidencia cambió. Recarga e inténtalo de nuevo.';
  }
  return 'No se pudo guardar en la base de datos. Revisa tu conexión e inténtalo de nuevo.';
}

/* ------------------------------------------------------------------ */
/* Validación de reglas de negocio y guardado                          */
/* ------------------------------------------------------------------ */

export async function validateAndSaveIncident({
  person,
  design,
  title,
  description,
  status,
  priority,
  deadline,
  action,
  comment,
  confirmed
}) {
  if (!canWrite()) {
    return { error: 'Tu perfil no tiene permiso para registrar o modificar incidencias.' };
  }

  const existing = state.editId
    ? state.incidents.find((item) => item.id === state.editId)
    : null;

  if (!person || !design || !title || !description) {
    return { error: 'Completa los campos obligatorios: consultor, diseño, título y descripción.' };
  }
  if (!ASSIGNED[person]?.includes(design)) {
    return { error: 'El diseño debe estar asignado al consultor seleccionado.' };
  }
  if (status === 'Cerrada' && !action) {
    return { error: 'Para cerrar la incidencia debes registrar la acción correctiva y confirmar su revisión al guardar.' };
  }
  if (existing && existing.status === 'Abierta' && status === 'Cerrada') {
    return { error: 'Primero debes pasar la incidencia al estado En proceso.' };
  }
  if (status === 'Cerrada' && !confirmed) {
    return { error: 'Confirma que revisaste y validaste la corrección antes de cerrar.' };
  }
  if (existing && existing.status === 'Cerrada' && status === 'Abierta') {
    return { error: 'Una incidencia cerrada solo puede reabrirse como En proceso.' };
  }
  if (existing && existing.status === 'En proceso' && status === 'Abierta') {
    return { error: 'La incidencia en proceso debe mantenerse en proceso o pasar a Cerrada.' };
  }
  if (existing && existing.status === 'Cerrada' && status !== 'Cerrada' && !comment) {
    return { error: 'Registra un comentario para justificar la reapertura.' };
  }

  const eventText =
    comment ||
    (existing
      ? existing.status !== status
        ? `Estado actualizado: ${status}`
        : 'Registro actualizado'
      : 'Incidencia registrada');

  // El autor del cambio es el usuario que inició sesión (RF10: trazabilidad).
  const entry = {
    date: todayISO(),
    text: eventText,
    author: state.profile?.correo || 'Analista de Contenidos'
  };

  const history = [...(existing ? existing.history : []), entry];

  const nextRecord = {
    id: existing?.id || Math.max(0, ...state.incidents.map((i) => i.id)) + 1,
    person,
    design,
    title,
    description,
    status,
    priority,
    deadline,
    action,
    date: existing?.date || todayISO(),
    history
  };

  // Primero se guarda en Firestore; solo si funciona se actualiza la pantalla.
  try {
    await persistIncident(nextRecord, entry, existing);
  } catch (error) {
    return { error: persistErrorMessage(error) };
  }

  state.incidents = existing
    ? state.incidents.map((item) => (item.id === state.editId ? nextRecord : item))
    : [...state.incidents, nextRecord];

  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Exportación CSV                                                     */
/* ------------------------------------------------------------------ */

export function buildReportCSV() {
  const rows = getFilteredIncidents();
  const lines = [
    ['Código', 'Consultor', 'Diseño', 'Título', 'Prioridad', 'Estado', 'Fecha de registro'],
    ...rows.map((item) => [
      formatCode(item.id),
      item.person,
      PROJECTS[item.design] || item.design,
      item.title,
      item.priority,
      item.status,
      formatDate(item.date)
    ])
  ];

  return (
    '\ufeff' +
    lines
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n')
  );
}