-- Sample data for the three partner sign-ins (dev/aravind, IT-0082): EIT Direct (DL1), Sample Dealer
-- (DL2) and Gulf Track Solutions (DL3).
--   1. Stock: 10 devices and 10 SIM cards per partner, given to the partner by the Platform Admin but
--      not yet with a customer (Partner Portal › Device inventory has stock to assign).
--   2. Fleets: the partners' GPS Vehicle Tracking companies are topped up to 8 vehicles each; every
--      new vehicle has its vehicle details and a device with a SIM fitted (the Customer portal and View
--      as Customer show a real fleet). Sample Company A already has 12 and is not changed.
--   3. Live positions: none are stored. GPS Vehicle Tracking generates demo positions and statuses for
--      every vehicle (labelled "Demo data" on its screens), so the new vehicles show up moving or parked.
-- Invented vehicles, plates, IMEIs and ICCIDs only (CLAUDE.md §8). Ids continue from the current
-- highest (numbered tables). Every row carries a legacy_id starting with D005-, so running this file
-- again adds nothing. Data only (no structure change).
SET ROLE iotify_prototyper;

DO $$
DECLARE
  p record;
  c record;
  i int;
  n int;
  a_id bigint;
  d_id bigint;
  s_id bigint;
  tag text;
  cats text[] := array['Truck', 'Van', 'Pickup', 'Bus', 'Car', 'Tanker', 'Truck', 'Van'];
  kinds text[] := array['Heavy', 'Light', 'Light', 'Heavy', 'Light', 'Heavy', 'Heavy', 'Light'];
  makes text[] := array['Isuzu', 'Toyota', 'Nissan', 'Hino', 'Hyundai', 'Mercedes-Benz', 'Mitsubishi', 'Ford'];
  models text[] := array['NPR', 'Hiace', 'Navara', '300 Series', 'Elantra', 'Actros', 'Canter', 'Transit'];
  fuels text[] := array['Diesel', 'Diesel', 'Diesel', 'Diesel', 'Petrol', 'Diesel', 'Diesel', 'Diesel'];
  tanks int[] := array[200, 70, 80, 150, 50, 400, 100, 80];
BEGIN
  -- 1. stock per partner
  FOR p IN SELECT * FROM (VALUES ('DL1', 1), ('DL2', 2), ('DL3', 3)) AS t(dealer, k) LOOP
    FOR i IN 1..10 LOOP
      tag := 'D005-S-' || p.dealer || '-' || i;
      IF NOT EXISTS (SELECT 1 FROM core.sim_card WHERE legacy_id = tag) THEN
        SELECT coalesce(max(id), 0) + 1 INTO s_id FROM core.sim_card;
        INSERT INTO core.sim_card (id, public_id, iccid, msisdn, owner_dealer_id, network_id, identifier_type, billing, status, legacy_id)
        VALUES (s_id, gen_random_uuid(), '899660' || p.k || lpad((5000 + i)::text, 12, '0'), '+96655' || p.k || lpad((100 + i)::text, 6, '0'),
                p.dealer, 'NW01', 'ICCID', 'Bundled', 'ACTIVE', tag);
      END IF;
      tag := 'D005-D-' || p.dealer || '-' || i;
      IF NOT EXISTS (SELECT 1 FROM core.device WHERE legacy_id = tag) THEN
        SELECT coalesce(max(id), 0) + 1 INTO d_id FROM core.device;
        INSERT INTO core.device (id, public_id, imei, protocol, model, model_id, owner_dealer_id, status, active, legacy_id)
        VALUES (d_id, gen_random_uuid(), '35999' || p.k || '0' || lpad((5000 + i)::text, 8, '0'),
                'GENERIC', CASE WHEN i % 2 = 0 THEN 'FMC130' ELSE '4G GPS (own)' END, CASE WHEN i % 2 = 0 THEN 2 ELSE 1 END,
                p.dealer, 'IN_STOCK', true, tag);
      END IF;
    END LOOP;
  END LOOP;

  -- 2. fleets: GPS Vehicle Tracking companies of the three partners, topped up to 8 vehicles
  FOR c IN
    SELECT co.id, co.dealer_id, co.country_code,
           (SELECT count(*) FROM core.tracked_asset a WHERE a.company_id = co.id AND a.asset_type = 'VEHICLE') AS have
      FROM core.company co
     WHERE co.dealer_id IN ('DL1', 'DL2', 'DL3')
       AND EXISTS (SELECT 1 FROM core.subscriptions s WHERE s.buyer_id = co.id::text AND s.product_id = 'N004' AND s.status = 'Active')
     ORDER BY co.id
  LOOP
    n := 0;
    FOR i IN 1..8 LOOP
      tag := 'D005-A-' || c.id || '-' || i;
      IF EXISTS (SELECT 1 FROM core.tracked_asset WHERE legacy_id = tag) THEN CONTINUE; END IF;
      IF c.have + n >= 8 THEN EXIT; END IF;
      n := n + 1;
      SELECT coalesce(max(id), 0) + 1 INTO a_id FROM core.tracked_asset;
      INSERT INTO core.tracked_asset (id, public_id, company_id, asset_type, asset_type_id, code, name, status, legacy_id)
      VALUES (a_id, gen_random_uuid(), c.id, 'VEHICLE', 'AT1',
              CASE WHEN c.country_code = 'IN' THEN 'TN ' || (10 + i) || ' DM ' || (4100 + c.id * 10 + i)
                   ELSE 'KSA ' || (6000 + c.id * 37 + i * 11) END,
              cats[i] || ' ' || lpad((20 + i)::text, 2, '0'), 'ACTIVE', tag);
      INSERT INTO gps.vehicle_details (asset_id, category, vehicle_type, make, model, year, odometer_km, speed_limit_kmh, ownership, fuel_type, tank_capacity_l, tracking_type)
      VALUES (a_id, cats[i], kinds[i], makes[i], models[i], 2019 + (i % 6), 12000 + i * 9137 + c.id * 311, 80, 'Owned', fuels[i], tanks[i], 'Tracking');
      SELECT coalesce(max(id), 0) + 1 INTO s_id FROM core.sim_card;
      INSERT INTO core.sim_card (id, public_id, company_id, iccid, msisdn, owner_dealer_id, network_id, identifier_type, billing, status, legacy_id)
      VALUES (s_id, gen_random_uuid(), c.id, '899661' || lpad(c.id::text, 3, '0') || lpad((7000 + i)::text, 9, '0'),
              '+96656' || lpad(c.id::text, 3, '0') || lpad((200 + i)::text, 4, '0'),
              c.dealer_id, 'NW01', 'ICCID', 'Bundled', 'ACTIVE', 'D005-SV-' || c.id || '-' || i);
      SELECT coalesce(max(id), 0) + 1 INTO d_id FROM core.device;
      INSERT INTO core.device (id, public_id, company_id, imei, protocol, model, model_id, sim_card_id, owner_dealer_id, asset_id, status, active, legacy_id)
      VALUES (d_id, gen_random_uuid(), c.id, '35998' || lpad(c.id::text, 3, '0') || lpad((7000 + i)::text, 7, '0'),
              'GENERIC', CASE WHEN i % 2 = 0 THEN 'FMC130' ELSE '4G GPS (own)' END, CASE WHEN i % 2 = 0 THEN 2 ELSE 1 END,
              s_id, c.dealer_id, a_id, 'ACTIVE', true, 'D005-DV-' || c.id || '-' || i);
    END LOOP;
  END LOOP;
END $$;
