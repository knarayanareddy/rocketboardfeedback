-- Harden access to the feedback survey tables.
--
-- Before this migration, feedback_sessions, feedback_answers and feedback_summary
-- had RLS policies `USING (true)` / `WITH CHECK (true)`. Because the publishable
-- key is public in the browser bundle, any visitor could read every respondent's
-- answers (including free text and optional contact details) and update or
-- overwrite any row.
--
-- After this migration:
--   * anon and authenticated have no direct table privileges on the three tables;
--   * the only client paths are three SECURITY DEFINER RPCs;
--   * each session gets a random secret token. Only its SHA-256 hash is stored
--     (feedback_sessions.token_hash). A caller must present the token to append
--     answers or complete its own session. The token is never readable from the
--     database by clients.
--   * service_role keeps full access for analysis and aggregate reporting.
--
-- Aggregate reads must be done with service_role (dashboard, SQL, or a future
-- SECURITY DEFINER aggregate function). The client never reads rows back.
--
-- This migration is re-runnable: policies use DROP ... IF EXISTS, the column uses
-- IF NOT EXISTS and functions use CREATE OR REPLACE.
--
-- Note on feedback_sessions profile columns (role, company_size_total,
-- company_size_eng, hiring_volume, work_mode, persona_focus): these columns are
-- reserved. The client stores chapter 1 answers in feedback_answers
-- (chapter = 1) and does not populate these columns.

alter table public.feedback_sessions add column if not exists token_hash text;

-- Remove the wide-open policies.
drop policy if exists "Anyone can insert feedback sessions" on public.feedback_sessions;
drop policy if exists "Anyone can view feedback sessions" on public.feedback_sessions;
drop policy if exists "Anyone can update feedback sessions" on public.feedback_sessions;
drop policy if exists "Anyone can insert feedback answers" on public.feedback_answers;
drop policy if exists "Anyone can view feedback answers" on public.feedback_answers;
drop policy if exists "Anyone can update feedback answers" on public.feedback_answers;
drop policy if exists "Anyone can insert feedback summary" on public.feedback_summary;
drop policy if exists "Anyone can view feedback summary" on public.feedback_summary;
drop policy if exists "Anyone can update feedback summary" on public.feedback_summary;

-- No direct table access for anonymous or signed-in clients.
revoke all on public.feedback_sessions, public.feedback_answers, public.feedback_summary
  from anon, authenticated;
grant all on public.feedback_sessions, public.feedback_answers, public.feedback_summary
  to service_role;

-- Start a new anonymous session and return its id and one-time secret token.
create or replace function public.create_feedback_session(p_mode text)
returns table (session_id uuid, session_token uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token uuid := gen_random_uuid();
  v_id uuid;
begin
  if p_mode is null or p_mode not in ('fast', 'deep') then
    raise exception 'invalid mode' using errcode = '22023';
  end if;

  insert into public.feedback_sessions (mode, completed, token_hash)
  values (p_mode, false, encode(sha256(convert_to(v_token::text, 'UTF8')), 'hex'))
  returning id into v_id;

  session_id := v_id;
  session_token := v_token;
  return next;
end;
$$;

-- Append or update one answer for an uncompleted session owned by the caller.
create or replace function public.save_feedback_answer(
  p_session_id uuid,
  p_token uuid,
  p_chapter int,
  p_question_key text,
  p_answer jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_session_id is null or p_token is null or not exists (
    select 1 from public.feedback_sessions s
    where s.id = p_session_id
      and s.completed = false
      and s.token_hash = encode(sha256(convert_to(p_token::text, 'UTF8')), 'hex')
  ) then
    raise exception 'invalid session' using errcode = '28000';
  end if;

  if p_chapter is null or p_chapter < 1 or p_chapter > 10 then
    raise exception 'invalid chapter' using errcode = '22023';
  end if;

  if p_question_key is null or p_question_key !~ '^[a-z][a-z0-9_]{0,63}$' then
    raise exception 'invalid question key' using errcode = '22023';
  end if;

  if pg_column_size(coalesce(p_answer, '{}'::jsonb)) > 32768 then
    raise exception 'answer too large' using errcode = '22001';
  end if;

  insert into public.feedback_answers (session_id, chapter, question_key, answer)
  values (p_session_id, p_chapter, p_question_key, coalesce(p_answer, '{}'::jsonb))
  on conflict (session_id, chapter, question_key)
  do update set answer = excluded.answer, updated_at = now();
end;
$$;

-- Store the computed summary and mark the session completed.
create or replace function public.complete_feedback_session(
  p_session_id uuid,
  p_token uuid,
  p_top_bottlenecks jsonb,
  p_knowledge_concentration jsonb,
  p_must_have_integrations jsonb,
  p_vision_score int,
  p_friction_score numeric,
  p_key_themes jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_session_id is null or p_token is null or not exists (
    select 1 from public.feedback_sessions s
    where s.id = p_session_id
      and s.completed = false
      and s.token_hash = encode(sha256(convert_to(p_token::text, 'UTF8')), 'hex')
  ) then
    raise exception 'invalid session' using errcode = '28000';
  end if;

  if p_vision_score is null or p_vision_score < 0 or p_vision_score > 10
    or p_friction_score is null or p_friction_score < 0 or p_friction_score > 10 then
    raise exception 'invalid score' using errcode = '22023';
  end if;

  insert into public.feedback_summary (
    session_id, top_bottlenecks, knowledge_concentration, must_have_integrations,
    vision_score, friction_score, key_themes
  )
  values (
    p_session_id, coalesce(p_top_bottlenecks, '[]'::jsonb),
    coalesce(p_knowledge_concentration, '[]'::jsonb),
    coalesce(p_must_have_integrations, '[]'::jsonb),
    p_vision_score, round(p_friction_score, 2), coalesce(p_key_themes, '{}'::jsonb)
  )
  on conflict (session_id) do update set
    top_bottlenecks = excluded.top_bottlenecks,
    knowledge_concentration = excluded.knowledge_concentration,
    must_have_integrations = excluded.must_have_integrations,
    vision_score = excluded.vision_score,
    friction_score = excluded.friction_score,
    key_themes = excluded.key_themes,
    updated_at = now();

  update public.feedback_sessions
  set completed = true, updated_at = now()
  where id = p_session_id;
end;
$$;

revoke all on function public.create_feedback_session(text) from public;
revoke all on function public.save_feedback_answer(uuid, uuid, int, text, jsonb) from public;
revoke all on function public.complete_feedback_session(uuid, uuid, jsonb, jsonb, jsonb, int, numeric, jsonb) from public;

grant execute on function public.create_feedback_session(text) to anon, authenticated;
grant execute on function public.save_feedback_answer(uuid, uuid, int, text, jsonb) to anon, authenticated;
grant execute on function public.complete_feedback_session(uuid, uuid, jsonb, jsonb, jsonb, int, numeric, jsonb) to anon, authenticated;
