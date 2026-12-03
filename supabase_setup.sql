-- ============================================================================
-- SCHEMA SUPABASE (POSTGRESQL) - LUCE DI BETLEMME CAGLIARI (5ª A INFORMATICI)
-- ============================================================================
-- Copia tutto questo file nell'SQL Editor di Supabase e clicca "Run".

create extension if not exists pgcrypto;

create table if not exists public.vouchers (
  id bigint generated always as identity primary key,
  code text unique not null,
  student_name text not null,
  student_class text not null,
  score integer not null,
  delivered boolean not null default false,
  created_at timestamptz not null default now(),
  delivered_at timestamptz
);

create table if not exists public.settings (
  key text primary key,
  value text not null
);

insert into public.settings (key, value)
values ('total_stock', '50')
on conflict (key) do nothing;

-- Attiva Row Level Security: accesso consentito solo tramite funzioni RPC
alter table public.vouchers enable row level security;
alter table public.settings enable row level security;

-- Helper per verificare il PIN della 5ª A Informatici tramite hash SHA-256
create or replace function public._check_admin_pin(p_pin text)
returns boolean
language sql
immutable
as $$
  select encode(digest(coalesce(p_pin, ''), 'sha256'), 'hex') = '2602c1ae1e0897c69697c44709da63676bfa8a959a61260764bdea7bb67a56d4';
$$;

-- 1. Statistiche pubbliche
create or replace function public.get_public_stats()
returns jsonb
language plpgsql
security definer
as $$
declare
  v_total integer;
  v_claimed integer;
  v_delivered integer;
begin
  select coalesce((select value::integer from public.settings where key = 'total_stock'), 50) into v_total;
  select count(*) from public.vouchers into v_claimed;
  select count(*) from public.vouchers where delivered = true into v_delivered;

  return jsonb_build_object(
    'totalStock', v_total,
    'claimedCount', v_claimed,
    'deliveredCount', v_delivered,
    'remainingStock', greatest(0, v_total - v_claimed),
    'passingScore', 3
  );
end;
$$;

-- 2. Genera e salva un codice univoco per lo studente
create or replace function public.claim_voucher(p_name text, p_class text, p_score integer)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_total integer;
  v_claimed integer;
  v_code text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_part_a text := '';
  v_part_b text := '';
  i integer;
  v_row public.vouchers%rowtype;
begin
  if trim(coalesce(p_name, '')) = '' or trim(coalesce(p_class, '')) = '' then
    raise exception 'Inserisci nome e classe';
  end if;

  if coalesce(p_score, 0) < 3 then
    raise exception 'Servono almeno 3 risposte esatte';
  end if;

  select coalesce((select value::integer from public.settings where key = 'total_stock'), 50) into v_total;
  select count(*) from public.vouchers into v_claimed;

  if v_total - v_claimed <= 0 then
    raise exception 'Premi esauriti!';
  end if;

  loop
    v_bytes := gen_random_bytes(8);
    v_part_a := '';
    v_part_b := '';
    for i in 0..3 loop
      v_part_a := v_part_a || substr(v_alphabet, (get_byte(v_bytes, i) % length(v_alphabet)) + 1, 1);
      v_part_b := v_part_b || substr(v_alphabet, (get_byte(v_bytes, i + 4) % length(v_alphabet)) + 1, 1);
    end loop;
    v_code := 'LBC-5AI-' || v_part_a || '-' || v_part_b;
    exit when not exists (select 1 from public.vouchers where code = v_code);
  end loop;

  insert into public.vouchers (code, student_name, student_class, score)
  values (v_code, trim(p_name), trim(p_class), p_score)
  returning * into v_row;

  return jsonb_build_object(
    'voucher', jsonb_build_object(
      'code', v_row.code,
      'studentName', v_row.student_name,
      'studentClass', v_row.student_class,
      'score', v_row.score,
      'delivered', v_row.delivered,
      'createdAt', v_row.created_at
    ),
    'stats', public.get_public_stats()
  );
end;
$$;

-- 3. Verifica PIN admin
create or replace function public.admin_verify_pin(p_pin text)
returns boolean
language sql
security definer
as $$
  select public._check_admin_pin(p_pin);
$$;

-- 4. Lista tutti i codici (solo con PIN valido)
create or replace function public.admin_list_vouchers(p_pin text)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_list jsonb;
begin
  if not public._check_admin_pin(p_pin) then
    raise exception 'PIN non valido';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', v.id,
        'code', v.code,
        'studentName', v.student_name,
        'studentClass', v.student_class,
        'score', v.score,
        'delivered', v.delivered,
        'createdAt', v.created_at,
        'deliveredAt', v.delivered_at
      )
      order by v.id desc
    ),
    '[]'::jsonb
  )
  from public.vouchers v
  into v_list;

  return jsonb_build_object(
    'stats', public.get_public_stats(),
    'vouchers', v_list
  );
end;
$$;

-- 5. Segna o annulla consegna premio (solo con PIN valido)
create or replace function public.admin_toggle_deliver(p_pin text, p_code text, p_delivered boolean)
returns jsonb
language plpgsql
security definer
as $$
begin
  if not public._check_admin_pin(p_pin) then
    raise exception 'PIN non valido';
  end if;

  update public.vouchers
  set delivered = p_delivered,
      delivered_at = case when p_delivered then now() else null end
  where code = p_code;

  return jsonb_build_object('ok', true, 'stats', public.get_public_stats());
end;
$$;

-- 6. Rimuovi un vincitore (solo con PIN valido)
create or replace function public.admin_delete_voucher(p_pin text, p_code text)
returns jsonb
language plpgsql
security definer
as $$
begin
  if not public._check_admin_pin(p_pin) then
    raise exception 'PIN non valido';
  end if;

  delete from public.vouchers where code = p_code;

  return jsonb_build_object('ok', true, 'stats', public.get_public_stats());
end;
$$;

-- 7. Aggiorna scorte totali (solo con PIN valido)
create or replace function public.admin_set_stock(p_pin text, p_total_stock integer)
returns jsonb
language plpgsql
security definer
as $$
begin
  if not public._check_admin_pin(p_pin) then
    raise exception 'PIN non valido';
  end if;

  if p_total_stock < 0 then
    raise exception 'Valore non valido';
  end if;

  insert into public.settings (key, value)
  values ('total_stock', p_total_stock::text)
  on conflict (key) do update set value = excluded.value;

  return jsonb_build_object('ok', true, 'stats', public.get_public_stats());
end;
$$;

-- Permetti le chiamate RPC al ruolo anonimo del sito web
grant execute on function public.get_public_stats() to anon, authenticated;
grant execute on function public.claim_voucher(text, text, integer) to anon, authenticated;
grant execute on function public.admin_verify_pin(text) to anon, authenticated;
grant execute on function public.admin_list_vouchers(text) to anon, authenticated;
grant execute on function public.admin_toggle_deliver(text, text, boolean) to anon, authenticated;
grant execute on function public.admin_delete_voucher(text, text) to anon, authenticated;
grant execute on function public.admin_set_stock(text, integer) to anon, authenticated;
