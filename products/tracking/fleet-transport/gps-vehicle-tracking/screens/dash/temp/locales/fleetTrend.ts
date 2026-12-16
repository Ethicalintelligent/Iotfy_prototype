// Temperature tab › the Dashboard's Temperature Graph and Humidity Graph, fleet mean per day (15 Dec 2026: "Mean", not "Average")
// (15 Dec 2026, Azeem's request: the Dashboard shows the whole fleet, not one vehicle) (`temp.fleetTrend.*`).
// Grid View's Temperature Details pop-up keeps the one-vehicle graphs (tempTrend.ts / humidityTrend.ts).
export const fleetTrend = {
  en: {
    temp: {
      title: 'Temperature Graph',
      sub: 'Daily mean of all {{n}} vehicles with a sensor',
      legend: 'Fleet mean °C',
      chart: 'Mean temperature per day',
      kpi: { avg: 'Mean', min: 'Lowest reading', max: 'Highest reading', hiDay: 'Warmest day', loDay: 'Coolest day', out: 'Out of range' },
      tip: {
        avg: 'Mean of every reading of every vehicle in this period',
        min: 'The lowest single reading of any vehicle in this period',
        max: 'The highest single reading of any vehicle in this period',
        hiDay: 'The day with the highest fleet mean ({{v}})',
        loDay: 'The day with the lowest fleet mean ({{v}})',
        out: 'Time all vehicles together spent outside their own allowed range',
      },
      mixed: 'Vehicles carry different cargo (frozen to ambient), so the mean mixes their temperatures.',
    },
    hum: {
      title: 'Humidity Graph',
      sub: 'Daily mean of all {{n}} vehicles with a humidity sensor',
      legend: 'Fleet mean %',
      chart: 'Mean humidity per day',
      kpi: { avg: 'Mean', min: 'Lowest reading', max: 'Highest reading', hiDay: 'Most humid day', loDay: 'Driest day', out: 'Out of range' },
      tip: {
        avg: 'Mean of every vehicle\'s humidity in this period',
        min: 'The lowest single humidity reading of any vehicle in this period',
        max: 'The highest single humidity reading of any vehicle in this period',
        hiDay: 'The day with the highest fleet mean ({{v}})',
        loDay: 'The day with the lowest fleet mean ({{v}})',
        out: 'Time all vehicles together spent outside their own allowed humidity',
      },
    },
    hover: { avg: 'Fleet mean', min: 'Lowest reading', max: 'Highest reading', vehicles: 'Vehicles reporting', none: 'No readings' },
    empty: 'No readings in this period',
  },
  ar: {
    temp: {
      title: 'الرسم البياني للحرارة',
      sub: 'المتوسط الحسابي اليومي لكل المركبات ذات الحساس ({{n}})',
      legend: 'المتوسط الحسابي للأسطول °C',
      chart: 'المتوسط الحسابي للحرارة لكل يوم',
      kpi: { avg: 'المتوسط الحسابي', min: 'أدنى قراءة', max: 'أعلى قراءة', hiDay: 'أدفأ يوم', loDay: 'أبرد يوم', out: 'خارج النطاق' },
      tip: {
        avg: 'المتوسط الحسابي لكل قراءات كل المركبات في هذه الفترة',
        min: 'أدنى قراءة لأي مركبة في هذه الفترة',
        max: 'أعلى قراءة لأي مركبة في هذه الفترة',
        hiDay: 'اليوم صاحب أعلى متوسط حسابي للأسطول ({{v}})',
        loDay: 'اليوم صاحب أدنى متوسط حسابي للأسطول ({{v}})',
        out: 'الوقت الذي قضته كل المركبات معًا خارج نطاقها المسموح',
      },
      mixed: 'تحمل المركبات حمولات مختلفة (من المجمّد إلى حرارة الغرفة)، لذلك يجمع المتوسط الحسابي حراراتها معًا.',
    },
    hum: {
      title: 'الرسم البياني للرطوبة',
      sub: 'المتوسط الحسابي اليومي لكل المركبات ذات حساس الرطوبة ({{n}})',
      legend: 'المتوسط الحسابي للأسطول %',
      chart: 'المتوسط الحسابي للرطوبة لكل يوم',
      kpi: { avg: 'المتوسط الحسابي', min: 'أدنى قراءة', max: 'أعلى قراءة', hiDay: 'أرطب يوم', loDay: 'أجف يوم', out: 'خارج النطاق' },
      tip: {
        avg: 'المتوسط الحسابي لرطوبة كل المركبات في هذه الفترة',
        min: 'أدنى قراءة رطوبة لأي مركبة في هذه الفترة',
        max: 'أعلى قراءة رطوبة لأي مركبة في هذه الفترة',
        hiDay: 'اليوم صاحب أعلى متوسط حسابي للأسطول ({{v}})',
        loDay: 'اليوم صاحب أدنى متوسط حسابي للأسطول ({{v}})',
        out: 'الوقت الذي قضته كل المركبات معًا خارج الرطوبة المسموحة',
      },
    },
    hover: { avg: 'المتوسط الحسابي للأسطول', min: 'أدنى قراءة', max: 'أعلى قراءة', vehicles: 'المركبات المُبلِّغة', none: 'لا توجد قراءات' },
    empty: 'لا توجد قراءات في هذه الفترة',
  },
};
