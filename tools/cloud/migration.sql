-- Deathroll cloud v1. Apply in a dedicated Supabase project.
-- No table access from the browser. The owner is always the verified JWT subject.
begin;
create schema if not exists deathroll_private;
revoke all on schema deathroll_private from public, anon, authenticated;
create table if not exists deathroll_private.characters (
  owner_id uuid not null references auth.users(id) on delete cascade,
  environment text not null check (environment in ('preview','live')),
  revision bigint not null check (revision > 0),
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  primary key(owner_id,environment)
);
alter table deathroll_private.characters enable row level security;
revoke all on deathroll_private.characters from public,anon,authenticated;

create or replace function public.deathroll_read(p_env text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('revision',revision,'snapshot',snapshot,'updated',updated_at)
  from deathroll_private.characters
  where owner_id = auth.uid() and environment = p_env;
$$;
create or replace function public.deathroll_save(p_env text,p_expected bigint,p_snapshot jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := auth.uid();
  result bigint;
begin
  if who is null or not exists (select 1 from auth.users where id=who and email_confirmed_at is not null)
    then raise exception 'Verified email required'; end if;
  if p_env is null or p_env not in ('preview','live') or p_expected is null or p_expected < 0
     or p_snapshot is null or octet_length(p_snapshot::text)>1048576
     or p_snapshot->>'format' is distinct from 'deathroll'
     or p_snapshot->>'version' is distinct from '1'
     or p_snapshot->>'env' is distinct from p_env
     or jsonb_typeof(p_snapshot->'runs') is distinct from 'object'
     or coalesce(p_snapshot#>>'{character,id}','') !~ '^acct_[a-zA-Z0-9]+$'
     or coalesce(length(p_snapshot#>>'{character,name}'),0) not between 2 and 18
     or (p_snapshot->'character') ? 'pinHash'
    then raise exception 'Invalid character save'; end if;
  if p_expected = 0 then
    insert into deathroll_private.characters(owner_id,environment,revision,snapshot)
    values(who,p_env,1,p_snapshot) on conflict do nothing returning revision into result;
  else
    update deathroll_private.characters as c
    set snapshot=p_snapshot, revision=c.revision+1,updated_at=now()
    where c.owner_id=who and c.environment=p_env and c.revision=p_expected
      and c.snapshot#>>'{character,id}' = p_snapshot#>>'{character,id}'
      and c.snapshot#>>'{character,name}' = p_snapshot#>>'{character,name}'
    returning c.revision into result;
  end if;
  -- Zero means the caller has a stale revision or a different character.
  return coalesce(result,0);
end;
$$;
revoke all on function public.deathroll_read(text) from public,anon,authenticated;
revoke all on function public.deathroll_save(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.deathroll_read(text) to authenticated;
grant execute on function public.deathroll_save(text,bigint,jsonb) to authenticated;
commit;
