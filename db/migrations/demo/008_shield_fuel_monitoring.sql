-- Shield Security Services (company id 8) gets the Fuel Monitoring add-on (N005) of GPS Vehicle
-- Tracking, sold by Sample Dealer (DL2). Why (dev/irfan, 11 Dec 2026, company-based fuel logic): the
-- customer app shows fuel features only to companies with an active N005 subscription, and the
-- Partner Portal's design company paired with company 8 (Riyadh Cold Chain) has "GPS Fuel
-- Monitoring" among its solutions. Company 1 (Demo Logistics) already has N005 (SUB009); company 2
-- (Gulf Freight LLC) has Vehicle Solution only, so it gets none. Run after 004 (company 8's N004).
-- Partner Admin › Customers › Plan and solutions keeps it in step from then on (Add / Renew /
-- Remove "GPS Fuel Monitoring"). Data only (no structure change). The id is the next free SUBnnn.
-- Safe to run twice.
SET ROLE iotify_prototyper;

insert into core.subscriptions (id, seller_id, buyer_id, product_id, package_id, qty, tier, status)
select 'SUB' || lpad((coalesce(max(substring(id from 4)::int), 0) + 1)::text, 3, '0'),
       'DL2', '8', 'N005', null, 1, 'Standard', 'Active'
  from core.subscriptions
 where id ~ '^SUB[0-9]+$'
having not exists (select 1 from core.subscriptions where buyer_id = '8' and product_id = 'N005')
on conflict (id) do nothing;

RESET ROLE;
