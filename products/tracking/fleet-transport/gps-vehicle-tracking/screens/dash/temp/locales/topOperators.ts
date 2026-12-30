// Top Operators card texts ("Top Drivers" until later on 15 Dec 2026) (Dashboard › Temperature, 15 Dec 2026; first "Top 10 Operator Performance"; table like the Overview's Top Drivers).
export const topOperators = {
  en: {
    title: 'Top 10 Operator Performance',
    sub: 'Operators who kept the cargo temperature in control the longest',
    id: 'ID: {{id}}',
    col: {
      rank: 'Rank',
      op: 'Operator details',
      hours: 'Hours monitored',
      hum: 'Humidity risk',
      dew: 'Dew risk',
      reefer: 'Reefer off',
      out: 'Out of range',
      score: 'Temp. in control',
    },
    empty: 'No operator with temperature readings in this period.',
  },
  ar: {
    title: 'أفضل 10 مشغلين أداءً',
    sub: 'المشغلون الذين أبقوا حرارة الحمولة تحت السيطرة أطول وقت',
    id: 'المعرّف: {{id}}',
    col: {
      rank: 'الترتيب',
      op: 'تفاصيل المشغل',
      hours: 'ساعات المراقبة',
      hum: 'خطر الرطوبة',
      dew: 'خطر الندى',
      reefer: 'توقف المبرّد',
      out: 'خارج النطاق',
      score: 'الحرارة تحت السيطرة',
    },
    empty: 'لا يوجد مشغل لديه قراءات حرارة في هذه الفترة.',
  },
};
