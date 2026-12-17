// Vehicle Performance (was Time in Range, renamed 16 Dec 2026) for one vehicle (Grid View's Temperature Details) texts (`temp.vehicleRange.*`).
export const vehicleRange = {
  en: {
    title: 'Vehicle Performance',
    sub: 'Share of each day at the allowed temperature',
    chartTitle: 'Performance per day',
    hint: 'Hover a day for its figure',
    noReadings: 'No readings',
    kpi: { mean: 'Mean', best: 'Best day', worst: 'Worst day', below: 'Days below {{n}}%', none: 'No readings' },
    tip: {
      mean: 'Mean performance of the days with readings',
      best: 'The day with the best performance',
      worst: 'The day with the lowest performance',
      below: 'Days the cargo was in range less than {{n}}% of the time',
      none: 'Days without readings from the sensor',
    },
  },
  ar: {
    title: 'أداء المركبة',
    sub: 'نسبة كل يوم ضمن الحرارة المسموحة',
    chartTitle: 'الأداء لكل يوم',
    hint: 'مرّر على يوم لعرض قيمته',
    noReadings: 'لا توجد قراءات',
    kpi: { mean: 'المتوسط الحسابي', best: 'أفضل يوم', worst: 'أسوأ يوم', below: 'أيام أقل من {{n}}%', none: 'لا توجد قراءات' },
    tip: {
      mean: 'متوسط الأداء للأيام التي لها قراءات',
      best: 'اليوم الأفضل أداءً',
      worst: 'اليوم الأقل أداءً',
      below: 'أيام بقيت فيها الشحنة ضمن النطاق أقل من {{n}}% من الوقت',
      none: 'أيام بلا قراءات من المستشعر',
    },
  },
};
