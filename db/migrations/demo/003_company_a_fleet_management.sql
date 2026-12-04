-- Sample Company A (gps company id 1) gets Fleet Management (N003), so its "My apps" shows the
-- Fleet Management card next to GPS Vehicle Tracking. Sold by dealer DL1, like its Vehicle
-- Tracking subscription (SUB015). Data only (no structure change). Safe to run twice.
SET ROLE iotify_prototyper;

insert into core.subscriptions (id, seller_id, buyer_id, product_id, package_id, qty, tier, status)
select 'SUB062', 'DL1', '1', 'N003', null, 1, 'Standard', 'Active'
 where not exists (select 1 from core.subscriptions where buyer_id = '1' and product_id = 'N003')
on conflict (id) do nothing;
