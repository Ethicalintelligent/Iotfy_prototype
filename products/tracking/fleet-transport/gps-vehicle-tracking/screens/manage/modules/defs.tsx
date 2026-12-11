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
const notElectric = (v: Values) => text(v.fuelType) !== 'Electric';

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
  fuelTypes: ['Diesel', 'Petrol', 'CNG', 'LPG', 'Electric', 'Hybrid'],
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

/** What the vehicle form needs from outside: the device catalogue. */
export interface ModuleServices {
  catalogue: Catalogue;
}

export function buildModules(s: ModuleServices): ModuleDef[] {
  const vehicle: ModuleDef = {
    id: 'vehicle',
    label: 'Vehicle',
    noun: 'Vehicle',
    plural: 'Vehicles',
    icon: 'Truck',
    addLabel: 'Add Vehicle',
    formTitle: 'Add Vehicle',
    formSubtitle: 'Add and configure a vehicle',
    search: 'Search vehicle...',
    removeFrom: 'the fleet',
    multiEdit: true,
    // Multi-Edit adds files and geofences to each vehicle's own (bug sheet #10, #11).
    mergeOnMulti: ['photo', 'documents', 'geofences'],
    // A vehicle with a subscription can't be deleted; the popup says so first (bug sheet #30).
    blockDelete: (r) =>
      r.subscribed
        ? 'This vehicle has an active subscription, so it cannot be deleted. End the subscription first.'
        : null,
    lists: VEHICLE_LISTS,
    name: (v) => text(v.plateNo),
    columns: [
      { key: 'group', label: 'Group', width: 170 },
      { key: 'plateNo', label: 'Plate Number', width: 170, strong: true },
      { key: 'callSign', label: 'Call Sign', width: 150 },
      {
        key: 'category',
        label: 'Category',
        width: 210,
        image: 'categoryImage',
        noServerFilter: true,
      },
      { key: 'operator', label: 'Operator', width: 170 },
      { key: 'fleetManager', label: 'Fleet Manager', width: 170 },
      { key: 'supervisor', label: 'Supervisor', width: 170 },
      { key: 'make', label: 'Make', width: 170 },
      { key: 'model', label: 'Model', width: 170 },
      { key: 'deviceImei', label: 'Device IMEI', width: 175 },
      { key: 'odometer', label: 'Odometer', width: 170, noServerFilter: true },
      { key: 'status', label: 'Status', width: 170, kind: 'status' },
      { key: 'fuelType', label: 'Type of Fuel', width: 150 },
      { key: 'fuelCapacity', label: 'Fuel Tank Capacity (L)', width: 190 },
      { key: 'fuelSensorId', label: 'Fuel Sensor ID', width: 160 },
      { key: 'calibrationStatus', label: 'Calibration Status', width: 175 },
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
            label: 'Plate Number',
            required: true,
            perRecord: true,
            placeholder: 'e.g. TN 09 BX 4412',
          },
          {
            key: 'callSign',
            label: 'Call Sign',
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
          { key: 'operationCode', label: 'Vehicle Operation Code', placeholder: 'e.g. OPC-2049' },
          { key: 'chassisNo', label: 'VIN / Chassis Number', perRecord: true },
          { key: 'engineNo', label: 'Engine Number', perRecord: true },
          {
            key: 'color',
            label: 'Vehicle Color',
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
            // Only models of the chosen make (bug sheet #28).
            parent: 'make',
            add: true,
            required: true,
            placeholder: 'Select model...',
          },
          {
            key: 'assetStatus',
            label: 'Asset Status',
            type: 'select',
            list: 'assetStatus',
            // It can't be cleared (bug sheet #22).
            required: true,
            placeholder: 'Select status...',
          },
          {
            key: 'year',
            label: 'Year',
            type: 'select',
            list: 'years',
            placeholder: 'Select year...',
          },
          { key: 'odometer', label: 'Odometer Value', type: 'number', placeholder: 'km' },
          {
            key: 'speedLimit',
            label: 'Speed Limit (km/h)',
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
          { key: 'registrationDate', label: 'Registration Date', type: 'date' },
          { key: 'insuranceExpiry', label: 'Insurance Expiry Date', type: 'date' },
          { key: 'fcExpiry', label: 'FC Expiry Date', type: 'date' },
          { key: 'permitExpiry', label: 'Permit Expiry Date', type: 'date' },
          // The database keeps files up to 1 MB (bug sheet #17).
          { key: 'photo', label: 'Vehicle Photo', type: 'files', images: true, maxMb: 1 },
          { key: 'documents', label: 'Documents', type: 'files', span: 2, maxMb: 1 },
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
            label: 'Fleet Manager',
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
            label: 'Type of Fuel',
            type: 'select',
            list: 'fuelTypes',
            required: true,
            placeholder: 'Select fuel type...',
          },
          {
            key: 'fuelCapacity',
            label: 'Fuel Tank Capacity (Litre)',
            type: 'number',
            required: true,
            // Not needed for electric vehicles (bug sheet #44).
            requiredIf: notElectric,
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'mileage',
            label: 'Mileage (km/L)',
            type: 'number',
            required: true,
            requiredIf: notElectric,
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'oilTankCapacity',
            label: 'Oil Capacity (Litre)',
            type: 'number',
            placeholder: '0',
            inputMode: 'decimal',
          },
          { key: 'costPerLiter', label: 'Cost/Liter', type: 'number', placeholder: '0.00' },
          { key: 'maxFuelLevel', label: 'Max Fuel Level (Ltr)', type: 'number' },
          { key: 'fuelCalibration', label: 'Fuel Calibration Value', type: 'number' },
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
            label: 'Tracking Type',
            type: 'select',
            list: 'trackingTypes',
            required: true,
            placeholder: 'Select tracking type...',
          },
        ],
        lockedUnless: 'digitalInputs',
        render: (ctx) => (
          <TrackingOptions {...ctx} catalogue={s.catalogue} />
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
        assetStatus: 'Active',
      };
    },
  };

  const device: ModuleDef = {
    id: 'device',
    label: 'Device',
    noun: 'Device',
    plural: 'Devices',
    icon: 'Cpu',
    addLabel: 'Add Device',
    formTitle: 'Add Device',
    formSubtitle: 'Add and configure a device',
    search: 'Search device...',
    removeFrom: 'device inventory',
    links: (r) => [
      ...(text(r.plateNo) ? [`vehicle ${text(r.plateNo)}`] : []),
      ...(text(r.simNo) ? [`SIM card ${text(r.simNo)}`] : []),
      ...(text(r.extras)
        ? [`additional devices ${text(r.extras)} (they will be unlinked, not deleted)`]
        : []),
    ],
    // Its additional devices are unlinked when it is deleted (bug sheet #31).
    deleteLabel: (r) => (text(r.extras) ? 'Unlink and Delete' : null),
    name: (v) => text(v.imei),
    lists: { deviceTypes: [PRIMARY, SECONDARY] },
    columns: [
      { key: 'imei', label: 'IMEI No', width: 170, strong: true },
      { key: 'plateNo', label: 'Plate No', width: 175, noServerFilter: true },
      { key: 'manufacturer', label: 'Manufacturer', width: 175 },
      { key: 'model', label: 'Model', width: 175 },
      {
        key: 'purchaseDate',
        label: 'Date of Purchase',
        width: 175,
        kind: 'date',
        noServerFilter: true,
      },
      {
        key: 'warrantyExpiry',
        label: 'Warranty Expiry Date',
        width: 195,
        kind: 'date',
        noServerFilter: true,
      },
      { key: 'simNo', label: 'SIM Card No', width: 175, noServerFilter: true },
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
            label: 'Device Type',
            type: 'select',
            list: 'deviceTypes',
            required: true,
            placeholder: 'Select device type...',
          },
          {
            // A secondary device's primary (bug sheet #29).
            key: 'primaryDevice',
            label: 'Primary Device',
            type: 'select',
            list: 'primaryDevices',
            placeholder: 'Select primary device...',
            showIf: (v) => text(v.deviceType) === SECONDARY,
            requiredIf: (v) => text(v.deviceType) === SECONDARY,
          },
          {
            key: 'deviceName',
            label: 'Device Name',
            required: true,
            placeholder: 'e.g. Truck 12 Tracker',
          },
          {
            key: 'imei',
            label: 'IMEI No',
            required: true,
            pattern: '[0-9A-Za-z]{8,20}',
            hint: '8–20 letters or digits',
          },
          { key: 'serialNo', label: 'Serial Number', placeholder: '—' },
          {
            key: 'simNo',
            label: 'SIM Card Number',
            type: 'select',
            list: 'sims',
            add: 'sim',
            placeholder: 'Select SIM number...',
          },
          {
            key: 'manufacturer',
            label: 'Manufacturer Name',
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
          { key: 'purchaseDate', label: 'Date of Purchase', type: 'date' },
          { key: 'warrantyExpiry', label: 'Warranty Expiry Date', type: 'date' },
          { key: 'extendedWarranty', label: 'Extended Warranty Date', type: 'date' },
          {
            key: 'expiryReminder',
            label: 'Expiry Reminder',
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
    addLabel: 'Add SIM Card',
    formTitle: 'Add SIM',
    formSubtitle: 'Register a SIM and its connectivity plan',
    submitLabel: 'Add SIM',
    search: 'Search sim card...',
    removeFrom: 'SIM inventory',
    links: (r) => (text(r.imei) ? [`device ${text(r.imei)}`] : []),
    name: (v) => text(v.simNo),
    columns: [
      { key: 'simNo', label: 'SIM Card No', width: 170, strong: true },
      { key: 'imei', label: 'IMEI No', width: 175 },
      { key: 'purchaseDate', label: 'Date of Purchase', width: 175, kind: 'date' },
      { key: 'subscriptionDate', label: 'Subscription Date', width: 175, kind: 'date' },
      { key: 'provider', label: 'Provider', width: 175 },
      { key: 'plan', label: 'Plan', width: 175 },
      { key: 'pukCode', label: 'Puk Code', width: 175 },
      { key: 'supportNo', label: 'Support Number', width: 175 },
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
            label: 'SIM Card No',
            required: true,
            placeholder: 'e.g. +91 89250 71104',
            inputMode: 'tel',
            pattern: '\\+?\\d{6,15}',
            hint: '6–15 digits, + optional',
            keepOnEdit: 'Leave empty to keep the number',
          },
          {
            key: 'serialNo',
            label: 'Serial Number',
            required: true,
            inputMode: 'numeric',
            pattern: '\\d{18,22}',
            hint: 'the 18–22 digit ICCID',
            keepOnEdit: 'Leave empty to keep the ICCID',
          },
          {
            key: 'pinCode',
            label: 'Pin Code',
            inputMode: 'numeric',
            pattern: '\\d{4,8}',
            hint: '4–8 digits',
          },
          {
            key: 'pukCode',
            label: 'Puk Code',
            inputMode: 'numeric',
            pattern: '\\d{4,16}',
            hint: '4–16 digits',
          },
          {
            key: 'supportNo',
            label: 'Support Number',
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
          { key: 'purchaseDate', label: 'Date of Purchase', type: 'date' },
          { key: 'subscriptionDate', label: 'Subscription Date', type: 'date' },
          {
            key: 'expiryReminder',
            label: 'Expiry Reminder',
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
    addLabel: 'Add Operator',
    formTitle: 'Add Operator',
    formSubtitle: 'Add and configure an operator',
    search: 'Search operator...',
    removeFrom: 'your operators',
    links: (r) =>
      text(r.plateNo)
        ? [
            `${String(r.plateNo).includes(",") ? "vehicles" : "vehicle"} ${text(r.plateNo)}`,
          ]
        : [],
    lists: OPERATOR_LISTS,
    name: (v) => text(v.name),
    columns: [
      { key: 'name', label: 'Operator Name', width: 160, strong: true },
      { key: 'tagId', label: 'Tag Id', width: 125 },
      { key: 'email', label: 'Email Address', width: 190 },
      { key: 'contactNo', label: 'Contact No', width: 150 },
      { key: 'emergencyContact', label: 'Emergency Contact No', width: 185 },
      { key: 'licenseNo', label: 'License No', width: 150 },
      { key: 'licenseExpiry', label: 'License Expiry Date', width: 170, kind: 'date' },
      { key: 'address1', label: 'Address Line 1', width: 160 },
      { key: 'branchLocation', label: 'Branch Location', width: 155 },
      { key: 'city', label: 'City', width: 137 },
      { key: 'plateNo', label: 'Plate No', width: 140 },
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
          { key: 'name', label: 'Operator Name', required: true },
          { key: 'tagId', label: 'Tag Id', placeholder: 'e.g. OPR-1042' },
          { key: 'designation', label: 'Designation', type: 'select', list: 'designations' },
          { key: 'email', label: 'Email Address', inputType: 'email' },
          {
            key: 'contactNo',
            label: 'Contact No',
            required: true,
            placeholder: 'e.g. +91 98400 22110',
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT,
          },
          {
            key: 'emergencyContact',
            label: 'Emergency Contact No',
            placeholder: 'e.g. +91 90031 55402',
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT,
          },
          { key: 'address1', label: 'Address Line 1', required: true, half: true },
          { key: 'address2', label: 'Address Line 2', half: true },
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
          { key: 'postalCode', label: 'Postal/Pin Code', required: true, inputMode: 'numeric' },
          { key: 'branchLocation', label: 'Branch Location' },
          { key: 'dob', label: 'Date of Birth', type: 'date' },
          { key: 'doj', label: 'Date of Joining', type: 'date' },
          { key: 'dol', label: 'Date of Leaving', type: 'date' },
          { key: 'insuranceNo', label: 'Insurance Number' },
          { key: 'licenseNo', label: 'License Number' },
          {
            key: 'licenseCategory',
            label: 'License Category',
            type: 'select',
            list: 'licenseCategories',
            placeholder: 'Select category...',
          },
          { key: 'licenseExpiry', label: 'License Expiry Date', type: 'date' },
          { key: 'status', label: 'Status', type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
      {
        id: 'documents',
        title: 'Documents',
        icon: 'FileText',
        cols: 2,
        fields: [
          { key: 'idProof', label: 'Attach ID Proof', type: 'file' },
          { key: 'licenseProof', label: 'License Proof', type: 'file' },
          { key: 'documents', label: 'Upload Files', type: 'files', maxMb: 1 },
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
  if (dob && dob > today) out.dob = 'Date of Birth cannot be in the future.';
  if (dob && doj && doj < dob) out.doj = 'Date of Joining cannot be earlier than Date of Birth.';
  if (doj && dol && dol < doj) out.dol = 'Date of Leaving cannot be earlier than Date of Joining.';
  // A minimum operator age of 18 (bug sheet #40), also at joining.
  const plus18 = (d: string) => `${Number(d.slice(0, 4)) + 18}${d.slice(4)}`;
  if (!out.dob && dob && plus18(dob) > today) out.dob = 'The operator must be at least 18 years old.';
  if (!out.doj && dob && doj && doj < plus18(dob))
    out.doj = 'Date of Joining must be at least 18 years after the Date of Birth.';
  return out;
}

/** What the checks need to know about the other records (filled in by the data source). */
export interface CheckHelpers {
  plateTaken: (plate: unknown) => boolean;
  imeiTaken: (imei: unknown) => boolean;
  simTaken: (no: unknown) => boolean;
  iccidTaken: (iccid: unknown) => boolean;
  tagTaken: (tag: unknown) => boolean;
  extrasOf: (deviceId: string) => string[];
}

/**
 * Checks across fields and records, shown on the field before saving (bug sheet #35–#47).
 * Keys without a field of their own (analog, dashcam…) show in the banner at the top.
 */
export function recordChecks(
  m: string,
  id: string | null,
  v: Values,
  h: CheckHelpers,
): Record<string, string> {
  const out: Record<string, string> = {};
  const t = (k: string) => (v[k] == null ? '' : String(v[k]).trim());
  const n = (k: string) => (t(k) === '' ? null : Number(t(k)));
  const today = new Date().toISOString().slice(0, 10);
  const notFuture = (k: string, label: string) => {
    if (t(k) && t(k) > today) out[k] = `${label} cannot be in the future.`;
  };
  const notBefore = (k: string, label: string, first: string, firstLabel: string) => {
    if (!out[k] && t(k) && t(first) && t(k) < t(first))
      out[k] = `${label} cannot be before the ${firstLabel}.`;
  };
  const above0 = (k: string, label: string) => {
    const x = n(k);
    if (x != null && !(x > 0)) out[k] = `${label} must be more than 0.`;
  };
  const digitCount = (k: string) => t(k).replace(/\D/g, '').length;
  if (m === 'vehicle') {
    const plate = t('plateNo');
    if (plate && (!/^[A-Za-z0-9]+([ -][A-Za-z0-9]+)*$/.test(plate) || plate.length > 20))
      out.plateNo = 'Plate Number can have only letters, digits, single spaces and hyphens.';
    else if (plate && h.plateTaken(plate)) out.plateNo = 'This plate number already exists.';
    notFuture('registrationDate', 'Registration Date');
    notBefore('insuranceExpiry', 'Insurance Expiry Date', 'registrationDate', 'Registration Date');
    notBefore('fcExpiry', 'FC Expiry Date', 'registrationDate', 'Registration Date');
    notBefore('permitExpiry', 'Permit Expiry Date', 'registrationDate', 'Registration Date');
    above0('height', 'Height in cm');
    if (t('fuelType') !== 'Electric') {
      above0('fuelCapacity', 'Fuel Tank Capacity');
      above0('mileage', 'Mileage');
    }
    const cap = n('fuelCapacity');
    const max = n('maxFuelLevel');
    if (max != null && max < 0) out.maxFuelLevel = 'Max Fuel Level cannot be below 0.';
    else if (max != null && cap != null && cap > 0 && max > cap)
      out.maxFuelLevel = 'Max Fuel Level cannot be more than the Fuel Tank Capacity.';
    const type = t('trackingType');
    if (type && type !== 'Dashcam') {
      if (!t('trackerMake')) out.trackerMake = 'Device Manufacturer is required';
      if (!t('trackerModel')) out.trackerModel = 'Device Model is required';
    }
    // Min must be lower than Max in every input row (bug sheet #45).
    const rows = (k: string) =>
      Array.isArray(v[k]) ? (v[k] as { min?: string; max?: string }[]) : [];
    for (const [k, label] of [
      ['analog', 'Analog I/O'],
      ['oneWire', '1-Wire'],
      ['bluetooth', 'Bluetooth'],
    ] as const)
      if (
        rows(k).some(
          (x) =>
            String(x.min ?? '') !== '' &&
            String(x.max ?? '') !== '' &&
            Number(x.min) >= Number(x.max),
        )
      )
        out[k] = `Tracking › ${label}: Min must be lower than Max.`;
    // Dashcam details (bug sheet #46).
    if (type === 'Dashcam' || type === 'Tracking + Dashcam') {
      const d = (v.dashcam ?? {}) as Record<string, unknown>;
      const miss = (k: string) => !String(d[k] ?? '').trim();
      if (miss('make')) out['dashcam.make'] = 'Dashcam Device Manufacturer is required';
      if (miss('model')) out['dashcam.model'] = 'Dashcam Device Model is required';
      if (miss('channels')) out['dashcam.channels'] = 'Dashcam Channels are required';
      if (miss('imei')) out['dashcam.imei'] = 'Dashcam IMEI No. is required';
    }
  } else if (m === 'device') {
    if (t('imei') && h.imeiTaken(t('imei')))
      out.imei = 'This IMEI is already used by another device.';
    if (t('deviceType') === SECONDARY) {
      const extras = id ? h.extrasOf(id) : [];
      if (extras.length)
        out.deviceType = `This device has additional devices (${extras.join(', ')}). Remove them from its Additional Device list first.`;
      if (id && t('primaryDevice') === id)
        out.primaryDevice = 'A device cannot be its own primary device.';
    }
    notFuture('purchaseDate', 'Date of Purchase');
    notBefore('warrantyExpiry', 'Warranty Expiry Date', 'purchaseDate', 'Date of Purchase');
    notBefore(
      'extendedWarranty',
      'Extended Warranty Date',
      'warrantyExpiry',
      'Warranty Expiry Date',
    );
  } else if (m === 'sim') {
    if (t('simNo') && h.simTaken(t('simNo'))) out.simNo = 'This SIM card number already exists.';
    if (t('serialNo') && h.iccidTaken(t('serialNo')))
      out.serialNo = 'This ICCID (Serial Number) already exists.';
    const sup = t('supportNo');
    if (sup && (!/^\+?[0-9][0-9 ()-]*$/.test(sup) || digitCount('supportNo') < 3 || digitCount('supportNo') > 15))
      out.supportNo = 'Support Number must be a phone number, e.g. 1800 425 1900.';
    notFuture('purchaseDate', 'Date of Purchase');
    notBefore('subscriptionDate', 'Subscription Date', 'purchaseDate', 'Date of Purchase');
  } else if (m === 'operator') {
    if (t('name') && !/^\p{L}[\p{L} .'-]*$/u.test(t('name')))
      out.name = "Operator Name can have only letters, spaces and . ' -";
    if (t('tagId') && h.tagTaken(t('tagId')))
      out.tagId = 'This Tag Id is already used by another operator.';
    for (const [k, label] of [
      ['contactNo', 'Contact No'],
      ['emergencyContact', 'Emergency Contact No'],
    ] as const)
      if (t(k) && digitCount(k) < 6) out[k] = `${label} must have at least 6 digits.`;
    if (t('postalCode') && !/^\d{4,10}$/.test(t('postalCode').replace(/\s/g, '')))
      out.postalCode = 'Postal/Pin Code must be 4–10 digits.';
    Object.assign(out, operatorDateFieldErrors(v));
  }
  return out;
}
