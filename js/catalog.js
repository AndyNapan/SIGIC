export const PEOPLE = ['Ana Torres', 'Luis Rojas', 'María Salas', 'Diego Vega'];

export const PROJECTS = {
  D001: 'Marketing digital',
  D002: 'Comunicación efectiva',
  D003: 'Gestión de proyectos'
};

export const ASSIGNED = {
  'Ana Torres': ['D001', 'D002'],
  'Luis Rojas': ['D001', 'D003'],
  'María Salas': ['D002'],
  'Diego Vega': ['D003']
};

const RAW_INCIDENTS = [
  {
    id: 1,
    person: 'Ana Torres',
    design: 'D001',
    title: 'Rúbrica sin criterios de evaluación',
    description: 'La rúbrica de la actividad no detalla los criterios necesarios para revisar el entregable.',
    status: 'Abierta',
    priority: 'Alta',
    date: '2026-10-26',
    deadline: '2026-10-30',
    action: ''
  },
  {
    id: 2,
    person: 'Ana Torres',
    design: 'D002',
    title: 'Actividad sin instrucciones completas',
    description: 'Completar las instrucciones de la actividad de comunicación.',
    status: 'Abierta',
    priority: 'Media',
    date: '2026-10-25',
    deadline: '2026-10-30',
    action: ''
  },
  {
    id: 3,
    person: 'Ana Torres',
    design: 'D001',
    title: 'Desalineación entre logro y actividad',
    description: 'La actividad requiere ajustes para corresponder con el logro de aprendizaje.',
    status: 'En proceso',
    priority: 'Alta',
    date: '2026-10-20',
    deadline: '2026-10-29',
    action: 'Se solicitó ajustar la actividad y enviar una nueva versión.'
  },
  {
    id: 4,
    person: 'Ana Torres',
    design: 'D002',
    title: 'Referencia bibliográfica incompleta',
    description: 'Falta completar los datos de la fuente utilizada.',
    status: 'En proceso',
    priority: 'Baja',
    date: '2026-10-18',
    deadline: '2026-10-29',
    action: ''
  },
  {
    id: 5,
    person: 'Ana Torres',
    design: 'D001',
    title: 'Enlace de recurso incorrecto',
    description: 'El enlace del recurso dirige a una página distinta.',
    status: 'Cerrada',
    priority: 'Media',
    date: '2026-10-05',
    deadline: '2026-10-12',
    action: 'Enlace corregido y validado por el equipo interno.'
  },
  {
    id: 6,
    person: 'Luis Rojas',
    design: 'D003',
    title: 'Entregable sin actividad de cierre',
    description: 'Incorporar la actividad de cierre del diseño.',
    status: 'Abierta',
    priority: 'Alta',
    date: '2026-10-24',
    deadline: '2026-10-30',
    action: ''
  },
  {
    id: 7,
    person: 'Luis Rojas',
    design: 'D001',
    title: 'Inconsistencia en ejemplos de clase',
    description: 'Revisar los ejemplos y su relación con los conceptos.',
    status: 'En proceso',
    priority: 'Media',
    date: '2026-10-19',
    deadline: '2026-10-30',
    action: ''
  },
  {
    id: 8,
    person: 'Luis Rojas',
    design: 'D003',
    title: 'Formato de sesión desactualizado',
    description: 'Actualizar el entregable a la plantilla acordada.',
    status: 'Cerrada',
    priority: 'Baja',
    date: '2026-10-08',
    deadline: '2026-10-15',
    action: 'Plantilla actualizada y revisada.'
  },
  {
    id: 9,
    person: 'María Salas',
    design: 'D002',
    title: 'Descripción de actividad ambigua',
    description: 'Precisar el producto que debe presentar el estudiante.',
    status: 'Abierta',
    priority: 'Media',
    date: '2026-10-23',
    deadline: '2026-10-30',
    action: ''
  },
  {
    id: 10,
    person: 'María Salas',
    design: 'D002',
    title: 'Error de redacción en material',
    description: 'Corregir la redacción del material de apoyo.',
    status: 'Cerrada',
    priority: 'Baja',
    date: '2026-10-10',
    deadline: '2026-10-16',
    action: 'Redacción corregida y validada.'
  },
  {
    id: 11,
    person: 'Diego Vega',
    design: 'D003',
    title: 'Bibliografía pendiente de revisión',
    description: 'Verificar correspondencia entre referencias y recursos.',
    status: 'Abierta',
    priority: 'Media',
    date: '2026-10-27',
    deadline: '2026-10-31',
    action: ''
  },
  {
    id: 12,
    person: 'Diego Vega',
    design: 'D003',
    title: 'Secuencia de contenidos por ajustar',
    description: 'Ajustar la secuencia de contenidos de la segunda sesión.',
    status: 'En proceso',
    priority: 'Media',
    date: '2026-10-21',
    deadline: '2026-10-30',
    action: ''
  }
];

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createInitialIncidents() {
  return RAW_INCIDENTS.map((item) => {
    const history = [
      { date: item.date, text: 'Incidencia registrada', author: 'Analista de Contenidos' }
    ];

    if (item.status !== 'Abierta') {
      history.push({
        date: addDays(item.date, 1),
        text: 'Estado actualizado: En proceso',
        author: 'Analista de Contenidos'
      });
    }

    if (item.status === 'Cerrada') {
      history.push({
        date: addDays(item.date, 2),
        text: 'Corrección validada · Incidencia cerrada',
        author: 'Analista de Contenidos'
      });
    }

    return { ...item, history };
  });
}