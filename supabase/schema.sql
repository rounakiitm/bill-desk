-- Bill Desk schema — run once in Supabase SQL Editor

create extension if not exists "pgcrypto";

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  original_filename text not null,
  storage_path text not null,
  vendor text,
  bill_date date,
  total_amount numeric(14, 2),
  currency text not null default 'INR',
  category text,
  tax_amount numeric(14, 2),
  invoice_number text,
  line_items jsonb not null default '[]'::jsonb,
  raw_extract jsonb,
  status text not null default 'processing'
    check (status in ('processing', 'done', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists bills_created_at_idx on public.bills (created_at desc);
create index if not exists bills_status_idx on public.bills (status);
create index if not exists bills_vendor_idx on public.bills (vendor);
create index if not exists bills_bill_date_idx on public.bills (bill_date);
create index if not exists bills_category_idx on public.bills (category);

insert into storage.buckets (id, name, public)
values ('bills', 'bills', false)
on conflict (id) do nothing;
