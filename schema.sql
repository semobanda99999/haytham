-- HAYTHAM.COM database schema for Supabase (PostgreSQL)
-- Run the full script in Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  grade text not null default '',
  role text not null default 'student' check (role in ('student','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  stage text not null,
  grade text not null,
  subject text not null,
  duration_minutes int not null default 30 check(duration_minutes between 1 and 300),
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null,
  url text not null,
  stage text default '',
  grade text default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_text text not null,
  options jsonb not null default '[]'::jsonb,
  correct_option int not null,
  points numeric not null default 1,
  position int not null default 0
);
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  score numeric not null default 0,
  total_points numeric not null default 0,
  submitted_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin'); $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
 insert into public.profiles(id,full_name,grade)
 values(new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.raw_user_meta_data->>'grade',''));
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.exams enable row level security;
alter table public.resources enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;

drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid() and role='student');
drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "published exams visible" on public.exams;
create policy "published exams visible" on public.exams for select to authenticated using(published=true or public.is_admin());
drop policy if exists "admin manage exams" on public.exams;
create policy "admin manage exams" on public.exams for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "resources visible to users" on public.resources;
create policy "resources visible to users" on public.resources for select to authenticated using(true);
drop policy if exists "admin manage resources" on public.resources;
create policy "admin manage resources" on public.resources for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "questions visible for published exams" on public.questions;
create policy "questions visible for published exams" on public.questions for select to authenticated using(exists(select 1 from public.exams e where e.id=exam_id and (e.published=true or public.is_admin())));
drop policy if exists "admin manage questions" on public.questions;
create policy "admin manage questions" on public.questions for all to authenticated using(public.is_admin()) with check(public.is_admin());

drop policy if exists "students read own attempts" on public.attempts;
create policy "students read own attempts" on public.attempts for select to authenticated using(student_id=auth.uid() or public.is_admin());
drop policy if exists "students create own attempts" on public.attempts;
create policy "students create own attempts" on public.attempts for insert to authenticated with check(student_id=auth.uid());
drop policy if exists "admin read attempts" on public.attempts;
create policy "admin read attempts" on public.attempts for all to authenticated using(public.is_admin()) with check(public.is_admin());

-- After creating your account, run this separately with your own account email:
-- update public.profiles set role='admin' where id=(select id from auth.users where email='YOUR_EMAIL_HERE');
