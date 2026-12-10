import { ASSIGNED, PEOPLE, PROJECTS } from './catalog.js';
import {
  canWrite,
  formatCode,
  formatDate,
  getFilteredIncidents,
  getSummary,
  roleLabel,
  state,
  todayISO
} from './store.js';

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function selected(val, current) {
  return val === current ? ' selected' : '';
}

function statusClass(status) {
  if (status === 'Abierta') return 'abierta';
  if (status === 'En proceso') return 'proceso';
  return 'cerrada';
}

function badge(text, cssClass) {
  return `<span class="badge ${cssClass}">${escapeHTML(text)}</span>`;
}

function metricCard(name, value, note, teal = false) {
  return `
    <div class="metric ${teal ? 'teal' : ''}">
      <div class="name">${escapeHTML(name)}</div>
      <div class="value ${teal ? 'teal' : ''}">${escapeHTML(value)}</div>
      <div class="note">${escapeHTML(note)}</div>
    </div>`;
}

function filterBar({ person = true, status = false, report = false } = {}) {
  const personOptions = PEOPLE
    .map((p) => `<option value="${escapeHTML(p)}"${selected(p, state.filters.person)}>${escapeHTML(p)}</option>`)
    .join('');

  const statusOptions = ['Abierta', 'En proceso', 'Cerrada']
    .map((s) => `<option value="${escapeHTML(s)}"${selected(s, state.filters.status)}>${escapeHTML(s)}</option>`)
    .join('');

  const hideAllOption = state.mode === 'individual' && state.screen === 'reports';

  return `
    <div class="filters ${report ? 'report-filters' : ''}">
      <div class="field">
        <label for="start">Desde</label>
        <input id="start" type="date" value="${escapeHTML(state.filters.start)}">
      </div>
      <div class="field">
        <label for="end">Hasta</label>
        <input id="end" type="date" value="${escapeHTML(state.filters.end)}">
      </div>
      ${
        person
          ? `<div class="field">
              <label for="person">Consultor externo</label>
              <select id="person">
                ${hideAllOption ? '' : '<option value="">Todos los consultores</option>'}
                ${personOptions}
              </select>
            </div>`
          : ''
      }
      ${
        status
          ? `<div class="field">
              <label for="status">Estado</label>
              <select id="status">
                <option value="">Todos los estados</option>
                ${statusOptions}
              </select>
            </div>`
          : ''
      }
      <button type="button" class="btn primary" data-action="apply-filters">Aplicar filtros</button>
    </div>`;
}

function pageTitle(kicker, title, desc, button = '') {
  return `
    <div class="page-title">
      <div>
        <div class="eyebrow">${escapeHTML(kicker)}</div>
        <h1>${escapeHTML(title)}</h1>
        <p class="subtext">${escapeHTML(desc)}</p>
      </div>
      ${button}
    </div>`;
}

export function buildDesignOptions(person, currentDesign) {
  const options = (ASSIGNED[person] || [])
    .map(
      (code) =>
        `<option value="${escapeHTML(code)}"${selected(code, currentDesign)}>${escapeHTML(code)} · ${escapeHTML(PROJECTS[code] || '')}</option>`
    )
    .join('');
  return `<option value="">Seleccionar diseño</option>${options}`;
}

function shell(content) {
  return `
    <div class="layout">
      <aside>
        <div class="brand">SIGIC</div>
        <div class="brand-sub">CERTUS · Propuesta académica</div>
        <div class="nav-label">ÁREA DE CONTENIDOS</div>
        <nav>
          <button type="button" data-nav="dashboard" class="${state.screen === 'dashboard' ? 'active' : ''}">
            <span class="nav-mark">▦</span>Tablero
          </button>
          <button type="button" data-nav="incidents" class="${['incidents', 'form'].includes(state.screen) ? 'active' : ''}">
            <span class="nav-mark">≡</span>Incidencias
          </button>
          <button type="button" data-nav="reports" class="${state.screen === 'reports' ? 'active' : ''}">
            <span class="nav-mark">▤</span>Reportes
          </button>
        </nav>
        <div class="aside-bottom">
          Seguimiento de<br>consultores externos<br><br>
          Proyecto · Parte 3<br>Integración modular
        </div>
      </aside>
      <div class="app">
        <header class="topbar">
          <div class="crumb">Contenidos &nbsp; / &nbsp; Seguimiento de incidencias</div>
          <div class="profile">
            <div class="avatar">${escapeHTML(({ administrador: 'AD', analista: 'AN', consulta: 'UC' })[state.profile?.rol] || 'US')}</div>
            <div class="profile-text">
              <strong>${escapeHTML(state.profile?.correo || 'Equipo de Contenidos')}</strong><br>Perfil: ${escapeHTML(roleLabel(state.profile?.rol))}
            </div>
            <button type="button" class="logout" data-nav="login">Salir</button>
          </div>
        </header>
        <main class="content">
          ${content}
          <div class="footer">
            <span>Prototipo · Datos ficticios · Sin conexión con sistemas de CERTUS</span>
            <span>Fecha actual: ${escapeHTML(formatDate(todayISO()))}</span>
          </div>
        </main>
      </div>
    </div>`;
}

function loginView() {
  return `
    <div class="login">
      <section class="login-art">
        <div class="brand">SIGIC</div>
        <div class="brand-sub">CERTUS · Propuesta académica · Área de Contenidos</div>
        <div class="login-message">
          <div class="eyebrow" style="color:#80d5ca">SEGUIMIENTO DE CONSULTORES EXTERNOS</div>
          <h1>Un solo lugar para dar seguimiento a cada incidencia.</h1>
          <p>Registra observaciones, revisa su atención y consulta reportes para apoyar la gestión de los diseños instruccionales.</p>
          <div class="illus" aria-hidden="true">
            <span class="tiny-spark">✦</span>
            <div class="float-note"><strong>9</strong>pendientes por revisar</div>
            <div class="float-note second">✓ Cada observación tiene seguimiento</div>
            <div class="illus-heading"></div>
            <div class="illus-bars">
              <span style="height:83%"></span>
              <span style="height:52%"></span>
              <span style="height:34%"></span>
              <span style="height:34%"></span>
            </div>
            <div class="illus-bottom">
              <span></span><span></span><span></span>
            </div>
          </div>
        </div>
        <div class="help" style="color:#a8c5d4;margin-top:30px">Evidencia: Proyecto – Parte 3 · Integración del código</div>
      </section>
      <section class="login-side">
        <div class="login-card">
          <div class="login-tag">ACCESO INSTITUCIONAL</div>
          <h2>Bienvenido al tablero</h2>
          <div class="keyline"></div>
          <p class="subtext">Ingresa con tu correo institucional y tu contraseña para acceder al tablero.</p>
          <form id="loginForm" class="login-form" novalidate>
            <div class="field">
              <label for="l-email">Correo institucional</label>
              <input id="l-email" type="email" autocomplete="username" placeholder="nombre@institucion.edu.pe">
            </div>
            <div class="field">
              <label for="l-password">Contraseña</label>
              <input id="l-password" type="password" autocomplete="current-password" placeholder="Tu contraseña">
            </div>
            <div id="loginError" class="error" role="alert" hidden></div>
            <button type="submit" class="btn primary" id="loginButton" disabled>Ingresar &nbsp; →</button>
          </form>
          <div class="identity-info">
            <strong style="color:var(--ink)">Integración prevista</strong><br>
            Firebase Authentication con correo institucional verificado y usuario habilitado. La configuración y los dominios autorizados se confirmarán con CERTUS.
          </div>
          <p class="help" style="margin-top:25px">
            Prototipo · Datos ficticios<br>Los datos de esta demostración son ilustrativos.
          </p>
        </div>
      </section>
    </div>`;
}

function dashboardView() {
  const data = getFilteredIncidents();
  const s = getSummary(data);

  const rows = PEOPLE
    .map((person) => {
      const stats = getSummary(data.filter((item) => item.person === person));
      return { person, ...stats, flag: stats.pending >= 3 || stats.high > 0 };
    })
    .filter((row) => row.total > 0);

  const maxTotal = Math.max(1, ...rows.map((r) => r.total));
  const chartRows = rows
    .map(
      (r) => `
      <div class="barrow">
        <span>${escapeHTML(r.person)}</span>
        <div class="track"><div class="fill" style="width:${(r.total / maxTotal) * 100}%"></div></div>
        <strong>${r.total}</strong>
      </div>`
    )
    .join('');

  const pct1 = s.total ? (s.open / s.total) * 100 : 0;
  const pct2 = s.total ? ((s.open + s.process) / s.total) * 100 : 0;

  return (
    pageTitle(
      'Vista general',
      'Tablero de incidencias',
      'Monitorea las observaciones y organiza el seguimiento del equipo.',
      canWrite() ? `<button type="button" class="btn primary" data-action="open-form">＋ Nueva incidencia</button>` : ''
    ) +
    filterBar() +
    `<div class="metrics">
      ${metricCard('Incidencias registradas', s.total, 'En el período seleccionado')}
      ${metricCard('Pendientes de cierre', s.pending, 'Abiertas + en proceso', true)}
      ${metricCard('Incidencias cerradas', s.closed, 'Corrección validada')}
      ${metricCard('Consultores con incidencias', rows.length, 'En el período seleccionado')}
    </div>
    <div class="twocol">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Incidencias por consultor</h2>
            <p class="subtext">Cantidad registrada en el período</p>
          </div>
        </div>
        <div class="bars">${chartRows || '<div class="empty">Sin incidencias en el período</div>'}</div>
      </section>
      <section class="panel">
        <h2>Estado de las incidencias</h2>
        <p class="subtext">Todas las incidencias del período</p>
        <div class="states">
          <div class="donut" style="background:conic-gradient(#d7a04a 0 ${pct1}%,#337ca0 ${pct1}% ${pct2}%,#15958a ${pct2}% 100%)">
            <div class="donut-center">${s.total}<small>incidencias</small></div>
          </div>
          <div class="legend">
            <div><span class="dot" style="background:#d7a04a"></span>Abierta<b>${s.open}</b></div>
            <div><span class="dot" style="background:#337ca0"></span>En proceso<b>${s.process}</b></div>
            <div><span class="dot" style="background:#15958a"></span>Cerrada<b>${s.closed}</b></div>
          </div>
        </div>
      </section>
    </div>
    <section class="panel dashboard-table">
      <div class="panel-head">
        <div>
          <h2>Seguimiento sugerido por consultor</h2>
          <p class="subtext">Apoyo para organizar la revisión de pendientes</p>
        </div>
        <button type="button" class="btn link" data-nav="incidents">Ver incidencias →</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Consultor externo</th>
              <th class="num">Total</th>
              <th class="num">Pendientes</th>
              <th class="num">Alta prioridad pendiente</th>
              <th>Seguimiento sugerido</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td><strong>${escapeHTML(r.person)}</strong></td>
                <td class="num">${r.total}</td>
                <td class="num">${r.pending}</td>
                <td class="num">${r.high}</td>
                <td>${badge(r.flag ? 'Priorizar revisión' : 'Seguimiento regular', r.flag ? 'flag' : 'normal')}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
      ${rows
        .map(
          (r) => `
        <div class="mobile-card">
          <div>
            <strong>${escapeHTML(r.person)}</strong>
            <span class="subcell">${r.total} incidencias · ${r.pending} pendientes</span>
          </div>
          <div>
            ${badge(r.flag ? 'Priorizar' : 'Regular', r.flag ? 'flag' : 'normal')}
            <span class="subcell">${r.high} altas pendientes</span>
          </div>
        </div>`
        )
        .join('')}
      <div class="callout">
        <strong>Criterio propuesto:</strong> priorizar la revisión cuando existan 3 o más incidencias pendientes o al menos una pendiente de prioridad alta. Este indicador no constituye una evaluación del desempeño.
      </div>
    </section>`
  );
}

function incidentTable(data, { actions = false } = {}) {
  const hidePerson = state.mode === 'individual' && state.screen === 'reports';
  const rowsHtml = data
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHTML(formatCode(item.id))}</strong><span class="subcell">${escapeHTML(item.title)}</span></td>
        ${hidePerson ? '' : `<td>${escapeHTML(item.person)}</td>`}
        <td>${escapeHTML(PROJECTS[item.design] || item.design)}<span class="subcell">${escapeHTML(item.design)}</span></td>
        <td>${badge(item.priority, item.priority === 'Alta' ? 'high' : item.priority === 'Media' ? 'medium' : 'low')}</td>
        <td>${badge(item.status, statusClass(item.status))}</td>
        <td>${escapeHTML(formatDate(item.date))}</td>
        ${actions ? `<td><button type="button" class="btn small" data-action="edit-incident" data-id="${item.id}">Editar</button></td>` : ''}
      </tr>`
    )
    .join('');

  return `
    <div class="table-wrap">
      <table class="${state.screen === 'reports' ? 'report-table' : ''}">
        <thead>
          <tr>
            <th>Código / incidencia</th>
            ${hidePerson ? '' : '<th>Consultor</th>'}
            <th>Diseño</th>
            <th>Prioridad</th>
            <th>Estado</th>
            <th>Registro</th>
            ${actions ? '<th></th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="7" class="empty">No se encontraron incidencias con estos filtros.</td></tr>'}
        </tbody>
      </table>
    </div>`;
}

function incidentListView() {
  const data = getFilteredIncidents();
  return (
    pageTitle(
      'Registro y seguimiento',
      'Incidencias',
      'Consulta las observaciones por consultor, diseño y estado.',
      canWrite() ? `<button type="button" class="btn primary" data-action="open-form">＋ Nueva incidencia</button>` : ''
    ) +
    filterBar({ status: true }) +
    `<section class="panel list-panel">
      <div class="panel-head">
        <div>
          <h2>Listado de incidencias</h2>
          <p class="subtext">${data.length} registros encontrados · Período por fecha de registro</p>
        </div>
      </div>
      ${incidentTable(data, { actions: canWrite() })}
    </section>`
  );
}

function formView() {
  const existing = state.incidents.find((item) => item.id === state.editId);
  const item = existing || {
    person: '',
    design: '',
    title: '',
    description: '',
    status: 'Abierta',
    priority: 'Media',
    deadline: '',
    action: '',
    date: todayISO()
  };

  return (
    pageTitle(
      'Gestión de incidencias',
      existing ? `Editar incidencia ${formatCode(existing.id)}` : 'Nueva incidencia',
      'Vincula cada observación con el consultor y el diseño correspondiente.'
    ) +
    `<div class="form-layout">
      <section class="panel">
        <div id="formError" class="error" role="alert" hidden></div>
        <form id="incidentForm" novalidate>
          <div class="formgrid">
            <div class="field">
              <label for="f-person">Consultor externo <span class="required">*</span></label>
              <select id="f-person">
                <option value="">Seleccionar consultor</option>
                ${PEOPLE.map((p) => `<option value="${escapeHTML(p)}"${selected(p, item.person)}>${escapeHTML(p)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="f-design">Diseño asignado <span class="required">*</span></label>
              <select id="f-design">${buildDesignOptions(item.person, item.design)}</select>
            </div>
            <div class="field span2">
              <label for="f-title">Título de la incidencia <span class="required">*</span></label>
              <input id="f-title" value="${escapeHTML(item.title)}" maxlength="120" placeholder="Describe brevemente la observación">
            </div>
            <div class="field span2">
              <label for="f-description">Descripción <span class="required">*</span></label>
              <textarea id="f-description">${escapeHTML(item.description)}</textarea>
            </div>
            <div class="field">
              <label for="f-priority">Prioridad <span class="required">*</span></label>
              <select id="f-priority">
                ${['Baja', 'Media', 'Alta']
                  .map((p) => `<option value="${escapeHTML(p)}"${selected(p, item.priority)}>${escapeHTML(p)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="f-status">Estado <span class="required">*</span></label>
              <select id="f-status" ${existing ? '' : 'disabled'}>
                ${(existing ? ['Abierta', 'En proceso', 'Cerrada'] : ['Abierta'])
                  .map((s) => `<option value="${escapeHTML(s)}"${selected(s, item.status)}>${escapeHTML(s)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="f-deadline">Plazo de corrección (opcional)</label>
              <input id="f-deadline" type="date" value="${escapeHTML(item.deadline)}">
            </div>
            <div class="field">
              <label>Fecha de registro</label>
              <input readonly value="${escapeHTML(formatDate(item.date))}" aria-label="Fecha de registro">
            </div>
            <div class="field span2">
              <label for="f-action">Acción correctiva</label>
              <textarea id="f-action" placeholder="Indica qué corrección se realizó">${escapeHTML(item.action)}</textarea>
              <span class="help">Obligatoria para cerrar una incidencia en proceso.</span>
              <label style="display:flex;gap:8px;align-items:center;font-weight:400;margin-top:6px">
                <input id="f-confirm" type="checkbox" style="width:16px;min-height:16px" ${item.status === 'Cerrada' ? 'checked' : ''}>
                Confirmo que revisé y validé la corrección.
              </label>
            </div>
            <div class="field span2">
              <label for="f-comment">Comentario de seguimiento</label>
              <input id="f-comment" placeholder="Registra el motivo del cambio o una observación">
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn" data-nav="incidents">Cancelar</button>
            <button type="submit" class="btn primary">Guardar cambios</button>
          </div>
        </form>
      </section>
      <div>
        <section class="panel">
          <h2>Datos de seguimiento</h2>
          <div class="summary-row"><span>Responsable del registro</span><strong>Analista</strong></div>
          <div class="summary-row"><span>Origen</span><span>Área de Contenidos</span></div>
          <div class="summary-row"><span>Estado actual</span>${badge(item.status, statusClass(item.status))}</div>
          <div class="callout">Solo se pueden asociar diseños en los que el consultor seleccionado participa.</div>
        </section>
        <section class="panel" style="margin-top:20px">
          <h2>Historial de cambios</h2>
          <p class="subtext">Trazabilidad de la incidencia</p>
          <div class="timeline">
            ${
              existing
                ? existing.history
                    .map(
                      (h) => `
                  <div class="event">
                    <strong>${escapeHTML(h.text)}</strong>
                    <small>${escapeHTML(formatDate(h.date))} · ${escapeHTML(h.author)}</small>
                  </div>`
                    )
                    .join('')
                : '<div class="event">El historial se iniciará al guardar la incidencia.</div>'
            }
          </div>
          <p class="help">Los cambios se guardan en Cloud Firestore y quedan registrados en el historial.</p>
        </section>
      </div>
    </div>`
  );
}

function reportView() {
  const data = getFilteredIncidents();
  const s = getSummary(data);
  const rows = PEOPLE
    .map((person) => ({ person, ...getSummary(data.filter((item) => item.person === person)) }))
    .filter((row) => row.total > 0);

  return (
    pageTitle(
      'Análisis y consulta',
      'Reportes de incidencias',
      'Consulta el detalle individual y el resumen de todos los consultores.',
      `<button type="button" class="btn" data-action="export-csv">↓ Exportar CSV</button>`
    ) +
    `<div class="tabs">
      <button type="button" class="${state.mode === 'individual' ? 'active' : ''}" data-action="switch-report" data-mode="individual">Por consultor</button>
      <button type="button" class="${state.mode === 'consolidated' ? 'active' : ''}" data-action="switch-report" data-mode="consolidated">Consolidado</button>
    </div>` +
    filterBar({ person: state.mode === 'individual', report: true }) +
    `<div class="report-meta">
      <strong>${state.mode === 'individual' ? 'Reporte individual · ' + escapeHTML(state.filters.person) : 'Reporte consolidado · Todos los consultores'}</strong>
      <span>${escapeHTML(formatDate(state.filters.start))} al ${escapeHTML(formatDate(state.filters.end))} · Fecha de registro</span>
    </div>
    <div class="metrics">
      ${metricCard('Incidencias registradas', s.total, 'En el período seleccionado')}
      ${metricCard('Pendientes de cierre', s.pending, 'Abiertas + en proceso', true)}
      ${metricCard('Incidencias cerradas', s.closed, 'Corrección validada')}
      ${metricCard(
        state.mode === 'individual' ? 'Alta prioridad pendiente' : 'Consultores con incidencias',
        state.mode === 'individual' ? s.high : rows.length,
        state.mode === 'individual' ? 'Dentro de las pendientes' : 'Incluidos en el reporte'
      )}
    </div>
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2>${state.mode === 'individual' ? 'Detalle de incidencias' : 'Resumen por consultor'}</h2>
          <p class="subtext">${
            state.mode === 'individual'
              ? 'Las incidencias corresponden únicamente al consultor seleccionado.'
              : 'El consolidado usa los mismos registros y criterios del tablero.'
          }</p>
        </div>
      </div>
      ${
        state.mode === 'individual'
          ? incidentTable(data)
          : `<div class="table-wrap">
              <table class="report-table">
                <thead>
                  <tr>
                    <th>Consultor externo</th>
                    <th class="num">Abiertas</th>
                    <th class="num">En proceso</th>
                    <th class="num">Cerradas</th>
                    <th class="num">Total</th>
                    <th class="num">Pendientes</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows
                    .map(
                      (r) => `
                    <tr>
                      <td><strong>${escapeHTML(r.person)}</strong></td>
                      <td class="num">${r.open}</td>
                      <td class="num">${r.process}</td>
                      <td class="num">${r.closed}</td>
                      <td class="num"><strong>${r.total}</strong></td>
                      <td class="num">${r.pending}</td>
                    </tr>`
                    )
                    .join('')}
                  <tr style="background:#f2f8f8;font-weight:700">
                    <td>Total general</td>
                    <td class="num">${s.open}</td>
                    <td class="num">${s.process}</td>
                    <td class="num">${s.closed}</td>
                    <td class="num">${s.total}</td>
                    <td class="num">${s.pending}</td>
                  </tr>
                </tbody>
              </table>
            </div>`
      }
      <div class="callout">
        <strong>Criterio de conteo:</strong> cada incidencia se cuenta una vez por su identificador. Pendientes = Abierta + En proceso. Los filtros del período se aplican a la fecha de registro; el estado mostrado es el actual.
      </div>
    </section>
    <p class="report-note" style="margin-top:18px">
      Datos ilustrativos para validar la propuesta de presentación. No representan resultados ni registros reales de CERTUS.
    </p>`
  );
}

export function renderApp(rootEl) {
  let view = '';
  if (state.screen === 'login') {
    view = loginView();
  } else if (state.screen === 'dashboard') {
    view = shell(dashboardView());
  } else if (state.screen === 'incidents') {
    view = shell(incidentListView());
  } else if (state.screen === 'form') {
    view = shell(formView());
  } else {
    view = shell(reportView());
  }
  rootEl.innerHTML = view;
}