-- Sample Company B (company id 2) and Shield Security Services (company id 8), the two companies of
-- Sample Dealer (DL2), get GPS Vehicle Tracking (N004), sold by DL2 (which has N004 from the platform,
-- SUB011). Why (dev/aravind, IT-0084): the Partner Portal's View as Customer opens the actual Customer
-- portal of the real company paired with each MVTS design company; Gulf Freight LLC and Riyadh Cold
-- Chain are GPS Vehicle Tracking customers paired with these two, which had no GPS Vehicle Tracking.
-- Data only (no structure change). The id is the next free SUBnnn. Safe to run twice.
SET ROLE iotify_prototyper;

insert into core.subscriptions (id, seller_id, buyer_id, product_id, package_id, qty, tier, status)
select 'SUB' || lpad((coalesce(max(substring(id from 4)::int), 0) + 1)::text, 3, '0'),
       'DL2', '2', 'N004', null, 1, 'Standard', 'Active'
  from core.subscriptions
 where id ~ '^SUB[0-9]+$'
having not exists (select 1 from core.subscriptions where buyer_id = '2' and product_id = 'N004')
on conflict (id) do nothing;

insert into core.subscriptions (id, seller_id, buyer_id, product_id, package_id, qty, tier, status)
select 'SUB' || lpad((coalesce(max(substring(id from 4)::int), 0) + 1)::text, 3, '0'),
       'DL2', '8', 'N004', null, 1, 'Standard', 'Active'
  from core.subscriptions
 where id ~ '^SUB[0-9]+$'
having not exists (select 1 from core.subscriptions where buyer_id = '8' and product_id = 'N004')
on conflict (id) do nothing;
