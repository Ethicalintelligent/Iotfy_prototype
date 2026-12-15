// Temperature tab › Temperature Status Summary card texts (`temp.statusSummary.*`).
export const statusSummary = {
  en: {
    title: 'Temperature Status Summary',
    today: 'Today, {{date}}',
    name: {
      sensor: 'With sensors',
      ok: 'In range',
      high: 'Above range',
      low: 'Below range',
      reefer: 'Cooling off',
      caution: 'Caution required',
      off: 'Sensor offline',
    },
    full: {
      sensor: 'With temperature sensors',
      caution: 'Caution required (in range, but close to a limit or out of range earlier today)',
    },
    ofVehicles: 'of {{n}} vehicles',
    pctOfTotal: '{{p}}% of total',
    tip: '{{name}}: {{value}} · {{sub}}',
  },
  ar: {
    title: 'ملخص حالة الحرارة',
    today: 'اليوم، {{date}}',
    name: {
      sensor: 'بمستشعرات',
      ok: 'ضمن النطاق',
      high: 'أعلى من النطاق',
      low: 'أقل من النطاق',
      reefer: 'التبريد متوقف',
      caution: 'يتطلب الحذر',
      off: 'المستشعر غير متصل',
    },
    full: {
      sensor: 'بمستشعرات حرارة',
      caution: 'يتطلب الحذر (ضمن النطاق لكن قريب من أحد الحدود، أو خرج عن النطاق في وقت سابق اليوم)',
    },
    ofVehicles: 'من {{n}} مركبة',
    pctOfTotal: '{{p}}% من الإجمالي',
    tip: '{{name}}: {{value}} · {{sub}}',
  },
};
