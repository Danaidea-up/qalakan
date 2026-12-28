create index matches_host on public.matches (host, created_at);
create index matches_guest on public.matches (guest, created_at);
