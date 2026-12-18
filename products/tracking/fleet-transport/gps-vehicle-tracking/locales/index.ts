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
    // 16 Dec 2026 (Heeba): each page's ⓘ explains what the page is for and what it can do
    dash: 'Your fleet at a glance: vehicle status summary, today’s alerts, vehicle activity, distance, speed and odometer summaries, unused vehicles, and top drivers and vehicles. Fuel figures appear in the Fuel tab when fuel monitoring is on.',
    grid: 'Every vehicle as a card or list row with its live status, location, operator and sensor indicators. Search, filter, sort and page through vehicles, and open a vehicle’s details, live tracking, track history, nearby vehicles, report, immobilizer and settings.',
    table: 'Every vehicle as a list row with its live status, location and operator. Search, filter and sort the list.',
    map: 'All vehicles on a live map with their status. Search and filter the vehicle list, pick a vehicle to zoom to it and see its address, ignition, odometer, last update and driver, and find vehicles nearby.',
    tracking: 'Follow one vehicle live on the map, or replay its track history for a day or period with playback, stops, idle time, distance and the alerts along the route.',
    central: 'Watch up to six vehicles side by side, each on its own map, live or as history replays, with per-map filters, distance and duration, alerts and sharing.',
    alerts: 'Every alert raised by your vehicles in one list, with severity, time and description. Search and filter by date, vehicle and alert type, and open an alert to see where it happened and the vehicle and operator details.',
    manage: 'Add, view, edit and delete your fleet records: vehicles, devices, operators, SIM cards, users, alert configuration, geofences and geofence assignments. Search, filter, choose columns, upload in bulk and export to Excel or PDF.',
    fuelpricing: 'The fuel price per litre for each region in Saudi Arabia. Add, view, edit and delete prices with their effective date; these prices are used to work out fuel costs.',
    reports: 'Generate fleet reports for the vehicles and dates you choose: trips, distance, stops, idling, speed, alerts, fuel, user activity and more. Filter, search, group, freeze or hide columns, export to Excel or CSV, or print.',
    groups: 'Create and organise vehicle and user groups. Renaming or deleting a group also updates its vehicles and users.',
    tickets: 'Get help from support: call, email or live chat, and browse help topics. Raise support tickets, follow their conversation, status, assignment and SLA, and see ticket reports and settings.',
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
    dash: 'أسطولك في لمحة: ملخص حالة المركبات وتنبيهات اليوم ونشاط المركبات وملخصات المسافة والسرعة وعداد المسافات والمركبات غير المستخدمة وأفضل السائقين والمركبات. تظهر أرقام الوقود في تبويب الوقود عند تفعيل مراقبة الوقود.',
    grid: 'كل مركبة في بطاقة أو صف قائمة مع حالتها المباشرة وموقعها ومشغلها ومؤشرات الحساسات. ابحث وصفِّ ورتّب وتنقّل بين الصفحات، وافتح تفاصيل المركبة والتتبع المباشر وسجل المسار والمركبات القريبة والتقرير وأداة الإيقاف والإعدادات.',
    table: 'كل مركبة في صف قائمة مع حالتها المباشرة وموقعها ومشغلها. ابحث في القائمة وصفِّها ورتّبها.',
    map: 'جميع المركبات على خريطة مباشرة مع حالتها. ابحث في قائمة المركبات وصفِّها، واختر مركبة للتكبير عليها ورؤية عنوانها وحالة الإشعال وعداد المسافات وآخر تحديث والسائق، واعثر على المركبات القريبة.',
    tracking: 'تابع مركبة واحدة مباشرةً على الخريطة، أو أعد تشغيل سجل مسارها ليوم أو فترة مع التشغيل والتوقفات ووقت الخمول والمسافة والتنبيهات على طول المسار.',
    central: 'راقب حتى ست مركبات جنبًا إلى جنب، كل منها على خريطتها، مباشرةً أو بإعادة تشغيل السجل، مع عوامل تصفية لكل خريطة والمسافة والمدة والتنبيهات والمشاركة.',
    alerts: 'جميع التنبيهات الصادرة عن مركباتك في قائمة واحدة مع الخطورة والوقت والوصف. ابحث وصفِّ حسب التاريخ والمركبة ونوع التنبيه، وافتح تنبيهًا لترى مكان حدوثه وتفاصيل المركبة والمشغل.',
    manage: 'أضف سجلات أسطولك واعرضها وعدّلها واحذفها: المركبات والأجهزة والمشغلون وشرائح SIM والمستخدمون وإعداد التنبيهات والمناطق الجغرافية وربطها بالمركبات. ابحث وصفِّ واختر الأعمدة وارفع البيانات دفعة واحدة وصدّرها إلى Excel أو PDF.',
    fuelpricing: 'سعر لتر الوقود لكل منطقة في المملكة العربية السعودية. أضف الأسعار واعرضها وعدّلها واحذفها مع تاريخ سريانها؛ تُستخدم هذه الأسعار لحساب تكاليف الوقود.',
    reports: 'أنشئ تقارير الأسطول للمركبات والتواريخ التي تختارها: الرحلات والمسافة والتوقفات والخمول والسرعة والتنبيهات والوقود ونشاط المستخدمين وغيرها. صفِّ وابحث وجمّع وثبّت الأعمدة أو أخفها، وصدّر إلى Excel أو CSV أو اطبع.',
    groups: 'أنشئ مجموعات المركبات والمستخدمين ونظّمها. تغيير اسم مجموعة أو حذفها يحدّث مركباتها ومستخدميها أيضًا.',
    tickets: 'احصل على المساعدة من الدعم: الاتصال أو البريد الإلكتروني أو الدردشة المباشرة، وتصفّح موضوعات المساعدة. أنشئ تذاكر الدعم وتابع محادثتها وحالتها وإسنادها ومدة الخدمة، واطّلع على تقارير التذاكر وإعداداتها.',
  },
};

addTranslations(NS, en, ar);
