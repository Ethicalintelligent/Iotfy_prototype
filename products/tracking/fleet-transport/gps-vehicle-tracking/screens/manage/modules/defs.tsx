// IT-0036. The four list modules of Manage (Vehicle, Device, SIM Card, Operator) exactly as the
// original page defines them: columns, form sections, fields, choice lists and empty values.
import type { ModuleDef, Values } from '../form/types';
import { t } from '../locales';
import {
  AdditionalDevices,
  CategoryDetails,
  FUEL_DETECTION,
  RETIRED_DETECTION_KEYS,
  GeofencePicker,
  PRIMARY,
  SECONDARY,
  TrackingOptions,
  emptyTracker,
  type Catalogue,
  type ZoneItem,
} from './vehicleSections';
import { fuelMarket } from '../../shared/fuelMarket';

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
  // One fuel type: Diesel (the developer's request of 11 Dec 2026; was "Fuel" from the fuel design).
  fuelTypes: ['Diesel'],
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
const PHONE_HINT = () => t('defs.hint.phone');

/** What the vehicle form needs from outside: the device catalogue. */
export interface ModuleServices {
  catalogue: Catalogue;
  /**
   * The company has Fuel Monitoring (N005): every Fuel field is mandatory. false (Vehicle Solution
   * only): only Type of Fuel and Fuel Tank Capacity are mandatory, the other Fuel fields optional.
   */
  fuelMonitoring?: boolean;
}

export function buildModules(s: ModuleServices): ModuleDef[] {
  const vehicle: ModuleDef = {
    id: 'vehicle',
    label: t('defs.f.vehicle'),
    noun: t('defs.noun.vehicle'),
    plural: t('defs.plural.vehicles'),
    icon: 'Truck',
    addLabel: t('defs.mod.addVehicle'),
    formTitle: t('defs.mod.addVehicleTitle'),
    formSubtitle: t('defs.mod.addAndConfigureAVehicle'),
    search: t('defs.mod.searchVehicle'),
    removeFrom: t('defs.mod.theFleet'),
    multiEdit: true,
    // Multi-Edit adds files and geofences to each vehicle's own (bug sheet #10, #11).
    mergeOnMulti: ['photo', 'documents', 'geofences'],
    // Multi-Edit does not show the Fuel data configuration (18 Dec 2026), so a changed Fuel
    // monitoring block keeps each vehicle's own Fuel Filled / Theft / Drain / High Consumption values.
    mergeMulti: (current, patch) => {
      if (!('fuelMonitoring' in patch)) return patch;
      const mine = (current.fuelMonitoring ?? {}) as Record<string, unknown>;
      const keep = Object.fromEntries(
        [...FUEL_DETECTION.flatMap((g) => g.fields), ...RETIRED_DETECTION_KEYS.map((key) => ({ key }))]
          .filter((f) => f.key in mine)
          .map((f) => [f.key, mine[f.key]]),
      );
      return {
        ...patch,
        fuelMonitoring: { ...((patch.fuelMonitoring ?? {}) as Record<string, unknown>), ...keep },
      };
    },
    // A vehicle with a subscription can't be deleted; the popup says so first (bug sheet #30).
    blockDelete: (r) =>
      r.subscribed
        ? 'This vehicle has an active subscription, so it cannot be deleted. End the subscription first.'
        : null,
    lists: VEHICLE_LISTS,
    name: (v) => text(v.plateNo),
    columns: [
      { key: 'group', label: t('defs.f.group'), width: 170 },
      { key: 'plateNo', label: t('defs.f.plateNumber'), width: 170, strong: true },
      // P-0079: the assigned operator's Tag ID replaces the Call sign column.
      { key: 'operatorTag', label: t('defs.f.operatorTagID'), width: 160 },
      {
        key: 'category',
        label: t('defs.f.category'),
        width: 210,
        image: 'categoryImage',
        noServerFilter: true,
      },
      { key: 'operator', label: t('defs.f.operator'), width: 170 },
      { key: 'fleetManager', label: t('defs.f.fleetManager'), width: 170 },
      { key: 'supervisor', label: t('defs.f.supervisor'), width: 170 },
      { key: 'make', label: t('defs.f.make'), width: 170 },
      { key: 'model', label: t('defs.f.model'), width: 170 },
      { key: 'deviceImei', label: t('defs.f.deviceIMEI'), width: 175 },
      { key: 'odometer', label: t('defs.f.odometer'), width: 170, noServerFilter: true },
      { key: 'status', label: t('defs.f.status'), width: 170, kind: 'status' },
      { key: 'fuelType', label: t('defs.f.typeOfFuel'), width: 150 },
      { key: 'fuelCapacity', label: t('defs.f.fuelTankCapacityL'), width: 190 },
      { key: 'fuelSensorId', label: t('defs.f.fuelSensorID'), width: 160 },
      { key: 'calibrationStatus', label: t('defs.f.calibrationStatus'), width: 175 },
    ],
    stepper: true,
    sections: [
      {
        id: 'general',
        title: t('defs.section.generalInformation'),
        step: t('defs.section.generalInfo'),
        icon: 'Info',
        cols: 3,
        fields: [
          {
            key: 'category',
            label: t('defs.f.category'),
            type: 'select',
            list: 'categories',
            required: true,
            iconPicker: { title: t('defs.section.vehicleIcon'), icons: CATEGORY_ICONS, fallback: 'CarFront' },
          },
          {
            key: 'plateNo',
            label: t('defs.f.plateNumber'),
            required: true,
            perRecord: true,
            placeholder: t('defs.ph.egTN09BX4412'),
          },
          {
            // Optional (P-0093): empty saves the plate number as the vehicle's name.
            key: 'callSign',
            label: t('defs.f.callSign'),
            perRecord: true,
            placeholder: t('defs.ph.egSOUTH04'),
          },
          {
            key: 'vehicleType',
            label: t('defs.f.type'),
            type: 'select',
            list: 'vehicleTypes',
            add: true,
            placeholder: t('defs.ph.selectType'),
          },
          { key: 'operationCode', label: t('defs.f.vehicleOperationCode'), placeholder: t('defs.ph.egOPC2049') },
          { key: 'chassisNo', label: t('defs.f.vinChassisNumber'), perRecord: true },
          { key: 'engineNo', label: t('defs.f.engineNumber'), perRecord: true },
          {
            key: 'color',
            label: t('defs.f.vehicleColor'),
            type: 'select',
            list: 'colors',
            add: true,
            placeholder: t('defs.ph.selectColor'),
          },
          {
            key: 'make',
            label: t('defs.f.make'),
            type: 'select',
            list: 'makes',
            add: true,
            placeholder: t('defs.ph.selectMake'),
          },
          {
            key: 'model',
            label: t('defs.f.model'),
            type: 'select',
            list: 'models',
            // Only models of the chosen make (bug sheet #28).
            parent: 'make',
            add: true,
            required: true,
            placeholder: t('defs.ph.selectModel'),
          },
          {
            key: 'assetStatus',
            label: t('defs.f.assetStatus'),
            type: 'select',
            list: 'assetStatus',
            // It can't be cleared (bug sheet #22).
            required: true,
            placeholder: t('defs.ph.selectStatus'),
          },
          {
            key: 'year',
            label: t('defs.f.year'),
            type: 'select',
            list: 'years',
            placeholder: t('defs.ph.selectYear'),
          },
          { key: 'odometer', label: t('defs.f.odometerValue'), type: 'number', placeholder: t('defs.ph.km') },
          {
            key: 'speedLimit',
            label: t('defs.f.speedLimitKmH'),
            type: 'number',
            placeholder: t('defs.ph.eg80Empty120'),
          },
          { key: 'height', label: t('defs.f.heightInCm'), type: 'number', placeholder: t('defs.ph.cm') },
          {
            key: 'ownership',
            label: t('defs.f.ownership'),
            type: 'select',
            list: 'ownership',
            placeholder: t('defs.ph.selectOwnership'),
          },
          { key: 'branch', label: t('defs.f.branch') },
          { key: 'registrationDate', label: t('defs.f.registrationDate'), type: 'date' },
          { key: 'insuranceExpiry', label: t('defs.f.insuranceExpiryDate'), type: 'date' },
          { key: 'fcExpiry', label: t('defs.f.fcExpiryDate'), type: 'date' },
          { key: 'permitExpiry', label: t('defs.f.permitExpiryDate'), type: 'date' },
          // The database keeps files up to 1 MB (bug sheet #17).
          { key: 'photo', label: t('defs.f.vehiclePhoto'), type: 'files', images: true, maxMb: 1 },
          { key: 'documents', label: t('defs.f.documents'), type: 'files', span: 2, maxMb: 1 },
        ],
        render: (ctx) => <CategoryDetails {...ctx} />,
      },
      {
        id: 'assignment',
        title: t('defs.section.assignment'),
        step: t('defs.section.assignment'),
        icon: 'UserRound',
        cols: 2,
        fields: [
          {
            key: 'fleetManager',
            label: t('defs.f.fleetManager'),
            type: 'select',
            list: 'fleetManagers',
            placeholder: t('defs.ph.selectFleetManager'),
          },
          { key: 'group', label: t('defs.f.group'), type: 'tree', list: 'groups', add: true, rowSpan: 3 },
          {
            key: 'supervisor',
            label: t('defs.f.supervisor'),
            type: 'select',
            list: 'supervisors',
            placeholder: t('defs.ph.selectSupervisor'),
          },
          {
            key: 'operatorId',
            label: t('defs.f.operator'),
            type: 'select',
            list: 'operators',
            add: 'operator',
            placeholder: t('defs.ph.selectOperator'),
          },
        ],
      },
      {
        id: 'geofence',
        title: t('defs.section.mapGeofence'),
        step: t('defs.section.mapGeofence'),
        icon: 'Circle',
        lockedUnless: 'geofences',
        // P-0096: groups always expand; only the tick boxes and "+ Add" are locked.
        ownLock: true,
        render: ({ values, set, lists, can, canNest, openNested, readOnly }) => (
          <GeofencePicker
            zones={(lists.geofences ?? []) as ZoneItem[]}
            value={(values.geofences as string[]) || []}
            onChange={(v) => set('geofences', v)}
            locked={!readOnly && !can('geofences')}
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
        title: t('defs.section.fuel'),
        step: t('defs.section.fuel'),
        icon: 'Fuel',
        cols: 3,
        // Only in Add / Edit Vehicle, not in Multi-Edit (18 Dec 2026, the developer's request):
        // tank, mileage and oil capacity belong to each vehicle.
        noMulti: true,
        fields: [
          {
            key: 'fuelType',
            label: t('defs.f.typeOfFuel'),
            type: 'select',
            list: 'fuelTypes',
            // Fuel fields are optional (18 Dec 2026, the developer's request).
            placeholder: t('defs.ph.selectFuelType'),
            // Always "Diesel" and greyed out (the developer's request of 11 Dec 2026; was "Fuel" from
            // the fuel design of 10 Dec 2026, 16:22).
            fixed: 'Diesel',
          },
          {
            key: 'fuelCapacity',
            label: t('defs.f.fuelTankCapacityLitre'),
            type: 'number',
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'mileage',
            label: t('defs.f.mileageKmL'),
            type: 'number',
            placeholder: '0',
            inputMode: 'decimal',
          },
          {
            key: 'oilTankCapacity',
            label: t('defs.f.oilCapacityLitre'),
            type: 'number',
            placeholder: '0',
            inputMode: 'decimal',
          },
          // Fuel Price (18 Dec 2026, the developer's request; prompt P-0019): the vehicle's own price
          // per litre in gps.vehicle_details.cost_per_l (was "Cost/Liter", removed on 14 Dec 2026).
          // When set it is used for this vehicle everywhere (Dashboard, Grid View, Tracking, Alerts,
          // Reports); empty = the Fuel Pricing menu's price (shared/fuel.ts `fuelCost`).
          {
            key: 'costPerLiter',
            label: t('defs.f.fuelPrice', { cur: fuelMarket().currency }),
            type: 'number',
            placeholder: '0.00',
            inputMode: 'decimal',
            hint: t('defs.hint.fuelPrice'),
          },
          // "Max Fuel Level (Ltr)" and "Fuel Calibration Value" removed from Add / Edit Vehicle
          // (8 Dec 2026, the developer's request). Stored values stay: source.ts still reads and
          // writes them back unchanged.
        ],
      },
      {
        // Temperature Monitoring (22 Dec 2026, the developer's request): does this vehicle carry a
        // temperature sensor? Yes → it is listed in Manage › Temperature Setup and the temperature
        // screens treat it as a sensor vehicle; No → it is not. Saved in asset_info.temperature.sensor.
        id: 'temperature',
        title: t('defs.section.temperature'),
        step: t('defs.section.temperature'),
        icon: 'Thermometer',
        cols: 3,
        fields: [
          {
            key: 'tempSensor',
            label: t('defs.f.tempSensor'),
            type: 'radio',
            options: ['Yes', 'No'],
            hint: t('defs.hint.tempSensor'),
          },
        ],
      },
      {
        id: 'tracking',
        title: t('defs.section.trackingOptions'),
        step: t('defs.section.tracking'),
        icon: 'Cpu',
        cols: 3,
        fields: [
          {
            key: 'trackingType',
            label: t('defs.f.trackingType'),
            type: 'select',
            list: 'trackingTypes',
            required: true,
            placeholder: t('defs.ph.selectTrackingType'),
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
        tempSensor: 'No',
      };
    },
  };

  const device: ModuleDef = {
    id: 'device',
    label: t('defs.f.device'),
    noun: t('defs.noun.device'),
    plural: t('defs.plural.devices'),
    icon: 'Cpu',
    addLabel: t('defs.mod.addDevice'),
    formTitle: t('defs.mod.addDeviceTitle'),
    formSubtitle: t('defs.mod.addAndConfigureADevice'),
    search: t('defs.mod.searchDevice'),
    removeFrom: t('defs.mod.deviceInventory'),
    links: (r) => [
      ...(text(r.plateNo) ? [t('defs.links.vehicle', { x: text(r.plateNo) })] : []),
      ...(text(r.simNo) ? [t('defs.links.simCard', { x: text(r.simNo) })] : []),
      ...(text(r.extras) ? [t('defs.links.extras', { x: text(r.extras) })] : []),
    ],
    // Its additional devices are unlinked when it is deleted (bug sheet #31).
    deleteLabel: (r) => (text(r.extras) ? 'Unlink and Delete' : null),
    name: (v) => text(v.imei),
    lists: { deviceTypes: [PRIMARY, SECONDARY] },
    columns: [
      { key: 'imei', label: t('defs.f.imeiNo'), width: 170, strong: true },
      { key: 'plateNo', label: t('defs.f.plateNo'), width: 175, noServerFilter: true },
      { key: 'manufacturer', label: t('defs.f.manufacturer'), width: 175 },
      { key: 'model', label: t('defs.f.model'), width: 175 },
      {
        key: 'purchaseDate',
        label: t('defs.f.dateOfPurchase'),
        width: 175,
        kind: 'date',
        noServerFilter: true,
      },
      {
        key: 'warrantyExpiry',
        label: t('defs.f.warrantyExpiryDate'),
        width: 195,
        kind: 'date',
        noServerFilter: true,
      },
      { key: 'simNo', label: t('defs.f.simCardNo'), width: 175, noServerFilter: true },
      { key: 'ownership', label: t('defs.f.ownership'), width: 175, noServerFilter: true },
      { key: 'status', label: t('defs.f.status'), width: 150, kind: 'status' },
    ],
    sections: [
      {
        id: 'info',
        title: t('defs.section.deviceInformation'),
        icon: 'Info',
        cols: 3,
        fields: [
          {
            // Who owns it (core change request 025): the company's own or supplied by its partner.
            key: 'ownership',
            label: t('defs.f.deviceOwnership'),
            type: 'radio',
            options: ['Own device', 'Assigned by partner'],
            required: true,
            hint: t('defs.hint.ownDevice'),
          },
          {
            key: 'deviceType',
            label: t('defs.f.deviceType'),
            type: 'select',
            list: 'deviceTypes',
            required: true,
            placeholder: t('defs.ph.selectDeviceType'),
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
            label: t('defs.f.deviceName'),
            required: true,
            placeholder: t('defs.ph.egTruck12Tracker'),
          },
          {
            key: 'imei',
            label: t('defs.f.imeiNo'),
            required: true,
            perRecord: true,
            // P-0094: read-only in Edit mode, with this hover text.
            lockOnEdit: t('defs.hint.imeiLocked'),
            pattern: '[0-9A-Za-z]{8,20}',
            hint: t('defs.hint.820LettersOrDigits'),
          },
          { key: 'serialNo', label: t('defs.f.serialNumber'), placeholder: '—' },
          {
            key: 'simNo',
            label: t('defs.f.simCardNumber'),
            type: 'select',
            list: 'sims',
            add: 'sim',
            placeholder: t('defs.ph.selectSIMNumber'),
          },
          {
            key: 'manufacturer',
            label: t('defs.f.manufacturerName'),
            type: 'select',
            list: 'manufacturers',
            required: true,
            placeholder: t('defs.ph.selectManufacturer'),
          },
          {
            key: 'model',
            label: t('defs.f.model'),
            type: 'select',
            list: 'deviceModels',
            parent: 'manufacturer',
            required: true,
            placeholder: t('defs.ph.selectModel'),
          },
          { key: 'purchaseDate', label: t('defs.f.dateOfPurchase'), type: 'date' },
          { key: 'warrantyExpiry', label: t('defs.f.warrantyExpiryDate'), type: 'date' },
          { key: 'extendedWarranty', label: t('defs.f.extendedWarrantyDate'), type: 'date' },
          {
            key: 'expiryReminder',
            label: t('defs.f.expiryReminder'),
            type: 'select',
            list: 'reminders',
            placeholder: t('defs.ph.selectReminder'),
          },
          { key: 'status', label: t('defs.f.status'), type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
      {
        id: 'additional',
        title: t('defs.section.additionalDevice'),
        icon: 'Cpu',
        lockedUnless: 'additionalDevices',
        render: (ctx) => <AdditionalDevices {...ctx} />,
      },
    ],
    empty: (): Values => ({ status: 'Active', deviceType: PRIMARY, additionalDevices: [] }),
  };

  const sim: ModuleDef = {
    id: 'sim',
    label: t('defs.f.simCard'),
    noun: t('defs.noun.simCard'),
    plural: t('defs.plural.simCards'),
    icon: 'CreditCard',
    addLabel: t('defs.mod.addSIMCard'),
    formTitle: t('defs.mod.addSIM'),
    formSubtitle: t('defs.mod.registerASIMAndItsConnectivityPlan'),
    submitLabel: t('defs.mod.addSIM'),
    search: t('defs.mod.searchSimCard'),
    removeFrom: t('defs.mod.simInventory'),
    links: (r) => (text(r.imei) ? [t('defs.links.device', { x: text(r.imei) })] : []),
    name: (v) => text(v.simNo),
    columns: [
      { key: 'simNo', label: t('defs.f.simCardNo'), width: 170, strong: true },
      { key: 'imei', label: t('defs.f.imeiNo'), width: 175 },
      { key: 'purchaseDate', label: t('defs.f.dateOfPurchase'), width: 175, kind: 'date' },
      { key: 'subscriptionDate', label: t('defs.f.subscriptionDate'), width: 175, kind: 'date' },
      { key: 'provider', label: t('defs.f.provider'), width: 175 },
      { key: 'plan', label: t('defs.f.plan'), width: 175 },
      { key: 'pukCode', label: t('defs.f.pukCode'), width: 175 },
      { key: 'supportNo', label: t('defs.f.supportNumber'), width: 175 },
      { key: 'ownership', label: t('defs.f.ownership'), width: 175, noServerFilter: true },
      { key: 'status', label: t('defs.f.status'), width: 150, kind: 'status' },
    ],
    sections: [
      {
        id: 'info',
        title: t('defs.section.simInformation'),
        icon: 'Info',
        cols: 3,
        fields: [
          {
            // Who owns it (core change request 025): the company's own or supplied by its partner.
            key: 'ownership',
            label: t('defs.f.simOwnership'),
            type: 'radio',
            options: ['Own SIM', 'Assigned by partner'],
            required: true,
            hint: t('defs.hint.ownSim'),
          },
          {
            key: 'simNo',
            label: t('defs.f.simCardNo'),
            required: true,
            placeholder: t('defs.ph.eg918925071104'),
            inputMode: 'tel',
            pattern: '\\+?\\d{6,15}',
            hint: t('defs.hint.615DigitsOptional'),
            perRecord: true,
            // P-0106: read-only in Edit mode (shows the saved number), with this hover text.
            lockOnEdit: t('defs.hint.simNoLocked'),
          },
          {
            key: 'serialNo',
            label: t('defs.f.serialNumber'),
            required: true,
            inputMode: 'numeric',
            pattern: '\\d{18,22}',
            hint: t('defs.hint.the1822DigitICCID'),
            keepOnEdit: t('defs.keep.leaveEmptyToKeepTheICCID'),
          },
          {
            key: 'pinCode',
            label: t('defs.f.pinCode'),
            inputMode: 'numeric',
            pattern: '\\d{4,8}',
            hint: t('defs.hint.48Digits'),
          },
          {
            key: 'pukCode',
            label: t('defs.f.pukCode'),
            inputMode: 'numeric',
            pattern: '\\d{4,16}',
            hint: t('defs.hint.416Digits'),
          },
          {
            key: 'supportNo',
            label: t('defs.f.supportNumber'),
            placeholder: t('defs.ph.eg18004251900'),
            inputMode: 'tel',
          },
          {
            key: 'provider',
            label: t('defs.f.provider'),
            type: 'select',
            list: 'providers',
            add: true,
            required: true,
            placeholder: t('defs.ph.selectProvider'),
          },
          {
            key: 'plan',
            label: t('defs.f.plan'),
            type: 'select',
            list: 'plans',
            add: true,
            required: true,
            placeholder: t('defs.ph.selectPlan'),
          },
          { key: 'purchaseDate', label: t('defs.f.dateOfPurchase'), type: 'date' },
          { key: 'subscriptionDate', label: t('defs.f.subscriptionDate'), type: 'date' },
          {
            key: 'expiryReminder',
            label: t('defs.f.expiryReminder'),
            type: 'multiselect',
            list: 'reminders',
            placeholder: t('defs.ph.selectReminders'),
          },
          { key: 'status', label: t('defs.f.status'), type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
    ],
    empty: () => ({ status: 'Active', expiryReminder: [] }),
  };

  const operator: ModuleDef = {
    id: 'operator',
    label: t('defs.f.operator'),
    noun: t('defs.noun.operator'),
    plural: t('defs.plural.operators'),
    icon: 'IdCard',
    addLabel: t('defs.mod.addOperator'),
    formTitle: t('defs.mod.addOperatorTitle'),
    formSubtitle: t('defs.mod.addAndConfigureAnOperator'),
    search: t('defs.mod.searchOperator'),
    removeFrom: t('defs.mod.yourOperators'),
    links: (r) =>
      text(r.plateNo)
        ? [
            t(String(r.plateNo).includes(',') ? 'defs.links.vehicles' : 'defs.links.vehicle', {
              x: text(r.plateNo),
            }),
          ]
        : [],
    lists: OPERATOR_LISTS,
    name: (v) => text(v.name),
    columns: [
      { key: 'name', label: t('defs.f.operatorName'), width: 160, strong: true },
      { key: 'tagId', label: t('defs.f.tagID'), width: 125 },
      { key: 'email', label: t('defs.f.emailAddress'), width: 190 },
      { key: 'contactNo', label: t('defs.f.contactNo'), width: 150 },
      { key: 'emergencyContact', label: t('defs.f.emergencyContactNo'), width: 185 },
      { key: 'licenseNo', label: t('defs.f.licenseNo'), width: 150 },
      { key: 'licenseExpiry', label: t('defs.f.licenseExpiryDate'), width: 170, kind: 'date' },
      { key: 'address1', label: t('defs.f.addressLine1'), width: 160 },
      { key: 'branchLocation', label: t('defs.f.branchLocation'), width: 155 },
      { key: 'city', label: t('defs.f.city'), width: 137 },
      { key: 'plateNo', label: t('defs.f.plateNo'), width: 140 },
      { key: 'country', label: t('defs.f.country'), width: 135 },
      { key: 'status', label: t('defs.f.status'), width: 130, kind: 'status' },
    ],
    sections: [
      {
        id: 'details',
        title: t('defs.section.operatorDetails'),
        icon: 'Info',
        cols: 3,
        fields: [
          { key: 'name', label: t('defs.f.operatorName'), required: true },
          // Mandatory (P-0079).
          { key: 'tagId', label: t('defs.f.tagID'), required: true, placeholder: t('defs.ph.egOPR1042') },
          { key: 'designation', label: t('defs.f.designation'), type: 'select', list: 'designations' },
          { key: 'email', label: t('defs.f.emailAddress'), inputType: 'email' },
          {
            key: 'contactNo',
            label: t('defs.f.contactNo'),
            required: true,
            placeholder: t('defs.ph.eg919840022110'),
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT(),
          },
          {
            key: 'emergencyContact',
            label: t('defs.f.emergencyContactNo'),
            placeholder: t('defs.ph.eg919003155402'),
            inputMode: 'tel',
            pattern: PHONE,
            hint: PHONE_HINT(),
          },
          { key: 'address1', label: t('defs.f.addressLine1'), required: true, half: true },
          { key: 'address2', label: t('defs.f.addressLine2'), half: true },
          { key: 'city', label: t('defs.f.city'), required: true, type: 'select', list: 'cities', add: true },
          {
            key: 'state',
            label: t('defs.f.state'),
            required: true,
            type: 'select',
            list: 'states',
            add: true,
          },
          {
            key: 'country',
            label: t('defs.f.country'),
            required: true,
            type: 'select',
            list: 'countries',
            placeholder: t('defs.ph.selectCountry'),
          },
          { key: 'postalCode', label: t('defs.f.postalPINCode'), required: true, inputMode: 'numeric' },
          { key: 'branchLocation', label: t('defs.f.branchLocation') },
          { key: 'dob', label: t('defs.f.dateOfBirth'), type: 'date' },
          { key: 'doj', label: t('defs.f.dateOfJoining'), type: 'date' },
          { key: 'dol', label: t('defs.f.dateOfLeaving'), type: 'date' },
          { key: 'insuranceNo', label: t('defs.f.insuranceNumber') },
          { key: 'licenseNo', label: t('defs.f.licenseNumber') },
          {
            key: 'licenseCategory',
            label: t('defs.f.licenseCategory'),
            type: 'select',
            list: 'licenseCategories',
            placeholder: t('defs.ph.selectCategory'),
          },
          { key: 'licenseExpiry', label: t('defs.f.licenseExpiryDate'), type: 'date' },
          { key: 'status', label: t('defs.f.status'), type: 'radio', options: ['Active', 'Inactive'] },
        ],
      },
      {
        id: 'documents',
        title: t('defs.section.documents'),
        icon: 'FileText',
        cols: 2,
        fields: [
          { key: 'idProof', label: t('defs.f.attachIDProof'), type: 'file' },
          { key: 'licenseProof', label: t('defs.f.licenseProof'), type: 'file' },
          { key: 'documents', label: t('defs.f.uploadFiles'), type: 'files', maxMb: 1 },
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
  if (dob && dob > today) out.dob = t('defs.err.dobFuture');
  if (dob && doj && doj < dob) out.doj = t('defs.err.dojBeforeDob');
  if (doj && dol && dol < doj) out.dol = t('defs.err.dolBeforeDoj');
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
    above0('costPerLiter', 'Fuel Price');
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
