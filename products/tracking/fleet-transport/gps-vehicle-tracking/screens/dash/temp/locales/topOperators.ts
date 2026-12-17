// Top Operators card texts ("Top Drivers" until later on 15 Dec 2026) (Dashboard › Temperature, 15 Dec 2026; first "Top 10 Operator Performance"; table like the Overview's Top Drivers).
export const topOperators = {
  en: {
    title: 'Top Performed Operators',
    sub: 'Top 10 ranked by time the cargo stayed at the allowed temperature',
    id: 'ID: {{id}}',
    col: {
      rank: 'Rank',
      op: 'Operator details',
      hours: 'Hours monitored',
      hum: 'Humidity risk',
      dew: 'Dew risk',
      reefer: 'Reefer off',
      out: 'Out of range',
      score: 'Time in range',
    },
    empty: 'No operator with temperature readings in this period.',
  },
  ar: {
    title: 'المشغلون الأفضل أداءً',
    sub: 'أفضل 10 حسب وقت بقاء الحمولة ضمن الحرارة المسموحة',
    id: 'المعرّف: {{id}}',
    col: {
      rank: 'الترتيب',
      op: 'تفاصيل المشغل',
      hours: 'ساعات المراقبة',
      hum: 'خطر الرطوبة',
      dew: 'خطر الندى',
      reefer: 'توقف المبرّد',
      out: 'خارج النطاق',
      score: 'الوقت ضمن النطاق',
    },
    empty: 'لا يوجد مشغل لديه قراءات حرارة في هذه الفترة.',
  },
};
