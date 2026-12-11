// Função de borda "gr-files": fotos dos momentos de gratidão e slides no bucket privado "gratidao".
// Toda autorização é feita aqui (token do convite, link do grupo ou sessão do painel),
// por isso a função é publicada com verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKET = "gratidao";
const MAX_PHOTO = 8 * 1024 * 1024;
const MAX_CAPTION = 160;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (message: string, status = 400) => json({ error: message }, status);

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

type Person = { id: string; photo_path: string | null; friend_photo_path: string | null };
const person = (a: Record<string, unknown>) =>
  rpc<Person>("gr_srv_person", {
    p_token: a.token ?? null,
    p_key: a.key ?? null,
    p_person: a.person ?? null,
    p_session: a.session ?? null,
  });

async function signed(path: string | null, seconds = 3600) {
  if (!path) return null;
  const { data } = await db.storage.from(BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

async function adminOk(session: unknown) {
  if (typeof session !== "string" || !session) throw new Error("Sessão expirada. Entre novamente.");
  await rpc<boolean>("gr_srv_admin_ok", { p_session: session });
}

// Momentos de gratidão da pessoa, com links temporários para as fotos
type Moment = { id: string; photo_path: string; caption: string; position: number };
async function momentsOf(personId: string, seconds = 3600) {
  const list = await rpc<Moment[]>("gr_srv_moments", { p_person: personId });
  if (!list.length) return [];
  const { data } = await db.storage.from(BUCKET).createSignedUrls(list.map((m) => m.photo_path), seconds);
  const urls = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  return list.map((m) => ({ id: m.id, caption: m.caption, position: m.position, url: urls.get(m.photo_path) ?? null }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Método não permitido", 405);
  try {
    const type = req.headers.get("content-type") ?? "";

    // Novo momento de gratidão (multipart): token | key+person | session+person, "caption" e arquivo em "file"
    if (type.startsWith("multipart/form-data")) {
      const form = await req.formData();
      const a = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
      if (a.kind !== "moment") return fail("Esta página mudou. Recarregue a página e tente de novo.");
      const caption = String(a.caption ?? "").trim();
      if (!caption) return fail("Complete a frase antes de salvar.");
      if (caption.length > MAX_CAPTION) return fail("A frase ficou longa. Use até 160 letras.");
      const file = form.get("file");
      if (!(file instanceof File)) return fail("Escolha uma foto.");
      if (file.size > MAX_PHOTO) return fail("A foto é grande demais.");
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return fail("Formato de imagem não suportado.");
      const p = await person(a);
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `momentos/${p.id}/${crypto.randomUUID()}.${ext}`;
      const up = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) throw new Error(up.error.message);
      let m: Moment;
      try {
        m = await rpc<Moment>("gr_srv_moment_add", { p_person: p.id, p_path: path, p_caption: caption });
      } catch (e) {
        await db.storage.from(BUCKET).remove([path]);
        throw e;
      }
      return json({ moment: { id: m.id, caption: m.caption, position: m.position, url: await signed(path) } });
    }

    const a = await req.json();
    switch (a.action) {
      // momentos de gratidão da própria pessoa — convite pessoal, link do grupo ou painel
      case "moments": {
        const p = await person(a);
        return json({ moments: await momentsOf(p.id) });
      }
      case "moment-caption": {
        const p = await person(a);
        const caption = String(a.caption ?? "").trim();
        await rpc("gr_srv_moment_caption", { p_person: p.id, p_id: a.id ?? null, p_caption: caption });
        return json({ ok: true, caption });
      }
      case "moment-delete": {
        const p = await person(a);
        const r = await rpc<{ photo_path: string | null }>("gr_srv_moment_delete", { p_person: p.id, p_id: a.id ?? null });
        if (r.photo_path) await db.storage.from(BUCKET).remove([r.photo_path]);
        return json({ ok: true });
      }
      // compatibilidade com páginas antigas abertas: não há mais foto de perfil
      case "photos":
        return json({ me: null, friend: null });
      // painel: URLs assinadas para várias fotos/arquivos
      case "admin-urls": {
        await adminOk(a.session);
        const paths: string[] = (Array.isArray(a.paths) ? a.paths : []).filter((x: unknown) => typeof x === "string" && x);
        if (!paths.length) return json({ urls: {} });
        const { data, error } = await db.storage.from(BUCKET).createSignedUrls(paths, Number(a.seconds) || 6 * 3600);
        if (error) throw new Error(error.message);
        const urls: Record<string, string> = {};
        for (const d of data ?? []) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
        return json({ urls });
      }
      // painel: URL para enviar um arquivo grande direto ao armazenamento
      case "admin-upload-url": {
        await adminOk(a.session);
        const name = String(a.filename ?? "arquivo")
          .normalize("NFD").replace(/[̀-ͯ]/g, "")
          .replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80);
        const path = `slides/${crypto.randomUUID()}-${name}`;
        const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
        if (error) throw new Error(error.message);
        return json({ path, token: data.token, signedUrl: data.signedUrl });
      }
      case "admin-remove": {
        await adminOk(a.session);
        const paths: string[] = (Array.isArray(a.paths) ? a.paths : []).filter((x: unknown) => typeof x === "string" && x);
        if (paths.length) await db.storage.from(BUCKET).remove(paths);
        return json({ ok: true });
      }
      default:
        return fail("Ação desconhecida.");
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = /Sessão|Acesso negado|não encontrad|inválido/.test(msg) ? 403 : 400;
    return fail(msg, status);
  }
});
