// IT-0036. The four list modules of Manage (Vehicle, Device, SIM Card, Operator) exactly as the
// original page defines them: columns, form sections, fields, choice lists and empty values.
import type { ModuleDef, Values } from '../form/types';
import {
  AdditionalDevices,
  CategoryDetails,
  GeofencePicker,
  PRIMARY,
  SECONDARY,
  TrackingOptions,
  emptyTracker,
  type Catalogue,
  type ZoneItem,
} from './vehicleSections';

const text = (v: unknown) => (v == null ? undefined : String(v));

const VEHICLE_LISTS = {
  vehicleTypes: [
    'Light Duty',
    'Medium Duty',
    'Heavy Duty',
    'Passenger',
    'Commercial',
    'Construction',
    'Emergency',
    'Utility',
  ],
  colors: ['White', 'Black', 'Silver', 'Grey', 'Red', 'Blue', 'Green', 'Yellow', 'Orange', 'Brown'],
  ownership: ['Owned', 'Leased', 'Rented', 'Contractor'],
  // One fuel type (fuel design of 10 Dec 2026, 16:22).
  fuelTypes: ['Fuel'],
  trackingTypes: ['Tracking', 'Tracking + Dashcam', 'Tracking + Waste', 'Dashcam'],
  makes: [
    'Tata',
    'Ashok Leyland',
    'Mahindra',
    'Eicher',
    'BharatBenz',
    'Maruti Suzuki',
    'Toyota',
    'Hyundai',
    'Isuzu',
    'Volvo',
    'JCB',
    'Force Motors',
  ],
  models: [
    'Tata Ace',
    'Tata Signa 4825',
    'Tata LPT 1613',
    'Ashok Leyland Dost',
    'Ashok Leyland 2820',
    'Ashok Leyland Viking',
    'Mahindra Bolero Pickup',
    'Mahindra Furio 14',
    'Eicher Pro 2049',
    'Eicher Skyline',
    'BharatBenz 1617R',
    'Maruti Suzuki Eeco',
    'Toyota Innova Crysta',
    'Toyota Hilux',
    'Isuzu D-Max',
    'Force Traveller',
    'JCB 3DX',
  ],
};
export const OPERATOR_LISTS = {
  designations: ['Driver', 'Senior Driver', 'Helper', 'Supervisor', 'Technician'],
  licenseCategories: ['LMV', 'HMV', 'HGMV', 'HPMV', 'Transport', 'Two Wheeler'],
  countries: ['India', 'Saudi Arabia', 'United Arab Emirates', 'Oman', 'Qatar'],
  cities: ['Chennai', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Kolkata', 'Pune', 'Coimbatore'],
  states: [
    'Tamil Nadu',
    'Karnataka',
    'Maharashtra',
    'Delhi',
    'Telangana',
    'West Bengal',
    'Kerala',
    'Gujarat',
  ],
};
const CATEGORY_ICONS: Record<string, string> = {
  Car: 'CarFront',
  Truck: 'Truck',
  Bus: 'Bus',
  Van: 'Bus',
  Pickup: 'Car',
  Motorcycle: 'Navigation2',
  'Heavy Equipment': 'Pickaxe',
};
const PHONE = '\\+?[0-9()-]{6,30}';
const PHONE_HINT = 'a phone number, e.g. +91 98400 22110';

/** What the vehicle form needs from outside: the device catalogue and "unassign" of a device. */
export interface ModuleServices {
  catalogue: Catalogue;
  unassignDevice: (deviceId: string) => Promise<void>;
}

export function buildModules(s: ModuleServices): ModuleDef[] {
  const vehicle: ModuleDef = {
    id: 'vehicle',
    label: 'Vehicle',
    noun: 'Vehicle',
    plural: 'Vehicles',
    icon: 'Truck',
    addLabel: 'Add vehicle',
    formTitle: 'Add Vehicle',
    formSubtitle: 'Add and configure a vehicle',
    search: 'Search vehicle...',
    removeFrom: 'the fleet',
    multiEdit: true,
    lists: VEHICLE_LISTS,
    name: (v) => text(v.plateNo),
    columns: [
      { key: 'group', label: 'Group', width: 170 },
      { key: 'plateNo', label: 'Plate number', width: 170, strong: true },
      { key: 'callSign', label: 'Call sign', width: 150 },
      {
        key: 'category',
        label: 'Category',
        width: 210,
        image: 'categoryImage',
        noServerFilter: true,
      },
      { key: 'operator', label: 'Operator', width: 170 },
      { key: 'fleetManager', label: 'Fleet manager', width: 170 },
      { key: 'supervisor', label: 'Supervisor', width: 170 },
      { key: 'make', label: 'Make', width: 170 },
      { key: 'model', label: 'Model', width: 170 },
      { key: 'deviceImei', label: 'Device IMEI', width: 175 },
      { key: 'odometer', label: 'Odometer', width: 170, noServerFilter: true },
      { key: 'status', label: 'Status', width: 170, kind: 'status' },
      { key: 'fuelType', label: 'Type of fuel', width: 150 },
      { key: 'fuelCapacity', label: 'Fuel tank capacity (L)', width: 190 },
      { key: 'fuelSensorId', label: 'Fuel sensor ID', width: 160 },
      { key: 'calibrationStatus', label: 'Calibration status', width: 175 },
    ],
    stepper: true,
    sections: [
      {
        id: 'general',
        title: 'General Information',
        step: 'General Info',
        icon: 'Info',
        cols: 3,
        fields: [
          {
            key: 'category',
            label: 'Category',
            type: 'select',
            list: 'categories',
            required: true,
            iconPicker: { title: 'Vehicle icon', icons: CATEGORY_ICONS, fallback: 'CarFront' },
          },
          {
            key: 'plateNo',
            label: 'Plate number',
            required: true,
            perRecord: true,
            placeholder: 'e.g. TN 09 BX 4412',
          },
          {
            key: 'callSign',
            label: 'Call sign',
            required: true,
            perRecord: true,
            placeholder: 'e.g. SOUTH-04',
          },
          {
            key: 'vehicleType',
            label: 'Type',
            type: 'select',
            list: 'vehicleTypes',
            add: true,
            placeholder: 'Select type...',
          },
          { key: 'operationCode', label: 'Vehicle operation code', placeholder: 'e.g. OPC-2049' },
          { key: 'chassisNo', label: 'VIN / chassis number', perRecord: true },
          { key: 'engineNo', label: 'Engine number', perRecord: true },
          {
            key: 'color',
            label: 'Vehicle color',
            type: 'select',
            list: 'colors',
            add: true,
            placeholder: 'Select color...',
          },
          {
            key: 'make',
            label: 'Make',
            type: 'select',
            list: 'makes',
            add: true,
            placeholder: 'Select make...',
          },
          {
            key: 'model',
            label: 'Model',
            type: 'select',
            list: 'models',
            add: true,
            required: true,
            placeholder: 'Select model...',
          },
          {
            key: 'assetStatus',
            label: 'Asset status',
            type: 'select',
            list: 'assetStatus',
            placeholder: 'Select status...',
          },
          {
            key: 'year',
            label: 'Year',
            type: 'select',
            list: 'years',
            placeholder: 'Select year...',
          },
          { key: 'odometer', label: 'Odometer value', type: 'number', placeholder: 'km' },
          {
            key: 'speedLimit',
            label: 'Speed limit (km/h)',
            type: 'number',
            placeholder: 'e.g. 80 (empty = 120)',
          },
          { key: 'height', label: 'Height in cm', type: 'number', placeholder: 'cm' },
          {
            key: 'ownership',
            label: 'Ownership',
            type: 'select',
            list: 'ownership',
            placeholder: 'Select ownership...',
          },
          { key: 'branch', label: 'Branch' },
          { key: 'registrationDate', label: 'Registration date', type: 'date' },
          { key: 'insuranceExpiry', label: 'Insurance expiry date', type: 'date' },
          { key: 'fcExpiry', label: 'FC expiry date', type: 'date' },
          { key: 'permitExpiry', label: 'Permit expiry date', type: 'date' },
          { key: 'photo', label: 'Vehicle photo', type: 'files', images: true, maxMb: 5 },
          { key: 'documents', label: 'Documents', type: 'files', span: 2 },
        ],
        render: (ctx) => <CategoryDetails {...ctx} />,
      },
      {
        id: 'assignment',
        title: 'Assignment',
        step: 'Assignment',
        icon: 'UserRound',
        cols: 2,
        fields: [
          {
            key: 'fleetManager',
            label: 'Fleet manager',
            type: 'select',
            list: 'fleetManagers',
            placeholder: 'Select fleet manager...',
          },
          { key: 'group', label: 'Group', type: 'tree', list: 'groups', add: true, rowSpan: 3 },
          {
            key: 'supervisor',
            label: 'Supervisor',
            type: 'select',
            list: 'supervisors',
            placeholder: 'Select supervisor...',
          },
          {
            key: 'operatorId',
            label: 'Operator',
            type: 'select',
            list: 'operators',
            add: 'operator',
            placeholder: 'Select operator...',
          },
        ],
      },
      {
        id: 'geofence',
        title: 'Map & Geofence',
        step: 'Map & Geofence',
        icon: 'Circle',
        lockedUnless: 'geofences',
        render: ({ values, set, lists, can, canNest, openNested }) => (
          <GeofencePicker
            zones={(lists.geofences ?? []) as ZoneItem[]}
            value={(values.geofences as string[]) || []}
            onChange={(v) => set('geofences', v)}
            onAdd={
              can('geofences') && canNest('geofence')
                ? () => openNested('geofence', 'geofences', true)
                : undefined
            }
          />
        ),
      },
      {
        id: 'fuel',
        title: 'Fuel',
        step: 'Fuel',
        icon: 'Fuel',
        cols: 3,
        fields: [
          {
            key: 'fuelType',
            label: 'Type of fuel',
            type: 'select',
            list: 'fuelTypes',
            required: true,
            placeholder: 'Select fuel type...',
            // Always "Fuel" and greyed out: greyed out since the developer's request of 10 Dec 2026
            // (then Diesel); one fuel type "Fuel" since the fuel design of 10 Dec 2026, 16:22.
            fixed: 'Fuel',
          },
          {
            key: 'fuelCapacity',
            label: 'Fuel tank capacity (litre)',
            type: 'number',
            required: true,
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'mileage',
            label: 'Mileage (km/L)',
            type: 'number',
            required: true,
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'oilTankCapacity',
            label: 'Oil capacity (litre)',
            type: 'number',
            required: true,
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'costPerLiter',
            label: 'Cost/Liter',
            type: 'number',
            required: true,
            placeholder: '0.00',
            inputMode: 'decimal',
          },
          // "Max Fuel Level (Ltr)" and "Fuel Calibration Value" removed from Add / Edit Vehicle
          // (8 Dec 2026, the developer's request). Stored values stay: source.ts still reads and
          // writes them back unchanged.
        ],
      },
      {
        id: 'tracking',
        title: 'Tracking Options',
        step: 'Tracking',
        icon: 'Cpu',
        cols: 3,
        fields: [
          {
            key: 'trackingType',
            label: 'Tracking type',
            type: 'select',
            list: 'trackingTypes',
            required: true,
            placeholder: 'Select tracking type...',
          },
        ],
        lockedUnless: 'digitalInputs',
        render: (ctx) => (
          <TrackingOptions {...ctx} catalogue={s.catalogue} unassign={s.unassignDevice} />
        ),
      },
    ],
    empty: () => {
      const t = emptyTracker();
      return {
        digitalInputs: t.digitalInputs,
        digitalOutputs: t.digitalOutputs,
        analog: t.analog,
        oneWire: t.oneWire,
        bluetooth: t.bluetooth,
        rs232: t.rs232,
        rs485: t.rs485,
        fuelMonitoring: t.fuelMonitoring,
        trailers: [],
        geofences: [],
        photo: [],
        documents: [],
      };
    },
  };

  const device: ModuleDef = {
    id: 'device',
    label: 'Device',
    noun: 'Device',
    plural: 'Devices',
    icon: 'Cpu',
    addLabel: 'Add device',
    formTitle: 'Add Device',
    formSubtitle: 'Add and configure a device',
    search: 'Search device...',
    removeFrom: 'device inventory',
    links: (r) => [
      ...(text(r.plateNo) ? [`vehicle ${text(r.plateNo)}`] : []),
      ...(text(r.simNo) ? [`SIM card ${text(r.simNo)}`] : []),
    ],
    name: (v) => text(v.imei),
    lists: { deviceTypes: [PRIMARY, SECONDARY] },
    columns: [
      { key: 'imei', label: 'IMEI no', width: 170, strong: true },
      { key: 'plateNo', label: 'Plate no', width: 175, noServerFilter: true },
      { key: 'manufacturer', label: 'Manufacturer', width: 175 },
      { key: 'model', label: 'Model', width: 175 },
      {
        key: 'purchaseDate',
        label: 'Date of purchase',
        width: 175,
        kind: 'date',
        noServerFilter: true,
      },
      {
        key: 'warrantyExpiry',
        label: 'Warranty expiry date',
        width: 195,
        kind: 'date',
        noServerFilter: true,
      },
      { key: 'simNo', label: 'SIM card no', width: 175, noServerFilter: true },
      { key: 'status', label: 'Status', width: 150, kind: 'status' },
    ],
    sections: [
      {
        id: 'info',
        title: 'Device Information',
        icon: 'Info',
        cols: 3,
        fields: [
          {
            key: 'deviceType',
            label: 'Device type',
            type: 'select',
            list: 'deviceTypes',
            required: true,
            placeholder: 'Select device type...',
          },
          {
            key: 'deviceName',
            label: 'Device name',
            required: true,
            placeholder: 'e.g. Truck 12 Tracker',
          },
          {
            key: 'imei',
            label: 'IMEI no',
            required: true,
            pattern: '[0-9A-Za-z]{8,20}',
            hint: '8–20 letters or digits',
          },
          { key: 'serialNo', label: 'Serial number', placeholder: '—' },
          {
            key: 'simNo',
            label: 'SIM card number',
            type: 'select',
            list: 'sims',
            add: 'sim',
            placeholder: 'Select SIM number...',
          },
          {
            key: 'manufacturer',
            label: 'Manufacturer name',
            type: 'select',
            list: 'manufacturers',
            required: true,
            placeholder: 'Select manufacturer...',
          },
          {
            key: 'model',
            label: 'Model',
            type: 'select',
            list: 'deviceModels',
            parent: 'manufacturer',
            required: true,
            placeholder: 'Select model...',
          },
          { key: 'purchaseDate', label: 'Date of purchase', type: 'date' },
          { key: 'warrantyExpiry', label: 'Warranty expiry date', type: 'date' },
          { key: 'extendedWarranty', label: 'Extended warranty date', type: 'date' },
          {
            key: 'expiryReminder',
            label: 'Expiry reminder',
            type: 'select',
            list: 'reminders',
            placeholder: 'Select reminder...',
          },
          { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
      {
        id: 'additional',
        title: 'Additional Device',
        icon: 'Cpu',
        lockedUnless: 'additionalDevices',
        render: (ctx) => <AdditionalDevices {...ctx} />,
      },
    ],
    empty: (): Values => ({ status: 'Active', deviceType: PRIMARY, additionalDevices: [] }),
  };

  const sim: ModuleDef = {
    id: 'sim',
    label: 'SIM Card',
    noun: 'SIM card',
    plural: 'SIM Cards',
    icon: 'CreditCard',
    addLabel: 'Add SIM card',
    formTitle: 'Add SIM',
    formSubtitle: 'Register a SIM and its connectivity plan',
    submitLabel: 'Add SIM',
    search: 'Search sim card...',
    removeFrom: 'SIM inventory',
    links: (r) => (text(r.imei) ? [`device ${text(r.imei)}`] : []),
    name: (v) => text(v.simNo),
    columns: [
      { key: 'simNo', label: 'SIM card no', width: 170, strong: true },
      { key: 'imei', label: 'IMEI no', width: 175 },
      { key: 'purchaseDate', label: 'Date of purchase', width: 175, kind: 'date' },
      { key: 'subscriptionDate', label: 'Subscription date', width: 175, kind: 'date' },
      { key: 'provider', label: 'Provider', width: 175 },
      { key: 'plan', label: 'Plan', width: 175 },
      { key: 'pukCode', label: 'PUK code', width: 175 },
      { key: 'supportNo', label: 'Support number', width: 175 },
      { key: 'status', label: 'Status', width: 150, kind: 'status' },
    ],
    sections: [
      {
        id: 'info',
        title: 'SIM Information',
        icon: 'Info',
        cols: 3,
        fields: [
          {
            key: 'simNo',
            label: 'SIM card no',
            required: true,
            placeholder: 'e.g. +91 89250 71104',
            inputMode: 'tel',
            pattern: '\\+?\\d{6,15}',
            hint: '6–15 digits, + optional',
            keepOnEdit: 'Leave empty to keep the number',
          },
          {
            key: 'serialNo',
            label: 'Serial number',
            required: true,
            inputMode: 'numeric',
            pattern: '\\d{18,22}',
            hint: 'the 18–22 digit ICCID',
            keepOnEdit: 'Leave empty to keep the ICCID',
          },
          {
            key: 'pinCode',
            label: 'PIN code',
            inputMode: 'numeric',
            pattern: '\\d{4,8}',
            hint: '4–8 digits',
            keepOnEdit: 'Leave empty to keep the PIN',
          },
          {
            key: 'pukCode',
            label: 'PUK code',
            inputMode: 'numeric',
            pattern: '\\d{4,16}',
            hint: '4–16 digits',
            keepOnEdit: 'Leave empty to keep the PUK',
          },
          {
            key: 'supportNo',
            label: 'Support number',
            placeholder: 'e.g. 1800 425 1900',
            inputMode: 'tel',
          },
          {
            key: 'provider',
            label: 'Provider',
            type: 'select',
            list: 'providers',
            add: true,
            required: true,
            placeholder: 'Select provider...',
          },
          {
            key: 'plan',
            label: 'Plan',
            type: 'select',
            list: 'plans',
            add: true,
            required: true,
            placeholder: 'Select plan...',
          },
          { key: 'purchaseDate', label: 'Date of purchase', type: 'date' },
          { key: 'subscriptionDate', label: 'Subscription date', type: 'date' },
          {
            key: 'expiryReminder',
            label: 'Expiry reminder',
            type: 'multiselect',
            list: 'reminders',
            placeholder: 'Select reminders...',
          },
          { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
    ],
    empty: () => ({ status: 'Active', expiryReminder: [] }),
  };

  const operator: ModuleDef = {
    id: 'operator',
    label: 'Operator',
    noun: 'Operator',
    plural: 'Operators',
    icon: 'IdCard',
    addLabel: 'Add operator',
    formTitle: 'Add Operator',
    formSubtitle: 'Add and configure an operator',
    search: 'Search operator...',
    removeFrom: 'your operators',
    links: (r) =>
      text(r.plateNo)
        ? [`${String(r.plateNo).includes(',') ? 'vehicles' : 'vehicle'} ${text(r.plateNo)}`]
        : [],
    lists: OPERATOR_LISTS,
    name: (v) => text(v.name),
    columns: [
      { key: 'name', label: 'Operator name', width: 160, strong: true },
      { key: 'tagId', label: 'Tag ID', width: 125 },
      { key: 'email', label: 'Email address', width: 190 },
      { key: 'contactNo', label: 'Contact no', width: 150 },
      { key: 'emergencyContact', label: 'Emergency contact no', width: 185 },
      { key: 'licenseNo', label: 'License no', width: 150 },
      { key: 'licenseExpiry', label: 'License expiry date', width: 170, kind: 'date' },
      { key: 'address1', label: 'Address line 1', width: 160 },
      { key: 'branchLocation', label: 'Branch location', width: 155 },
      { key: 'city', label: 'City', width: 137 },
      { key: 'plateNo', label: 'Plate no', width: 140 },
      { key: 'country', label: 'Country', width: 135 },
      { key: 'status', label: 'Status', width: 130, kind: 'status' },
    ],
    sections: [
      {
        id: 'details',
        title: 'Operator Details',
        icon: 'Info',
        cols: 3,
        fields: [
          { key: 'name', label: 'Operator name', required: true },
          { key: 'tagId', label: 'Tag ID', placeholder: 'e.g. OPR-1042' },
          { key: 'designation', label: 'Designation', type: 'select', list: 'designations' },
          { key: 'email', label: 'Email address', inputType: 'email' },
          {
            key: 'contactNo',
            label: 'Contact no',
            required: true,
            placeholder: 'e.g. +91 98400 22110',
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT,
          },
          {
            key: 'emergencyContact',
            label: 'Emergency contact no',
            placeholder: 'e.g. +91 90031 55402',
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT,
          },
          { key: 'address1', label: 'Address line 1', required: true, half: true },
          { key: 'address2', label: 'Address line 2', half: true },
          { key: 'city', label: 'City', required: true, type: 'select', list: 'cities', add: true },
          {
            key: 'state',
            label: 'State',
            required: true,
            type: 'select',
            list: 'states',
            add: true,
          },
          {
            key: 'country',
            label: 'Country',
            required: true,
            type: 'select',
            list: 'countries',
            placeholder: 'Select country...',
          },
          { key: 'postalCode', label: 'Postal/PIN code', required: true, inputMode: 'numeric' },
          { key: 'branchLocation', label: 'Branch location' },
          { key: 'dob', label: 'Date of birth', type: 'date' },
          { key: 'doj', label: 'Date of joining', type: 'date' },
          { key: 'dol', label: 'Date of leaving', type: 'date' },
          { key: 'insuranceNo', label: 'Insurance number' },
          { key: 'licenseNo', label: 'License number' },
          {
            key: 'licenseCategory',
            label: 'License category',
            type: 'select',
            list: 'licenseCategories',
            placeholder: 'Select category...',
          },
          { key: 'licenseExpiry', label: 'License expiry date', type: 'date' },
          { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
      {
        id: 'documents',
        title: 'Documents',
        icon: 'FileText',
        cols: 2,
        fields: [
          { key: 'idProof', label: 'Attach ID proof', type: 'file' },
          { key: 'licenseProof', label: 'License proof', type: 'file' },
          { key: 'documents', label: 'Upload files', type: 'files' },
        ],
      },
    ],
    empty: () => ({ status: 'Active', country: 'India', documents: [] }),
  };

  return [vehicle, device, sim, operator];
}

/** Operator dates must be in order (original `WD`). */
export function operatorDateErrors(v: Values): string[] {
  return Object.values(operatorDateFieldErrors(v));
}
/** The same checks, by field (dob / doj / dol), so the form can show each on its field. */
export function operatorDateFieldErrors(v: Values): Record<string, string> {
  const t = (x: unknown) => (x == null ? '' : String(x).trim());
  const today = new Date().toISOString().slice(0, 10);
  const dob = t(v.dob);
  const doj = t(v.doj);
  const dol = t(v.dol);
  const out: Record<string, string> = {};
  if (dob && dob > today) out.dob = 'Date of birth cannot be in the future.';
  if (dob && doj && doj < dob) out.doj = 'Date of joining cannot be earlier than date of birth.';
  if (doj && dol && dol < doj) out.dol = 'Date of leaving cannot be earlier than date of joining.';
  return out;
}
