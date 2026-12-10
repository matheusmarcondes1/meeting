// Sessão do painel (guardada só neste computador).
import { rpc, files, ApiError } from './api.js';

const K = 'gr.admin.session';
export const getSession = () => localStorage.getItem(K);
export const setSession = (s) => localStorage.setItem(K, s);
export const clearSession = () => localStorage.removeItem(K);

/** Garante sessão; se não houver, manda para o login do painel. */
export function requireSession() {
  const s = getSession();
  if (!s) { location.href = `./?next=${encodeURIComponent(location.pathname.split('/').pop() + location.search)}`; throw new Error('sem sessão'); }
  return s;
}

function expired(e) {
  if (e instanceof ApiError && (e.code === '28000' || /Sessão expirada/.test(e.message))) {
    clearSession();
    location.href = './';
    return true;
  }
  return false;
}

export async function admin(fn, args = {}) {
  try { return await rpc(fn, { p_session: getSession(), ...args }); } catch (e) { expired(e); throw e; }
}

export async function adminFiles(body) {
  try { return await files({ session: getSession(), ...body }); } catch (e) { expired(e); throw e; }
}

/** URLs assinadas para fotos/arquivos. */
export async function signedUrls(paths, seconds) {
  const list = [...new Set(paths.filter(Boolean))];
  if (!list.length) return {};
  const r = await adminFiles({ action: 'admin-urls', paths: list, seconds });
  return r.urls || {};
}
