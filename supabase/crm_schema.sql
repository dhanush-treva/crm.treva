-- ============================================================
-- TREVA CRM — Complete Schema for Supabase CMR Project
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

create extension if not exists "uuid-ossp";

-- ── CRM Users ────────────────────────────────────────────────
create table if not exists crm_users (
  id          bigint primary key generated always as identity,
  uuid        uuid unique not null default uuid_generate_v4(),
  name        text not null,
  email       text unique not null,
  phone       text,
  role        text not null default 'sales',   -- admin / sales / manager
  avatar_url  text,
  status      boolean not null default true,
  last_login  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

-- ── Accounts ─────────────────────────────────────────────────
create table if not exists crm_accounts (
  id               bigint primary key generated always as identity,
  uuid             uuid unique not null default uuid_generate_v4(),
  account_name     text not null,
  industry         text,
  website          text,
  phone            text,
  email            text,
  address          text,
  city             text,
  state            text,
  country          text,
  owner_id         bigint references crm_users(id),
  logo_url         text,
  tags             text[],
  annual_revenue   numeric,
  employees_count  integer,
  business_type    text,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz
);

-- ── Contacts ─────────────────────────────────────────────────
create table if not exists crm_contacts (
  id          bigint primary key generated always as identity,
  uuid        uuid unique not null default uuid_generate_v4(),
  first_name  text not null,
  last_name   text,
  email       text,
  phone       text,
  mobile      text,
  job_title   text,
  account_id  bigint references crm_accounts(id),
  owner_id    bigint references crm_users(id),
  industry    text,
  source      text,
  tags        text[],
  status      text default 'New',  -- New / Qualified / Interested / Won / Lost
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

-- ── Deals ────────────────────────────────────────────────────
create table if not exists crm_deals (
  id                  bigint primary key generated always as identity,
  uuid                uuid unique not null default uuid_generate_v4(),
  deal_name           text not null,
  account_id          bigint references crm_accounts(id),
  contact_id          bigint references crm_contacts(id),
  owner_id            bigint references crm_users(id),
  value               numeric,
  currency            text default 'INR',
  stage               text not null default 'New',  -- New/Qualified/Interested/Opportunities/Won/Lost
  probability         integer,
  expected_close_date date,
  source              text,
  products            text[],
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz
);

-- ── Deal Comments (Jira-style) ───────────────────────────────
create table if not exists crm_deal_comments (
  id          bigint primary key generated always as identity,
  deal_id     bigint not null references crm_deals(id) on delete cascade,
  author_name text not null default 'Super Admin',
  comment     text not null,
  created_at  timestamptz not null default now()
);

-- ── Services (per account) ───────────────────────────────────
create table if not exists crm_services (
  id            bigint primary key generated always as identity,
  account_id    bigint references crm_accounts(id) on delete cascade,
  service_name  text not null,
  service_type  text default 'active',  -- active / requested / paused / cancelled
  monthly_cost  numeric,
  start_date    date,
  notes         text,
  created_at    timestamptz not null default now()
);

-- ── Activities ───────────────────────────────────────────────
create table if not exists crm_activities (
  id          bigint primary key generated always as identity,
  uuid        uuid unique not null default uuid_generate_v4(),
  type        text not null,            -- call / meeting / task / email
  subject     text not null,
  description text,
  deal_id     bigint references crm_deals(id),
  contact_id  bigint references crm_contacts(id),
  account_id  bigint references crm_accounts(id),
  status      text not null default 'open',  -- open / completed
  due_date    date,
  created_at  timestamptz not null default now()
);

-- ── Conversations ────────────────────────────────────────────
create table if not exists crm_conversations (
  id          bigint primary key generated always as identity,
  uuid        uuid unique not null default uuid_generate_v4(),
  contact_id  bigint references crm_contacts(id),
  account_id  bigint references crm_accounts(id),
  deal_id     bigint references crm_deals(id),
  channel     text not null,   -- email / whatsapp / phone
  direction   text not null,   -- incoming / outgoing
  subject     text,
  message     text,
  status      text,            -- sent / read / pending / replied
  created_at  timestamptz not null default now()
);

-- ── Invoices ─────────────────────────────────────────────────
create table if not exists crm_invoices (
  id               bigint primary key generated always as identity,
  invoice_number   text unique not null,
  invoice_prefix   text,               -- e.g. NSALON
  serial_number    integer not null default 1,
  invoice_type     text not null default 'INVOICE',  -- INVOICE / PROFORMA / QUOTATION
  account_id       bigint references crm_accounts(id),
  contact_id       bigint references crm_contacts(id),
  invoice_date     text not null,
  currency         text default 'INR',
  gst_rate         numeric default 18,
  status           text not null default 'Draft',  -- Draft / Pending / Paid / Overdue
  -- Company snapshot
  company_name     text,
  company_website  text,
  company_email    text,
  company_phone    text,
  sac_code         text,
  logo_url         text,
  watermark_text   text,
  watermark_size   integer default 75,
  -- Billing
  billed_to_name    text,
  billed_to_gstin   text,
  billed_to_address text,
  payment_to_name   text,
  payment_to_address text,
  -- Bank
  account_name  text,
  account_no    text,
  ifsc          text,
  pan           text,
  gstin         text,
  show_flags    jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz
);

create table if not exists crm_invoice_items (
  id          bigint primary key generated always as identity,
  invoice_id  bigint not null references crm_invoices(id) on delete cascade,
  description text not null,
  subtext     text,
  note        text,
  price       numeric not null default 0,
  qty         integer not null default 1,
  sort_order  integer default 0
);

-- Separate serial counters per prefix+type
create table if not exists crm_invoice_serials (
  id          bigint primary key generated always as identity,
  prefix      text not null,
  type        text not null default 'INVOICE',  -- INVOICE / PROFORMA
  last_seq    integer not null default 0,
  unique(prefix, type)
);

-- ── Custom Fields ────────────────────────────────────────────
create table if not exists crm_custom_fields (
  id          bigint primary key generated always as identity,
  module      text not null,       -- contacts / deals / accounts
  field_name  text not null,
  field_type  text not null,       -- text / number / dropdown
  options     text,
  is_required boolean default false,
  created_at  timestamptz not null default now()
);

-- ── Change Logs (Audit Trail) ────────────────────────────────
create table if not exists crm_change_logs (
  id           bigint primary key generated always as identity,
  module       text not null,   -- contact / account / deal / invoice / settings
  record_id    bigint,
  record_name  text,
  action       text not null,  -- created / updated / deleted / status_changed
  changes      jsonb,
  performed_by text default 'Super Admin',
  created_at   timestamptz not null default now()
);

-- ── Notifications ────────────────────────────────────────────
create table if not exists crm_notifications (
  id          bigint primary key generated always as identity,
  type        text not null,  -- update / success / warning / info / deal / contact
  title       text not null,
  message     text not null,
  link        text,           -- route to navigate on click
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ── CRM App Settings (persistent logo, company info) ─────────
create table if not exists crm_settings (
  id            bigint primary key generated always as identity,
  setting_key   text unique not null,
  setting_value text,
  description   text,
  updated_at    timestamptz default now()
);

-- ── Support Tickets ──────────────────────────────────────────
create table if not exists crm_support_tickets (
  id          bigint primary key generated always as identity,
  ticket_no   text unique not null,
  subject     text not null,
  description text,
  category    text,           -- billing / technical / general / feature
  priority    text default 'medium',  -- low / medium / high / urgent
  status      text default 'open',    -- open / in-progress / resolved / closed
  raised_by   text,
  contact     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

-- ── Seed default settings ────────────────────────────────────
insert into crm_settings (setting_key, setting_value, description) values
  ('company_name',        'TREVA',                                     'Company display name'),
  ('company_website',     'www.treva.in',                              'Company website'),
  ('company_email',       'info@treva.in',                             'Company email'),
  ('company_phone',       '+91-7022922526',                            'Company phone'),
  ('company_address',     '#93/2nd floor, 8th E cross, 14th Main, Attiguppe, Vijayanagar, Bengaluru 560040', 'Company address'),
  ('company_gstin',       '29AALCT7207L1ZQ',                           'Company GSTIN'),
  ('company_pan',         'AKMPS0771N',                                'Company PAN'),
  ('invoice_account_name','TREVAA 360 MARKETING PRIVATE LIMITED',      'Bank account name'),
  ('invoice_account_no',  '053561900002195',                           'Bank account number'),
  ('invoice_ifsc',        'YESB0000535',                               'Bank IFSC'),
  ('invoice_sac_code',    '998361',                                    'Default SAC code'),
  ('invoice_gst_rate',    '18',                                        'Default GST rate'),
  ('logo_url',            null,                                        'Company logo URL'),
  ('payment_to_name',     'TREVAA 360 MARKETING PRIVATE LIMITED',      'Payment to company name'),
  ('payment_to_address',  '#93/2nd floor, 8th E cross, 14th Main, Attiguppe, Vijayanagar, Bengaluru 560040', 'Payment to address')
on conflict (setting_key) do nothing;

-- ── Seed sample notifications ────────────────────────────────
insert into crm_notifications (type, title, message, link, read) values
  ('success', 'Welcome to Treva CRM', 'Super admin panel is now connected to Supabase.', '/superadmin/dashboard', false),
  ('info',    'Setup your company profile', 'Go to Settings to add your logo and company details.', '/superadmin/settings', false)
on conflict do nothing;

-- ── Disable RLS for all CRM tables (enable later with policies) ──
alter table crm_users            disable row level security;
alter table crm_accounts         disable row level security;
alter table crm_contacts         disable row level security;
alter table crm_deals            disable row level security;
alter table crm_deal_comments    disable row level security;
alter table crm_services         disable row level security;
alter table crm_activities       disable row level security;
alter table crm_conversations    disable row level security;
alter table crm_invoices         disable row level security;
alter table crm_invoice_items    disable row level security;
alter table crm_invoice_serials  disable row level security;
alter table crm_custom_fields    disable row level security;
alter table crm_change_logs      disable row level security;
alter table crm_notifications    disable row level security;
alter table crm_settings         disable row level security;
alter table crm_support_tickets  disable row level security;
