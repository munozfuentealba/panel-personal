/**
 * Puerta de acceso del panel — correo + clave.
 *
 * La CLAVE es el token secreto del servicio (Cloudflare Worker): si el servicio
 * responde al pedirle los datos con esa clave, la clave es correcta. Así, la
 * verificación ocurre en el servidor, no en esta página pública.
 *
 * Nada de esto vive en el repositorio: la clave se escribe al entrar y queda
 * solo en el navegador de este dispositivo. Los datos reales viven únicamente
 * en el servicio protegido, nunca en el archivo público `datos.json`.
 */

import { el } from './utils.js';
import { configurarSync } from './store.js';

// La URL del servicio NO es secreta (es solo una dirección); la clave sí lo es.
const WORKER_URL = 'https://panel-sync.diego-munozfuentealba.workers.dev';
const OK_KEY = 'panel.auth.ok';
const EMAIL_KEY = 'panel.auth.email';

export function estaAutenticado() {
  try { return localStorage.getItem(OK_KEY) === '1'; } catch { return false; }
}

export function correoSesion() {
  try { return localStorage.getItem(EMAIL_KEY) || ''; } catch { return ''; }
}

/** true = clave correcta · false = clave incorrecta · null = sin conexión. */
export async function verificarClave(clave) {
  try {
    const r = await fetch(WORKER_URL, {
      headers: { Authorization: `Bearer ${clave}` },
      cache: 'no-store',
    });
    if (r.status === 401) return false;
    if (r.ok || r.status === 204) return true;
    return null; // 5xx u otro: tratamos como servicio no disponible
  } catch {
    return null; // sin conexión
  }
}

export function iniciarSesion(email, clave) {
  // Guarda la clave como token del servicio para que la sincronización funcione.
  configurarSync(WORKER_URL, clave);
  try {
    localStorage.setItem(OK_KEY, '1');
    localStorage.setItem(EMAIL_KEY, email);
  } catch { /* sin storage */ }
}

export function cerrarSesion() {
  configurarSync('', '');
  try {
    localStorage.removeItem(OK_KEY);
    localStorage.removeItem(EMAIL_KEY);
    // Borra la copia local para que, sin sesión, no quede nada visible.
    localStorage.removeItem('panel.datos.v1');
  } catch { /* sin storage */ }
  location.reload();
}

const emailValido = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/**
 * Monta la pantalla de acceso sobre todo lo demás y resuelve la promesa cuando
 * el usuario entra con una clave válida. Se llama antes de pintar el panel.
 */
export function montarLogin() {
  return new Promise((resolve) => {
    const email = el('input', {
      class: 'login__input', type: 'email', placeholder: 'tucorreo@ejemplo.com',
      autocomplete: 'username', autocapitalize: 'none', spellcheck: false, inputmode: 'email',
    });
    const clave = el('input', {
      class: 'login__input', type: 'password', placeholder: 'Clave',
      autocomplete: 'current-password',
    });
    const err = el('p', { class: 'login__err' });
    const btn = el('button', { class: 'login__btn', type: 'submit' }, 'Entrar');

    const form = el('form', { class: 'login__form' }, [
      el('div', { class: 'login__brand' }, [
        el('span', { class: 'login__mark' }),
        el('div', { class: 'login__brandtext' }, [
          el('strong', {}, 'PANEL PERSONAL'),
          el('span', {}, 'Acceso privado'),
        ]),
      ]),
      el('div', { class: 'login__field' }, [el('label', {}, 'Correo'), email]),
      el('div', { class: 'login__field' }, [el('label', {}, 'Clave'), clave]),
      err,
      btn,
      el('p', { class: 'login__nota' }, 'Solo quienes tengan el correo y la clave pueden ver esta información.'),
    ]);

    const overlay = el('div', { class: 'login' }, [form]);
    document.body.appendChild(overlay);
    document.documentElement.classList.add('con-login');
    setTimeout(() => email.focus(), 50);

    let enviando = false;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (enviando) return;
      err.textContent = '';
      const em = email.value.trim();
      const cl = clave.value;
      if (!emailValido(em)) { err.textContent = 'Escribe un correo válido.'; return; }
      if (!cl) { err.textContent = 'Escribe la clave.'; return; }

      enviando = true; btn.disabled = true; btn.textContent = 'Entrando…';
      const ok = await verificarClave(cl);
      if (ok === true) {
        iniciarSesion(em, cl);
        overlay.remove();
        document.documentElement.classList.remove('con-login');
        resolve();
      } else if (ok === false) {
        err.textContent = 'Correo o clave incorrectos.';
        enviando = false; btn.disabled = false; btn.textContent = 'Entrar';
      } else {
        err.textContent = 'No se pudo conectar con el servicio. Revisa tu internet e intenta de nuevo.';
        enviando = false; btn.disabled = false; btn.textContent = 'Entrar';
      }
    });
  });
}
