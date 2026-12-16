// Time in Range for one vehicle (Grid View's Temperature Details) texts (`temp.vehicleRange.*`).
export const vehicleRange = {
  en: {
    title: 'Time in Range',
    sub: 'Share of each day at the allowed temperature',
    chartTitle: 'Time in range per day',
    hint: 'Hover a day for its figure',
    noReadings: 'No readings',
    kpi: { mean: 'Mean', best: 'Best day', worst: 'Worst day', below: 'Days below {{n}}%', none: 'No readings' },
    tip: {
      mean: 'Mean time in range of the days with readings',
      best: 'The day with the most time in range',
      worst: 'The day with the least time in range',
      below: 'Days the cargo was in range less than {{n}}% of the time',
      none: 'Days without readings from the sensor',
    },
  },
  ar: {
    title: 'الوقت ضمن النطاق',
    sub: 'نسبة كل يوم ضمن الحرارة المسموحة',
    chartTitle: 'الوقت ضمن النطاق لكل يوم',
    hint: 'مرّر على يوم لعرض قيمته',
    noReadings: 'لا توجد قراءات',
    kpi: { mean: 'المتوسط الحسابي', best: 'أفضل يوم', worst: 'أسوأ يوم', below: 'أيام أقل من {{n}}%', none: 'لا توجد قراءات' },
    tip: {
      mean: 'متوسط الوقت ضمن النطاق للأيام التي لها قراءات',
      best: 'اليوم الأكثر وقتًا ضمن النطاق',
      worst: 'اليوم الأقل وقتًا ضمن النطاق',
      below: 'أيام بقيت فيها الشحنة ضمن النطاق أقل من {{n}}% من الوقت',
      none: 'أيام بلا قراءات من المستشعر',
    },
  },
};
