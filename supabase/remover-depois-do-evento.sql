-- Remove tudo o que este projeto criou no banco (prefixo gr_).
-- Rode no SQL Editor do Supabase DEPOIS do evento.
--
-- Antes de rodar:
--   1. Storage → bucket "gratidao" → selecione tudo e apague (fotos e slides). Depois apague o bucket.
--   2. Edge Functions → "gr-files" → Delete.

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'gr\_%'
  loop
    execute format('drop function if exists %s cascade', f.sig);
  end loop;
end $$;

drop table if exists
  public.gr_gratitude, public.gr_draw_log, public.gr_draw, public.gr_blocks, public.gr_admin_attempts,
  public.gr_admin_sessions, public.gr_admin, public.gr_people, public.gr_event
cascade;
