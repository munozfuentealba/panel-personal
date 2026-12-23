/**
 * Contenido "del día": frase sabia y disco recomendado.
 *
 * Son listas curadas (no datos personales): viven en el código y rotan una por
 * día, iguales para todos los que entren ese día. El índice del día cambia a la
 * medianoche (UTC); para Chile eso ocurre al caer la tarde — suficiente para un
 * "del día". Al llegar al final de una lista, vuelve a empezar.
 */

/* ─── Frases sabias (Biblia en Reina-Valera, de dominio público, + figuras
 * históricas). Cita breve + autor/versículo. ─────────────────────────────── */
export const FRASES = [
  { t: 'Lámpara es a mis pies tu palabra, y lumbrera a mi camino.', a: 'Salmo 119:105' },
  { t: 'Confía en Jehová con todo tu corazón, y no te apoyes en tu propia prudencia.', a: 'Proverbios 3:5' },
  { t: 'El principio de la sabiduría es el temor de Jehová.', a: 'Proverbios 9:10' },
  { t: 'Esforzaos y cobrad ánimo; no temáis.', a: 'Josué 1:9' },
  { t: 'Todo lo puedo en Cristo que me fortalece.', a: 'Filipenses 4:13' },
  { t: 'El amor es sufrido, es benigno; no busca lo suyo.', a: '1 Corintios 13:4-5' },
  { t: 'Mejor es adquirir sabiduría que oro preciado.', a: 'Proverbios 16:16' },
  { t: 'No nos cansemos de hacer el bien; a su tiempo segaremos, si no desmayamos.', a: 'Gálatas 6:9' },
  { t: 'Todo tiene su tiempo, y todo lo que se quiere debajo del cielo tiene su hora.', a: 'Eclesiastés 3:1' },
  { t: 'Más vale el fin del negocio que su principio; mejor es el sufrido de espíritu que el altivo.', a: 'Eclesiastés 7:8' },
  { t: 'La respuesta blanda quita la ira.', a: 'Proverbios 15:1' },
  { t: 'Encomienda a Jehová tu camino, y confía en él; y él hará.', a: 'Salmo 37:5' },

  { t: 'Sólo sé que no sé nada.', a: 'Sócrates' },
  { t: 'Conócete a ti mismo.', a: 'Inscripción del templo de Delfos' },
  { t: 'La felicidad depende de nosotros mismos.', a: 'Aristóteles' },
  { t: 'La paciencia es amarga, pero su fruto es dulce.', a: 'Aristóteles' },
  { t: 'Somos lo que hacemos repetidamente. La excelencia, entonces, no es un acto, sino un hábito.', a: 'Aristóteles' },
  { t: 'No es pobre el que tiene poco, sino el que mucho desea.', a: 'Séneca' },
  { t: 'No hay viento favorable para el que no sabe a dónde va.', a: 'Séneca' },
  { t: 'Mientras esperamos vivir, la vida pasa.', a: 'Séneca' },
  { t: 'Tienes poder sobre tu mente, no sobre los hechos externos. Date cuenta de esto y hallarás fuerza.', a: 'Marco Aurelio' },
  { t: 'La felicidad de tu vida depende de la calidad de tus pensamientos.', a: 'Marco Aurelio' },
  { t: 'La vida es realmente simple, pero insistimos en hacerla complicada.', a: 'Confucio' },
  { t: 'El hombre que mueve montañas comienza apartando piedras pequeñas.', a: 'Confucio' },
  { t: 'No importa cuán lento vayas mientras no te detengas.', a: 'Confucio' },
  { t: 'Un viaje de mil millas comienza con un solo paso.', a: 'Lao Tse' },
  { t: 'El que conoce a los demás es sabio; el que se conoce a sí mismo es iluminado.', a: 'Lao Tse' },
  { t: 'La imaginación es más importante que el conocimiento.', a: 'Albert Einstein' },
  { t: 'Hazlo todo lo más simple posible, pero no más simple.', a: 'Albert Einstein' },
  { t: 'La simplicidad es la máxima sofisticación.', a: 'Leonardo da Vinci' },
  { t: 'Vive como si fueras a morir mañana; aprende como si fueras a vivir siempre.', a: 'Mahatma Gandhi' },
  { t: 'La mayor gloria no es nunca caer, sino levantarse siempre.', a: 'Nelson Mandela' },
  { t: 'Quien tiene un porqué para vivir puede soportar casi cualquier cómo.', a: 'Friedrich Nietzsche' },
  { t: 'Cae siete veces, levántate ocho.', a: 'Proverbio japonés' },
  { t: 'El que tiene salud tiene esperanza; y el que tiene esperanza lo tiene todo.', a: 'Proverbio árabe' },
  { t: 'La calma es la cuna del poder.', a: 'Josiah Gilbert Holland' },
  { t: 'El tiempo es lo que más queremos, pero lo que peor usamos.', a: 'William Penn' },
  { t: 'Nuestra recompensa se encuentra en el esfuerzo y no en el resultado.', a: 'Mahatma Gandhi' },
];

/* ─── Discos recomendados. Abanico amplio, con año, género y por qué. ─────── */
export const DISCOS = [
  { artista: 'Miles Davis', album: 'Kind of Blue', anio: 1959, genero: 'Jazz', nota: 'El jazz modal en su forma más pura: espacioso, sereno, eterno.' },
  { artista: 'John Coltrane', album: 'A Love Supreme', anio: 1965, genero: 'Jazz', nota: 'Una oración en cuatro movimientos; intensidad espiritual.' },
  { artista: 'Bill Evans Trio', album: 'Sunday at the Village Vanguard', anio: 1961, genero: 'Jazz', nota: 'Interacción de trío irrepetible, grabada en vivo.' },
  { artista: 'Herbie Hancock', album: 'Head Hunters', anio: 1973, genero: 'Jazz-funk', nota: 'Groove y síntesis; el puente entre el jazz y el funk.' },
  { artista: 'J Dilla', album: 'Donuts', anio: 2006, genero: 'Hip-hop instrumental', nota: 'Clase maestra de sampling y swing; biblia de productores.' },
  { artista: 'Madvillain', album: 'Madvillainy', anio: 2004, genero: 'Hip-hop', nota: 'MF DOOM + Madlib: un collage lo-fi genial.' },
  { artista: 'Kendrick Lamar', album: 'To Pimp a Butterfly', anio: 2015, genero: 'Hip-hop / jazz', nota: 'Jazz, funk y poesía; ambicioso y vivo.' },
  { artista: 'A Tribe Called Quest', album: 'The Low End Theory', anio: 1991, genero: 'Hip-hop', nota: 'Jazz-rap con bajo cálido; producción atemporal.' },
  { artista: 'Aphex Twin', album: 'Selected Ambient Works 85–92', anio: 1992, genero: 'Electrónica', nota: 'Ambient techno pionero, melódico y humano.' },
  { artista: 'Boards of Canada', album: 'Music Has the Right to Children', anio: 1998, genero: 'Electrónica', nota: 'Nostalgia analógica y texturas hipnóticas.' },
  { artista: 'Daft Punk', album: 'Discovery', anio: 2001, genero: 'House / electrónica', nota: 'Filtros, samples y euforia; house francés clásico.' },
  { artista: 'Burial', album: 'Untrue', anio: 2007, genero: 'Electrónica', nota: 'Voces fantasmales y vinilo crujiente; puro nocturno.' },
  { artista: 'Brian Eno', album: 'Ambient 1: Music for Airports', anio: 1978, genero: 'Ambient', nota: 'Inventó el ambient como concepto musical.' },
  { artista: 'Marvin Gaye', album: "What's Going On", anio: 1971, genero: 'Soul', nota: 'Soul con conciencia social y arreglos sublimes.' },
  { artista: "D'Angelo", album: 'Voodoo', anio: 2000, genero: 'Neo-soul', nota: "Groove 'detrás del tiempo'; producción orgánica." },
  { artista: 'Stevie Wonder', album: 'Innervisions', anio: 1973, genero: 'Soul', nota: 'Composición y sintetizadores adelantados a su época.' },
  { artista: 'Erykah Badu', album: "Mama's Gun", anio: 2000, genero: 'Neo-soul', nota: 'Cálido, vivo y lleno de alma.' },
  { artista: 'Radiohead', album: 'In Rainbows', anio: 2007, genero: 'Rock alternativo', nota: 'Textura y emoción en equilibrio perfecto.' },
  { artista: 'Pink Floyd', album: 'The Dark Side of the Moon', anio: 1973, genero: 'Rock', nota: 'Producción conceptual que redefinió el álbum.' },
  { artista: 'Fleetwood Mac', album: 'Rumours', anio: 1977, genero: 'Rock / pop', nota: 'Canciones perfectas nacidas del caos.' },
  { artista: 'The Beatles', album: 'Abbey Road', anio: 1969, genero: 'Rock', nota: 'El lado B como suite; un cierre impecable.' },
  { artista: 'Talking Heads', album: 'Remain in Light', anio: 1980, genero: 'Art-rock', nota: 'Ritmos afro y capas; producción de Brian Eno.' },
  { artista: 'Los Jaivas', album: 'Alturas de Macchu Picchu', anio: 1981, genero: 'Rock andino', nota: 'Fusión andina monumental; orgullo latinoamericano.' },
  { artista: 'Víctor Jara', album: 'Canto Libre', anio: 1970, genero: 'Folk', nota: 'Canción chilena con raíz y verdad.' },
  { artista: 'Gustavo Cerati', album: 'Bocanada', anio: 1999, genero: 'Rock / electrónica', nota: 'Pop-rock con texturas; producción exquisita.' },
  { artista: 'Soda Stereo', album: 'Canción Animal', anio: 1990, genero: 'Rock', nota: 'El rock en español en una de sus cimas.' },
  { artista: 'Caetano Veloso', album: 'Transa', anio: 1972, genero: 'MPB', nota: 'Tropicália elegante: guitarras y voz.' },
  { artista: 'Café Tacvba', album: 'Re', anio: 1994, genero: 'Rock latino', nota: 'Ecléctico y audaz; un clásico mexicano.' },
  { artista: 'Mon Laferte', album: 'La Trenza', anio: 2017, genero: 'Pop / latino', nota: 'Chilena versátil; arreglos con mucho carácter.' },
  { artista: 'Nils Frahm', album: 'Spaces', anio: 2013, genero: 'Neoclásico / electrónica', nota: 'Piano y sintetizadores en vivo; íntimo.' },
  { artista: 'Ludovico Einaudi', album: 'Nightbook', anio: 2009, genero: 'Neoclásico', nota: 'Minimalismo cinematográfico.' },
  { artista: 'Steve Reich', album: 'Music for 18 Musicians', anio: 1978, genero: 'Minimalismo', nota: 'Pulso hipnótico; patrones que respiran.' },
  { artista: 'Parliament', album: 'Mothership Connection', anio: 1975, genero: 'Funk', nota: 'P-Funk cósmico; groove sin fin.' },
  { artista: 'Nick Drake', album: 'Pink Moon', anio: 1972, genero: 'Folk', nota: 'Desnudo y bellísimo: guitarra y voz.' },
  { artista: 'Sufjan Stevens', album: 'Illinois', anio: 2005, genero: 'Indie folk', nota: 'Orquestación detallada y muy melódica.' },
  { artista: 'Flying Lotus', album: 'Cosmogramma', anio: 2010, genero: 'Electrónica / beats', nota: 'Jazz cósmico y beatmaking galáctico.' },
  { artista: 'Björk', album: 'Homogenic', anio: 1997, genero: 'Electrónica / pop', nota: 'Cuerdas y beats volcánicos; visión total.' },
  { artista: 'Portishead', album: 'Dummy', anio: 1994, genero: 'Trip-hop', nota: 'Atmósfera noir; sampleo con clase.' },
];

/** Índice del día (cambia cada 24 h). */
function indiceDia() {
  return Math.floor(Date.now() / 86400000);
}

export function fraseDelDia() {
  return FRASES[indiceDia() % FRASES.length];
}

export function discoDelDia() {
  return DISCOS[indiceDia() % DISCOS.length];
}

/** Enlace de búsqueda en Apple Music (no necesita sesión). */
export function enlaceAppleMusic(disco) {
  const q = encodeURIComponent(`${disco.artista} ${disco.album}`);
  return `https://music.apple.com/search?term=${q}`;
}

/**
 * Trae la carátula y el enlace directo del álbum desde la API pública de iTunes
 * (sin login, con CORS abierto). Devuelve {artwork, url} o null si falla.
 */
export async function infoAlbumApple(disco) {
  try {
    const term = encodeURIComponent(`${disco.artista} ${disco.album}`);
    const r = await fetch(
      `https://itunes.apple.com/search?term=${term}&entity=album&limit=1`,
      { cache: 'force-cache' },
    );
    if (!r.ok) return null;
    const d = await r.json();
    const a = (d.results || [])[0];
    if (!a) return null;
    return {
      artwork: (a.artworkUrl100 || '').replace('100x100bb', '512x512bb') || null,
      url: a.collectionViewUrl || enlaceAppleMusic(disco),
    };
  } catch {
    return null;
  }
}
