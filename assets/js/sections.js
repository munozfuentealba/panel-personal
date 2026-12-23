/**
 * Cada sección devuelve un array de nodos que se cuelgan directo de .view
 * (el router los numera para el escalonado de la animación de entrada).
 *
 * `ctx` trae { clima, recargar, irA }.
 */

import { el, icon, clp, num, compact, pct, fecha, relativo, hoyISO, toast } from './utils.js';
import { datos, guardar, uid, exportar, reiniciar, importar, origen, exportarParaRepo, sync, syncConfig, configurarSync } from './store.js';
import { correoSesion, cerrarSesion } from './auth.js';
import { fraseDelDia, discoDelDia, enlaceAppleMusic, infoAlbumApple } from './diario.js';
import * as R from './backup.js';
import { wmoIcono, wmoTexto, CIUDADES } from './weather.js';
import {
  card, metrica, delta, barra, grafico, leyenda, sparkline, donut,
  listaVacia, aviso, encabezado, botonIcono, progresoEditable,
} from './components.js';

/* ─── Helpers de dominio ──────────────────────────────────────────── */

const mesActual = () => new Date().toISOString().slice(0, 7);

function totalesMes(movs, mes = mesActual()) {
  const delMes = movs.filter((m) => m.fecha.startsWith(mes));
  const ingresos = delMes.filter((m) => m.monto > 0).reduce((s, m) => s + m.monto, 0);
  const gastos = delMes.filter((m) => m.monto < 0).reduce((s, m) => s - m.monto, 0);
  return { ingresos, gastos, balance: ingresos - gastos, delMes };
}

const variacion = (act, prev) => (prev ? ((act - prev) / prev) * 100 : 0);

/** Botón de borrar para un elemento de una lista. Guarda y repinta. */
function borrar(contenedor, campo, id, ctx, etiqueta = 'elemento') {
  return botonIcono('i-basura', `Eliminar ${etiqueta}`, () => {
    contenedor[campo] = contenedor[campo].filter((x) => x.id !== id);
    guardar();
    toast('Eliminado.');
    ctx.recargar();
  });
}

/** Guarda y avisa, sin repintar: para deslizadores y campos en vivo. */
const guardarSuave = () => { guardar(); toast('Guardado.'); };

/** Ordena por fecha ascendente y deja solo lo que aún no pasa. */
const proximos = (arr, n = 5) => arr
  .filter((e) => e.fecha >= hoyISO())
  .sort((a, b) => a.fecha.localeCompare(b.fecha))
  .slice(0, n);

/* ══════════════════════════════════════════════════════════════════
   Clima
   ══════════════════════════════════════════════════════════════════ */

function tarjetaClima(c) {
  const hoy = c.dias[0];
  return card(c.ciudad, [
    el('div', { class: 'wx' }, [
      el('div', { class: 'wx__icon' }, [icon(wmoIcono(c.ahora.code))]),
      el('div', {}, [
        el('div', { class: 'wx__temp' }, `${c.ahora.temp}°`),
        el('div', { class: 'wx__desc' }, wmoTexto(c.ahora.code)),
        el('div', { class: 'wx__extra' }, [
          el('span', {}, `Sensación ${c.ahora.sensacion}°`),
          el('span', {}, `Máx ${hoy.max}° · Mín ${hoy.min}°`),
          el('span', {}, `Humedad ${c.ahora.humedad} %`),
          el('span', {}, `Viento ${c.ahora.viento} km/h`),
        ]),
      ]),
    ]),
    el('div', { class: 'wx-days' }, c.dias.map((d, i) => el('div', { class: 'wx-day' }, [
      el('div', { class: `wx-day__name${i === 0 ? ' wx-day__name--hoy' : ''}` },
        i === 0 ? 'Hoy' : fecha(d.fecha, { weekday: 'short' }).replace('.', '')),
      icon(wmoIcono(d.code)),
      el('div', { class: 'wx-day__temps' }, [
        el('span', { class: 'wx-day__max' }, `${d.max}°`),
        el('span', { class: 'wx-day__min' }, `${d.min}°`),
      ]),
      el('div', { class: 'wx-day__rain' }, d.lluvia >= 20 ? `${d.lluvia} %` : ''),
    ]))),
  ]);
}

/** Las tarjetas del clima, o su estado de carga/error. Se reusan en Resumen. */
function climaCards({ clima }) {
  if (clima.cargando) {
    return CIUDADES.map((c) => card(c.nombre, [
      el('div', { class: 'skeleton', style: { height: '68px', marginBottom: '18px' } }),
      el('div', { class: 'skeleton', style: { height: '74px' } }),
    ]));
  }
  if (clima.error) {
    return [aviso([el('div', {}, [
      el('strong', {}, 'No se pudo cargar el clima. '),
      'Revisa tu conexión y vuelve a intentarlo.',
    ])])];
  }
  return clima.datos.map(tarjetaClima);
}

export function seccionClima(ctx) {
  const nodos = [el('div', { class: 'grid grid--2' }, climaCards(ctx))];
  if (ctx.clima.desactualizado) {
    nodos.unshift(aviso([el('div', {}, [
      el('strong', {}, 'Pronóstico guardado. '),
      'No hubo conexión con Open-Meteo, se muestra el último dato descargado.',
    ])]));
  }
  return nodos;
}

/* ══════════════════════════════════════════════════════════════════
   Resumen
   ══════════════════════════════════════════════════════════════════ */

export function resumen(ctx) {
  const f = datos.finanzas;
  const t = totalesMes(f.movimientos);
  const prev = f.historial.at(-2);
  const tareasPend = datos.trabajo.tareas.filter((x) => !x.hecha);
  const altaPrio = tareasPend.filter((x) => x.prio === 'alta').length;
  const ig = datos.instagram;
  const igPrev = ig.historial.at(-2)?.seguidores ?? ig.seguidores;

  const agenda = [
    ...datos.trabajo.tareas.filter((x) => !x.hecha).map((x) => ({ titulo: x.texto, fecha: x.vence, origen: x.para ? `To Do · ${x.para}` : 'To Do', sec: 'trabajo' })),
    ...datos.marca.hitos.map((e) => ({ ...e, titulo: e.texto, origen: 'Marca', sec: 'marca' })),
  ];

  /* ── Portada "Hoy": saludo según la hora, fecha larga y resumen del día ── */
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 20 ? 'Buenas tardes' : 'Buenas noches';
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fechaLarga = cap(new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }));
  const climaHoy = ctx.clima?.datos?.[0];

  const resumenKids = [];
  if (tareasPend.length) {
    resumenKids.push('Tienes ');
    resumenKids.push(el('b', {}, `${tareasPend.length} ${tareasPend.length === 1 ? 'tarea' : 'tareas'}`));
    resumenKids.push(tareasPend.length === 1 ? ' pendiente' : ' pendientes');
    if (altaPrio) { resumenKids.push(', '); resumenKids.push(el('b', {}, `${altaPrio} urgente${altaPrio === 1 ? '' : 's'}`)); }
    resumenKids.push('. ');
  } else {
    resumenKids.push('Sin tareas pendientes, día despejado. ');
  }
  if (climaHoy) {
    resumenKids.push(`En ${climaHoy.ciudad}, `);
    resumenKids.push(el('b', {}, `${climaHoy.ahora.temp}°`));
    resumenKids.push(` y ${wmoTexto(climaHoy.ahora.code).toLowerCase()}.`);
  }

  /* Ticker mono (estilo VOLTA): datos del día en bucle. Se duplica el texto
     para que el desplazamiento del -50% quede continuo. */
  const tickerItems = [
    'PANEL PERSONAL', 'DIEGO MUÑOZ', fechaLarga.toUpperCase(),
    ...(ctx.clima?.datos || []).map((c) => `${c.ciudad.toUpperCase()} ${c.ahora.temp}°`),
    `@${ig.usuario.toUpperCase()} ${compact(ig.seguidores)}`,
    tareasPend.length ? `${tareasPend.length} TAREAS PENDIENTES` : 'SIN TAREAS PENDIENTES',
  ];
  const tickerTexto = tickerItems.join('\u00a0\u00a0·\u00a0\u00a0') + '\u00a0\u00a0·\u00a0\u00a0';

  const portada = el('section', { class: 'card portada b4' }, [
    el('div', { class: 'portada__topline' }, [
      el('span', {}, [el('span', { class: 'k' }, 'RESUMEN'), ' — TU DÍA EN CIFRAS']),
      el('span', {}, `OSORNO, CL · ${new Date().getFullYear()}`),
    ]),
    el('div', { class: 'portada__ticker' }, [el('span', {}, tickerTexto + tickerTexto)]),
    el('div', { class: 'portada__intro' }, [
      el('h2', { class: 'portada__saludo' }, [`${saludo}, `, el('span', { class: 'grad' }, 'Diego.')]),
      el('p', { class: 'portada__resumen' }, resumenKids),
      el('div', { class: 'portada__cta' }, [
        el('a', { class: 'cta-btn cta-btn--grad', href: '#/finanzas' }, 'Ver finanzas'),
        el('a', { class: 'cta-btn cta-btn--ghost', href: '#/instagram' }, 'Instagram'),
      ]),
    ]),
  ]);

  /* ── Mosaico bento: cada tarjeta recibe su tamaño con una clase (b2 = doble ancho). ── */
  const span = (node, cls) => { if (node) node.classList.add(...cls.split(' ')); return node; };

  /* Tira de cifras del hero (estilo VOLTA): 4 números grandes con divisores finos. */
  const credCelda = (valor, etiqueta, deltaNode) =>
    el('div', {}, [
      el('span', { class: 'v' }, valor),
      el('span', { class: 'k' }, etiqueta),
      deltaNode ? el('div', { class: 'd' }, [deltaNode]) : null,
    ]);
  portada.append(el('div', { class: 'cred' }, [
    credCelda(clp(t.balance), 'Balance del mes',
      delta(variacion(t.ingresos - t.gastos, prev ? prev.ingresos - prev.gastos : 0))),
    credCelda(compact(ig.seguidores), `Seguidores · @${ig.usuario}`,
      delta(variacion(ig.seguidores, igPrev))),
    credCelda(clp(datos.empresa.kpis.facturacionMes), 'Facturación empresa',
      delta(variacion(datos.empresa.kpis.facturacionMes, datos.empresa.kpis.facturacionPrev))),
    credCelda(tareasPend.length, altaPrio ? `Tareas · ${altaPrio} urgentes` : 'Tareas pendientes', null),
  ]));

  const [climaA, climaB] = climaCards(ctx);

  const cProximos = card('Próximos días', [
    proximos(agenda, 6).length
      ? el('div', { class: 'list' }, proximos(agenda, 6).map((e) => el('div', { class: 'list__item' }, [
          el('span', { class: 'dot', style: { background: `var(--c-${e.sec})` } }),
          el('div', { class: 'list__main' }, [
            el('div', { class: 'list__title' }, e.titulo),
            el('div', { class: 'list__meta' }, `${e.origen} · ${fecha(e.fecha)}${e.hora ? ` · ${e.hora}` : ''}`),
          ]),
          el('span', { class: 'tag' }, relativo(e.fecha)),
        ])))
      : listaVacia('Sin eventos próximos.'),
  ]);

  const cAhorro = card(f.ahorro.nombre, f.ahorro.meta > 0
    ? [
        metrica(clp(f.ahorro.actual), `Meta: ${clp(f.ahorro.meta)}`),
        barra('Avance', f.ahorro.actual, f.ahorro.meta),
        el('div', { class: 'list__meta' }, `Faltan ${clp(Math.max(f.ahorro.meta - f.ahorro.actual, 0))}`),
      ]
    : [
        metrica(clp(f.ahorro.actual), 'Ahorrado hasta hoy'),
        el('div', { class: 'list__meta' }, 'Define una meta de ahorro en Finanzas Personales para ver tu avance.'),
      ]);

  // Frase sabia del día (Biblia o figura histórica).
  const fr = fraseDelDia();
  const cFrase = el('section', { class: 'card frase-dia b4' }, [
    el('p', { class: 'frase-dia__lab' }, 'Frase del día'),
    el('blockquote', { class: 'frase-dia__texto' }, `“${fr.t}”`),
    el('cite', { class: 'frase-dia__autor' }, fr.a),
  ]);

  // Disco del día (recomendación que rota cada 24 h).
  const dd = discoDelDia();
  const discoCover = el('img', { class: 'disco__cover', alt: `Carátula de ${dd.album}` });
  const discoArt = el('div', { class: 'disco__art' }, [icon('i-musica'), discoCover]);
  const discoLink = el('a', { class: 'disco__link', href: enlaceAppleMusic(dd), target: '_blank', rel: 'noopener' }, 'Escuchar en Apple Music ↗');
  const cDisco = card('Disco del día', [
    el('div', { class: 'disco' }, [
      discoArt,
      el('div', { class: 'disco__info' }, [
        el('div', { class: 'disco__album' }, dd.album),
        el('div', { class: 'disco__artista' }, `${dd.artista} · ${dd.anio}`),
        el('span', { class: 'tag disco__genero' }, dd.genero),
        el('p', { class: 'disco__nota' }, dd.nota),
        discoLink,
      ]),
    ]),
  ]);
  // Carátula real + enlace directo desde la API pública de iTunes (asíncrono).
  infoAlbumApple(dd).then((info) => {
    if (!info) return;
    if (info.url) discoLink.href = info.url;
    if (info.artwork) {
      discoCover.addEventListener('load', () => discoArt.classList.add('con-caratula'));
      discoCover.src = info.artwork;
    }
  });

  const bento = el('div', { class: 'bento' }, [
    portada,
    cFrase,
    span(cDisco, 'b2'),
    span(climaA, 'b2'), span(climaB, 'b2'),
    span(cProximos, 'b2'), span(cAhorro, 'b2'),
  ]);

  return [
    bento,
    datos.esEjemplo
      ? aviso([el('div', {}, [
          el('strong', {}, 'Estás viendo datos de ejemplo. '),
          'Todo lo que edites se guarda solo en este navegador — nada se sube al repositorio ni sale de tu equipo. ',
          'Empieza por Finanzas o Instagram para reemplazarlos con los tuyos.',
        ])])
      : null,
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Finanzas
   ══════════════════════════════════════════════════════════════════ */

/** Tarjeta con el resumen de liquidaciones de sueldo. */
function tarjetaSueldo(s) {
  if (!s || !s.liquidaciones?.length) return null;
  const liq = s.liquidaciones;
  const anio = (liq[0].iso || '').slice(0, 4);
  // Su líquido habitual, no un promedio (enero fue atípico por el bono).
  const liquido = s.liquidoHabitual ?? liq.at(-1).liquido;

  return card(`Mi sueldo${anio ? ` — ${anio}` : ''}`, [
    el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' } }, [
      el('div', { class: 'metric__value', style: { fontSize: '17px' } }, s.empleador),
      el('span', { class: 'tag' }, s.cargo),
    ]),
    el('div', { class: 'legend', style: { marginTop: '2px' } }, [
      el('span', { class: 'list__meta' }, `Sueldo base ${clp(s.sueldoBase)}`),
      el('span', { class: 'list__meta' }, `Previsión ${s.prevision}`),
      el('span', { class: 'list__meta' }, `Salud ${s.salud}`),
    ]),

    el('div', { style: { margin: '6px 0' } }, [
      metrica(clp(liquido), 'Líquido mensual'),
    ]),

    // Líquido mensual — barra por mes.
    grafico(liq.map((l) => ({ label: l.mes, a: l.liquido })), { formato: clp, escalaAjustada: true }),

    el('div', { class: 'list' }, liq.map((l) => el('div', { class: 'list__item' }, [
      el('div', { class: 'avatar' }, l.mes.slice(0, 3)),
      el('div', { class: 'list__main' }, [
        el('div', { class: 'list__title' }, `${l.mes}${(l.iso || '').slice(0, 4) ? ` ${l.iso.slice(0, 4)}` : ''}`),
        el('div', { class: 'list__meta' }, `Haberes ${clp(l.haberes)} · Descuentos ${clp(l.descuentos)}`),
      ]),
      el('span', { class: 'list__value' }, clp(l.liquido)),
    ]))),
  ]);
}

/** Tarjeta con el saldo de la cuenta corriente y su evolución. */
/** Tarjeta de ahorro: banco, y el monto por mes del año, editable a mano. */
function tarjetaAhorro(a, ctx) {
  if (!a?.meses?.length) return null;
  const conValor = a.meses.filter((m) => m.monto > 0);
  const ultimo = conValor.at(-1);

  return card(`Ahorro · ${a.banco}`, [
    el('div', { class: 'metric__value' }, clp(ultimo ? ultimo.monto : 0)),
    el('div', { class: 'metric__label' },
      `${a.tipo} · ${a.anio}${ultimo ? ` · último registrado: ${ultimo.mes}` : ''}`),

    conValor.length > 1
      ? sparkline(a.meses.map((m) => m.monto))
      : null,

    // Un campo por mes, editable. Al cambiar, guarda y refresca.
    el('div', { class: 'form-grid', style: { marginTop: '6px' } }, a.meses.map((m) =>
      el('div', { class: 'field' }, [
        el('label', {}, m.mes),
        el('input', {
          class: 'input', type: 'number', min: '0', step: '1000',
          value: m.monto || '', placeholder: '0',
          'aria-label': `Ahorro de ${m.mes}`,
          onchange: (e) => {
            m.monto = Math.max(Number(e.target.value) || 0, 0);
            guardar(); toast('Ahorro actualizado.'); ctx.recargar();
          },
        }),
      ]))),
  ]);
}

const COLOR_CAT = {
  'Supermercado': '#10b981',
  'Restaurantes y delivery': '#f59e0b',
  'Transporte': '#3b82f6',
  'Suscripciones y apps': '#8b5cf6',
  'Servicios y cuentas': '#14b8a6',
  'Crédito y deuda': '#f43f5e',
  'Comisiones': '#64748b',
  'Efectivo': '#a16207',
  'Transferencias': '#ec4899',
  'Compras varias': '#94a3b8',
};
const colorCat = (c) => COLOR_CAT[c] || 'var(--accent)';
const MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const POR_PAGINA = 12;

/** Botones de paginación con ventana (1 … 4 5 6 … 20). Devuelve null si 1 página. */
function pagerBotones(pagina, total, irA) {
  if (total <= 1) return null;
  const btn = (p, label, { activo = false, disabled = false } = {}) =>
    el('button', { class: `pager__btn${activo ? ' is-active' : ''}`, disabled, onclick: () => irA(p) }, String(label));
  const btns = [btn(pagina - 1, '‹', { disabled: pagina === 1 })];
  const win = [];
  for (let p = 1; p <= total; p++) if (p === 1 || p === total || Math.abs(p - pagina) <= 1) win.push(p);
  let prev = 0;
  for (const p of win) {
    if (p - prev > 1) btns.push(el('span', { class: 'pager__dots' }, '…'));
    btns.push(btn(p, p, { activo: p === pagina }));
    prev = p;
  }
  btns.push(btn(pagina + 1, '›', { disabled: pagina === total }));
  return el('div', { class: 'pager' }, btns);
}

/**
 * Bloque interactivo "En qué gasto mi dinero": selector de mes, dona por
 * categoría y lista buscable y paginada de egresos. Maneja su propio estado.
 */
function bloqueGastos(egresos) {
  if (!egresos?.length) {
    return card('En qué gasto mi dinero', [
      listaVacia('Aún no hay egresos cargados desde tus cartolas.'),
    ]);
  }

  const meses = [...new Set(egresos.map((e) => e.fecha.slice(0, 7)))].sort();
  let mesSel = 'todos';
  let q = '';
  let pagina = 1;

  const cont = el('div', { class: 'card__body' });
  const listaHost = el('div');

  const filtrados = () => {
    const base = mesSel === 'todos' ? egresos : egresos.filter((e) => e.fecha.startsWith(mesSel));
    const term = q.trim().toLowerCase();
    return base
      .filter((e) => !term || e.desc.toLowerCase().includes(term) || e.cat.toLowerCase().includes(term))
      .sort((a, b) => b.monto - a.monto);
  };

  function pintarLista() {
    const lista = filtrados();
    const totalPag = Math.ceil(lista.length / POR_PAGINA) || 1;
    if (pagina > totalPag) pagina = totalPag;
    const ini = (pagina - 1) * POR_PAGINA;
    listaHost.replaceChildren(
      lista.length
        ? el('div', { class: 'list' }, lista.slice(ini, ini + POR_PAGINA).map((e) => el('div', { class: 'list__item' }, [
            el('span', { class: 'dot', style: { background: colorCat(e.cat) } }),
            el('div', { class: 'list__main' }, [
              el('div', { class: 'list__title' }, e.desc),
              el('div', { class: 'list__meta' }, `${e.cat} · ${fecha(e.fecha)}`),
            ]),
            el('span', { class: 'list__value' }, clp(e.monto)),
          ])))
        : listaVacia('Ningún egreso coincide con la búsqueda.'),
      pagerBotones(pagina, totalPag, (p) => { pagina = p; pintarLista(); }),
    );
  }

  const pintar = () => {
    const delMes = mesSel === 'todos' ? egresos : egresos.filter((e) => e.fecha.startsWith(mesSel));
    const totalMonto = delMes.reduce((s, e) => s + e.monto, 0);
    const porCat = {};
    for (const e of delMes) porCat[e.cat] = (porCat[e.cat] || 0) + e.monto;
    const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
    const segmentos = cats.map(([label, value]) => ({ label, value, color: colorCat(label) }));

    cont.replaceChildren(
      el('div', { class: 'meses' }, [
        el('button', {
          class: `mes-btn${mesSel === 'todos' ? ' is-active' : ''}`,
          onclick: () => { mesSel = 'todos'; pagina = 1; pintar(); },
        }, 'Todos'),
        ...meses.map((m) => el('button', {
          class: `mes-btn${mesSel === m ? ' is-active' : ''}`,
          onclick: () => { mesSel = m; pagina = 1; pintar(); },
        }, `${MESES_CORTO[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`)),
      ]),

      el('div', { style: { marginTop: '4px' } }, [
        el('div', { class: 'metric__value', style: { fontSize: '26px' } }, clp(totalMonto)),
        el('div', { class: 'metric__label' },
          `${delMes.length} egresos · ${mesSel === 'todos' ? 'todo el período' : `${MESES_CORTO[+mesSel.slice(5, 7) - 1]} ${mesSel.slice(0, 4)}`}`),
      ]),

      totalMonto > 0
        ? el('div', { class: 'gastos' }, [
            donut(segmentos),
            el('div', { class: 'gastos__leg' }, cats.map(([c, v]) => el('div', { class: 'gastos__row' }, [
              el('span', { class: 'gastos__sw', style: { background: colorCat(c) } }),
              el('span', { class: 'gastos__name' }, c),
              el('b', {}, clp(v)),
              el('span', {}, `${Math.round((v / totalMonto) * 100)} %`),
            ]))),
          ])
        : listaVacia('Sin egresos este mes.'),

      el('input', {
        class: 'input', type: 'search', placeholder: 'Buscar egreso (ej: shell, jumbo, uber)…',
        value: q, style: { marginTop: '4px' },
        // Solo se repinta la lista → el buscador conserva el foco.
        oninput: (e) => { q = e.target.value; pagina = 1; pintarLista(); },
      }),

      listaHost,
    );
    pintarLista();
  };

  pintar();
  return card('En qué gasto mi dinero', [cont]);
}

/** Tarjeta de crédito automotriz: avance, saldo y cuotas paginadas y marcables. */
function tarjetaCredito(cr, ctx) {
  if (!cr?.cuotas?.length) return null;
  const n = cr.cuotas.length;
  const pagadas = cr.cuotas.filter((c) => c.pagada);
  const saldo = cr.cuotas.filter((c) => !c.pagada).reduce((s, c) => s + c.monto, 0);
  const proxima = cr.cuotas.filter((c) => !c.pagada).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];

  const estadoDe = (c) => {
    if (c.pagada) return ['Pagada', 'tag--ok'];
    if (proxima && c.n === proxima.n) return ['Por pagar', 'tag--info'];
    return ['Por vencer', 'tag--warn'];
  };

  // La lista arranca en la página de la última cuota pagada (o la próxima a pagar).
  const _ord = [...cr.cuotas].sort((a, b) => a.n - b.n);
  const _anclaN = pagadas.length
    ? Math.max(...pagadas.map((c) => c.n))
    : (proxima ? proxima.n : _ord[0].n);
  const _idx = Math.max(0, _ord.findIndex((c) => c.n === _anclaN));
  let pagina = Math.floor(_idx / POR_PAGINA) + 1;
  const listaHost = el('div');
  function pintarCuotas() {
    const orden = [...cr.cuotas].sort((a, b) => a.n - b.n);
    const totalPag = Math.ceil(orden.length / POR_PAGINA) || 1;
    if (pagina > totalPag) pagina = totalPag;
    const ini = (pagina - 1) * POR_PAGINA;
    listaHost.replaceChildren(
      el('div', { class: 'list' }, orden.slice(ini, ini + POR_PAGINA).map((c) => {
        const [txt, cls] = estadoDe(c);
        return el('div', { class: 'list__item' }, [
          el('button', {
            class: 'icon-btn',
            style: {
              width: '24px', height: '24px', borderRadius: '7px', flex: 'none',
              border: `1.5px solid ${c.pagada ? 'var(--c-finanzas)' : 'var(--border-strong)'}`,
              background: c.pagada ? 'var(--c-finanzas)' : 'transparent',
              color: c.pagada ? '#fff' : 'transparent',
            },
            'aria-label': c.pagada ? `Marcar cuota ${c.n} como pendiente` : `Marcar cuota ${c.n} como pagada`,
            onclick: () => { c.pagada = !c.pagada; guardar(); toast(c.pagada ? 'Cuota pagada.' : 'Cuota pendiente.'); ctx.recargar(); },
          }, [icon('i-check')]),
          el('div', { class: 'list__main' }, [
            el('div', { class: 'list__title' }, `Cuota ${c.n}/${n}`),
            el('div', { class: 'list__meta' }, fecha(c.fecha, { day: 'numeric', month: 'long', year: 'numeric' })),
          ]),
          el('span', { class: `tag ${cls}` }, txt),
          el('span', { class: 'list__value' }, clp(c.monto)),
        ]);
      })),
      pagerBotones(pagina, totalPag, (p) => { pagina = p; pintarCuotas(); }),
    );
  }
  pintarCuotas();

  return card(`Crédito automotriz · ${cr.nombre}`, [
    el('div', { class: 'grid', style: { margin: '2px 0' } }, [
      metrica(`${pagadas.length}/${n}`, 'Cuotas pagadas'),
      metrica(clp(saldo), 'Saldo pendiente'),
    ]),
    barra('Avance del crédito', pagadas.length, n, `${Math.round((pagadas.length / n) * 100)} %`),
    proxima
      ? el('div', { class: 'list__meta', style: { marginTop: '6px' } },
          `Próxima: cuota ${proxima.n} · ${fecha(proxima.fecha)} · ${clp(proxima.monto)}`)
      : el('div', { class: 'list__meta', style: { marginTop: '6px' } }, 'Crédito pagado por completo.'),
    listaHost,
  ]);
}

export function finanzas(ctx) {
  const f = datos.finanzas;

  return [
    encabezado('i-finanzas', 'Finanzas personales',
      `Tu sueldo, tu ahorro y en qué gastas tu dinero. ${f.monedaNota}.`),

    el('div', { class: 'grid grid--2' }, [
      tarjetaSueldo(f.sueldo),
      tarjetaAhorro(f.ahorroBanco, ctx),
    ].filter(Boolean)),

    tarjetaCredito(f.credito, ctx),

    bloqueGastos(f.egresos),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Marca personal
   ══════════════════════════════════════════════════════════════════ */

export function marca(ctx) {
  const m = datos.marca;
  const avanceProm = m.objetivos.reduce((s, o) => s + o.avance, 0) / (m.objetivos.length || 1);

  return [
    encabezado('i-marca', 'Marca personal', m.posicionamiento),

    el('div', { class: 'grid' }, [
      card('Avance general', [metrica(pct(avanceProm, 0), 'Promedio de objetivos')]),
      card('Objetivos activos', [metrica(m.objetivos.length, 'En seguimiento')]),
      card('Alcance mensual', [metrica(compact(datos.instagram.visualizaciones?.cuentasAlcanzadas ?? 0), 'Cuentas alcanzadas')]),
      card('Próximo hito', [
        proximos(m.hitos, 1).length
          ? metrica(relativo(proximos(m.hitos, 1)[0].fecha), proximos(m.hitos, 1)[0].texto)
          : metrica('—', 'Sin hitos programados'),
      ]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Objetivos', [
        m.objetivos.length
          ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
              m.objetivos.map((o) => el('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '8px' } }, [
                el('div', { style: { flex: '1', minWidth: '0' } }, [
                  progresoEditable(o.texto, o, 'avance', { alSoltar: guardarSuave }),
                ]),
                borrar(m, 'objetivos', o.id, ctx, 'objetivo'),
              ])))
          : listaVacia('Sin objetivos. Agrega el primero abajo.'),
        el('details', { style: { marginTop: '8px' } }, [
          el('summary', { style: { cursor: 'pointer', fontSize: '13px', color: 'var(--text-3)', padding: '4px 0' } },
            'Agregar objetivo'),
          formSimple(ctx, [
            { name: 'texto', label: 'Objetivo', placeholder: 'Publicar 3 piezas por semana', required: true },
            { name: 'avance', label: 'Avance inicial (%)', type: 'number', value: 0 },
          ], (d) => { m.objetivos.push({ id: uid(), texto: d.texto, avance: Math.min(Number(d.avance) || 0, 100) }); }),
        ]),
      ]),
      card('Pilares de contenido', [
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
          m.pilares.map((p) => el('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '8px' } }, [
            el('div', { style: { flex: '1', minWidth: '0' } }, [
              progresoEditable(p.nombre, p, 'peso', { alSoltar: guardarSuave }),
            ]),
            botonIcono('i-basura', 'Eliminar pilar', () => {
              m.pilares = m.pilares.filter((x) => x !== p);
              guardar(); toast('Eliminado.'); ctx.recargar();
            }),
          ]))),
        el('details', { style: { marginTop: '8px' } }, [
          el('summary', { style: { cursor: 'pointer', fontSize: '13px', color: 'var(--text-3)', padding: '4px 0' } },
            'Agregar pilar'),
          formSimple(ctx, [
            { name: 'nombre', label: 'Pilar', placeholder: 'Producción musical', required: true },
            { name: 'peso', label: 'Peso (%)', type: 'number', value: 20 },
          ], (d) => { m.pilares.push({ nombre: d.nombre, peso: Math.min(Number(d.peso) || 0, 100) }); }),
        ]),
      ]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Hitos', [
        m.hitos.length
          ? el('div', { class: 'list' }, [...m.hitos].sort((a, b) => a.fecha.localeCompare(b.fecha)).map((h) =>
              el('div', { class: 'list__item' }, [
                el('span', { class: 'dot' }),
                el('div', { class: 'list__main' }, [
                  el('div', { class: 'list__title' }, h.texto),
                  el('div', { class: 'list__meta' }, fecha(h.fecha, { day: 'numeric', month: 'long', year: 'numeric' })),
                ]),
                el('span', { class: 'tag tag--accent' }, relativo(h.fecha)),
                botonIcono('i-basura', 'Eliminar hito', () => {
                  m.hitos = m.hitos.filter((x) => x.id !== h.id);
                  guardar(); ctx.recargar();
                }),
              ])))
          : listaVacia('Sin hitos.'),
      ]),
      card('Nuevo hito', [
        formSimple(ctx, [
          { name: 'texto', label: 'Hito', placeholder: 'Lanzar el portafolio', required: true },
          { name: 'fecha', label: 'Fecha', type: 'date', value: hoyISO() },
        ], (d) => { m.hitos.push({ id: uid(), texto: d.texto, fecha: d.fecha }); }),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Empresa
   ══════════════════════════════════════════════════════════════════ */

export function empresa(ctx) {
  const e = datos.empresa;
  const activos = e.proyectos.filter((p) => p.estado === 'En curso');
  const pipeline = e.proyectos.filter((p) => p.estado !== 'Cerrado').reduce((s, p) => s + p.valor, 0);
  const tono = { 'En curso': 'tag--info', 'Propuesta': 'tag--warn', 'Cerrado': 'tag--ok' };

  return [
    encabezado('i-empresa', e.nombre, 'Facturación, proyectos y cartera de clientes.'),

    el('div', { class: 'grid' }, [
      card('Facturación del mes', [
        metrica(clp(e.kpis.facturacionMes), 'Mes en curso',
          delta(variacion(e.kpis.facturacionMes, e.kpis.facturacionPrev))),
      ]),
      card('Pipeline', [metrica(clp(pipeline), `${e.proyectos.length - activos.length} por cerrar`)]),
      card('Clientes activos', [metrica(e.kpis.clientesActivos, 'Con proyecto vigente')]),
      card('Margen', [metrica(pct(e.kpis.margen), 'Sobre facturación')]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Ventas — últimos 6 meses', [
        e.ventas.length
          ? grafico(e.ventas.map((v) => ({ label: v.mes, a: v.v })), { formato: clp })
          : listaVacia('Sin ventas registradas todavía.'),
      ]),
      card('Tendencia', [
        e.ventas.length
          ? el('div', {}, [
              metrica(clp(e.ventas.at(-1).v), 'Último mes'),
              sparkline(e.ventas.map((v) => v.v)),
              el('div', { class: 'list__meta' },
                `Promedio 6 meses: ${clp(e.ventas.reduce((s, v) => s + v.v, 0) / e.ventas.length)}`),
            ])
          : listaVacia('Registra ventas para ver la tendencia.'),
      ]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Proyectos', [
        e.proyectos.length
          ? el('div', { class: 'list' }, e.proyectos.map((p) => el('div', { class: 'list__item' }, [
              el('div', { class: 'avatar' }, p.nombre.slice(0, 2).toUpperCase()),
              el('div', { class: 'list__main' }, [
                el('div', { class: 'list__title' }, p.nombre),
                progresoEditable(`${clp(p.valor)}`, p, 'avance', { alSoltar: guardarSuave }),
              ]),
              el('select', {
                class: 'input',
                style: { width: 'auto', flex: 'none' },
                'aria-label': `Estado de ${p.nombre}`,
                onchange: (ev) => { p.estado = ev.target.value; guardar(); toast('Estado actualizado.'); ctx.recargar(); },
              }, ['En curso', 'Propuesta', 'Cerrado'].map((o) =>
                el('option', { value: o, selected: o === p.estado }, o))),
              borrar(e, 'proyectos', p.id, ctx, 'proyecto'),
            ])))
          : listaVacia('Sin proyectos. Agrega el primero al lado.'),
      ]),
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px' } }, [
        card('Nuevo proyecto', [
          formSimple(ctx, [
            { name: 'nombre', label: 'Proyecto', placeholder: 'Jingle radial — Cliente B', required: true },
            { name: 'valor', label: 'Valor', type: 'number', value: 0 },
            { name: 'estado', label: 'Estado', tipo: 'select', opciones: ['En curso', 'Propuesta', 'Cerrado'], value: 'Propuesta' },
            { name: 'avance', label: 'Avance (%)', type: 'number', value: 0 },
          ], (d) => {
            e.proyectos.push({
              id: uid(), nombre: d.nombre, estado: d.estado,
              valor: Number(d.valor) || 0,
              avance: Math.min(Number(d.avance) || 0, 100),
            });
          }),
        ]),
        card('Cifras del mes', [
          el('form', { class: 'form-grid', onsubmit: (ev) => {
            ev.preventDefault();
            const d = Object.fromEntries(new FormData(ev.target));
            e.nombre = d.nombre.trim() || e.nombre;
            e.kpis.facturacionMes = Number(d.facturacion) || 0;
            e.kpis.clientesActivos = Number(d.clientes) || 0;
            e.kpis.margen = Number(d.margen) || 0;
            guardar(); toast('Cifras actualizadas.'); ctx.recargar();
          } }, [
            campo('emp-nombre', 'nombre', 'Nombre de la empresa', e.nombre, 'text'),
            campo('emp-fact', 'facturacion', 'Facturación del mes', e.kpis.facturacionMes, 'number'),
            campo('emp-cli', 'clientes', 'Clientes activos', e.kpis.clientesActivos, 'number'),
            campo('emp-margen', 'margen', 'Margen (%)', e.kpis.margen, 'number'),
            el('div', { class: 'field', style: { gridColumn: '1 / -1' } }, [
              el('button', { class: 'btn btn--primary', type: 'submit' }, [icon('i-check'), 'Guardar cifras']),
            ]),
          ]),
        ]),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Instagram
   ══════════════════════════════════════════════════════════════════ */

const IG_HORAS = [0, 3, 6, 9, 12, 15, 18, 21];
const IG_DIAS = [
  ['L', 'Lunes'], ['M', 'Martes'], ['X', 'Miércoles'], ['J', 'Jueves'],
  ['V', 'Viernes'], ['S', 'Sábado'], ['D', 'Domingo'],
];

export function instagram(ctx) {
  const ig = datos.instagram;
  const hist = ig.historial ?? [];
  const prev = hist.at(-2)?.seguidores ?? ig.seguidores;
  const vis = ig.visualizaciones;
  const inter = ig.interacciones;
  const act = ig.actividad ?? {};
  const nombreDia = (k) => (IG_DIAS.find((d) => d[0] === k) || [])[1] || k;

  // Mejor momento global: la franja con más seguidores activos en la semana.
  let mejor = null;
  for (const [k] of IG_DIAS) {
    (act[k] || []).forEach((v, i) => { if (!mejor || v > mejor.v) mejor = { dia: k, h: IG_HORAS[i], v }; });
  }

  // Barras "De dónde vino" (seguidores vs no) y "Por tipo de contenido".
  const split = (pctSeg) => el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, [
    barra('Seguidores', pctSeg, 100, pct(pctSeg)),
    barra('No seguidores', 100 - pctSeg, 100, pct(100 - pctSeg)),
  ]);
  const porContenido = (arr = []) => {
    const max = Math.max(...arr.map((x) => x.pct), 1);
    return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      arr.map((x) => barra(x.tipo, x.pct, max, pct(x.pct))));
  };
  const subt = (t) => el('div', { class: 'card__title', style: { marginTop: '18px', marginBottom: '2px' } }, t);

  // ── Actividad de seguidores con selector de día ────────────────────
  let diaSel = act[['D', 'L', 'M', 'X', 'J', 'V', 'S'][new Date().getDay()]] ? ['D', 'L', 'M', 'X', 'J', 'V', 'S'][new Date().getDay()] : (mejor?.dia || 'L');
  const cajaAct = el('div');
  function pintarAct() {
    const arr = act[diaSel] || [];
    const max = Math.max(...arr, 1);
    const pico = arr.indexOf(max);
    cajaAct.replaceChildren(
      el('div', { class: 'meses' }, IG_DIAS.map(([k, nom]) =>
        el('button', {
          class: `mes-btn${k === diaSel ? ' is-active' : ''}`, type: 'button', title: nom,
          onclick: () => { diaSel = k; pintarAct(); },
        }, k))),
      arr.length
        ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px' } },
            arr.map((v, i) => barra(`${IG_HORAS[i]} h`, v, max, i === pico ? `${num(v)} · pico` : num(v))))
        : listaVacia('Sin datos de actividad para este día.'),
      arr.length
        ? el('div', { class: 'list__meta', style: { marginTop: '12px' } },
            `Mejor franja del ${nombreDia(diaSel).toLowerCase()}: ${IG_HORAS[pico]}:00 h · ${num(max)} seguidores activos`)
        : null,
    );
  }
  pintarAct();

  // ── Actualizar cifras del perfil + registrar snapshot ──────────────
  const perfil = el('form', { class: 'card__body', onsubmit: (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    Object.assign(ig, {
      usuario: d.usuario.trim().replace(/^@/, '') || ig.usuario,
      seguidores: Number(d.seguidores) || 0,
      siguiendo: Number(d.siguiendo) || 0,
      publicaciones: Number(d.publicaciones) || 0,
      visitasPerfil: Number(d.visitas) || 0,
    });
    // Una medición por día: si ya registré hoy, la reemplazo.
    const hoy = hoyISO();
    ig.historial ??= [];
    const i = ig.historial.findIndex((h) => h.fecha === hoy);
    const punto = { fecha: hoy, seguidores: ig.seguidores };
    if (i >= 0) ig.historial[i] = punto; else ig.historial.push(punto);
    guardar();
    toast('Cifras actualizadas.');
    ctx.recargar();
  } }, [
    el('div', { class: 'form-grid' }, [
      campo('ig-usuario', 'usuario', 'Usuario', ig.usuario, 'text'),
      campo('ig-seguidores', 'seguidores', 'Seguidores', ig.seguidores, 'number'),
      campo('ig-siguiendo', 'siguiendo', 'Siguiendo', ig.siguiendo, 'number'),
      campo('ig-publicaciones', 'publicaciones', 'Publicaciones', ig.publicaciones, 'number'),
      campo('ig-visitas', 'visitas', 'Visitas al perfil', ig.visitasPerfil ?? 0, 'number'),
    ]),
    el('div', {}, [el('button', { class: 'btn btn--primary', type: 'submit' }, [icon('i-check'), 'Guardar y registrar hoy'])]),
  ]);

  return [
    encabezado('i-instagram', `Instagram — @${ig.usuario}`,
      [ig.nombre, ig.bio].filter(Boolean).join(' · ') || 'Seguimiento de tu cuenta.'),

    el('div', { class: 'grid' }, [
      card('Seguidores', [metrica(num(ig.seguidores),
        hist.length > 1 ? `${ig.seguidores >= prev ? '+' : '−'}${num(Math.abs(ig.seguidores - prev))} desde la medición anterior` : 'Medición actual',
        hist.length > 1 ? delta(variacion(ig.seguidores, prev)) : null)]),
      card('Siguiendo', [metrica(num(ig.siguiendo),
        ig.siguiendo ? `Ratio ${(ig.seguidores / ig.siguiendo).toFixed(2).replace('.', ',')} seg./sig.` : 'Cuentas que sigues')]),
      card('Publicaciones', [metrica(num(ig.publicaciones), 'En tu perfil')]),
      card('Visitas al perfil', [metrica(num(ig.visitasPerfil ?? 0), ig.periodo || 'Actividad del perfil')]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      vis ? card('Visualizaciones', [
        metrica(num(vis.total), `${num(vis.cuentasAlcanzadas)} cuentas alcanzadas${ig.periodo ? ` · ${ig.periodo}` : ''}`),
        subt('De dónde vinieron'), split(vis.pctSeguidores),
        subt('Por tipo de contenido'), porContenido(vis.porContenido),
      ]) : null,
      inter ? card('Interacciones', [
        metrica(num(inter.total), `${num(inter.cuentas)} cuentas interactuaron${ig.periodo ? ` · ${ig.periodo}` : ''}`),
        subt('De dónde vinieron'), split(inter.pctSeguidores),
        subt('Por tipo de contenido'), porContenido(inter.porContenido),
      ]) : null,
    ]),

    Object.keys(act).length ? card('Cuándo están activos tus seguidores', [
      mejor ? el('div', { style: { marginBottom: '6px' } }, [
        metrica(`${nombreDia(mejor.dia)} · ${mejor.h}:00 h`, 'El momento con más seguidores activos de la semana'),
      ]) : null,
      cajaAct,
    ]) : null,

    hist.length > 1 ? card('Crecimiento de seguidores', [
      grafico(hist.map((h) => ({
        label: fecha(h.fecha, { month: 'short', day: 'numeric' }).replace('.', ''),
        a: h.seguidores,
      })), { formato: num, escalaAjustada: true }),
      el('div', { class: 'list__meta', style: { marginTop: '10px' } },
        `De ${num(hist[0].seguidores)} a ${num(hist.at(-1).seguidores)} · ${hist.length} mediciones`),
    ]) : null,

    aviso([el('div', {}, [
      el('strong', {}, 'De dónde salen estos datos: '),
      'de tu Panel profesional de Instagram (Perfil → Panel profesional). Visualizaciones, interacciones y horarios los actualizo yo cuando me pasas las capturas; el conteo de seguidores lo puedes ajustar abajo.',
    ])]),

    card('Actualizar cifras', [perfil]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Producción musical
   ══════════════════════════════════════════════════════════════════ */

export function musica(ctx) {
  const m = datos.musica;
  const horas = m.horasSemana.reduce((s, d) => s + d.h, 0);
  const activos = m.proyectos.filter((p) => p.avance < 100);
  const tonoEtapa = { 'Masterizado': 'tag--ok', 'Mezcla': 'tag--info', 'Grabación': 'tag--warn', 'Composición': '' };

  return [
    encabezado('i-musica', 'Producción musical', 'Proyectos en curso, horas de estudio e ideas sueltas.'),

    el('div', { class: 'grid' }, [
      card('Horas esta semana', [metrica(`${horas.toString().replace('.', ',')} h`, `Meta: ${m.metaHoras} h`,
        delta(variacion(horas, m.metaHoras)))]),
      card('Proyectos activos', [metrica(activos.length, `${m.proyectos.length} en total`)]),
      card('Tracks en curso', [metrica(activos.reduce((s, p) => s + p.tracks, 0), 'Entre todos los proyectos')]),
      card('Avance promedio', [metrica(pct(activos.reduce((s, p) => s + p.avance, 0) / (activos.length || 1), 0), 'De los proyectos activos')]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Horas de estudio por día', [
        grafico(m.horasSemana.map((d) => ({ label: d.d, a: d.h })), { formato: (h) => `${h} h` }),
        barra('Meta semanal', horas, m.metaHoras, `${horas} / ${m.metaHoras} h`),
      ]),
      card('Proyectos', [
        m.proyectos.length
          ? el('div', { class: 'list' }, m.proyectos.map((p) => el('div', { class: 'list__item' }, [
              el('div', { class: 'list__main' }, [
                el('div', { class: 'list__title' }, p.nombre),
                progresoEditable(`${p.tracks} ${p.tracks === 1 ? 'track' : 'tracks'}`, p, 'avance',
                  { alSoltar: guardarSuave }),
              ]),
              el('select', {
                class: 'input',
                style: { width: 'auto', flex: 'none' },
                'aria-label': `Etapa de ${p.nombre}`,
                onchange: (ev) => { p.etapa = ev.target.value; guardar(); toast('Etapa actualizada.'); ctx.recargar(); },
              }, ['Composición', 'Grabación', 'Mezcla', 'Masterizado'].map((o) =>
                el('option', { value: o, selected: o === p.etapa }, o))),
              borrar(m, 'proyectos', p.id, ctx, 'proyecto'),
            ])))
          : listaVacia('Sin proyectos.'),
        el('details', { style: { marginTop: '8px' } }, [
          el('summary', { style: { cursor: 'pointer', fontSize: '13px', color: 'var(--text-3)', padding: '4px 0' } },
            'Agregar proyecto'),
          formSimple(ctx, [
            { name: 'nombre', label: 'Proyecto', placeholder: 'EP — "Sur"', required: true },
            { name: 'etapa', label: 'Etapa', tipo: 'select', opciones: ['Composición', 'Grabación', 'Mezcla', 'Masterizado'], value: 'Composición' },
            { name: 'tracks', label: 'Tracks', type: 'number', value: 1 },
            { name: 'avance', label: 'Avance (%)', type: 'number', value: 0 },
          ], (d) => {
            m.proyectos.push({
              id: uid(), nombre: d.nombre, etapa: d.etapa,
              tracks: Number(d.tracks) || 1,
              avance: Math.min(Number(d.avance) || 0, 100),
            });
          }),
        ]),
      ]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Ideas', [
        m.ideas.length
          ? el('div', { class: 'list' }, m.ideas.map((i) => el('div', { class: 'list__item' }, [
              el('span', { class: 'dot' }),
              el('div', { class: 'list__main' }, [el('div', { class: 'list__title' }, i.texto)]),
              botonIcono('i-basura', 'Eliminar idea', () => {
                m.ideas = m.ideas.filter((x) => x.id !== i.id);
                guardar(); ctx.recargar();
              }),
            ])))
          : listaVacia('Sin ideas anotadas.'),
      ]),
      card('Anotar idea', [
        formSimple(ctx, [
          { name: 'texto', label: 'Idea', tipo: 'textarea', placeholder: 'Loop de guitarra en 6/8…', required: true },
        ], (d) => { m.ideas.push({ id: uid(), texto: d.texto }); }, 'Anotar'),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   To Do (área "trabajo")
   ══════════════════════════════════════════════════════════════════ */

const DESTINATARIOS = ['Gabriel', 'Radio Crea', 'Iglesia', 'Colegio Bosquemar', 'Colegio Puerto Montt', 'Panadería', 'Personal'];
const TONO_PRIO = { alta: 'tag--warn', media: 'tag--info', baja: '' };
const MESES_CAL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
// Estado local del área (persiste entre re-render dentro de la sesión).
let calRef = null;       // { anio, mes(0-11) } del mes visible en el calendario
let editandoId = null;   // id de la tarea que se está editando en línea

export function trabajo(ctx) {
  const t = datos.trabajo;
  const pend = t.tareas.filter((x) => !x.hecha);
  const hechas = t.tareas.filter((x) => x.hecha);
  const vencidas = pend.filter((x) => x.vence && x.vence < hoyISO());
  const horas = t.foco.reduce((s, d) => s + d.h, 0);

  // Editor en línea de una tarea (aparece en lugar de la fila normal).
  const filaEditor = (x) => {
    const inTexto = el('input', { class: 'input', value: x.texto, 'aria-label': 'Tarea', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
    const inPara = el('select', { class: 'input', 'aria-label': 'Para' },
      DESTINATARIOS.map((o) => el('option', { value: o, selected: o === x.para }, o)));
    const inPrio = el('select', { class: 'input', 'aria-label': 'Prioridad' },
      ['alta', 'media', 'baja'].map((o) => el('option', { value: o, selected: o === x.prio }, o)));
    const inVence = el('input', { class: 'input', type: 'date', value: x.vence || '', 'aria-label': 'Vence' });
    const inHora = el('input', { class: 'input', type: 'time', value: x.hora || '', 'aria-label': 'Hora' });
    const chkSin = el('input', { type: 'checkbox', checked: !x.vence });
    const aplicarSin = () => {
      inVence.disabled = chkSin.checked;
      inHora.disabled = chkSin.checked;
      inVence.style.opacity = chkSin.checked ? '.45' : '';
      inHora.style.opacity = chkSin.checked ? '.45' : '';
    };
    chkSin.addEventListener('change', aplicarSin);
    aplicarSin();
    const guardarEdit = () => {
      const txt = inTexto.value.trim();
      if (!txt) { inTexto.focus(); return; }
      const sinFecha = chkSin.checked;
      Object.assign(x, {
        texto: txt, para: inPara.value, prio: inPrio.value,
        vence: sinFecha ? '' : inVence.value, hora: sinFecha ? '' : (inHora.value || ''),
      });
      editandoId = null; guardar(); toast('Tarea actualizada.'); ctx.recargar();
    };
    const cancelar = () => { editandoId = null; ctx.recargar(); };
    inTexto.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') guardarEdit();
      else if (e.key === 'Escape') cancelar();
    });
    requestAnimationFrame(() => { inTexto.focus(); inTexto.select(); });
    return el('div', { class: 'list__item tarea-editor' }, [
      el('div', { class: 'tarea-editor__campos' }, [inTexto, inPara, inPrio, inVence, inHora]),
      el('label', { class: 'tarea-editor__sin' }, [chkSin, el('span', {}, 'Sin fecha (tarea indefinida)')]),
      el('div', { class: 'tarea-editor__acc' }, [
        el('button', { class: 'btn btn--primary btn--sm', onclick: guardarEdit }, [icon('i-check'), 'Guardar']),
        el('button', { class: 'btn btn--ghost btn--sm', title: 'Cancelar', 'aria-label': 'Cancelar', onclick: cancelar }, [icon('i-cerrar')]),
      ]),
    ]);
  };

  const fila = (x) => {
    if (x.id === editandoId) return filaEditor(x);
    return el('div', { class: 'list__item' }, [
      el('button', {
        class: 'icon-btn',
        style: {
          width: '24px', height: '24px', borderRadius: '7px', flex: 'none',
          border: `1.5px solid ${x.hecha ? 'var(--c-trabajo)' : 'var(--border-strong)'}`,
          background: x.hecha ? 'var(--c-trabajo)' : 'transparent',
          color: x.hecha ? '#fff' : 'transparent',
        },
        'aria-label': x.hecha ? `Marcar como pendiente: ${x.texto}` : `Marcar como hecha: ${x.texto}`,
        onclick: () => { x.hecha = !x.hecha; guardar(); ctx.recargar(); },
      }, [icon('i-check', 'icon')]),
      el('div', { class: 'list__main' }, [
        el('div', {
          class: 'list__title',
          style: x.hecha ? { textDecoration: 'line-through', color: 'var(--text-3)' } : {},
        }, x.texto),
        el('div', { class: 'list__meta' }, x.vence
          ? `Vence ${relativo(x.vence)} · ${fecha(x.vence)}${x.hora ? ` · ${x.hora}` : ''}`
          : 'Sin fecha definida'),
      ]),
      !x.hecha && x.vence && x.vence < hoyISO() ? el('span', { class: 'delta delta--down' }, 'Atrasada') : null,
      x.para ? el('span', { class: 'tag' }, x.para) : null,
      el('span', { class: `tag ${TONO_PRIO[x.prio]}` }, x.prio),
      botonIcono('i-editar', 'Editar tarea', () => { editandoId = x.id; ctx.recargar(); }),
      botonIcono('i-basura', 'Eliminar tarea', () => {
        t.tareas = t.tareas.filter((y) => y.id !== x.id);
        if (editandoId === x.id) editandoId = null;
        guardar(); ctx.recargar();
      }),
    ]);
  };

  // Calendario mensual: navega por mes y muestra las tareas en su día de vencimiento.
  const calendario = () => {
    const hoy = new Date();
    if (!calRef) calRef = { anio: hoy.getFullYear(), mes: hoy.getMonth() };
    const cont = el('div', { class: 'cal' });
    const WD = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const paso = (delta) => {
      let m = calRef.mes + delta, a = calRef.anio;
      if (m < 0) { m = 11; a -= 1; } else if (m > 11) { m = 0; a += 1; }
      return { anio: a, mes: m };
    };
    const pintar = () => {
      const { anio, mes } = calRef;
      const offset = (new Date(anio, mes, 1).getDay() + 6) % 7; // 0 = lunes
      const dias = new Date(anio, mes + 1, 0).getDate();
      const hoyStr = hoyISO();
      const porDia = {};
      for (const x of t.tareas) {
        if (!x.vence) continue; // las tareas sin fecha no van al calendario
        const p = x.vence.split('-').map(Number);
        if (p[0] === anio && p[1] === mes + 1) (porDia[p[2]] ??= []).push(x);
      }
      cont.replaceChildren(
        el('div', { class: 'cal__bar' }, [
          el('div', { class: 'cal__mes' }, `${MESES_CAL[mes]} ${anio}`),
          el('div', { class: 'cal__nav' }, [
            el('button', { class: 'btn btn--ghost btn--sm', title: 'Mes anterior', 'aria-label': 'Mes anterior', onclick: () => { calRef = paso(-1); pintar(); } }, '‹'),
            el('button', { class: 'btn btn--ghost btn--sm', onclick: () => { calRef = { anio: hoy.getFullYear(), mes: hoy.getMonth() }; pintar(); } }, 'Hoy'),
            el('button', { class: 'btn btn--ghost btn--sm', title: 'Mes siguiente', 'aria-label': 'Mes siguiente', onclick: () => { calRef = paso(1); pintar(); } }, '›'),
          ]),
        ]),
        el('div', { class: 'cal__grid' }, [
          ...WD.map((d) => el('div', { class: 'cal__wd' }, d)),
          ...Array.from({ length: offset }, () => el('div', { class: 'cal__cell cal__cell--out' })),
          ...Array.from({ length: dias }, (_, i) => {
            const d = i + 1;
            const iso = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const evs = (porDia[d] || []).slice().sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
            return el('div', { class: `cal__cell${iso === hoyStr ? ' is-today' : ''}` }, [
              el('span', { class: 'cal__dn' }, String(d)),
              ...evs.slice(0, 3).map((x) => el('button', {
                class: `cal__ev cal__ev--${x.prio}${x.hecha ? ' is-done' : ''}`,
                title: `${x.hora ? `${x.hora} · ` : ''}${x.texto}${x.para ? ` · ${x.para}` : ''}`,
                onclick: () => { editandoId = x.id; ctx.recargar(); },
              }, [
                x.hora ? el('span', { class: 'cal__ev-h' }, x.hora) : null,
                x.texto,
              ])),
              evs.length > 3 ? el('span', { class: 'cal__more' }, `+${evs.length - 3}`) : null,
            ]);
          }),
        ]),
      );
    };
    pintar();
    return cont;
  };

  const miniStat = (valor, etiqueta, sub) => el('div', { class: 'todo-stat' }, [
    el('div', { class: 'todo-stat__v' }, String(valor)),
    el('div', { class: 'todo-stat__l' }, etiqueta),
    sub ? el('div', { class: 'todo-stat__s' }, sub) : null,
  ]);

  // Orden: por fecha+hora; las tareas sin fecha ('~' ordena después) van al final.
  const ordenar = (a, b) => ((a.vence || '~') + (a.hora || '')).localeCompare((b.vence || '~') + (b.hora || ''));

  return [
    encabezado('i-trabajo', 'To Do', 'Tareas, prioridades y calendario del mes.'),

    // Lo primero que se ve: tareas a la izquierda, calendario al lado.
    el('div', { class: 'todo-main' }, [
      card('Tareas', [
        pend.length ? el('div', { class: 'list' }, pend.slice().sort(ordenar).map(fila))
          : listaVacia('Sin pendientes. Buen trabajo.'),
        hechas.length
          ? el('details', { open: hechas.some((h) => h.id === editandoId), style: { marginTop: '12px' } }, [
              el('summary', {
                style: { cursor: 'pointer', fontSize: '13px', color: 'var(--text-3)', padding: '6px 0' },
              }, `Completadas (${hechas.length})`),
              el('div', { class: 'list' }, hechas.map(fila)),
            ])
          : null,
      ]),
      card('Calendario', [calendario()]),
    ]),

    el('div', { class: 'grid' }, [
      card('Resumen del mes', [
        el('div', { class: 'todo-stats' }, [
          miniStat(pend.length, 'Pendientes', `${pend.filter((x) => x.prio === 'alta').length} de prioridad alta`),
          miniStat(vencidas.length, 'Atrasadas', vencidas.length ? 'Requieren atención' : 'Todo al día'),
          miniStat(hechas.length, 'Completadas', `${t.tareas.length ? Math.round((hechas.length / t.tareas.length) * 100) : 0} % del total`),
          miniStat(`${horas.toString().replace('.', ',')} h`, 'Horas de foco', 'Esta semana'),
        ]),
      ]),
      card('Nueva tarea', [
        formSimple(ctx, [
          { name: 'texto', label: 'Tarea', placeholder: 'Enviar la factura del mes', required: true },
          { name: 'para', label: 'Para', tipo: 'select', opciones: DESTINATARIOS, value: 'Personal' },
          { name: 'prio', label: 'Prioridad', tipo: 'select', opciones: ['alta', 'media', 'baja'], value: 'media' },
          { name: 'vence', label: 'Vence', type: 'date', value: hoyISO() },
          { name: 'hora', label: 'Hora (opcional)', type: 'time' },
          { name: 'sinFecha', label: 'Sin fecha (tarea indefinida)', tipo: 'check', deshabilita: ['vence', 'hora'] },
        ], (d) => {
          t.tareas.push({ id: uid(), texto: d.texto, para: d.para, prio: d.prio, vence: d.vence || '', hora: d.hora || '', hecha: false });
        }),
      ]),
      card('Horas de foco por día', [
        grafico(t.foco.map((d) => ({ label: d.d, a: d.h })), { formato: (h) => `${h} h`, alto: 120 }),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Inventario
   ══════════════════════════════════════════════════════════════════ */

const INV_CATS = ['Personal', 'Audio Visual', 'Estudio'];
const INV_COLOR = { Personal: '#0d9488', 'Audio Visual': '#8b5cf6', Estudio: '#f59e0b' };
const INV_ESTADOS = ['Nuevo', 'Bueno', 'Usado', 'A reparar'];
const INV_UBICACIONES = ['Estudio Casa', 'Estudio Puerto Montt', 'Casa de Gabriel', 'Container Gabriel'];
const TONO_ESTADO = { Nuevo: 'tag--ok', Bueno: 'tag--info', Usado: '', 'A reparar': 'tag--warn' };
// Normaliza para buscar sin distinguir mayúsculas ni acentos (micro = micró…).
const sinAcentos = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// Estado local que sobrevive a los re-render de la sección.
let invFiltro = 'Todas';
let invEditId = null;

export function inventario(ctx) {
  const inv = datos.inventario;
  const items = inv.items;
  let query = '';

  const lista = el('div', { class: 'inv-list' });
  const conteo = el('div', { class: 'inv-count' });
  const chips = el('div', { class: 'inv-chips' });
  const search = el('input', { class: 'input inv-search', placeholder: 'Buscar por nombre, descripción o nota…', 'aria-label': 'Buscar artículo', autocomplete: 'off', spellcheck: false });

  const filtra = () => items.filter((it) =>
    (invFiltro === 'Todas' || it.categoria === invFiltro)
    && (!query || sinAcentos(it.nombre).includes(query) || sinAcentos(it.descripcion || '').includes(query) || sinAcentos(it.nota || '').includes(query) || sinAcentos(it.ubicacion || '').includes(query)));

  // Editor en línea de un artículo.
  const filaEditor = (it) => {
    const inNombre = el('input', { class: 'input', value: it.nombre, 'aria-label': 'Artículo', autocomplete: 'off', spellcheck: false });
    const inCat = el('select', { class: 'input', 'aria-label': 'Categoría' }, INV_CATS.map((o) => el('option', { value: o, selected: o === it.categoria }, o)));
    const inCant = el('input', { class: 'input', type: 'number', min: '1', value: it.cantidad, 'aria-label': 'Cantidad' });
    const inEstado = el('select', { class: 'input', 'aria-label': 'Estado' }, INV_ESTADOS.map((o) => el('option', { value: o, selected: o === it.estado }, o)));
    const inUbic = el('select', { class: 'input', 'aria-label': 'Ubicación' }, INV_UBICACIONES.map((o) => el('option', { value: o, selected: o === it.ubicacion }, o)));
    const inNota = el('input', { class: 'input', value: it.nota || '', placeholder: 'Nota', 'aria-label': 'Nota', autocomplete: 'off', spellcheck: false });
    const inDesc = el('textarea', { class: 'input inv-editor__desc', value: it.descripcion || '', placeholder: 'Descripción', 'aria-label': 'Descripción', rows: 2, autocomplete: 'off' });
    const guardarEd = () => {
      const n = inNombre.value.trim();
      if (!n) { inNombre.focus(); return; }
      Object.assign(it, { nombre: n, categoria: inCat.value, cantidad: Math.max(1, Number(inCant.value) || 1), estado: inEstado.value, ubicacion: inUbic.value, descripcion: inDesc.value.trim(), nota: inNota.value.trim() });
      invEditId = null; guardar(); toast('Artículo actualizado.'); ctx.recargar();
    };
    const cancelar = () => { invEditId = null; ctx.recargar(); };
    inNombre.addEventListener('keydown', (e) => { if (e.key === 'Enter') guardarEd(); else if (e.key === 'Escape') cancelar(); });
    requestAnimationFrame(() => { inNombre.focus(); inNombre.select(); });
    return el('div', { class: 'inv-item inv-editor' }, [
      el('div', { class: 'inv-editor__campos' }, [inNombre, inCat, inCant, inEstado, inUbic]),
      inNota,
      inDesc,
      el('div', { class: 'inv-editor__acc' }, [
        el('button', { class: 'btn btn--primary btn--sm', onclick: guardarEd }, [icon('i-check'), 'Guardar']),
        el('button', { class: 'btn btn--ghost btn--sm', title: 'Cancelar', 'aria-label': 'Cancelar', onclick: cancelar }, [icon('i-cerrar')]),
      ]),
    ]);
  };

  const fila = (it) => {
    if (it.id === invEditId) return filaEditor(it);
    const color = INV_COLOR[it.categoria] || 'var(--text-3)';
    return el('div', { class: 'inv-item' }, [
      el('span', { class: 'inv-dot', style: { background: color } }),
      el('div', { class: 'inv-main' }, [
        el('div', { class: 'inv-name' }, it.nombre),
        it.descripcion ? el('div', { class: 'inv-desc' }, it.descripcion) : null,
        el('div', { class: 'inv-meta' }, [
          el('span', { class: 'inv-cat', style: { color } }, it.categoria),
          el('span', { class: `inv-ubic${it.ubicacion ? '' : ' inv-ubic--vacia'}` }, it.ubicacion || 'Sin ubicación'),
          it.nota ? el('span', {}, `· ${it.nota}`) : null,
        ]),
      ]),
      Number(it.cantidad) > 1 ? el('span', { class: 'inv-qty' }, `×${it.cantidad}`) : null,
      it.estado ? el('span', { class: `tag ${TONO_ESTADO[it.estado] || ''}` }, it.estado) : null,
      botonIcono('i-editar', 'Editar artículo', () => { invEditId = it.id; ctx.recargar(); }),
      botonIcono('i-basura', 'Eliminar artículo', () => {
        inv.items = inv.items.filter((y) => y.id !== it.id);
        if (invEditId === it.id) invEditId = null;
        guardar(); ctx.recargar();
      }),
    ]);
  };

  const pintarChips = () => {
    const chip = (nombre, n) => {
      const activo = invFiltro === nombre;
      const c = nombre === 'Todas' ? 'var(--accent)' : INV_COLOR[nombre];
      return el('button', {
        class: `inv-chip${activo ? ' is-active' : ''}`,
        style: activo ? { background: c, borderColor: 'transparent', color: '#fff' } : {},
        onclick: () => { invFiltro = nombre; pintarChips(); pintarLista(); },
      }, [el('span', {}, nombre), el('span', { class: 'inv-chip__n' }, String(n))]);
    };
    chips.replaceChildren(
      chip('Todas', items.length),
      ...INV_CATS.map((c) => chip(c, items.filter((it) => it.categoria === c).length)),
    );
  };

  const pintarLista = () => {
    const f = filtra().slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
    conteo.textContent = `${f.length} ${f.length === 1 ? 'artículo' : 'artículos'}${invFiltro !== 'Todas' ? ` · ${invFiltro}` : ''}`;
    lista.replaceChildren(...(f.length ? f.map(fila)
      : [listaVacia(query || invFiltro !== 'Todas' ? 'No hay artículos que coincidan.' : 'Todavía no hay artículos. Agregá uno al lado.')]));
  };
  search.addEventListener('input', (e) => { query = sinAcentos(e.target.value.trim()); pintarLista(); });

  pintarChips();
  pintarLista();

  const totalUnidades = items.reduce((s, it) => s + (Number(it.cantidad) || 1), 0);

  return [
    encabezado('i-inventario', 'Inventario', 'Todo tu equipo y cosas, organizados y buscables por categoría.'),

    el('div', { class: 'grid' }, [
      card('Artículos', [metrica(items.length, 'registrados')]),
      card('Unidades totales', [metrica(totalUnidades, 'sumando cantidades')]),
    ]),

    el('div', { class: 'grid grid--wide' }, [
      card('Lista', [chips, search, conteo, lista]),
      card('Nuevo artículo', [
        formSimple(ctx, [
          { name: 'nombre', label: 'Artículo', placeholder: 'Cámara Sony A7 III', required: true },
          { name: 'categoria', label: 'Categoría', tipo: 'select', opciones: INV_CATS, value: 'Personal' },
          { name: 'cantidad', label: 'Cantidad', type: 'number', value: 1 },
          { name: 'estado', label: 'Estado', tipo: 'select', opciones: INV_ESTADOS, value: 'Bueno' },
          { name: 'ubicacion', label: 'Ubicación', tipo: 'select', opciones: INV_UBICACIONES, value: 'Estudio Casa' },
          { name: 'descripcion', label: 'Descripción (opcional)', tipo: 'textarea', placeholder: 'Qué es, características, para qué lo usás…' },
          { name: 'nota', label: 'Nota (opcional)', placeholder: 'N° de serie, accesorios…' },
        ], (d) => {
          inv.items.push({ id: uid(), nombre: d.nombre, categoria: d.categoria, cantidad: Math.max(1, Number(d.cantidad) || 1), estado: d.estado, ubicacion: d.ubicacion, descripcion: d.descripcion || '', nota: d.nota || '' });
        }),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Proyectos
   ══════════════════════════════════════════════════════════════════ */

const PROY_TIPOS = ['Instagram', 'YouTube', 'TikTok', 'Podcast', 'Web', 'Otro'];
const PROY_COLOR = { Instagram: '#ec4899', YouTube: '#ef4444', TikTok: '#0ea5e9', Podcast: '#8b5cf6', Web: '#0d9488', Otro: '#64748b' };
const PROY_ESTADOS = ['Idea', 'En progreso', 'Activo', 'Pausado'];
const TONO_PROY = { Idea: 'tag--info', 'En progreso': 'tag--warn', Activo: 'tag--ok', Pausado: '' };
export const PROY_COLOR_MAP = PROY_COLOR;

/** Página propia de un proyecto (una entrada de menú por proyecto). */
export function proyectoDetalle(ctx, id) {
  const it = (datos.proyectos?.items || []).find((x) => x.id === id);
  if (!it) {
    return [
      encabezado('i-proyectos', 'Proyecto', 'No encontrado'),
      card('', [el('p', { style: { color: 'var(--text-2)' } }, 'Este proyecto ya no existe.')]),
    ];
  }
  const color = PROY_COLOR[it.tipo] || 'var(--c-proyectos)';

  const inNombre = el('input', { class: 'input', value: it.nombre, 'aria-label': 'Nombre', autocomplete: 'off', spellcheck: false });
  const inTipo = el('select', { class: 'input', 'aria-label': 'Plataforma' }, PROY_TIPOS.map((o) => el('option', { value: o, selected: o === it.tipo }, o)));
  const inEstado = el('select', { class: 'input', 'aria-label': 'Estado' }, PROY_ESTADOS.map((o) => el('option', { value: o, selected: o === it.estado }, o)));
  const inDesc = el('textarea', { class: 'input', value: it.descripcion || '', placeholder: '¿De qué trata el proyecto?', 'aria-label': 'Descripción', rows: 3, autocomplete: 'off' });
  const inNota = el('input', { class: 'input', value: it.nota || '', placeholder: 'Detalles, enlaces…', 'aria-label': 'Nota', autocomplete: 'off', spellcheck: false });

  const guardarCambios = () => {
    const n = inNombre.value.trim();
    if (!n) { inNombre.focus(); return; }
    Object.assign(it, { nombre: n, tipo: inTipo.value, estado: inEstado.value, descripcion: inDesc.value.trim(), nota: inNota.value.trim() });
    guardar();
    // Recargamos para que el menú (nombre/color de la entrada) quede al día.
    location.reload();
  };
  const eliminar = () => {
    if (!confirm(`¿Eliminar el proyecto "${it.nombre}"? Esto no se puede deshacer.`)) return;
    datos.proyectos.items = datos.proyectos.items.filter((x) => x.id !== id);
    guardar();
    location.hash = '#/resumen';
    location.reload();
  };

  return [
    encabezado('i-proyectos', it.nombre, `${it.tipo} · ${it.estado}`),

    el('div', { class: 'grid grid--2' }, [
      card('Resumen', [
        el('div', { class: 'proj-top', style: { marginBottom: '10px' } }, [
          el('span', { class: 'proj-plat', style: { color } }, it.tipo),
          el('span', { class: `tag ${TONO_PROY[it.estado] || ''}` }, it.estado),
        ]),
        el('p', { class: 'proj-desc', style: { margin: '0 0 8px' } }, it.descripcion || 'Sin descripción todavía.'),
        it.nota ? el('div', { class: 'proj-nota' }, it.nota) : null,
      ]),
      card('Editar', [
        el('div', { class: 'form-grid' }, [
          el('div', { class: 'field' }, [el('label', {}, 'Nombre'), inNombre]),
          el('div', { class: 'field' }, [el('label', {}, 'Plataforma'), inTipo]),
          el('div', { class: 'field' }, [el('label', {}, 'Estado'), inEstado]),
          el('div', { class: 'field', style: { gridColumn: '1 / -1' } }, [el('label', {}, 'Descripción'), inDesc]),
          el('div', { class: 'field', style: { gridColumn: '1 / -1' } }, [el('label', {}, 'Nota'), inNota]),
        ]),
        el('div', { style: { display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' } }, [
          el('button', { class: 'btn btn--primary', onclick: guardarCambios }, [icon('i-check'), 'Guardar cambios']),
          el('button', { class: 'btn', onclick: eliminar }, [icon('i-basura'), 'Eliminar proyecto']),
        ]),
      ]),
    ]),
  ];
}

/* ══════════════════════════════════════════════════════════════════
   Ajustes
   ══════════════════════════════════════════════════════════════════ */

/** Tarjeta de respaldo automático: refleja el estado real del archivo vinculado. */
function tarjetaRespaldo(ctx) {
  const cuerpo = el('div', { class: 'card__body' });

  const pintar = () => {
    const e = R.estado;
    const hijos = [];

    if (!e.soportado) {
      hijos.push(
        el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
          'Este navegador no permite escribir en un archivo automáticamente. Funciona en Chrome y Edge; ' +
          'en Safari y Firefox usa la copia manual de más abajo.'),
        el('span', { class: 'tag' }, 'No disponible aquí'),
      );
    } else if (e.activo) {
      hijos.push(
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
          el('span', { class: 'tag tag--ok' }, [icon('i-check'), 'Guardando solo']),
          el('span', { style: { fontSize: '13px', color: 'var(--text-2)' } }, e.nombre),
        ]),
        el('p', { style: { fontSize: '13px', color: 'var(--text-3)' } },
          e.ultimo
            ? `Última escritura: ${e.ultimo.toLocaleTimeString('es-CL')}. Cada cambio se guarda en el archivo.`
            : 'Cada cambio que hagas se escribirá en el archivo.'),
        el('div', {}, [el('button', {
          class: 'btn btn--sm',
          onclick: async () => { await R.olvidarHandle(); R.desactivar(); toast('Respaldo desconectado.'); },
        }, 'Desconectar')]),
      );
    } else if (e.pendiente) {
      hijos.push(
        el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
          e.error
            ? `Se interrumpió el respaldo: ${e.error}. Vuelve a conectarlo.`
            : `Hay un archivo vinculado (${e.nombre ?? 'respaldo'}), pero el navegador necesita que confirmes el permiso.`),
        el('div', {}, [el('button', {
          class: 'btn btn--primary',
          onclick: async () => {
            if (await R.reanudar(datos)) toast('Respaldo reanudado.');
            else toast('No se otorgó el permiso.');
          },
        }, 'Reconectar respaldo')]),
      );
    } else {
      hijos.push(
        el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
          'Elige un archivo (por ejemplo dentro de tu iCloud Drive) y cada cambio se guardará ahí solo, ' +
          'además del navegador. Como iCloud sincroniza, tus datos quedan en todos tus equipos.'),
        el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
          el('button', {
            class: 'btn btn--primary',
            onclick: async () => {
              try {
                const h = await R.conectarNuevo();
                R.activar(h, datos);
                toast('Respaldo activado.');
              } catch (err) {
                if (err.name !== 'AbortError') toast('No se pudo conectar el archivo.');
              }
            },
          }, [icon('i-check'), 'Guardar en un archivo']),
          el('button', {
            class: 'btn',
            onclick: async () => {
              try {
                const h = await R.abrirExistente();
                const previo = await R.leer(h);
                if (previo && confirm('¿Cargar los datos de ese archivo? Reemplazará lo que tienes en este navegador.')) {
                  importar(previo);
                  location.reload();
                  return;
                }
                R.activar(h, datos);
                toast('Respaldo activado.');
              } catch (err) {
                if (err.name !== 'AbortError') toast('No se pudo abrir el archivo.');
              }
            },
          }, 'Usar un respaldo existente'),
        ]),
      );
    }
    cuerpo.replaceChildren(...hijos);
  };

  pintar();
  // La tarjeta se redibuja sola cuando cambia el estado del respaldo.
  const off = R.alCambiarEstado(pintar);
  ctx.alSalir?.(off);

  return card('Respaldo automático', [cuerpo]);
}

const REPO = 'munozfuentealba/panel-personal';

/** Publicar en el repositorio: leer es automático, subir es manual (y por qué). */
function tarjetaSync() {
  const correo = correoSesion();
  const estado = {
    off: ['Sin conectar', 'var(--text-3)'],
    on: ['Conectado', 'var(--c-finanzas)'],
    ok: ['Guardado en la nube', 'var(--c-finanzas)'],
    error: ['Sin conexión con el servicio', '#ef4444'],
  }[sync.estado] || ['Conectado', 'var(--c-finanzas)'];
  return card('Acceso y datos', [
    el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)', margin: '0 0 8px' } },
      correo ? `Sesión iniciada como ${correo}.` : 'Sesión iniciada.'),
    el('p', { style: { fontSize: '13px', color: 'var(--text-3)', margin: '0 0 12px' } },
      'Tus datos se guardan en tu servicio privado y solo se ven con tu correo y clave. Cada cambio se sube solo y aparece para quien entre con la clave (al recargar).'),
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 14px' } }, [
      el('span', { class: 'dot', style: { background: estado[1] } }),
      el('span', { style: { fontSize: '13px', fontWeight: '600', color: 'var(--text-2)' } }, estado[0]),
      sync.ultimo ? el('span', { style: { fontSize: '12px', color: 'var(--text-3)' } },
        `· última subida ${new Date(sync.ultimo).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}`) : null,
    ]),
    el('button', {
      class: 'btn',
      onclick: () => { if (confirm('¿Cerrar sesión en este dispositivo? Se pedirá la clave para volver a entrar.')) cerrarSesion(); },
    }, 'Cerrar sesión'),
  ]);
}

function tarjetaRepositorio() {
  const o = origen;
  const desde = {
    sync: ['tag--ok', 'Sincronizado entre dispositivos'],
    repo: ['tag--ok', 'Cargado desde el repositorio'],
    local: ['tag--info', 'Usando lo de este navegador'],
    ejemplo: ['tag--warn', 'Datos de ejemplo'],
  }[o.de] ?? ['tag', o.de];

  return card('Datos en el repositorio', [
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, [
      el('span', { class: `tag ${desde[0]}` }, desde[1]),
      o.fecha ? el('span', { style: { fontSize: '13px', color: 'var(--text-3)' } },
        `Actualizado el ${fecha(o.fecha.slice(0, 10), { day: 'numeric', month: 'long' })}`) : null,
    ]),

    el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
      o.hayRepo
        ? 'El panel lee estos datos del repositorio al abrirse. Por eso, aunque borres el historial o cambies de equipo, vuelven solos.'
        : 'Aún no has publicado datos.json en el repositorio. Cuando lo hagas, el panel lo cargará solo cada vez que lo abras.'),

    el('p', { style: { fontSize: '13px', color: 'var(--text-3)' } },
      'Para actualizarlo: descarga el archivo y súbelo al repositorio. Una página web no puede escribir en su propio ' +
      'repositorio, así que este paso es manual.'),

    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
      el('button', {
        class: 'btn btn--primary',
        onclick: () => { exportarParaRepo(); toast('datos.json descargado. Ahora súbelo al repositorio.'); },
      }, [icon('i-abajo'), 'Descargar datos.json']),
      el('a', {
        class: 'btn',
        href: `https://github.com/${REPO}/upload/main`,
        target: '_blank',
        rel: 'noopener',
        style: { textDecoration: 'none' },
      }, 'Abrir GitHub para subirlo'),
    ]),

    el('p', { style: { fontSize: '12.5px', color: 'var(--text-3)' } },
      'Al subirlo, GitHub tarda alrededor de un minuto en publicarlo. Recuerda que el repositorio es público: ' +
      'lo que contenga datos.json queda visible para cualquiera, y el historial de git lo conserva aunque después lo borres.'),
  ]);
}

export function ajustes(ctx) {
  const entrada = el('input', {
    type: 'file', accept: 'application/json,.json',
    style: { display: 'none' },
    onchange: async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        if (!confirm('¿Reemplazar los datos de este navegador con los del archivo?')) return;
        importar(obj);
        location.reload();
      } catch (err) {
        toast(err.message || 'El archivo no se pudo leer.');
      }
    },
  });

  return [
    encabezado('i-resumen', 'Ajustes', 'Dónde se guardan tus datos y cómo respaldarlos.'),

    tarjetaSync(),

    tarjetaRepositorio(),

    el('div', { class: 'grid grid--2' }, [
      tarjetaRespaldo(ctx),
      card('Copia manual', [
        el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
          'Descarga un archivo con todo lo que has ingresado, o recupera uno que hayas guardado antes.'),
        el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [
          el('button', { class: 'btn btn--primary', onclick: () => { exportar(); toast('Copia descargada.'); } }, 'Exportar'),
          el('button', { class: 'btn', onclick: () => entrada.click() }, 'Importar'),
          entrada,
        ]),
      ]),
    ]),

    el('div', { class: 'grid grid--2' }, [
      card('Restablecer', [
        el('p', { style: { fontSize: '13.5px', color: 'var(--text-2)' } },
          'Borra todo lo que ingresaste y vuelve a los datos de ejemplo. Esto no se puede deshacer.'),
        el('div', {}, [el('button', {
          class: 'btn',
          onclick: () => { if (confirm('¿Borrar todos tus datos y volver al ejemplo? Esto no se puede deshacer.')) reiniciar(); },
        }, 'Restablecer al ejemplo')]),
      ]),
    ]),

    aviso([el('div', {}, [
      el('strong', {}, 'Cómo funciona: '),
      'al abrir el panel se cargan los datos publicados en el repositorio; mientras trabajas, cada cambio se guarda ',
      'al instante en este navegador. Cuando quieras dejarlos fijos para cualquier equipo, descarga datos.json y súbelo. ',
      'Un sitio en GitHub Pages puede leer archivos, pero nunca escribir en su propio repositorio: hacerlo exigiría un ',
      'token con permiso sobre tu cuenta dentro de una página que cualquiera puede abrir.',
    ])]),
  ];
}

/* ─── Formularios genéricos ───────────────────────────────────────── */

function campo(id, name, label, value, type = 'text') {
  return el('div', { class: 'field' }, [
    el('label', { for: id }, label),
    el('input', { class: 'input', id, name, type, value, ...(type === 'number' ? { min: '0', step: '1' } : {}) }),
  ]);
}

/**
 * Formulario declarativo: recoge los campos, llama a `alGuardar(datos)`,
 * persiste y re-renderiza la sección.
 */
function formSimple(ctx, campos, alGuardar, textoBoton = 'Agregar') {
  const controles = {};
  const grid = el('div', { class: 'form-grid' }, campos.map((c) => {
    const id = `f-${c.name}-${uid()}`;
    // Checkbox (ocupa toda la fila; puede deshabilitar otros campos).
    if (c.tipo === 'check') {
      const box = el('input', { type: 'checkbox', id, name: c.name, class: 'field-check__box' });
      controles[c.name] = box;
      return el('label', { class: 'field field-check', for: id, style: { gridColumn: '1 / -1' } }, [box, el('span', {}, c.label)]);
    }
    let control;
    if (c.tipo === 'select') {
      control = el('select', { class: 'input', id, name: c.name },
        c.opciones.map((o) => el('option', { value: o, selected: o === c.value }, o)));
    } else if (c.tipo === 'textarea') {
      control = el('textarea', { class: 'input', id, name: c.name, placeholder: c.placeholder ?? '', required: !!c.required, autocomplete: 'off' });
    } else {
      control = el('input', {
        class: 'input', id, name: c.name,
        type: c.type ?? 'text',
        value: c.value ?? '',
        placeholder: c.placeholder ?? '',
        required: !!c.required,
        autocomplete: 'off', autocapitalize: 'off', spellcheck: false,
        ...(c.type === 'number' ? { min: '0', step: '1' } : {}),
      });
    }
    controles[c.name] = control;
    return el('div', { class: 'field', style: c.tipo === 'textarea' ? { gridColumn: '1 / -1' } : {} }, [
      el('label', { for: id }, c.label),
      control,
    ]);
  }));
  // Un checkbox con `deshabilita: [...]` apaga esos campos cuando está marcado.
  // (Los inputs deshabilitados no entran en FormData → quedan vacíos al guardar.)
  campos.filter((c) => c.tipo === 'check' && Array.isArray(c.deshabilita)).forEach((c) => {
    const box = controles[c.name];
    const aplicar = () => c.deshabilita.forEach((n) => {
      const t = controles[n];
      if (!t) return;
      t.disabled = box.checked;
      const campo = t.closest('.field');
      if (campo) campo.classList.toggle('is-disabled', box.checked);
    });
    box.addEventListener('change', aplicar);
    aplicar();
  });
  return el('form', { class: 'card__body', autocomplete: 'off', onsubmit: (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    for (const [k, v] of Object.entries(d)) if (typeof v === 'string') d[k] = v.trim();
    alGuardar(d);
    guardar();
    toast('Guardado.');
    ctx.recargar();
  } }, [
    grid,
    el('div', {}, [el('button', { class: 'btn btn--primary', type: 'submit' }, [icon('i-mas'), textoBoton])]),
  ]);
}
