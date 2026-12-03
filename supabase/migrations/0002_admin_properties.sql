-- Admin console (M4–5, pulled forward): staff allowlist, write policies,
-- a flat listing view for the site, and photo storage.

-- Staff allowed into /admin. Not readable by anyone through the API.
create table admin_emails (
  email text primary key
);
alter table admin_emails enable row level security;

insert into admin_emails (email) values ('nani.ajay@gmail.com');

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from admin_emails
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Fields the site already models but the M0 schema lacked
alter table properties
  add column property_type text not null default 'residential'
    check (property_type in ('residential', 'commercial')),
  add column listing_type text not null default 'rent'
    check (listing_type in ('rent', 'lease', 'sale'));

create policy "admins manage properties" on properties
  for all using (is_admin()) with check (is_admin());

create policy "admins manage units" on units
  for all using (is_admin()) with check (is_admin());

alter table audit_log enable row level security;
create policy "admins read audit log" on audit_log
  for select using (is_admin());
create policy "admins write audit log" on audit_log
  for insert with check (is_admin());

-- One unit per property for now. The view flattens the pair into the shape of
-- PropertySchema so repositories can swap from JSON without callers changing.
-- security_invoker keeps RLS in force: the public sees available listings only.
create view property_listings
with (security_invoker = true) as
select
  p.id,
  p.slug,
  p.title,
  p.locality,
  coalesce(p.address_line, '') as address_line,
  p.lat::float8 as lat,
  p.lng::float8 as lng,
  u.bhk::int as bhk,
  u.area_sqft as area_sqft,
  u.rent_monthly,
  u.deposit,
  u.furnishing::text as furnishing,
  to_char(u.available_from, 'YYYY-MM-DD') as available_from,
  p.amenities,
  coalesce(p.description, '') as description,
  p.images,
  p.status::text as status,
  p.property_type,
  p.listing_type,
  p.created_at,
  p.updated_at
from properties p
join lateral (
  select * from units where units.property_id = p.id order by created_at limit 1
) u on true;

-- Saves a property and its unit in one transaction and records who did it.
create or replace function admin_save_property(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  pid uuid := nullif(payload ->> 'id', '')::uuid;
  before_row jsonb;
  unit_state unit_status;
begin
  if not is_admin() then
    raise exception 'not allowed';
  end if;

  unit_state := case payload ->> 'status'
    when 'reserved' then 'reserved'::unit_status
    when 'rented' then 'occupied'::unit_status
    else 'vacant'::unit_status
  end;

  if pid is null then
    insert into properties (
      slug, title, locality, address_line, lat, lng, description,
      amenities, images, status, property_type, listing_type
    ) values (
      payload ->> 'slug', payload ->> 'title', payload ->> 'locality',
      payload ->> 'address_line', (payload ->> 'lat')::numeric, (payload ->> 'lng')::numeric,
      payload ->> 'description', coalesce(payload -> 'amenities', '[]'::jsonb),
      coalesce(payload -> 'images', '[]'::jsonb), (payload ->> 'status')::property_status,
      payload ->> 'property_type', payload ->> 'listing_type'
    ) returning id into pid;

    insert into units (
      property_id, bhk, area_sqft, rent_monthly, deposit, furnishing, available_from, status
    ) values (
      pid, (payload ->> 'bhk')::smallint, (payload ->> 'area_sqft')::int,
      (payload ->> 'rent_monthly')::int, (payload ->> 'deposit')::int,
      (payload ->> 'furnishing')::furnishing_type, (payload ->> 'available_from')::date, unit_state
    );
  else
    select to_jsonb(l) into before_row from property_listings l where l.id = pid;
    if before_row is null then
      raise exception 'property not found';
    end if;

    update properties set
      slug = payload ->> 'slug',
      title = payload ->> 'title',
      locality = payload ->> 'locality',
      address_line = payload ->> 'address_line',
      lat = (payload ->> 'lat')::numeric,
      lng = (payload ->> 'lng')::numeric,
      description = payload ->> 'description',
      amenities = coalesce(payload -> 'amenities', '[]'::jsonb),
      images = coalesce(payload -> 'images', '[]'::jsonb),
      status = (payload ->> 'status')::property_status,
      property_type = payload ->> 'property_type',
      listing_type = payload ->> 'listing_type',
      updated_at = now()
    where id = pid;

    update units set
      bhk = (payload ->> 'bhk')::smallint,
      area_sqft = (payload ->> 'area_sqft')::int,
      rent_monthly = (payload ->> 'rent_monthly')::int,
      deposit = (payload ->> 'deposit')::int,
      furnishing = (payload ->> 'furnishing')::furnishing_type,
      available_from = (payload ->> 'available_from')::date,
      status = unit_state,
      updated_at = now()
    where property_id = pid;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, before, after)
  values (
    auth.uid(),
    case when before_row is null then 'create' else 'update' end,
    'property', pid, before_row, payload
  );

  return pid;
end;
$$;

-- Listing photos. Public to read (they appear on the site), admins to write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('property-images', 'property-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']);

create policy "admins upload property images" on storage.objects
  for insert with check (bucket_id = 'property-images' and is_admin());
create policy "admins update property images" on storage.objects
  for update using (bucket_id = 'property-images' and is_admin());
create policy "admins delete property images" on storage.objects
  for delete using (bucket_id = 'property-images' and is_admin());
