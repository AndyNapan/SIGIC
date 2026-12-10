import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  doc,
  getDoc,
  getFirestore
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

import { ALLOWED_DOMAINS, firebaseConfig } from './firebase-config.js';
import { PEOPLE } from './catalog.js';
import {
  buildReportCSV,
  canWrite,
  initStore,
  loadIncidents,
  state,
  validateAndSaveIncident
} from './store.js';
import { buildDesignOptions, renderApp } from './ui.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
initStore(db);

const root = document.getElementById('root');
const toastEl = document.getElementById('toast');

const MSG_DOMAIN = 'Solo pueden ingresar correos institucionales (@' + ALLOWED_DOMAINS[0] + ').';
const MSG_NO_PROFILE = 'Tu cuenta no está habilitada en SIGIC. Solicita acceso al administrador.';
const MSG_DATA_ERROR = 'No se pudieron cargar las incidencias. Inténtalo de nuevo en unos minutos.';
const MSG_PROFILE_ERROR = 'No se pudo verificar tu perfil. Inténtalo de nuevo en unos minutos.';

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function render() {
  renderApp(root);
}

function byId(id) {
  return document.getElementById(id);
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toastEl.hidden = true;
  }, 3000);
}

function showError(elementId, message) {
  const el = byId(elementId);
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

/* ------------------------------------------------------------------ */
/* Login restringido al dominio institucional                          */
/* ------------------------------------------------------------------ */

function isInstitutionalEmail(email) {
  const parts = String(email || '').trim().toLowerCase().split('@');
  return parts.length === 2 && parts[0].length > 0 && ALLOWED_DOMAINS.includes(parts[1]);
}

function authErrorMessage(error) {
  switch (error?.code) {
    case 'auth/invalid-email':
      return 'El formato del correo no es válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
    case 'auth/network-request-failed':
      return 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
    case 'auth/user-disabled':
      return 'Este usuario está deshabilitado. Contacta al administrador.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/app-not-authorized':
      return 'Configuración de Firebase incorrecta: revisa firebase-config.js (apiKey, appId).';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y contraseña no está habilitado en Firebase (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase (Authentication → Settings → Authorized domains).';
    default:
      // No revelamos si el correo existe o no.
      return 'Correo o contraseña incorrectos.';
  }
}

async function handleLogin() {
  const email = byId('l-email').value.trim().toLowerCase();
  const password = byId('l-password').value;
  const errorEl = byId('loginError');
  errorEl.hidden = true;

  // 1) Validación ANTES de llamar a Firebase: un correo ajeno ni siquiera se intenta.
  if (!isInstitutionalEmail(email)) {
    showError('loginError', MSG_DOMAIN);
    return;
  }

  const button = byId('loginButton');
  button.disabled = true;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    // La navegación al tablero la hace onAuthStateChanged.
  } catch (error) {
    console.error('Error de login Firebase:', error.code, error.message);
    showError('loginError', authErrorMessage(error));
  } finally {
    const current = byId('loginButton');
    if (current) current.disabled = !(byId('l-email')?.value && byId('l-password')?.value);
  }
}

// Perfil habilitado: colección "perfiles", un documento por usuario (ID = correo en minúsculas)
// con los campos: correo, rol ("administrador" | "analista" | "consulta") y habilitado (true/false).
async function loadProfile(email) {
  try {
    const snap = await getDoc(doc(db, 'perfiles', String(email).trim().toLowerCase()));
    if (!snap.exists()) return { status: 'missing' };
    return { status: 'ok', data: snap.data() };
  } catch (error) {
    console.error('Error al leer el perfil:', error.code, error.message);
    return { status: 'error' };
  }
}

async function rejectSession(message) {
  await signOut(auth);
  state.profile = null;
  state.screen = 'login';
  render();
  showError('loginError', message);
}

// 2) Validación DESPUÉS de autenticar: dominio institucional y perfil habilitado.
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    state.profile = null;
    if (state.screen !== 'login') {
      state.screen = 'login';
      render();
    }
    return;
  }

  if (!isInstitutionalEmail(user.email)) {
    await rejectSession(MSG_DOMAIN);
    return;
  }

  const result = await loadProfile(user.email);
  if (result.status === 'error') {
    await rejectSession(MSG_PROFILE_ERROR);
    return;
  }
  if (result.status === 'missing' || result.data.habilitado !== true) {
    await rejectSession(MSG_NO_PROFILE);
    return;
  }

  state.profile = { correo: user.email, rol: result.data.rol || 'consulta' };

  // Las incidencias se leen de Firestore antes de mostrar el tablero.
  try {
    await loadIncidents();
  } catch (error) {
    console.error('Error al cargar incidencias:', error.code, error.message);
    await rejectSession(MSG_DATA_ERROR);
    return;
  }

  if (state.screen === 'login') {
    state.screen = 'dashboard';
    render();
  }
});

/* ------------------------------------------------------------------ */
/* Navegación y acciones                                               */
/* ------------------------------------------------------------------ */

async function navigate(screen) {
  if (screen === 'login') {
    await signOut(auth);
    state.screen = 'login';
    render();
    return;
  }

  state.editId = null;

  if (screen === 'reports') {
    // El filtro de estado no existe en reportes: se limpia para no filtrar "en silencio".
    state.filters.status = '';
    if (state.mode === 'individual' && !state.filters.person) {
      state.filters.person = PEOPLE[0];
    }
  }

  state.screen = screen;
  render();
}

function applyFilters() {
  const read = (id, fallback) => {
    const el = byId(id);
    return el ? el.value : fallback;
  };

  state.filters.start = read('start', state.filters.start);
  state.filters.end = read('end', state.filters.end);
  state.filters.person = read('person', state.filters.person);
  state.filters.status = read('status', state.filters.status);
  render();
}

function switchReportMode(mode) {
  state.mode = mode;
  state.filters.person = mode === 'individual' ? state.filters.person || PEOPLE[0] : '';
  render();
}

function exportCSV() {
  const blob = new Blob([buildReportCSV()], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reporte-incidencias-${state.mode}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('Reporte exportado correctamente.');
}

async function handleIncidentSubmit() {
  const value = (id) => (byId(id)?.value ?? '').trim();
  const button = byId('incidentForm')?.querySelector('button[type="submit"]');
  const errorEl = byId('formError');
  if (errorEl) errorEl.hidden = true;
  if (button) button.disabled = true;

  const result = await validateAndSaveIncident({
    person: value('f-person'),
    design: value('f-design'),
    title: value('f-title'),
    description: value('f-description'),
    status: value('f-status'),
    priority: value('f-priority'),
    deadline: value('f-deadline'),
    action: value('f-action'),
    comment: value('f-comment'),
    confirmed: Boolean(byId('f-confirm')?.checked)
  });

  if (result.error) {
    if (button) button.disabled = false;
    showError('formError', result.error);
    byId('formError')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  state.editId = null;
  state.screen = 'incidents';
  render();
  showToast('Incidencia guardada correctamente.');
}

/* ------------------------------------------------------------------ */
/* Eventos (delegación sobre #root, porque la vista se vuelve a pintar) */
/* ------------------------------------------------------------------ */

root.addEventListener('click', (event) => {
  const navTarget = event.target.closest('[data-nav]');
  if (navTarget) {
    navigate(navTarget.dataset.nav);
    return;
  }

  const actionTarget = event.target.closest('[data-action]');
  if (!actionTarget) return;

  switch (actionTarget.dataset.action) {
    case 'apply-filters':
      applyFilters();
      break;
    case 'switch-report':
      switchReportMode(actionTarget.dataset.mode);
      break;
    case 'open-form':
      if (!canWrite()) break;
      state.editId = null;
      state.screen = 'form';
      render();
      break;
    case 'edit-incident':
      if (!canWrite()) break;
      state.editId = Number(actionTarget.dataset.id);
      state.screen = 'form';
      render();
      break;
    case 'export-csv':
      exportCSV();
      break;
    default:
      break;
  }
});

root.addEventListener('submit', (event) => {
  event.preventDefault();

  if (event.target.id === 'loginForm') {
    handleLogin();
  } else if (event.target.id === 'incidentForm') {
    handleIncidentSubmit();
  }
});

root.addEventListener('input', (event) => {
  if (event.target.id === 'l-email' || event.target.id === 'l-password') {
    const button = byId('loginButton');
    if (button) button.disabled = !(byId('l-email').value.trim() && byId('l-password').value);
  }
});

root.addEventListener('change', (event) => {
  // Al cambiar el consultor, solo se ofrecen los diseños que tiene asignados.
  if (event.target.id === 'f-person') {
    byId('f-design').innerHTML = buildDesignOptions(event.target.value, '');
  }
});

render();