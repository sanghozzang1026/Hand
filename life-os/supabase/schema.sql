-- ============================================================================
-- LIFE OS — Supabase / PostgreSQL Schema (29 tables)
-- ============================================================================
-- 사용법
--   1) Supabase 프로젝트 → SQL Editor 에서 이 파일 전체를 실행하세요.
--   2) Storage 에 버킷 `lifeos-files`(비공개 권장)를 만들고,
--      파일 경로는 `{auth.uid()}/{file_id}/{filename}` 규칙을 권장합니다.
--   3) 모든 테이블에 user_id FK(auth.users) + Row Level Security(RLS) 가 적용되어
--      사용자는 자신의 데이터만 조회/수정할 수 있습니다.
--   4) LIFE OS 웹앱(life-os/)은 현재 브라우저 localStorage + IndexedDB 로 동작하며,
--      이 스키마는 멀티 디바이스 동기화(Supabase 연동) 단계에서 그대로 사용합니다.
--   5) API 키 같은 비밀 값은 user_settings.ai 에 저장하지 마세요 (클라이언트에서만 보관).
-- ============================================================================

create extension if not exists "pgcrypto";

-- updated_at 자동 갱신 함수 ----------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 신규 사용자 가입 시 기본 프로필 / 설정 / 기본 캘린더 자동 생성 ------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_emoji)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''), '🧑‍🚀')
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.calendars (user_id, name, color, is_default)
  values (new.id, '기본 캘린더', '#2563EB', true);

  return new;
end;
$$;

-- profiles --------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  display_name text,
  avatar_url text,
  avatar_emoji text default '🧑‍🚀',
  timezone text default 'Asia/Seoul',
  date_format text default 'YYYY-MM-DD',
  language text default 'ko',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- calendars -------------------------------------------------------------
create table if not exists public.calendars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text default '#2563EB',
  is_default boolean default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- folders ---------------------------------------------------------------
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  parent_id uuid references folders(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','file')),
  created_at timestamptz not null default now()
);

-- events ----------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  calendar_id uuid references calendars(id) on delete set null,
  title text not null,
  description text,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  color text default '#2563EB',
  category text,
  location text,
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','monthly')),
  recurrence_until date,
  reminder_minutes integer default 10,
  linked_task_id uuid,      -- FK added below (tasks)
  linked_project_id uuid,   -- FK added below (projects)
  attachment_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- projects --------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('planning','active','paused','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  color text default '#2563EB',
  goal_id uuid,             -- FK added below (goals)
  archived boolean not null default false,
  activity jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- goals -----------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  type text not null default 'short' check (type in ('long','mid','short')),
  deadline date,
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  status text not null default 'active' check (status in ('active','achieved','paused','archived')),
  achieved_at date,
  project_id uuid,          -- FK added below (projects)
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- tasks -----------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  start_date date,
  due_date date,
  category text,
  tags text[] not null default '{}',
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','monthly')),
  project_id uuid,          -- FK added below (projects)
  goal_id uuid,             -- FK added below (goals)
  file_ids uuid[] not null default '{}',
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- task_subtasks ---------------------------------------------------------
create table if not exists public.task_subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  title text not null,
  is_done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- project_tasks ---------------------------------------------------------
create table if not exists public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  task_id uuid not null references tasks(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (project_id, task_id),
  created_at timestamptz not null default now()
);

-- goal_milestones -------------------------------------------------------
create table if not exists public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references goals(id) on delete cascade,
  title text not null,
  is_done boolean not null default false,
  due_date date,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- habits ----------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  frequency jsonb not null default '{"type":"daily","days":[0,1,2,3,4,5,6]}'::jsonb,
  target text,
  notes text,
  reminder_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- habit_logs ------------------------------------------------------------
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references habits(id) on delete cascade,
  log_date date not null,
  done boolean not null default true,
  unique (habit_id, log_date),
  created_at timestamptz not null default now()
);

-- routines --------------------------------------------------------------
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'custom' check (type in ('morning','evening','study','custom')),
  repeat_days integer[] not null default '{0,1,2,3,4,5,6}',
  logs jsonb not null default '[]'::jsonb,   -- 루틴 실행 기록 [{date, completedItemIds}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- routine_items ---------------------------------------------------------
create table if not exists public.routine_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id uuid not null references routines(id) on delete cascade,
  title text not null,
  duration_min integer not null default 5,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- notes -----------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  folder_id uuid references folders(id) on delete set null,
  blocks jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  pinned boolean not null default false,
  linked_event_id uuid,     -- FK added below (events)
  linked_project_id uuid,   -- FK added below (projects)
  linked_goal_id uuid,      -- FK added below (goals)
  attachments uuid[] not null default '{}',
  snapshots jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- files -----------------------------------------------------------------
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  mime_type text,
  size_bytes bigint not null default 0,
  storage_path text,                      -- Supabase Storage object path (bucket: lifeos-files)
  folder_id uuid references folders(id) on delete set null,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  description text,
  linked_note_id uuid,      -- FK added below (notes)
  linked_project_id uuid,   -- FK added below (projects)
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- journal_entries -------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  title text,
  content text,
  mood text,
  moments text,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  is_private boolean not null default false,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- transactions ----------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income','allowance','expense')),
  amount numeric(14,2) not null check (amount >= 0),
  category text,
  tx_date date not null,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- budgets ---------------------------------------------------------------
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- kind = 'budget' : 월별 예산 (month + amount)
  -- kind = 'savings': 저축 목표 (name + target_amount + saved_amount + deadline)
  -- (요청된 29개 기본 테이블 구성을 유지하기 위해 저축 목표를 budgets 테이블에 함께 저장합니다)
  kind text not null default 'budget' check (kind in ('budget','savings')),
  month text,                              -- 'YYYY-MM' (budget)
  amount numeric(14,2),                   -- 예산 금액
  name text,                              -- 저축 목표 이름 (savings)
  target_amount numeric(14,2),
  saved_amount numeric(14,2) not null default 0,
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- time_entries ----------------------------------------------------------
create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity text not null,
  category text,
  entry_date date not null,
  start_time time,
  end_time time,
  minutes integer not null check (minutes >= 0),
  note text,
  created_at timestamptz not null default now()
);

-- focus_sessions --------------------------------------------------------
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null default 'pomodoro' check (mode in ('pomodoro','deep','short','break','custom')),
  duration_min integer not null check (duration_min > 0),
  goal text,
  task_id uuid,             -- FK added below (tasks)
  started_at timestamptz not null,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- reminders -------------------------------------------------------------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  remind_at timestamptz not null,
  repeat text not null default 'none' check (repeat in ('none','daily','weekly','monthly')),
  ref_type text check (ref_type in ('event','task','goal','habit','project')),
  ref_id uuid,
  is_read boolean not null default false,
  fired boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- contacts --------------------------------------------------------------
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  relationship text,
  description text,
  birthday date,
  anniversary date,
  last_contact_date date,
  is_private boolean not null default false,
  tags text[] not null default '{}',
  note_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- places ----------------------------------------------------------------
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  address text,
  description text,
  visit_date date,
  favorite boolean not null default false,
  notes text,
  photo_url text,                         -- Storage path / 공개 URL (bucket: lifeos-files)
  latitude double precision,
  longitude double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- tags ------------------------------------------------------------------
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text default '#64748B',
  unique (user_id, name),
  created_at timestamptz not null default now()
);

-- entity_tags -----------------------------------------------------------
create table if not exists public.entity_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  entity_type text not null check (entity_type in ('event','task','project','goal','habit','note','file','journal','contact','place')),
  entity_id uuid not null,
  unique (tag_id, entity_type, entity_id),
  created_at timestamptz not null default now()
);

-- notifications ---------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  module text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- activity_logs ---------------------------------------------------------
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  module text,
  message text not null,
  created_at timestamptz not null default now()
);

-- user_settings ---------------------------------------------------------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light','dark','system')),
  notify jsonb not null default '{"browser":false,"sound":true,"lead":10}'::jsonb,
  dashboard jsonb not null default '{}'::jsonb,
  ai jsonb not null default '{}'::jsonb,  -- 비밀 키는 절대 저장하지 마세요 (API 키는 클라이언트에만 보관)
  sidebar_collapsed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 교차 참조 외래키 (순환 참조를 피하기 위해 테이블 생성 후 ALTER TABLE 로 추가)
-- ============================================================================
alter table public.events drop constraint if exists events_linked_task_fk;
alter table public.events add constraint events_linked_task_fk foreign key (linked_task_id) references public.tasks(id) on delete set null;
alter table public.events drop constraint if exists events_linked_project_fk;
alter table public.events add constraint events_linked_project_fk foreign key (linked_project_id) references public.projects(id) on delete set null;

alter table public.tasks drop constraint if exists tasks_project_fk;
alter table public.tasks add constraint tasks_project_fk foreign key (project_id) references public.projects(id) on delete set null;
alter table public.tasks drop constraint if exists tasks_goal_fk;
alter table public.tasks add constraint tasks_goal_fk foreign key (goal_id) references public.goals(id) on delete set null;

alter table public.projects drop constraint if exists projects_goal_fk;
alter table public.projects add constraint projects_goal_fk foreign key (goal_id) references public.goals(id) on delete set null;
alter table public.goals drop constraint if exists goals_project_fk;
alter table public.goals add constraint goals_project_fk foreign key (project_id) references public.projects(id) on delete set null;

alter table public.notes drop constraint if exists notes_event_fk;
alter table public.notes add constraint notes_event_fk foreign key (linked_event_id) references public.events(id) on delete set null;
alter table public.notes drop constraint if exists notes_project_fk;
alter table public.notes add constraint notes_project_fk foreign key (linked_project_id) references public.projects(id) on delete set null;
alter table public.notes drop constraint if exists notes_goal_fk;
alter table public.notes add constraint notes_goal_fk foreign key (linked_goal_id) references public.goals(id) on delete set null;

alter table public.files drop constraint if exists files_note_fk;
alter table public.files add constraint files_note_fk foreign key (linked_note_id) references public.notes(id) on delete set null;
alter table public.files drop constraint if exists files_project_fk;
alter table public.files add constraint files_project_fk foreign key (linked_project_id) references public.projects(id) on delete set null;

alter table public.focus_sessions drop constraint if exists focus_sessions_task_fk;
alter table public.focus_sessions add constraint focus_sessions_task_fk foreign key (task_id) references public.tasks(id) on delete set null;

-- ============================================================================
-- 인덱스
-- ============================================================================
create index if not exists idx_calendars_user_id on public.calendars (user_id);
create index if not exists idx_folders_user_id on public.folders (user_id);
create index if not exists idx_folders_parent_id on public.folders (parent_id);
create index if not exists idx_events_user_id on public.events (user_id);
create index if not exists idx_events_start_at on public.events (start_at);
create index if not exists idx_events_calendar_id on public.events (calendar_id);
create index if not exists idx_projects_user_id on public.projects (user_id);
create index if not exists idx_projects_user_id_archived on public.projects using btree (user_id, archived);
create index if not exists idx_goals_user_id on public.goals (user_id);
create index if not exists idx_goals_user_id_status on public.goals using btree (user_id, status);
create index if not exists idx_tasks_user_id on public.tasks (user_id);
create index if not exists idx_tasks_user_id_status on public.tasks using btree (user_id, status);
create index if not exists idx_tasks_due_date on public.tasks (due_date);
create index if not exists idx_tasks_project_id on public.tasks (project_id);
create index if not exists idx_tasks_goal_id on public.tasks (goal_id);
create index if not exists idx_task_subtasks_task_id on public.task_subtasks (task_id);
create index if not exists idx_project_tasks_project_id on public.project_tasks (project_id);
create index if not exists idx_project_tasks_task_id on public.project_tasks (task_id);
create index if not exists idx_goal_milestones_goal_id on public.goal_milestones (goal_id);
create index if not exists idx_habits_user_id on public.habits (user_id);
create index if not exists idx_habit_logs_user_id on public.habit_logs (user_id);
create index if not exists idx_habit_logs_habit_id_log_date on public.habit_logs using btree (habit_id, log_date);
create index if not exists idx_routines_user_id on public.routines (user_id);
create index if not exists idx_routine_items_routine_id on public.routine_items (routine_id);
create index if not exists idx_notes_user_id on public.notes (user_id);
create index if not exists idx_notes_folder_id on public.notes (folder_id);
create index if not exists idx_notes_user_id_pinned on public.notes using btree (user_id, pinned);
create index if not exists idx_files_user_id on public.files (user_id);
create index if not exists idx_files_folder_id on public.files (folder_id);
create index if not exists idx_journal_entries_user_id on public.journal_entries (user_id);
create index if not exists idx_journal_entries_user_id_entry_date on public.journal_entries using btree (user_id, entry_date);
create index if not exists idx_transactions_user_id on public.transactions (user_id);
create index if not exists idx_transactions_user_id_tx_date on public.transactions using btree (user_id, tx_date);
create index if not exists idx_budgets_user_id on public.budgets (user_id);
create index if not exists idx_budgets_user_id_month on public.budgets using btree (user_id, month);
create index if not exists idx_time_entries_user_id on public.time_entries (user_id);
create index if not exists idx_time_entries_user_id_entry_date on public.time_entries using btree (user_id, entry_date);
create index if not exists idx_focus_sessions_user_id on public.focus_sessions (user_id);
create index if not exists idx_focus_sessions_started_at on public.focus_sessions (started_at);
create index if not exists idx_reminders_user_id on public.reminders (user_id);
create index if not exists idx_reminders_remind_at on public.reminders (remind_at);
create index if not exists idx_contacts_user_id on public.contacts (user_id);
create index if not exists idx_places_user_id on public.places (user_id);
create index if not exists idx_tags_user_id on public.tags (user_id);
create index if not exists idx_entity_tags_tag_id on public.entity_tags (tag_id);
create index if not exists idx_entity_tags_entity_type_entity_id on public.entity_tags using btree (entity_type, entity_id);
create index if not exists idx_notifications_user_id on public.notifications (user_id);
create index if not exists idx_notifications_user_id_is_read on public.notifications using btree (user_id, is_read);
create index if not exists idx_activity_logs_user_id on public.activity_logs (user_id);
create index if not exists idx_activity_logs_created_at on public.activity_logs (created_at);
create unique index if not exists uq_budgets_user_month on public.budgets (user_id, month) where kind = 'budget';

-- ============================================================================
-- updated_at 트리거
-- ============================================================================
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

drop trigger if exists trg_calendars_updated_at on public.calendars;
create trigger trg_calendars_updated_at before update on public.calendars for each row execute function public.set_updated_at();

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at before update on public.events for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects for each row execute function public.set_updated_at();

drop trigger if exists trg_goals_updated_at on public.goals;
create trigger trg_goals_updated_at before update on public.goals for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at before update on public.tasks for each row execute function public.set_updated_at();

drop trigger if exists trg_habits_updated_at on public.habits;
create trigger trg_habits_updated_at before update on public.habits for each row execute function public.set_updated_at();

drop trigger if exists trg_routines_updated_at on public.routines;
create trigger trg_routines_updated_at before update on public.routines for each row execute function public.set_updated_at();

drop trigger if exists trg_notes_updated_at on public.notes;
create trigger trg_notes_updated_at before update on public.notes for each row execute function public.set_updated_at();

drop trigger if exists trg_files_updated_at on public.files;
create trigger trg_files_updated_at before update on public.files for each row execute function public.set_updated_at();

drop trigger if exists trg_journal_entries_updated_at on public.journal_entries;
create trigger trg_journal_entries_updated_at before update on public.journal_entries for each row execute function public.set_updated_at();

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at before update on public.transactions for each row execute function public.set_updated_at();

drop trigger if exists trg_budgets_updated_at on public.budgets;
create trigger trg_budgets_updated_at before update on public.budgets for each row execute function public.set_updated_at();

drop trigger if exists trg_reminders_updated_at on public.reminders;
create trigger trg_reminders_updated_at before update on public.reminders for each row execute function public.set_updated_at();

drop trigger if exists trg_contacts_updated_at on public.contacts;
create trigger trg_contacts_updated_at before update on public.contacts for each row execute function public.set_updated_at();

drop trigger if exists trg_places_updated_at on public.places;
create trigger trg_places_updated_at before update on public.places for each row execute function public.set_updated_at();

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();

-- ============================================================================
-- Row Level Security (RLS) — 사용자 본인 데이터만 조회/수정 가능
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.calendars enable row level security;
alter table public.folders enable row level security;
alter table public.events enable row level security;
alter table public.projects enable row level security;
alter table public.goals enable row level security;
alter table public.tasks enable row level security;
alter table public.task_subtasks enable row level security;
alter table public.project_tasks enable row level security;
alter table public.goal_milestones enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.routines enable row level security;
alter table public.routine_items enable row level security;
alter table public.notes enable row level security;
alter table public.files enable row level security;
alter table public.journal_entries enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.time_entries enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.reminders enable row level security;
alter table public.contacts enable row level security;
alter table public.places enable row level security;
alter table public.tags enable row level security;
alter table public.entity_tags enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete to authenticated using (auth.uid() = id);

drop policy if exists "calendars_select_own" on public.calendars;
create policy "calendars_select_own" on public.calendars for select to authenticated using (auth.uid() = user_id);
drop policy if exists "calendars_insert_own" on public.calendars;
create policy "calendars_insert_own" on public.calendars for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "calendars_update_own" on public.calendars;
create policy "calendars_update_own" on public.calendars for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "calendars_delete_own" on public.calendars;
create policy "calendars_delete_own" on public.calendars for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "folders_select_own" on public.folders;
create policy "folders_select_own" on public.folders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "folders_insert_own" on public.folders;
create policy "folders_insert_own" on public.folders for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "folders_update_own" on public.folders;
create policy "folders_update_own" on public.folders for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "folders_delete_own" on public.folders;
create policy "folders_delete_own" on public.folders for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "events_select_own" on public.events;
create policy "events_select_own" on public.events for select to authenticated using (auth.uid() = user_id);
drop policy if exists "events_insert_own" on public.events;
create policy "events_insert_own" on public.events for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "events_update_own" on public.events;
create policy "events_update_own" on public.events for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "events_delete_own" on public.events;
create policy "events_delete_own" on public.events for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own" on public.projects for select to authenticated using (auth.uid() = user_id);
drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own" on public.projects for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own" on public.projects for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own" on public.projects for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals for select to authenticated using (auth.uid() = user_id);
drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "task_subtasks_select_own" on public.task_subtasks;
create policy "task_subtasks_select_own" on public.task_subtasks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "task_subtasks_insert_own" on public.task_subtasks;
create policy "task_subtasks_insert_own" on public.task_subtasks for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "task_subtasks_update_own" on public.task_subtasks;
create policy "task_subtasks_update_own" on public.task_subtasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "task_subtasks_delete_own" on public.task_subtasks;
create policy "task_subtasks_delete_own" on public.task_subtasks for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "project_tasks_select_own" on public.project_tasks;
create policy "project_tasks_select_own" on public.project_tasks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "project_tasks_insert_own" on public.project_tasks;
create policy "project_tasks_insert_own" on public.project_tasks for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "project_tasks_update_own" on public.project_tasks;
create policy "project_tasks_update_own" on public.project_tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "project_tasks_delete_own" on public.project_tasks;
create policy "project_tasks_delete_own" on public.project_tasks for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "goal_milestones_select_own" on public.goal_milestones;
create policy "goal_milestones_select_own" on public.goal_milestones for select to authenticated using (auth.uid() = user_id);
drop policy if exists "goal_milestones_insert_own" on public.goal_milestones;
create policy "goal_milestones_insert_own" on public.goal_milestones for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "goal_milestones_update_own" on public.goal_milestones;
create policy "goal_milestones_update_own" on public.goal_milestones for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "goal_milestones_delete_own" on public.goal_milestones;
create policy "goal_milestones_delete_own" on public.goal_milestones for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "habits_select_own" on public.habits;
create policy "habits_select_own" on public.habits for select to authenticated using (auth.uid() = user_id);
drop policy if exists "habits_insert_own" on public.habits;
create policy "habits_insert_own" on public.habits for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "habits_update_own" on public.habits;
create policy "habits_update_own" on public.habits for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "habits_delete_own" on public.habits;
create policy "habits_delete_own" on public.habits for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "habit_logs_select_own" on public.habit_logs;
create policy "habit_logs_select_own" on public.habit_logs for select to authenticated using (auth.uid() = user_id);
drop policy if exists "habit_logs_insert_own" on public.habit_logs;
create policy "habit_logs_insert_own" on public.habit_logs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "habit_logs_update_own" on public.habit_logs;
create policy "habit_logs_update_own" on public.habit_logs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "habit_logs_delete_own" on public.habit_logs;
create policy "habit_logs_delete_own" on public.habit_logs for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "routines_select_own" on public.routines;
create policy "routines_select_own" on public.routines for select to authenticated using (auth.uid() = user_id);
drop policy if exists "routines_insert_own" on public.routines;
create policy "routines_insert_own" on public.routines for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "routines_update_own" on public.routines;
create policy "routines_update_own" on public.routines for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "routines_delete_own" on public.routines;
create policy "routines_delete_own" on public.routines for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "routine_items_select_own" on public.routine_items;
create policy "routine_items_select_own" on public.routine_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "routine_items_insert_own" on public.routine_items;
create policy "routine_items_insert_own" on public.routine_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "routine_items_update_own" on public.routine_items;
create policy "routine_items_update_own" on public.routine_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "routine_items_delete_own" on public.routine_items;
create policy "routine_items_delete_own" on public.routine_items for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "notes_select_own" on public.notes;
create policy "notes_select_own" on public.notes for select to authenticated using (auth.uid() = user_id);
drop policy if exists "notes_insert_own" on public.notes;
create policy "notes_insert_own" on public.notes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "notes_update_own" on public.notes;
create policy "notes_update_own" on public.notes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "notes_delete_own" on public.notes;
create policy "notes_delete_own" on public.notes for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "files_select_own" on public.files;
create policy "files_select_own" on public.files for select to authenticated using (auth.uid() = user_id);
drop policy if exists "files_insert_own" on public.files;
create policy "files_insert_own" on public.files for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "files_update_own" on public.files;
create policy "files_update_own" on public.files for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "files_delete_own" on public.files;
create policy "files_delete_own" on public.files for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "journal_entries_select_own" on public.journal_entries;
create policy "journal_entries_select_own" on public.journal_entries for select to authenticated using (auth.uid() = user_id);
drop policy if exists "journal_entries_insert_own" on public.journal_entries;
create policy "journal_entries_insert_own" on public.journal_entries for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "journal_entries_update_own" on public.journal_entries;
create policy "journal_entries_update_own" on public.journal_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "journal_entries_delete_own" on public.journal_entries;
create policy "journal_entries_delete_own" on public.journal_entries for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own" on public.transactions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own" on public.transactions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own" on public.transactions for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "budgets_select_own" on public.budgets;
create policy "budgets_select_own" on public.budgets for select to authenticated using (auth.uid() = user_id);
drop policy if exists "budgets_insert_own" on public.budgets;
create policy "budgets_insert_own" on public.budgets for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "budgets_update_own" on public.budgets;
create policy "budgets_update_own" on public.budgets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "budgets_delete_own" on public.budgets;
create policy "budgets_delete_own" on public.budgets for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "time_entries_select_own" on public.time_entries;
create policy "time_entries_select_own" on public.time_entries for select to authenticated using (auth.uid() = user_id);
drop policy if exists "time_entries_insert_own" on public.time_entries;
create policy "time_entries_insert_own" on public.time_entries for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "time_entries_update_own" on public.time_entries;
create policy "time_entries_update_own" on public.time_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "time_entries_delete_own" on public.time_entries;
create policy "time_entries_delete_own" on public.time_entries for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "focus_sessions_select_own" on public.focus_sessions;
create policy "focus_sessions_select_own" on public.focus_sessions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "focus_sessions_insert_own" on public.focus_sessions;
create policy "focus_sessions_insert_own" on public.focus_sessions for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "focus_sessions_update_own" on public.focus_sessions;
create policy "focus_sessions_update_own" on public.focus_sessions for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "focus_sessions_delete_own" on public.focus_sessions;
create policy "focus_sessions_delete_own" on public.focus_sessions for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "reminders_select_own" on public.reminders;
create policy "reminders_select_own" on public.reminders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "reminders_insert_own" on public.reminders;
create policy "reminders_insert_own" on public.reminders for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "reminders_update_own" on public.reminders;
create policy "reminders_update_own" on public.reminders for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "reminders_delete_own" on public.reminders;
create policy "reminders_delete_own" on public.reminders for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "contacts_select_own" on public.contacts;
create policy "contacts_select_own" on public.contacts for select to authenticated using (auth.uid() = user_id);
drop policy if exists "contacts_insert_own" on public.contacts;
create policy "contacts_insert_own" on public.contacts for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "contacts_update_own" on public.contacts;
create policy "contacts_update_own" on public.contacts for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "contacts_delete_own" on public.contacts;
create policy "contacts_delete_own" on public.contacts for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "places_select_own" on public.places;
create policy "places_select_own" on public.places for select to authenticated using (auth.uid() = user_id);
drop policy if exists "places_insert_own" on public.places;
create policy "places_insert_own" on public.places for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "places_update_own" on public.places;
create policy "places_update_own" on public.places for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "places_delete_own" on public.places;
create policy "places_delete_own" on public.places for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "tags_select_own" on public.tags;
create policy "tags_select_own" on public.tags for select to authenticated using (auth.uid() = user_id);
drop policy if exists "tags_insert_own" on public.tags;
create policy "tags_insert_own" on public.tags for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "tags_update_own" on public.tags;
create policy "tags_update_own" on public.tags for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "tags_delete_own" on public.tags;
create policy "tags_delete_own" on public.tags for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "entity_tags_select_own" on public.entity_tags;
create policy "entity_tags_select_own" on public.entity_tags for select to authenticated using (auth.uid() = user_id);
drop policy if exists "entity_tags_insert_own" on public.entity_tags;
create policy "entity_tags_insert_own" on public.entity_tags for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "entity_tags_update_own" on public.entity_tags;
create policy "entity_tags_update_own" on public.entity_tags for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "entity_tags_delete_own" on public.entity_tags;
create policy "entity_tags_delete_own" on public.entity_tags for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications for select to authenticated using (auth.uid() = user_id);
drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own" on public.notifications for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "activity_logs_select_own" on public.activity_logs;
create policy "activity_logs_select_own" on public.activity_logs for select to authenticated using (auth.uid() = user_id);
drop policy if exists "activity_logs_insert_own" on public.activity_logs;
create policy "activity_logs_insert_own" on public.activity_logs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "activity_logs_update_own" on public.activity_logs;
create policy "activity_logs_update_own" on public.activity_logs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "activity_logs_delete_own" on public.activity_logs;
create policy "activity_logs_delete_own" on public.activity_logs for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own" on public.user_settings for select to authenticated using (auth.uid() = user_id);
drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own" on public.user_settings for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own" on public.user_settings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own" on public.user_settings for delete to authenticated using (auth.uid() = user_id);

-- ============================================================================
-- 신규 사용자 트리거
-- ============================================================================
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Storage 버킷 참고 (SQL Editor에서 주석을 해제해 사용하세요)
-- ============================================================================
-- insert into storage.buckets (id, name, public) values ('lifeos-files', 'lifeos-files', false) on conflict (id) do nothing;
-- create policy "lifeos_files_read_own" on storage.objects for select to authenticated
--   using (bucket_id = 'lifeos-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "lifeos_files_write_own" on storage.objects for insert to authenticated
--   with check (bucket_id = 'lifeos-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "lifeos_files_update_own" on storage.objects for update to authenticated
--   using (bucket_id = 'lifeos-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "lifeos_files_delete_own" on storage.objects for delete to authenticated
--   using (bucket_id = 'lifeos-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- 테이블 요약 (29개)
-- ============================================================================
--  1. profiles            2. calendars           3. events
--  4. tasks               5. task_subtasks       6. projects
--  7. project_tasks       8. goals               9. goal_milestones
-- 10. habits             11. habit_logs         12. routines
-- 13. routine_items      14. notes              15. folders
-- 16. files              17. journal_entries    18. transactions
-- 19. budgets (예산+저축)  20. time_entries      21. focus_sessions
-- 22. reminders          23. contacts           24. places
-- 25. tags               26. entity_tags        27. notifications
-- 28. activity_logs      29. user_settings
-- (참고: 루틴 실행 기록은 routines.logs(JSONB)에, 저축 목표는 budgets(kind='savings')에 함께 저장합니다.)
