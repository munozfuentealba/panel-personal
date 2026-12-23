/* Arranque: tema, navegación, router y clima. */

import { el, icon, escalonar } from './utils.js';
import { obtenerClima, wmoIcono } from './weather.js';
import { iniciarRespaldo } from './backup.js';
import { inicializar, datos } from './store.js';
import { estaAutenticado, montarLogin } from './auth.js';
import { texa } from './texa.js';
import * as S from './sections.js';

/* ─── Mapa de secciones ───────────────────────────────────────────── */

// Secciones fijas (antes de los proyectos, que son dinámicos).
const SEC_FIJAS = [
  { id: 'resumen',    nombre: 'Resumen',            icono: 'i-resumen',   grupo: 'Panel',   sub: 'Todo lo importante de un vistazo',            render: S.resumen,    color: 'var(--accent)' },
  { id: 'clima',      nombre: 'Clima',              icono: 'i-sol-nube',  grupo: 'Panel',   sub: 'Osorno y Puerto Montt · pronóstico a 7 días',  render: S.seccionClima, color: '#0ea5e9' },

  { id: 'trabajo',    nombre: 'To Do',               icono: 'i-trabajo',   grupo: 'Áreas',  sub: 'Tareas editables y calendario del mes',       render: S.trabajo,    color: 'var(--c-trabajo)' },
  { id: 'finanzas',   nombre: 'Finanzas Personales', icono: 'i-finanzas',  grupo: 'Áreas',  sub: 'Ingresos, gastos, presupuestos y ahorro',      render: S.finanzas,   color: 'var(--c-finanzas)' },
  { id: 'instagram',  nombre: 'Red Social',          icono: 'i-instagram', grupo: 'Áreas',  sub: 'Instagram @munoz.fuentealba · seguimiento',    render: S.instagram,  color: 'var(--c-instagram)' },
  { id: 'musica',     nombre: 'Producción Musical',  icono: 'i-musica',    grupo: 'Áreas',  sub: 'Proyectos, horas de estudio e ideas',         render: S.musica,     color: 'var(--c-musica)' },
  { id: 'empresa',    nombre: 'Empresa',             icono: 'i-empresa',   grupo: 'Áreas',  sub: 'Facturación, pipeline y proyectos',           render: S.empresa,    color: 'var(--c-empresa)' },
  { id: 'inventario', nombre: 'Inventario',          icono: 'i-inventario', grupo: 'Áreas', sub: 'Tu equipo y cosas, con buscador por categoría', render: S.inventario, color: 'var(--c-inventario)' },
];
const SEC_TEXA = { id: 'texa', nombre: 'Texa', icono: 'i-texa', grupo: 'Proyectos', sub: 'Tu app de inglés · Inicio, vocabulario, traducir, aprender y chat', render: texa, color: 'var(--c-texa)', pantallaCompleta: true };
const SEC_AJUSTES = { id: 'ajustes', nombre: 'Ajustes', icono: 'i-resumen', grupo: 'Sistema', sub: 'Copia de seguridad y restablecer', render: S.ajustes, color: 'var(--text-3)' };

const proyColor = (tipo) => ({ Instagram: '#ec4899', YouTube: '#ef4444', TikTok: '#0ea5e9', Podcast: '#8b5cf6', Web: '#0d9488', Otro: '#64748b' }[tipo] || 'var(--c-proyectos)');

// Cada proyecto de datos.proyectos es su propia entrada de menú.
function seccionesProyecto() {
  return (datos.proyectos?.items || []).map((it) => ({
    id: `proyecto:${it.id}`, nombre: it.nombre, icono: 'i-proyectos', grupo: 'Proyectos',
    sub: `${it.tipo} · ${it.estado}`, render: (c) => S.proyectoDetalle(c, it.id), color: proyColor(it.tipo),
  }));
}

// SECCIONES se reconstruye tras cargar los datos (para reflejar los proyectos).
let SECCIONES = [...SEC_FIJAS, SEC_TEXA, SEC_AJUSTES];
function reconstruirSecciones() {
  SECCIONES = [...SEC_FIJAS, ...seccionesProyecto(), SEC_TEXA, SEC_AJUSTES];
}

const porId = (id) => SECCIONES.find((s) => s.id === id) ?? SECCIONES[0];

/* ─── Estado ──────────────────────────────────────────────────────── */

const dom = {
  nav: document.getElementById('nav'),
  view: document.getElementById('view'),
  main: document.querySelector('.main'),
  titulo: document.getElementById('viewTitle'),
  subtitulo: document.getElementById('viewSubtitle'),
  cajaTitulo: document.getElementById('colhead'),
  topWeather: document.getElementById('topWeather'),
};

let clima = { datos: [], error: null, cargando: true };
let actual = null;

/* ─── Tema ────────────────────────────────────────────────────────── */

function temaInicial() {
  const guardado = localStorage.getItem('panel.tema');
  if (guardado) return guardado;
  return 'dark';
}

function aplicarTema(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('panel.tema', t);
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', t === 'dark' ? '#101314' : '#f1f0ea');
  const label = document.querySelector('.theme-toggle__label');
  if (label) label.textContent = t === 'dark' ? 'Modo oscuro' : 'Modo claro';
}

function initTema() {
  aplicarTema(temaInicial());
  document.getElementById('themeToggle').addEventListener('click', () => {
    aplicarTema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  // Si el usuario nunca eligió, seguimos al sistema.
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    if (!localStorage.getItem('panel.tema')) aplicarTema(e.matches ? 'light' : 'dark');
  });
}

/* ─── Navegación ──────────────────────────────────────────────────── */

// Nombres cortos para las pestañas (todas caben a lo largo de la barra).
const NAV_CORTO = {
  resumen: 'Resumen', clima: 'Clima', trabajo: 'To Do', finanzas: 'Finanzas',
  instagram: 'Instagram', musica: 'Música', empresa: 'Empresa',
  inventario: 'Inventario', texa: 'Texa', ajustes: 'Ajustes',
};

// Secciones que no se muestran en la barra superior (siguen accesibles por sus
// enlaces: p. ej. Clima se abre desde los chips del tiempo).
const NAV_OCULTAR = new Set(['clima', 'empresa', 'inventario']);
const NAV_OCULTAR_NOMBRE = new Set(['Monigote Produce']);

function construirNav() {
  // Pestañas horizontales: las categorías visibles a lo largo (envuelven si no caben).
  for (const s of SECCIONES) {
    if (NAV_OCULTAR.has(s.id) || NAV_OCULTAR_NOMBRE.has(s.nombre)) continue;
    dom.nav.append(el('a', {
      class: 'nav__item',
      href: `#/${s.id}`,
      title: s.nombre,
      dataset: { sec: s.id },
      style: { '--sec': s.color },
    }, [icon(s.icono), el('span', {}, NAV_CORTO[s.id] || s.nombre)]));
  }
}

function marcarActivo(id) {
  const items = dom.nav.querySelectorAll('.nav__item');
  let activo = null;
  items.forEach((n) => {
    const on = n.dataset.sec === id;
    n.classList.toggle('is-active', on);
    if (on) activo = n;
  });
  // En teléfono el nav es una sola fila deslizable: dejar la activa a la vista.
  if (activo && window.matchMedia('(max-width: 620px)').matches) {
    activo.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }
}

/* ─── Clima en la barra superior ──────────────────────────────────── */

function pintarClimaTop() {
  dom.topWeather.replaceChildren();
  if (clima.error || !clima.datos.length) return;
  clima.datos.forEach((c, i) => {
    dom.topWeather.append(el('a', {
      class: 'wx-chip',
      href: '#/clima',
      style: { animationDelay: `${i * 80}ms` },
      title: `${c.ciudad}: ${wmoTextoCorto(c)}`,
    }, [
      icon(wmoIcono(c.ahora.code)),
      el('strong', {}, `${c.ahora.temp}°`),
      el('span', {}, c.ciudad),
    ]));
  });
}

const wmoTextoCorto = (c) => `${c.ahora.temp}° · máx ${c.dias[0].max}° / mín ${c.dias[0].min}°`;

/* ─── Router ──────────────────────────────────────────────────────── */

/* Limpiezas que deja la sección actual (suscripciones, timers). */
let limpiezas = [];

const ctx = {
  get clima() { return clima; },
  recargar: () => pintar(actual, { animar: false }),
  irA: (id) => { location.hash = `#/${id}`; },
  alSalir: (fn) => limpiezas.push(fn),
};

function pintar(sec, { animar = true } = {}) {
  for (const fn of limpiezas) {
    try { fn(); } catch (e) { console.warn('Fallo una limpieza de sección', e); }
  }
  limpiezas = [];

  // Si una sección falla al renderizar, mostramos un aviso en vez de dejar
  // el contenido de la sección anterior (que confundía una vista con otra).
  let nodos;
  try {
    nodos = sec.render(ctx);
  } catch (e) {
    console.error(`La sección "${sec.id}" falló al renderizar:`, e);
    nodos = [el('div', { class: 'card' }, [el('div', { class: 'card__body' }, [
      el('div', { class: 'metric__value' }, 'No se pudo mostrar esta sección'),
      el('p', { class: 'list__meta', style: { marginTop: '8px' } },
        'Hubo un error al armar la vista. Revisa la consola para el detalle.'),
    ])])];
  }
  dom.view.replaceChildren(...nodos.filter(Boolean));
  dom.view.style.setProperty('--sec', sec.color);
  escalonar(dom.view);
  revelar(dom.view);
}

/* Apariciones al hacer scroll: cada bloque entra cuando asoma en pantalla.
   Los contenedores de rejilla (bento/grid) revelan sus hijos, no el bloque. */
let revelarIO = null;
function revelar(root) {
  if (revelarIO) revelarIO.disconnect();
  if (!('IntersectionObserver' in window)) return;
  revelarIO = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); revelarIO.unobserve(e.target); }
    }
  }, { threshold: 0.05, rootMargin: '0px 0px -30px 0px' });

  const esRejilla = (n) => n.classList.contains('bento') || n.classList.contains('grid')
    || n.classList.contains('grid--2') || n.classList.contains('grid--wide');
  const objetivos = [];
  for (const hijo of root.children) {
    if (esRejilla(hijo)) objetivos.push(...hijo.children);
    else objetivos.push(hijo);
  }
  for (const t of objetivos) { t.classList.add('reveal'); revelarIO.observe(t); }
}

async function navegar() {
  const id = location.hash.replace(/^#\/?/, '') || 'resumen';
  const sec = porId(id);
  // Los proyectos se abren a pantalla completa (sin el chrome del dashboard).
  document.querySelector('.shell').classList.toggle('is-full', !!sec.pantallaCompleta);
  if (actual?.id === sec.id) return;

  const primera = actual === null;
  actual = sec;
  marcarActivo(sec.id);

  const cambiarCabecera = () => {
    dom.titulo.textContent = sec.nombre;
    dom.subtitulo.textContent = sec.sub;
    document.title = `${sec.nombre} — Panel Personal`;
    dom.cajaTitulo.classList.remove('is-swapping');
  };

  if (primera) {
    cambiarCabecera();
    pintar(sec);
    return;
  }

  // Transición: la vista actual sale, la nueva entra escalonada.
  dom.cajaTitulo.classList.add('is-swapping');
  dom.view.classList.remove('is-entering');
  dom.view.classList.add('is-leaving');

  await new Promise((r) => setTimeout(r, 180));

  dom.view.classList.remove('is-leaving');
  cambiarCabecera();
  pintar(sec);
  dom.view.scrollIntoView({ block: 'start' });
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/* ─── Aviso de inicio de mes ──────────────────────────────────────── */

/**
 * Al comenzar el mes, recuerda subir cartolas y liquidación. Se muestra los
 * primeros días (no solo el 1) por si el panel no se abre justo ese día, y se
 * descarta por mes: al cerrarlo no reaparece hasta el mes siguiente.
 */
function avisoMensual() {
  const hoy = new Date();
  const mesKey = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  const enVentana = hoy.getDate() <= 5;
  if (!enVentana || localStorage.getItem('panel.aviso.mes') === mesKey) return;

  const banner = el('div', { class: 'aviso-mes' }, [
    el('span', { class: 'aviso-mes__ic' }, [icon('i-finanzas')]),
    el('div', { class: 'aviso-mes__txt' }, [
      el('strong', {}, 'Inicio de mes. '),
      'Reúne tus cartolas de BancoEstado y tu liquidación para tener tus finanzas al día.',
    ]),
    el('button', {
      class: 'aviso-mes__x', 'aria-label': 'Descartar este mes',
      onclick: () => { localStorage.setItem('panel.aviso.mes', mesKey); banner.remove(); },
    }, [icon('i-cerrar')]),
  ]);
  dom.main.insertBefore(banner, dom.view);
}

/* ─── Inicio ──────────────────────────────────────────────────────── */

async function init() {
  initTema();

  // Puerta de acceso: sin correo + clave válidos no se pinta nada. La clave se
  // verifica contra el servicio (Cloudflare); los datos reales solo se traen
  // después de entrar.
  if (!estaAutenticado()) {
    await montarLogin();
  }

  // Trae los datos publicados en el repositorio antes de pintar nada: al
  // borrar el historial o cambiar de equipo, vuelven solos.
  try {
    await inicializar();
  } catch (e) {
    console.warn('No se pudieron cargar los datos del repositorio:', e);
  }

  // Con los datos ya cargados, cada proyecto se vuelve su propia entrada de menú.
  reconstruirSecciones();
  construirNav();

  // Reanuda el respaldo en archivo si el permiso sigue vigente.
  iniciarRespaldo(await import('./store.js'));

  addEventListener('hashchange', navegar);
  addEventListener('resize', () => actual && marcarActivo(actual.id));

  avisoMensual();

  // Pintamos de inmediato con el clima pendiente; al llegar, refrescamos.
  navegar();

  try {
    const r = await obtenerClima();
    clima = r;
  } catch (e) {
    clima = { datos: [], error: e.message };
    console.warn('Clima no disponible:', e);
  }
  pintarClimaTop();
  if (actual?.id === 'clima' || actual?.id === 'resumen') pintar(actual, { animar: false });

  // Refresca el clima al volver a la pestaña si el caché ya venció.
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    try {
      const r = await obtenerClima();
      clima = r;
      pintarClimaTop();
      if (actual?.id === 'clima' || actual?.id === 'resumen') pintar(actual, { animar: false });
    } catch {}
  });
}

init();
