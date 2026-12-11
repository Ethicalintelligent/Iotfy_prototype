// GPS Vehicle Tracking's own texts: menu items and page descriptions (namespace 'vts', used by the
// shell through spec.i18n). Each screen folder registers its own namespace (screens/<key>/locales).
import { addTranslations, type Translation } from '@iotify/ui';

export const NS = 'vts';

const en = {
  menu: {
    dash: 'Dashboard',
    grid: 'Grid View',
    table: 'List View',
    map: 'Map View',
    tracking: 'Tracking',
    central: 'Centralized Tracking',
    alerts: 'Alerts',
    manage: 'Manage',
    fuelpricing: 'Fuel Pricing',
    reports: 'Reports',
    groups: 'Groups',
    tickets: 'Support Centre',
  },
  screens: {
    dash: 'Fleet overview, status summary and today’s activity.',
    grid: 'Every vehicle as a card, with filters.',
    table: 'Every vehicle as a list row, with filters.',
    map: 'Every vehicle on the map.',
    tracking: 'Follow one vehicle live and replay its history.',
    central: 'Several vehicles on one screen.',
    alerts: 'Every alert in detail.',
    manage: 'Vehicles, devices, operators, SIM cards, users, alerts and zones.',
    fuelpricing: 'Fuel price list for Saudi Arabia: price per litre by region and fuel type.',
    reports: 'Fleet reports.',
    groups: 'Vehicle and user groups.',
    tickets: 'Raise, assign and track support tickets.',
  },
};

const ar: Translation<typeof en> = {
  menu: {
    dash: 'لوحة المعلومات',
    grid: 'عرض الشبكة',
    table: 'عرض القائمة',
    map: 'عرض الخريطة',
    tracking: 'التتبع',
    central: 'التتبع المركزي',
    alerts: 'التنبيهات',
    manage: 'الإدارة',
    fuelpricing: 'أسعار الوقود',
    reports: 'التقارير',
    groups: 'المجموعات',
    tickets: 'مركز الدعم',
  },
  screens: {
    dash: 'نظرة عامة على الأسطول وملخص الحالة ونشاط اليوم.',
    grid: 'كل مركبة في بطاقة، مع عوامل التصفية.',
    table: 'كل مركبة في صف قائمة، مع عوامل التصفية.',
    map: 'جميع المركبات على الخريطة.',
    tracking: 'تتبّع مركبة واحدة مباشرةً وأعد تشغيل سجلها.',
    central: 'عدة مركبات على شاشة واحدة.',
    alerts: 'جميع التنبيهات بالتفصيل.',
    manage: 'المركبات والأجهزة والمشغلون وشرائح SIM والمستخدمون والتنبيهات والمناطق.',
    fuelpricing: 'قائمة أسعار الوقود في المملكة العربية السعودية: سعر اللتر حسب المنطقة ونوع الوقود.',
    reports: 'تقارير الأسطول.',
    groups: 'مجموعات المركبات والمستخدمين.',
    tickets: 'إنشاء تذاكر الدعم وتعيينها ومتابعتها.',
  },
};

addTranslations(NS, en, ar);
