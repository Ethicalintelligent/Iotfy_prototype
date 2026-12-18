// Temperature tab › Vehicle Performance Summary card texts (`temp.rangeSummary.*`).
// Rebuilt 15 Dec 2026 (management's drawing): one bar per band of the vehicles' time in range.
// 16 Dec 2026 (the developer's request): "Time in Range Summary" reads "Vehicle Performance Summary"; a
// vehicle's performance = the share of the period it kept its cargo at the allowed temperature.
export const rangeSummary = {
  en: {
    title: 'Vehicle Performance Summary',
    sub: 'Vehicles by how well they kept the allowed temperature',
    selectDate: 'Select date',
    rowsTitle: 'Vehicles by performance',
    band: '{{b}} performance',
    noReadings: 'No readings',
    vehOne: '1 vehicle',
    vehMany: '{{n}} vehicles',
    attention: 'Needs attention',
    barNote: '100% = {{n}} vehicles with a sensor',
    back: 'Back to all bands',
    listNote: 'Performance: share of the period each vehicle kept its cargo inside its allowed range',
    kpi: { vehicles: 'Vehicles', mean: 'Fleet performance', lowest: 'Lowest performer', below: 'Below 80%', none: 'No readings' },
    tip: {
      vehicles: 'Vehicles with a temperature sensor (the 100% of the chart)',
      mean: 'Mean performance of the vehicles with readings in this period',
      lowest: 'The lowest performance of any vehicle in this period',
      below: 'Vehicles that kept the allowed temperature less than 80% of the period (the bars from 80–70% down)',
      none: 'Vehicles with a sensor but no readings in this period',
    },
  },
  ar: {
    title: 'ملخص أداء المركبات',
    sub: 'المركبات حسب مدى حفاظها على الحرارة المسموحة',
    selectDate: 'اختر التاريخ',
    rowsTitle: 'المركبات حسب الأداء',
    band: 'أداء {{b}}',
    noReadings: 'لا توجد قراءات',
    vehOne: 'مركبة واحدة',
    vehMany: '{{n}} مركبات',
    attention: 'يحتاج إلى متابعة',
    barNote: '100% = {{n}} مركبة بمستشعر',
    back: 'العودة إلى كل الفئات',
    listNote: 'الأداء: نسبة الفترة التي حافظت فيها كل مركبة على حمولتها ضمن نطاقها المسموح',
    kpi: { vehicles: 'المركبات', mean: 'أداء الأسطول', lowest: 'الأقل أداءً', below: 'أقل من 80%', none: 'لا توجد قراءات' },
    tip: {
      vehicles: 'المركبات المزوّدة بمستشعر حرارة (100% في الرسم)',
      mean: 'متوسط أداء المركبات التي لها قراءات في هذه الفترة',
      lowest: 'أدنى أداء لأي مركبة في هذه الفترة',
      below: 'المركبات التي حافظت على الحرارة المسموحة أقل من 80% من الفترة (الأعمدة من 80–70% فما دون)',
      none: 'مركبات لديها مستشعر لكن بلا قراءات في هذه الفترة',
    },
  },
};
