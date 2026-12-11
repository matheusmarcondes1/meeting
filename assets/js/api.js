import { SUPABASE_URL, SUPABASE_KEY, FILES_FN, BUCKET } from './config.js';

export class ApiError extends Error {
  constructor(message, { code, status } = {}) { super(message); this.code = code; this.status = status; }
}

const NET_MSG = 'Não foi possível conectar. Verifique a internet e tente de novo.';

/** Chama uma função RPC do Supabase. */
export async function rpc(fn, args = {}) {
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(args),
    });
  } catch { throw new ApiError(NET_MSG, { code: 'network' }); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* resposta não-JSON */ }
  if (!res.ok) throw new ApiError((data && data.message) || NET_MSG, { code: data && data.code, status: res.status });
  return data;
}

/** Chama a função de borda de arquivos com corpo JSON. */
export async function files(body) {
  let res;
  try {
    res = await fetch(FILES_FN, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch { throw new ApiError(NET_MSG, { code: 'network' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || NET_MSG, { status: res.status });
  return data;
}

/** Envia um momento de gratidão (foto + frase) pela função de borda, com progresso. auth = {token} | {key, person} | {session, person} */
export function uploadMoment(blob, auth, caption, onProgress) {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(auth)) if (v) fd.append(k, v);
    fd.append('kind', 'moment');
    fd.append('caption', caption);
    fd.append('file', blob, 'foto.jpg');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', FILES_FN);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(data.error || 'Não foi possível salvar a foto. Tente de novo.', { status: xhr.status }));
    };
    xhr.onerror = () => reject(new ApiError(NET_MSG, { code: 'network' }));
    xhr.send(fd);
  });
}

/** Envia um arquivo grande direto ao armazenamento usando uma URL assinada emitida para o painel. */
export function uploadSigned(path, token, file, onProgress) {
  return new Promise((resolve, reject) => {
    const url = `${SUPABASE_URL}/storage/v1/object/upload/sign/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}?token=${encodeURIComponent(token)}`;
    const fd = new FormData();
    fd.append('cacheControl', '3600');
    fd.append('', file);
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('apikey', SUPABASE_KEY);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ApiError('Falha no envio do arquivo (' + xhr.status + ').')));
    xhr.onerror = () => reject(new ApiError(NET_MSG, { code: 'network' }));
    xhr.send(fd);
  });
}
