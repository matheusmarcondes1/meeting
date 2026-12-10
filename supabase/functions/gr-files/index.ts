// Função de borda "gr-files": fotos e slides no bucket privado "gratidao".
// Toda autorização é feita aqui (token do convite, link do grupo ou sessão do painel),
// por isso a função é publicada com verify_jwt = false.
import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKET = "gratidao";
const MAX_PHOTO = 8 * 1024 * 1024;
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Método não permitido", 405);
  try {
    const type = req.headers.get("content-type") ?? "";

    // Envio de foto (multipart): token | key+person | session+person, arquivo em "file"
    if (type.startsWith("multipart/form-data")) {
      const form = await req.formData();
      const a = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
      const file = form.get("file");
      if (!(file instanceof File)) return fail("Arquivo ausente.");
      if (file.size > MAX_PHOTO) return fail("A foto é grande demais.");
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return fail("Formato de imagem não suportado.");
      const p = await person(a);
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `fotos/${p.id}/${crypto.randomUUID()}.${ext}`;
      const up = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) throw new Error(up.error.message);
      await rpc("gr_srv_photo_set", { p_person: p.id, p_path: path });
      if (p.photo_path && p.photo_path !== path) await db.storage.from(BUCKET).remove([p.photo_path]);
      return json({ path, url: await signed(path) });
    }

    const a = await req.json();
    switch (a.action) {
      // foto da própria pessoa (e do amigo, se já sorteado e visto) — convite pessoal ou link do grupo
      case "photos": {
        const p = await person(a);
        return json({ me: await signed(p.photo_path), friend: await signed(p.friend_photo_path) });
      }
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
