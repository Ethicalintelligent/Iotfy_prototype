// Temperature tab › Temperature Alert Summary card texts (`temp.alertSummary.*`).
export const alertSummary = {
  en: {
    title: 'Temperature Alert Summary',
    sub: 'Temperature alerts of each type, per period',
    category: 'Category',
    total: 'Total alerts',
    cat: {
      high: 'High temperature',
      low: 'Low temperature',
      caution: 'Caution required',
      reefer: 'Reefer off',
      hum: 'Humidity risk',
      dew: 'Dew risk',
      offline: 'Temp sensor offline',
    },
    catTip: {
      hum: 'Humidity outside the allowed range (too humid or too dry)',
      dew: 'Cargo within 2 °C of its dew point for 30 min or more (water may form on it)',
    },
    tip: '{{cat}} · {{period}}: {{n}} alerts ({{p}}% of total)',
  },
  ar: {
    title: 'ملخص تنبيهات الحرارة',
    sub: 'تنبيهات الحرارة من كل نوع حسب الفترة',
    category: 'الفئة',
    total: 'إجمالي التنبيهات',
    cat: {
      high: 'حرارة مرتفعة',
      low: 'حرارة منخفضة',
      caution: 'يتطلب الحذر',
      reefer: 'المبرّد متوقف',
      hum: 'خطر الرطوبة',
      dew: 'خطر الندى',
      offline: 'مستشعر الحرارة غير متصل',
    },
    catTip: {
      hum: 'الرطوبة خارج النطاق المسموح (رطبة جدًا أو جافة جدًا)',
      dew: 'الشحنة ضمن 2 °م من نقطة الندى لمدة 30 دقيقة أو أكثر (قد يتكوّن الماء عليها)',
    },
    tip: '{{cat}} · {{period}}: {{n}} تنبيه ({{p}}% من الإجمالي)',
  },
};
