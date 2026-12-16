-- Deathroll cloud saves, keyed by a private save code. Apply in a dedicated Supabase project.
-- The browser can only call three functions, and each one needs the full code.
-- Only a hash of the code is stored, so the table never reveals a working code.
begin;
create schema if not exists deathroll_private;
revoke all on schema deathroll_private from public, anon, authenticated;
create table if not exists deathroll_private.saves (
  code_hash bytea not null,
  environment text not null check (environment in ('preview','live')),
  revision bigint not null check (revision > 0),
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(code_hash,environment)
);
alter table deathroll_private.saves enable row level security;
revoke all on deathroll_private.saves from public,anon,authenticated;

-- 16 characters from a 32-letter alphabet: 80 random bits.
create or replace function deathroll_private.code_key(p_code text)
returns bytea language plpgsql immutable set search_path = ''
as $$
begin
  if p_code is null or p_code !~ '^[0-9A-HJKMNP-TV-Z]{16}$' then raise exception 'Invalid save code'; end if;
  return pg_catalog.sha256(pg_catalog.convert_to('deathroll:' || p_code,'UTF8'));
end;
$$;
create or replace function public.deathroll_code_read(p_env text,p_code text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('revision',revision,'snapshot',snapshot,'updated',updated_at)
  from deathroll_private.saves
  where code_hash = deathroll_private.code_key(p_code) and environment = p_env;
$$;
create or replace function public.deathroll_code_save(p_env text,p_code text,p_expected bigint,p_snapshot jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  k bytea := deathroll_private.code_key(p_code);
  result bigint;
begin
  if p_env is null or p_env not in ('preview','live') or p_expected is null or p_expected < 0
     or p_snapshot is null or octet_length(p_snapshot::text) > 262144
     or p_snapshot->>'format' is distinct from 'deathroll'
     or p_snapshot->>'version' is distinct from '1'
     or p_snapshot->>'env' is distinct from p_env
     or jsonb_typeof(p_snapshot->'runs') is distinct from 'object'
     or coalesce(p_snapshot#>>'{character,id}','') !~ '^acct_[a-zA-Z0-9]+$'
     or coalesce(length(p_snapshot#>>'{character,name}'),0) not between 2 and 18
     or (p_snapshot->'character') ? 'pinHash'
    then raise exception 'Invalid character save'; end if;
  if p_expected = 0 then
    -- The key in the game is public, so cap how many saves a stranger could create.
    if (select count(*) from deathroll_private.saves) >= 200 then raise exception 'Cloud saves are full'; end if;
    insert into deathroll_private.saves(code_hash,environment,revision,snapshot)
    values(k,p_env,1,p_snapshot) on conflict do nothing returning revision into result;
  else
    update deathroll_private.saves as s
    set snapshot=p_snapshot, revision=s.revision+1, updated_at=now()
    where s.code_hash=k and s.environment=p_env and s.revision=p_expected
      and s.snapshot#>>'{character,id}' = p_snapshot#>>'{character,id}'
    returning s.revision into result;
  end if;
  -- Zero means the caller has an out-of-date revision, a different character or a retired code.
  return coalesce(result,0);
end;
$$;
create or replace function public.deathroll_code_replace(p_env text,p_code text,p_new text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  update deathroll_private.saves set code_hash = deathroll_private.code_key(p_new)
  where code_hash = deathroll_private.code_key(p_code) and environment = p_env;
  return found;
end;
$$;
revoke all on function deathroll_private.code_key(text) from public,anon,authenticated;
revoke all on function public.deathroll_code_read(text,text) from public,anon,authenticated;
revoke all on function public.deathroll_code_save(text,text,bigint,jsonb) from public,anon,authenticated;
revoke all on function public.deathroll_code_replace(text,text,text) from public,anon,authenticated;
grant execute on function public.deathroll_code_read(text,text) to anon;
grant execute on function public.deathroll_code_save(text,text,bigint,jsonb) to anon;
grant execute on function public.deathroll_code_replace(text,text,text) to anon;
commit;
