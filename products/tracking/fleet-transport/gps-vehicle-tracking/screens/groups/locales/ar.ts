import type { Translation } from '@iotify/ui';
import type { en } from './en';

export const ar: Translation<typeof en> = {
  title: 'المجموعات',
  subtitle: 'الفروع أو الفرق. المستخدم المقيَّد بمجموعة يرى أصولها وأصول مجموعاتها الفرعية.',
  add: 'إضافة مجموعة',
  empty: 'لا توجد مجموعات بعد. بدون مجموعات يرى كل مستخدم الشركة بالكامل.',
  col: { group: 'المجموعة', parent: 'المجموعة الأم' },
  topLevel: 'المستوى الأعلى',
  deleteNamed: 'حذف {{name}}',
  required: 'مطلوب',
  editTitle: 'تعديل {{name}}',
  addTitle: 'إضافة مجموعة',
  cancel: 'إلغاء',
  saving: 'جارٍ الحفظ…',
  save: 'حفظ',
  name: 'الاسم',
  namePh: 'مثال: فرع الرياض',
  parent: 'المجموعة الأم',
  parentNone: 'لا شيء (المستوى الأعلى)',
  subgroupsFirst: 'انقل المجموعات الفرعية أو احذفها أولًا',
  deleteTitle: 'حذف المجموعة',
  deleting: 'جارٍ الحذف…',
  delete: 'حذف',
  deleteBefore: 'حذف ',
  deleteAfter: '؟ يجب نقل المجموعات الفرعية أو حذفها أولًا.',
};
