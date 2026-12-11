-- Sample data for Fleet Management's Manage screens (Sample Company A, gps company id 1), dev/azeem,
-- 7 Dec 2026. Invented demo records only (no real businesses or people) for the tables of
-- db/migrations/core/034_fleet_management_manage.sql, on Company A's 12 vehicles (core.tracked_asset
-- 1, 2, 56-65) and operators OP1-OP7. Dates sit around 7 Dec 2026, so some documents, policies and
-- services are expired, due or due soon (for the alerts and reports). Data only; safe to run twice.
SET ROLE iotify_dev;

insert into gps.fleet_fuel_expenses (id, company_id, asset_id, operator_id, filled_on, fuel_type, quantity_l, rate_per_l, amount, odometer_km, full_tank, station, payment_mode, receipt_no, notes) values
  ('C1-FUE-1001', 1, 1, 'OP1', '2026-09-13', 'Diesel', 137, 94.5, 12946.5, 42563, 'Yes', 'Highway Fuels Exit 9', 'UPI', 'RC-521106', null),
  ('C1-FUE-1002', 1, 2, 'OP2', '2026-10-06', 'Diesel', 151, 89.6, 13529.6, 169483, 'Yes', 'Depot Fuel Bay', 'UPI', 'RC-619689', null),
  ('C1-FUE-1003', 1, 56, 'OP3', '2026-10-27', 'Diesel', 149, 89.6, 13350.4, 82470, 'Yes', 'City Fuel Point', 'Fuel Card', 'RC-367875', null),
  ('C1-FUE-1004', 1, 57, 'OP4', '2026-10-01', 'Diesel', 88, 96.2, 8465.6, 71922, 'Yes', 'Northgate Fuels', 'Fuel Card', 'RC-346141', null),
  ('C1-FUE-1005', 1, 58, 'OP5', '2026-11-13', 'Diesel', 105, 97.8, 10269, 143235, 'Yes', 'Highway Fuels Exit 9', 'Cash', 'RC-409710', null),
  ('C1-FUE-1006', 1, 59, 'OP6', '2026-11-17', 'Diesel', 118, 89.6, 10572.8, 116148, 'Yes', 'City Fuel Point', 'Cash', 'RC-481555', null),
  ('C1-FUE-1007', 1, 60, 'OP7', '2026-11-09', 'Petrol', 76, 97.8, 7432.8, 88133, 'Yes', 'Northgate Fuels', 'UPI', 'RC-670914', null),
  ('C1-FUE-1008', 1, 61, 'OP1', '2026-08-16', 'Diesel', 100, 97.8, 9780, 146513, 'Yes', 'City Fuel Point', 'Company Account', 'RC-415529', null),
  ('C1-FUE-1009', 1, 62, 'OP2', '2026-08-23', 'Diesel', 76, 96.2, 7311.2, 146988, 'Yes', 'Highway Fuels Exit 9', 'Company Account', 'RC-238214', null),
  ('C1-FUE-1010', 1, 63, 'OP3', '2026-09-22', 'Diesel', 44, 89.6, 3942.4, 117384, 'Yes', 'Ring Road Petro Station', 'Fuel Card', 'RC-929683', null),
  ('C1-FUE-1011', 1, 64, 'OP4', '2026-08-20', 'Petrol', 146, 89.6, 13081.6, 137300, 'No', 'Highway Fuels Exit 9', 'Cash', 'RC-168435', null),
  ('C1-FUE-1012', 1, 65, 'OP5', '2026-09-09', 'Diesel', 35, 97.8, 3423, 130233, 'Yes', 'Depot Fuel Bay', 'Cash', 'RC-893878', null),
  ('C1-FUE-1013', 1, 1, 'OP6', '2026-11-22', 'Diesel', 64, 96.2, 6156.8, 43405, 'Yes', 'Highway Fuels Exit 9', 'Credit Card', 'RC-673239', null),
  ('C1-FUE-1014', 1, 2, 'OP7', '2026-11-14', 'Diesel', 151, 94.5, 14269.5, 170328, 'Yes', 'Ring Road Petro Station', 'UPI', 'RC-339644', null),
  ('C1-FUE-1015', 1, 56, 'OP1', '2026-11-30', 'Diesel', 63, 94.5, 5953.5, 83130, 'Yes', 'Depot Fuel Bay', 'UPI', 'RC-548368', null),
  ('C1-FUE-1016', 1, 57, 'OP2', '2026-11-21', 'Diesel', 39, 94.5, 3685.5, 72778, 'Yes', 'Northgate Fuels', 'Fuel Card', 'RC-894822', null),
  ('C1-FUE-1017', 1, 58, 'OP3', '2026-09-06', 'Diesel', 143, 89.6, 12812.8, 144110, 'Yes', 'City Fuel Point', 'UPI', 'RC-893994', null),
  ('C1-FUE-1018', 1, 59, 'OP4', '2026-08-22', 'Diesel', 85, 94.5, 8032.5, 116721, 'Yes', 'City Fuel Point', 'UPI', 'RC-761403', null),
  ('C1-FUE-1019', 1, 60, 'OP5', '2026-11-13', 'Diesel', 77, 97.8, 7530.6, 88715, 'Yes', 'Northgate Fuels', 'UPI', 'RC-884972', null),
  ('C1-FUE-1020', 1, 61, 'OP6', '2026-11-20', 'Diesel', 150, 94.5, 14175, 147218, 'Yes', 'Depot Fuel Bay', 'Credit Card', 'RC-533864', null),
  ('C1-FUE-1021', 1, 62, 'OP7', '2026-09-18', 'Petrol', 58, 96.2, 5579.6, 147429, 'Yes', 'Ring Road Petro Station', 'UPI', 'RC-426207', null),
  ('C1-FUE-1022', 1, 63, 'OP1', '2026-10-02', 'Diesel', 129, 94.5, 12190.5, 117898, 'Yes', 'City Fuel Point', 'Cash', 'RC-693614', null),
  ('C1-FUE-1023', 1, 64, 'OP2', '2026-08-30', 'Petrol', 89, 94.5, 8410.5, 138075, 'Yes', 'Depot Fuel Bay', 'Credit Card', 'RC-122692', null),
  ('C1-FUE-1024', 1, 65, 'OP3', '2026-08-21', 'Diesel', 131, 97.8, 12811.8, 130981, 'No', 'Highway Fuels Exit 9', 'Fuel Card', 'RC-197410', null),
  ('C1-FUE-1025', 1, 1, 'OP4', '2026-08-15', 'Diesel', 45, 94.5, 4252.5, 44088, 'No', 'Highway Fuels Exit 9', 'Cash', 'RC-707420', null),
  ('C1-FUE-1026', 1, 2, 'OP5', '2026-10-17', 'Diesel', 65, 96.2, 6253, 171225, 'Yes', 'Depot Fuel Bay', 'Cash', 'RC-474793', null),
  ('C1-FUE-1027', 1, 56, 'OP6', '2026-08-12', 'Diesel', 42, 94.5, 3969, 83925, 'No', 'Northgate Fuels', 'Company Account', 'RC-209947', null),
  ('C1-FUE-1028', 1, 57, 'OP7', '2026-11-27', 'Diesel', 61, 97.8, 5965.8, 73221, 'No', 'Depot Fuel Bay', 'Company Account', 'RC-532569', null),
  ('C1-FUE-1029', 1, 58, 'OP1', '2026-10-30', 'Diesel', 160, 94.5, 15120, 144687, 'No', 'Highway Fuels Exit 9', 'Company Account', 'RC-182210', null),
  ('C1-FUE-1030', 1, 59, 'OP2', '2026-09-06', 'Diesel', 64, 89.6, 5734.4, 117499, 'Yes', 'Northgate Fuels', 'Credit Card', 'RC-820860', null)
on conflict (id) do nothing;

insert into gps.fleet_maintenance_expenses (id, company_id, asset_id, operator_id, service_date, maintenance_type, workshop, odometer_km, labour_cost, parts_cost, tax_amount, total_amount, invoice_no, payment_mode, status, downtime_days, description, notes) values
  ('C1-MNT-1001', 1, 1, 'OP1', '2026-10-16', 'Engine Repair', 'Prime Auto Care', 42100, 4300, 13000, 3114, 20414, null, 'Credit Card', 'In Progress', 3, 'Inspection and repair after driver complaint', null),
  ('C1-MNT-1002', 1, 59, 'OP2', '2026-08-19', 'Brake Repair', 'Metro Truck Services', 114118, 4300, 14300, 3348, 21948, null, 'Cash', 'In Progress', 3, 'Fault found and repaired', null),
  ('C1-MNT-1003', 1, 64, 'OP3', '2026-12-12', 'Electrical', 'Main Depot Service Bay', 136704, 5800, 21500, 4914, 32214, null, 'Cash', 'Scheduled', 4, 'Inspection and repair after driver complaint', null),
  ('C1-MNT-1004', 1, 57, 'OP4', '2026-11-06', 'Body Work', 'Exit 9 Workshop', 70027, 5800, 17600, 4212, 27612, 'INV-28329', 'Cash', 'Completed', 5, 'Inspection and repair after driver complaint', null),
  ('C1-MNT-1005', 1, 62, 'OP5', '2026-10-02', 'Suspension', 'Metro Truck Services', 145175, 4500, 12300, 3024, 19824, 'INV-89895', 'Company Account', 'Completed', 4, 'Fault found and repaired', null),
  ('C1-MNT-1006', 1, 2, 'OP6', '2026-09-10', 'Clutch & Gearbox', 'Exit 9 Workshop', 167629, 2800, 4900, 1386, 9086, 'INV-85764', 'Credit Card', 'Completed', 4, 'Parts ordered, repair under way', null),
  ('C1-MNT-1007', 1, 60, 'OP7', '2026-07-21', 'AC Repair', 'Main Depot Service Bay', 88188, 1400, 7400, 1584, 10384, 'INV-51782', 'Company Account', 'Completed', 4, 'Parts ordered, repair under way', null),
  ('C1-MNT-1008', 1, 65, 'OP1', '2026-07-17', 'Breakdown', 'Quick Fix Garage', 130281, 1700, 5400, 1278, 8378, 'INV-29346', 'Credit Card', 'Completed', 0, 'Parts ordered, repair under way', null),
  ('C1-MNT-1009', 1, 58, 'OP2', '2026-11-18', 'Accident Repair', 'Exit 9 Workshop', 141828, 3900, 16800, 3726, 24426, 'INV-96404', 'Credit Card', 'Completed', 4, 'Parts ordered, repair under way', null),
  ('C1-MNT-1010', 1, 63, 'OP3', '2026-09-08', 'Engine Repair', 'Main Depot Service Bay', 117717, 4500, 16400, 3762, 24662, 'INV-69061', 'Company Account', 'Completed', 4, 'Fault found and repaired', null),
  ('C1-MNT-1011', 1, 56, 'OP4', '2026-09-03', 'Brake Repair', 'Metro Truck Services', 82967, 1900, 14000, 2862, 18762, 'INV-92441', 'Company Account', 'Completed', 4, 'Fault found and repaired', null),
  ('C1-MNT-1012', 1, 61, 'OP5', '2026-08-08', 'Electrical', 'Main Depot Service Bay', 143540, 4900, 14900, 3564, 23364, 'INV-60068', 'Cash', 'Completed', 2, 'Parts ordered, repair under way', null),
  ('C1-MNT-1013', 1, 1, 'OP6', '2026-07-23', 'Body Work', 'Metro Truck Services', 43327, 4900, 16300, 3816, 25016, 'INV-77576', 'Company Account', 'Completed', 0, 'Parts ordered, repair under way', null),
  ('C1-MNT-1014', 1, 59, 'OP7', '2026-11-26', 'Suspension', 'Exit 9 Workshop', 113736, 5800, 2100, 1422, 9322, 'INV-89580', 'Cash', 'Completed', 1, 'Replaced worn parts and road tested', null),
  ('C1-MNT-1015', 1, 64, 'OP1', '2026-09-14', 'Clutch & Gearbox', 'Main Depot Service Bay', 136783, 900, 10900, 2124, 13924, 'INV-58475', 'Company Account', 'Completed', 0, 'Replaced worn parts and road tested', null),
  ('C1-MNT-1016', 1, 57, 'OP2', '2026-09-28', 'AC Repair', 'Metro Truck Services', 70308, 1200, 14200, 2772, 18172, 'INV-60862', 'Cash', 'Completed', 2, 'Inspection and repair after driver complaint', null)
on conflict (id) do nothing;

insert into gps.fleet_preventive_maintenance (id, company_id, asset_id, service_task, interval_km, interval_days, last_service_date, last_service_km, next_due_date, next_due_km, estimated_cost, actual_cost, workshop, status, reminder_days, notes) values
  ('C1-PMS-1001', 1, 1, 'Engine Oil Change', 10000, 180, '2026-05-17', 36923, '2026-11-13', 46923, 4500, null, 'Metro Truck Services', 'Overdue', 30, null),
  ('C1-PMS-1002', 1, 2, 'Oil & Air Filter', 15000, 180, '2026-07-29', 163803, '2027-01-25', 178803, 2200, null, 'Main Depot Service Bay', 'Upcoming', 7, null),
  ('C1-PMS-1003', 1, 56, 'Brake Inspection', 20000, 365, '2026-02-20', 77751, '2027-02-20', 97751, 1800, null, 'Prime Auto Care', 'Upcoming', 15, null),
  ('C1-PMS-1004', 1, 57, 'Wheel Alignment & Balancing', 10000, 120, '2026-10-04', 68265, '2027-02-01', 78265, 1500, null, 'Main Depot Service Bay', 'Upcoming', 7, null),
  ('C1-PMS-1005', 1, 58, 'Coolant Flush', 40000, 730, '2026-09-29', 140853, '2028-09-28', 180853, 3200, null, 'Exit 9 Workshop', 'Upcoming', 7, null),
  ('C1-PMS-1006', 1, 59, 'Battery Health Check', null, 90, '2026-09-17', 115496, '2026-12-16', null, 500, null, 'Main Depot Service Bay', 'Due', 7, null),
  ('C1-PMS-1007', 1, 60, 'General Service', 20000, 365, '2026-01-09', 80759, '2027-01-09', 100759, 9500, 9240, 'Quick Fix Garage', 'Completed', 7, null),
  ('C1-PMS-1008', 1, 61, 'Transmission Oil', 60000, 730, '2026-01-29', 138952, '2028-01-29', 198952, 6500, null, 'Quick Fix Garage', 'Upcoming', 7, null),
  ('C1-PMS-1009', 1, 62, 'Engine Oil Change', 10000, 180, '2026-05-12', 144785, '2026-11-08', 154785, 4500, null, 'Quick Fix Garage', 'Overdue', 15, null),
  ('C1-PMS-1010', 1, 63, 'Oil & Air Filter', 15000, 180, '2026-11-21', 115517, '2027-05-20', 130517, 2200, null, 'Quick Fix Garage', 'Upcoming', 30, null),
  ('C1-PMS-1011', 1, 64, 'Brake Inspection', 20000, 365, '2026-08-23', 130214, '2027-08-23', 150214, 1800, null, 'Metro Truck Services', 'Upcoming', 7, null),
  ('C1-PMS-1012', 1, 65, 'Wheel Alignment & Balancing', 10000, 120, '2026-09-24', 127590, '2027-01-22', 137590, 1500, null, 'Exit 9 Workshop', 'Upcoming', 30, null),
  ('C1-PMS-1013', 1, 1, 'Coolant Flush', 40000, 730, '2025-02-12', 37662, '2027-02-12', 77662, 3200, null, 'Prime Auto Care', 'Upcoming', 30, null),
  ('C1-PMS-1014', 1, 2, 'Battery Health Check', null, 90, '2026-08-29', 163720, '2026-11-27', null, 500, 885, 'Metro Truck Services', 'Completed', 30, null),
  ('C1-PMS-1015', 1, 56, 'General Service', 20000, 365, '2026-08-09', 77228, '2027-08-09', 97228, 9500, null, 'Exit 9 Workshop', 'Upcoming', 30, null),
  ('C1-PMS-1016', 1, 57, 'Transmission Oil', 60000, 730, '2026-07-28', 65458, '2028-07-27', 125458, 6500, null, 'Quick Fix Garage', 'Upcoming', 30, null),
  ('C1-PMS-1017', 1, 58, 'Engine Oil Change', 10000, 180, '2026-08-26', 137321, '2027-02-22', 147321, 4500, null, 'Metro Truck Services', 'Upcoming', 7, null),
  ('C1-PMS-1018', 1, 59, 'Oil & Air Filter', 15000, 180, '2026-10-12', 114935, '2027-04-10', 129935, 2200, null, 'Main Depot Service Bay', 'Upcoming', 15, null)
on conflict (id) do nothing;

insert into gps.fleet_tyre_expenses (id, company_id, asset_id, tyre_date, activity, tyre_position, brand, tyre_size, serial_no, quantity, unit_cost, total_amount, odometer_km, expected_life_km, vendor, warranty_until, notes) values
  ('C1-TYR-1001', 1, 1, '2026-07-23', 'New Fitment', 'Spare', 'Highway Pro', '295/80 R22.5', 'TS6062244', 4, 19700, 78800, 38571, 80000, 'City Tyre House', '2028-12-02', null),
  ('C1-TYR-1002', 1, 61, '2026-09-17', 'Replacement', 'Front Right', 'DuraTread', '10.00 R20', 'TS3676521', 3, 15500, 46500, 144163, 80000, 'City Tyre House', '2029-04-12', null),
  ('C1-TYR-1003', 1, 56, '2026-09-01', 'Puncture Repair', 'Rear Right Outer', 'DuraTread', '185/65 R15', null, 3, 300, 900, 81987, null, 'Wheel World Tyres', null, null),
  ('C1-TYR-1004', 1, 63, '2026-10-13', 'Rotation', 'All Wheels', null, '185/65 R15', null, 1, 800, 800, 107402, null, 'City Tyre House', null, null),
  ('C1-TYR-1005', 1, 58, '2026-10-03', 'Retreading', 'Front Left', 'Roadmax', '295/80 R22.5', null, 2, 14900, 29800, 138974, null, 'City Tyre House', null, null),
  ('C1-TYR-1006', 1, 65, '2026-08-26', 'Alignment', 'All Wheels', null, '215/75 R17.5', null, 1, 800, 800, 125491, null, 'Wheel World Tyres', null, null),
  ('C1-TYR-1007', 1, 60, '2026-10-18', 'New Fitment', 'Front Left', 'Roadmax', '215/75 R17.5', 'TS2796898', 4, 13600, 54400, 81423, 80000, 'Main Depot Service Bay', '2028-12-26', null),
  ('C1-TYR-1008', 1, 2, '2026-08-18', 'Replacement', 'Front Left', 'DuraTread', '185/65 R15', 'TS9019290', 2, 23800, 47600, 164266, 100000, 'Wheel World Tyres', '2029-05-22', null),
  ('C1-TYR-1009', 1, 62, '2026-10-17', 'Puncture Repair', 'Rear Right Inner', 'Highway Pro', '185/65 R15', null, 1, 200, 200, 140869, null, 'Wheel World Tyres', null, null),
  ('C1-TYR-1010', 1, 57, '2026-08-04', 'Rotation', 'All Wheels', null, '295/80 R22.5', null, 1, 1200, 1200, 63479, null, 'Main Depot Service Bay', null, null),
  ('C1-TYR-1011', 1, 64, '2026-10-17', 'Retreading', 'Front Left', 'DuraTread', '185/65 R15', null, 3, 25200, 75600, 130705, null, 'Main Depot Service Bay', null, null),
  ('C1-TYR-1012', 1, 59, '2026-11-27', 'Alignment', 'All Wheels', null, '185/65 R15', null, 1, 1300, 1300, 105727, null, 'Main Depot Service Bay', null, null),
  ('C1-TYR-1013', 1, 1, '2026-10-31', 'New Fitment', 'Rear Right Outer', 'DuraTread', '215/75 R17.5', 'TS1203413', 3, 18600, 55800, 33734, 80000, 'Main Depot Service Bay', '2028-01-26', null),
  ('C1-TYR-1014', 1, 61, '2026-09-05', 'Replacement', 'Rear Right Outer', 'Roadmax', '295/80 R22.5', 'TS5019628', 3, 25000, 75000, 142029, 60000, 'City Tyre House', '2028-12-23', null)
on conflict (id) do nothing;

insert into gps.fleet_insurance_policies (id, company_id, asset_id, policy_no, insurer, policy_type, start_date, end_date, premium_amount, insured_value, payment_mode, agent_name, agent_contact, reminder_days, status, notes) values
  ('C1-INS-1001', 1, 1, 'POL/2026/856332', 'Shield General Insurance', 'Comprehensive', '2025-11-25', '2026-11-25', 65000, 2200000, 'Company Account', 'Sara Thomas', '+91 9165885196', 30, 'Expired', null),
  ('C1-INS-1002', 1, 2, 'POL/2026/432509', 'SafeRoad Assurance', 'Third Party', '2025-12-16', '2026-12-16', 57000, 2700000, 'Credit Card', 'Kiran Rao', '+91 9908053234', 30, 'Active', null),
  ('C1-INS-1003', 1, 56, 'POL/2026/950706', 'SafeRoad Assurance', 'Zero Depreciation', '2025-12-28', '2026-12-28', 94000, 3100000, 'Credit Card', 'Kiran Rao', '+91 9147406308', 30, 'Active', null),
  ('C1-INS-1004', 1, 57, 'POL/2026/357840', 'Shield General Insurance', 'Zero Depreciation', '2026-01-21', '2027-01-21', 26000, 1500000, 'Credit Card', 'Ravi Menon', '+91 9344994764', 30, 'Active', null),
  ('C1-INS-1005', 1, 58, 'POL/2026/227005', 'Crescent Insurance Co.', 'Comprehensive', '2026-02-25', '2027-02-25', 66000, 3600000, 'Company Account', 'Nadia Farooq', '+91 9920145863', 30, 'Active', null),
  ('C1-INS-1006', 1, 59, 'POL/2026/791530', 'Crescent Insurance Co.', 'Comprehensive', '2026-04-06', '2027-04-06', 32000, 700000, 'Cheque', 'Sara Thomas', '+91 9348870771', 30, 'Active', null),
  ('C1-INS-1007', 1, 60, 'POL/2026/571062', 'Crescent Insurance Co.', 'Third Party', '2026-05-16', '2027-05-16', 79000, 600000, 'Company Account', 'Kiran Rao', '+91 9774402279', 30, 'Active', null),
  ('C1-INS-1008', 1, 61, 'POL/2026/179107', 'SafeRoad Assurance', 'Comprehensive', '2026-06-25', '2027-06-25', 78000, 3300000, 'Credit Card', 'Ravi Menon', '+91 9937347433', 30, 'Active', null),
  ('C1-INS-1009', 1, 62, 'POL/2026/998319', 'Unity Motor Insurance', 'Third Party', '2026-08-04', '2027-08-04', 30000, 4100000, 'Company Account', 'Sara Thomas', '+91 9727243350', 30, 'Active', null),
  ('C1-INS-1010', 1, 63, 'POL/2026/478991', 'SafeRoad Assurance', 'Zero Depreciation', '2026-09-13', '2027-09-13', 52000, 2800000, 'Credit Card', 'Ravi Menon', '+91 9254070680', 30, 'Active', null),
  ('C1-INS-1011', 1, 64, 'POL/2026/265940', 'Crescent Insurance Co.', 'Comprehensive', '2026-10-13', '2027-10-13', 95000, 2700000, 'Company Account', 'Sara Thomas', '+91 9557095960', 30, 'Active', null),
  ('C1-INS-1012', 1, 65, 'POL/2026/111809', 'Unity Motor Insurance', 'Zero Depreciation', '2026-11-12', '2027-11-12', 51000, 1400000, 'Company Account', 'Kiran Rao', '+91 9492147137', 30, 'Active', null)
on conflict (id) do nothing;

insert into gps.fleet_document_types (id, company_id, name, category, requires_expiry, reminder_days, mandatory, description, status) values
  ('C1-DT-01', 1, 'Registration Certificate (RC)', 'Vehicle', 'Yes', 30, 'Yes', 'Vehicle registration issued by the transport authority', 'Active'),
  ('C1-DT-02', 1, 'Pollution Under Control (PUC)', 'Compliance', 'Yes', 15, 'Yes', 'Emission test certificate', 'Active'),
  ('C1-DT-03', 1, 'Fitness Certificate', 'Compliance', 'Yes', 30, 'Yes', 'Vehicle fitness for commercial use', 'Active'),
  ('C1-DT-04', 1, 'Road Tax', 'Tax', 'Yes', 30, 'Yes', 'Road tax receipt', 'Active'),
  ('C1-DT-05', 1, 'National Permit', 'Permit', 'Yes', 30, 'No', 'Goods carriage permit', 'Active'),
  ('C1-DT-06', 1, 'Insurance Copy', 'Vehicle', 'Yes', 30, 'No', 'Copy of the insurance policy', 'Active'),
  ('C1-DT-07', 1, 'Purchase Invoice', 'Vehicle', 'No', null, 'No', 'Original purchase invoice', 'Active'),
  ('C1-DT-08', 1, 'Speed Governor Certificate', 'Compliance', 'Yes', 15, 'No', 'Speed limiting device certificate', 'Inactive')
on conflict (id) do nothing;

insert into gps.fleet_vehicle_documents (id, company_id, asset_id, document_type_id, document_no, issued_by, issue_date, expiry_date, renewal_cost, notes) values
  ('C1-VDC-1001', 1, 1, 'C1-DT-01', '01-849528', 'Regional Transport Office', '2019-12-22', '2029-12-19', null, null),
  ('C1-VDC-1002', 1, 1, 'C1-DT-02', '02-921482', 'Authorised Testing Centre', '2026-06-16', '2026-12-13', 600, null),
  ('C1-VDC-1003', 1, 1, 'C1-DT-03', '03-702410', 'Authorised Testing Centre', '2025-12-19', '2026-12-19', 7800, null),
  ('C1-VDC-1004', 1, 1, 'C1-DT-04', '04-347647', 'Authorised Testing Centre', '2026-01-01', '2027-01-01', 5000, null),
  ('C1-VDC-1005', 1, 2, 'C1-DT-01', '01-209994', 'Regional Transport Office', '2019-05-29', '2029-05-26', null, null),
  ('C1-VDC-1006', 1, 2, 'C1-DT-02', '02-152666', 'State Transport Department', '2026-07-20', '2027-01-16', 300, null),
  ('C1-VDC-1007', 1, 2, 'C1-DT-03', '03-299436', 'State Transport Department', '2026-02-15', '2027-02-15', 6400, null),
  ('C1-VDC-1008', 1, 56, 'C1-DT-01', '01-320874', 'Authorised Testing Centre', '2020-06-22', '2030-06-20', null, null),
  ('C1-VDC-1009', 1, 56, 'C1-DT-02', '02-775237', 'Authorised Testing Centre', '2026-11-07', '2027-05-06', 600, null),
  ('C1-VDC-1010', 1, 56, 'C1-DT-04', '04-262161', 'Regional Transport Office', '2026-10-03', '2027-10-03', 5600, null),
  ('C1-VDC-1011', 1, 57, 'C1-DT-01', '01-632835', 'State Transport Department', '2021-03-05', '2031-03-03', null, null),
  ('C1-VDC-1012', 1, 57, 'C1-DT-03', '03-595804', 'Authorised Testing Centre', '2027-04-21', '2028-04-20', 7900, null),
  ('C1-VDC-1013', 1, 57, 'C1-DT-04', '04-467151', 'State Transport Department', '2025-12-02', '2026-12-02', 8800, null),
  ('C1-VDC-1014', 1, 58, 'C1-DT-02', '02-765451', 'Authorised Testing Centre', '2026-06-16', '2026-12-13', 300, null),
  ('C1-VDC-1015', 1, 58, 'C1-DT-03', '03-964653', 'Authorised Testing Centre', '2025-12-19', '2026-12-19', 6900, null),
  ('C1-VDC-1016', 1, 58, 'C1-DT-04', '04-611000', 'State Transport Department', '2026-01-01', '2027-01-01', 8200, null),
  ('C1-VDC-1017', 1, 59, 'C1-DT-01', '01-532914', 'State Transport Department', '2020-03-14', '2030-03-12', null, null),
  ('C1-VDC-1018', 1, 59, 'C1-DT-02', '02-793394', 'Authorised Testing Centre', '2026-07-20', '2027-01-16', 500, null),
  ('C1-VDC-1019', 1, 59, 'C1-DT-03', '03-650699', 'Regional Transport Office', '2026-02-15', '2027-02-15', 3700, null),
  ('C1-VDC-1020', 1, 59, 'C1-DT-04', '04-783959', 'State Transport Department', '2026-03-12', '2027-03-12', 1700, null),
  ('C1-VDC-1021', 1, 60, 'C1-DT-01', '01-934724', 'Regional Transport Office', '2021-10-27', '2031-10-25', null, null),
  ('C1-VDC-1022', 1, 60, 'C1-DT-02', '02-957249', 'Authorised Testing Centre', '2026-11-07', '2027-05-06', 500, null),
  ('C1-VDC-1023', 1, 60, 'C1-DT-03', '03-874583', 'Authorised Testing Centre', '2026-07-15', '2027-07-15', 8400, null),
  ('C1-VDC-1024', 1, 61, 'C1-DT-01', '01-778754', 'State Transport Department', '2019-08-24', '2029-08-21', null, null),
  ('C1-VDC-1025', 1, 61, 'C1-DT-02', '02-729153', 'Regional Transport Office', '2027-06-10', '2027-12-07', 400, null),
  ('C1-VDC-1026', 1, 61, 'C1-DT-04', '04-171504', 'Regional Transport Office', '2025-12-02', '2026-12-02', 4300, null),
  ('C1-VDC-1027', 1, 62, 'C1-DT-01', '01-450318', 'Regional Transport Office', '2020-10-13', '2030-10-11', null, null),
  ('C1-VDC-1028', 1, 62, 'C1-DT-03', '03-457302', 'State Transport Department', '2025-12-19', '2026-12-19', 7500, null),
  ('C1-VDC-1029', 1, 62, 'C1-DT-04', '04-838391', 'Regional Transport Office', '2026-01-01', '2027-01-01', 4800, null),
  ('C1-VDC-1030', 1, 63, 'C1-DT-02', '02-614587', 'State Transport Department', '2026-07-20', '2027-01-16', 300, null),
  ('C1-VDC-1031', 1, 63, 'C1-DT-03', '03-205352', 'State Transport Department', '2026-02-15', '2027-02-15', 1800, null),
  ('C1-VDC-1032', 1, 63, 'C1-DT-04', '04-349038', 'State Transport Department', '2026-03-12', '2027-03-12', 2900, null),
  ('C1-VDC-1033', 1, 64, 'C1-DT-01', '01-897162', 'State Transport Department', '2023-08-26', '2033-08-23', null, null),
  ('C1-VDC-1034', 1, 64, 'C1-DT-02', '02-242463', 'State Transport Department', '2026-11-07', '2027-05-06', 500, null),
  ('C1-VDC-1035', 1, 64, 'C1-DT-03', '03-355238', 'State Transport Department', '2026-07-15', '2027-07-15', 3800, null),
  ('C1-VDC-1036', 1, 64, 'C1-DT-04', '04-451292', 'Regional Transport Office', '2026-10-03', '2027-10-03', 1500, null),
  ('C1-VDC-1037', 1, 65, 'C1-DT-01', '01-660587', 'State Transport Department', '2020-05-13', '2030-05-11', null, null),
  ('C1-VDC-1038', 1, 65, 'C1-DT-02', '02-128217', 'Authorised Testing Centre', '2027-06-10', '2027-12-07', 300, null),
  ('C1-VDC-1039', 1, 65, 'C1-DT-03', '03-197230', 'Authorised Testing Centre', '2027-04-21', '2028-04-20', 6600, null)
on conflict (id) do nothing;

insert into gps.fleet_incidents (id, company_id, asset_id, operator_id, incident_date, incident_time, incident_type, severity, location, description, third_party_involved, injuries, police_report_no, insurance_claim, claim_no, claim_amount, repair_cost, status, notes) values
  ('C1-INC-1001', 1, 2, 'OP3', '2026-09-02', '15:50', 'Accident', 'High', 'Ring Road junction', 'Minor collision at a signal, rear bumper damaged', 'Yes', 'None', 'FIR-3196/26', 'Yes', 'CLM-248939', 79000, 40000, 'Claim Filed', null),
  ('C1-INC-1002', 1, 58, 'OP4', '2026-11-08', '06:05', 'Breakdown', 'Medium', 'City market', 'Engine overheated on the highway, towed to workshop', 'No', 'None', null, 'No', null, null, 117000, 'Resolved', null),
  ('C1-INC-1003', 1, 61, 'OP5', '2026-11-15', '14:35', 'Traffic Violation', 'Low', 'Ring Road junction', 'Over-speeding challan received', 'No', 'None', null, 'No', null, null, null, 'Closed', null),
  ('C1-INC-1004', 1, 64, 'OP6', '2026-07-31', '16:35', 'Vandalism', 'Medium', 'Airport road', 'Side mirror broken while parked overnight', 'No', 'None', null, 'No', null, null, 84000, 'Under Investigation', null),
  ('C1-INC-1005', 1, 2, 'OP7', '2026-11-16', '12:20', 'Accident', 'Critical', 'Industrial Area Phase 2', 'Side impact with a car at an intersection', 'Yes', 'None', 'FIR-2340/26', 'Yes', 'CLM-464765', 147000, 78000, 'Under Investigation', null),
  ('C1-INC-1006', 1, 58, 'OP1', '2026-09-03', '19:50', 'Theft', 'High', 'City market', 'Battery and tools stolen from the parked vehicle', 'No', 'None', 'FIR-1028/26', 'Yes', 'CLM-409136', 174000, 81000, 'Reported', null),
  ('C1-INC-1007', 1, 61, 'OP2', '2026-08-25', '19:20', 'Fire', 'High', 'Main depot yard', 'Small wiring fire in the cabin, put out by the driver', 'No', 'None', null, 'Yes', 'CLM-424750', 106000, 3000, 'Resolved', null),
  ('C1-INC-1008', 1, 64, 'OP3', '2026-09-19', '06:35', 'Injury', 'Medium', 'Highway km 42', 'Helper hurt his hand while loading', 'No', 'Minor', null, 'No', null, null, 48000, 'Closed', null),
  ('C1-INC-1009', 1, 2, 'OP4', '2026-11-15', '13:05', 'Traffic Violation', 'Low', 'City market', 'Parking fine at the city market', 'No', 'None', null, 'No', null, null, null, 'Closed', null),
  ('C1-INC-1010', 1, 58, 'OP5', '2026-11-22', '06:50', 'Breakdown', 'Low', 'City market', 'Flat tyre on the ring road', 'No', 'None', null, 'No', null, null, 98000, 'Resolved', null)
on conflict (id) do nothing;

insert into gps.fleet_other_expenses (id, company_id, asset_id, operator_id, expense_date, category, amount, payment_mode, vendor, reference_no, description, notes) values
  ('C1-OTH-1001', 1, 56, 'OP1', '2026-08-26', 'Toll', 850, 'UPI', 'Highway toll plaza', 'REF-85088', 'Highway toll', null),
  ('C1-OTH-1002', 1, 61, 'OP2', '2026-10-22', 'Parking', 370, 'FASTag', null, 'REF-43645', 'Parking at the client site', null),
  ('C1-OTH-1003', 1, 1, 'OP3', '2026-12-04', 'Traffic Fine', 700, 'Cash', null, 'REF-12712', 'E-challan paid', null),
  ('C1-OTH-1004', 1, 59, 'OP4', '2026-09-29', 'Permit / Tax', 10790, 'Cash', null, 'REF-10567', 'State entry permit', null),
  ('C1-OTH-1005', 1, 64, 'OP5', '2026-12-02', 'Cleaning', 620, 'Company Account', 'Sparkle Car Wash', 'REF-89781', 'Full wash and interior cleaning', null),
  ('C1-OTH-1006', 1, 57, 'OP6', '2026-08-30', 'Driver Allowance', 2390, 'UPI', null, 'REF-59830', 'Night halt allowance', null),
  ('C1-OTH-1007', 1, 62, 'OP7', '2026-09-24', 'Accessories', 680, 'FASTag', 'Auto Parts Hub', 'REF-52606', 'Seat covers and floor mats', null),
  ('C1-OTH-1008', 1, 2, 'OP1', '2026-10-05', 'Miscellaneous', 1080, 'UPI', null, 'REF-67739', 'Sundry expense', null),
  ('C1-OTH-1009', 1, 60, 'OP2', '2026-10-08', 'Toll', 920, 'FASTag', 'Highway toll plaza', 'REF-86960', 'Highway toll', null),
  ('C1-OTH-1010', 1, 65, 'OP3', '2026-12-06', 'Parking', 60, 'UPI', null, 'REF-98250', 'Parking at the client site', null),
  ('C1-OTH-1011', 1, 58, 'OP4', '2026-11-13', 'Traffic Fine', 520, 'Cash', null, 'REF-13520', 'E-challan paid', null),
  ('C1-OTH-1012', 1, 63, 'OP5', '2026-10-15', 'Permit / Tax', 10760, 'UPI', null, 'REF-47006', 'State entry permit', null),
  ('C1-OTH-1013', 1, 56, 'OP6', '2026-08-27', 'Cleaning', 220, 'Company Account', 'Sparkle Car Wash', 'REF-88366', 'Full wash and interior cleaning', null),
  ('C1-OTH-1014', 1, 61, 'OP7', '2026-10-15', 'Driver Allowance', 1180, 'Cash', null, 'REF-67394', 'Night halt allowance', null),
  ('C1-OTH-1015', 1, 1, 'OP1', '2026-11-26', 'Accessories', 1960, 'UPI', 'Auto Parts Hub', 'REF-17264', 'Seat covers and floor mats', null),
  ('C1-OTH-1016', 1, 59, 'OP2', '2026-09-30', 'Miscellaneous', 1860, 'Cash', null, 'REF-91802', 'Sundry expense', null),
  ('C1-OTH-1017', 1, 64, 'OP3', '2026-11-08', 'Toll', 780, 'Cash', 'Highway toll plaza', 'REF-90487', 'Highway toll', null),
  ('C1-OTH-1018', 1, 57, 'OP4', '2026-09-23', 'Parking', 140, 'UPI', null, 'REF-41527', 'Parking at the client site', null),
  ('C1-OTH-1019', 1, 62, 'OP5', '2026-10-06', 'Traffic Fine', 1540, 'Company Account', null, 'REF-83860', 'E-challan paid', null),
  ('C1-OTH-1020', 1, 2, 'OP6', '2026-08-14', 'Permit / Tax', 13400, 'Cash', null, 'REF-34153', 'State entry permit', null)
on conflict (id) do nothing;
