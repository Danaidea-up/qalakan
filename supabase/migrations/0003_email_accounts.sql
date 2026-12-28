-- Players now need an email account; the profile is made from the name and picture chosen at sign-up.
create or replace function public.new_player() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text; a text;
begin
  if new.is_anonymous then raise exception 'accounts only'; end if;
  n := btrim(left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'name', ''), '[<>[:cntrl:]]', '', 'g')), 14));
  a := coalesce(new.raw_user_meta_data ->> 'avatar', '');
  insert into public.profiles (id, name, avatar)
  values (new.id, case when n = '' then 'یاریزان' else n end, case when a ~ '^[a-z]{2,20}$' then a else 'shmsher' end)
  on conflict do nothing;
  return new;
end $$;
