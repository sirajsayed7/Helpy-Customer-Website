import { useCustomerLanguage, type CustomerLanguage } from './customerLanguage'

const arabic = {
  All: 'الكل',
  Services: 'الخدمات',
  Service: 'خدمة',
  Providers: 'مقدّمو الخدمات',
  Provider: 'مقدّم خدمة',
  'Service provider': 'مقدّم خدمة',
  '{distance} from your selected location': 'يبعد {distance} عن موقعك المختار',
  'Unnamed service': 'خدمة بلا اسم',
  'Featured service': 'خدمة مميّزة',
  Category: 'الفئة',
  Business: 'مقدّم الخدمة',
  'At the provider': 'لدى مقدّم الخدمة',
  Digital: 'خدمة رقمية',
  'At your doorstep': 'عند بابك',
  'Price on request': 'السعر عند الطلب',
  'From {price}': 'ابتداءً من {price}',
  Rating: 'التقييم',
  'Browse by category': 'تصفّح حسب الفئة',
  'Discover local services': 'اكتشف خدمات بالقرب منك',
  'Compare providers and book car washes, home services and more in Qatar with Helpy.': 'قارن بين مقدّمي الخدمات واحجز غسيل السيارات والخدمات المنزلية وغيرها في قطر مع هيلبي.',
  'Search the Helpy catalog': 'ابحث في دليل هيلبي',
  'Search services or businesses': 'ابحث عن خدمات أو مقدّمي خدمات',
  Search: 'بحث',
  'Your next booking': 'حجزك القادم',
  'Browse categories': 'تصفّح الفئات',
  'View all': 'عرض الكل',
  'Browse all': 'عرض الكل',
  'See all': 'عرض الكل',
  'Featured services': 'خدمات مميّزة',
  'Deals for you': 'عروض لك',
  'Popular providers': 'مقدّمو الخدمات الرائجون',
  'Discover providers': 'اكتشف مقدّمي الخدمات',
  'No providers are currently listed here.': 'لا يوجد مقدّمو خدمات هنا حاليًا.',
  'Loading the catalog…': 'جارٍ تحميل دليل الخدمات…',
  'Loading services…': 'جارٍ تحميل الخدمات…',
  'Loading providers…': 'جارٍ تحميل مقدّمي الخدمات…',
  'Loading categories…': 'جارٍ تحميل الفئات…',
  'Loading offers…': 'جارٍ تحميل العروض…',
  'Loading business…': 'جارٍ تحميل بيانات مقدّم الخدمة…',
  'Loading more services…': 'جارٍ تحميل المزيد من الخدمات…',
  'Searching services…': 'جارٍ البحث عن الخدمات…',
  'Loading saved services…': 'جارٍ تحميل الخدمات المحفوظة…',
  'Loading saved providers…': 'جارٍ تحميل مقدّمي الخدمات المحفوظين…',
  'Services couldn’t load.': 'تعذّر تحميل الخدمات.',
  'More services couldn’t load.': 'تعذّر تحميل المزيد من الخدمات.',
  'Providers couldn’t load.': 'تعذّر تحميل مقدّمي الخدمات.',
  'Categories couldn’t load.': 'تعذّر تحميل الفئات.',
  'Deals couldn’t load.': 'تعذّر تحميل العروض.',
  'Some catalog information couldn’t load.': 'تعذّر تحميل بعض معلومات دليل الخدمات.',
  'Try again': 'حاول مرة أخرى',
  'Show more': 'عرض المزيد',
  'There are no active service deals right now.': 'لا توجد عروض سارية على الخدمات حاليًا.',
  Saved: 'المحفوظات',
  'Saved list': 'قائمة المحفوظات',
  'Saved to your account': 'المحفوظة في حسابك',
  'Saved in this browser': 'المحفوظة في هذا المتصفّح',
  'Saved services couldn’t load.': 'تعذّر تحميل الخدمات المحفوظة.',
  'No saved services yet.': 'لا توجد خدمات محفوظة بعد.',
  'No saved providers yet.': 'لا يوجد مقدّمو خدمات محفوظون بعد.',
  'Browse services': 'تصفّح الخدمات',
  'Browse providers': 'تصفّح مقدّمي الخدمات',
  'This service couldn’t load.': 'تعذّر تحميل هذه الخدمة.',
  'This provider couldn’t load.': 'تعذّر تحميل بيانات مقدّم الخدمة هذا.',
  'Unavailable service': 'خدمة غير متاحة',
  'Unavailable provider': 'مقدّم خدمة غير متاح',
  'Save: {name}': 'حفظ {name}',
  'Remove from saved: {name}': 'إزالة {name} من المحفوظات',
  'Your browser couldn’t save this change. It will last until you leave the site.': 'تعذّر حفظ هذا التغيير في المتصفّح. سيبقى ساريًا حتى تغادر الموقع.',
  'Your saved services couldn’t be updated.': 'تعذّر تحديث الخدمات المحفوظة.',
  'Refresh saved services': 'تحديث الخدمات المحفوظة',
  'Explore services': 'استكشف الخدمات',
  '{category} providers': 'مقدّمو الخدمات في فئة {category}',
  'All providers': 'جميع مقدّمي الخدمات',
  'Catalog view': 'طريقة عرض الدليل',
  'Filter catalog results': 'تصفية نتائج الدليل',
  'Filter results': 'تصفية النتائج',
  'Provider price range': 'نطاق أسعار مقدّمي الخدمات',
  'Any price': 'أي سعر',
  'Under QAR 100': 'أقل من ١٠٠ ر.ق.',
  'QAR 100–250': 'من ١٠٠ إلى ٢٥٠ ر.ق.',
  'Over QAR 250': 'أكثر من ٢٥٠ ر.ق.',
  'Sort results': 'ترتيب النتائج',
  Newest: 'الأحدث',
  Recommended: 'مقترَحة',
  'Price low to high': 'السعر من الأقل إلى الأعلى',
  'Price high to low': 'السعر من الأعلى إلى الأقل',
  'Name A–Z': 'الترتيب الأبجدي',
  'No providers match your filters.': 'لا يوجد مقدّمو خدمات مطابقون للتصفية.',
  'No services match your filters.': 'لا توجد خدمات مطابقة للتصفية.',
  'No services are currently listed here.': 'لا توجد خدمات هنا حاليًا.',
  '{count} service': 'عدد الخدمات: {count}',
  '{count} services': 'عدد الخدمات: {count}',
  '{count} service shown': 'عدد الخدمات المعروضة: {count}',
  '{count} services shown': 'عدد الخدمات المعروضة: {count}',
  '{count} provider': 'عدد مقدّمي الخدمات: {count}',
  '{count} providers': 'عدد مقدّمي الخدمات: {count}',
  'The business menu couldn’t load.': 'تعذّر تحميل قائمة خدمات مقدّم الخدمة.',
  'More services': 'المزيد من الخدمات',
  'This business link is incomplete.': 'رابط مقدّم الخدمة غير مكتمل.',
  'This business is no longer available.': 'مقدّم الخدمة هذا لم يعد متاحًا.',
  'Storefront menu': 'قائمة خدمات مقدّم الخدمة',
  'Storefront menu filters': 'تصفية قائمة مقدّم الخدمة',
  'Search this provider’s services': 'ابحث في خدمات مقدّم الخدمة هذا',
  'Service price range': 'نطاق أسعار الخدمات',
  'Menu order': 'ترتيب قائمة الخدمات',
  'Clear search and filters': 'مسح البحث والتصفية',
  'This business has no services available right now.': 'لا توجد خدمات متاحة لدى مقدّم الخدمة هذا حاليًا.',
  Carousel: 'عرض دوّار',
  'Featured services and offers': 'الخدمات والعروض المميّزة',
  '{name}. Open offer.': '{name}، فتح العرض.',
  'Previous banner': 'العرض السابق',
  'Next banner': 'العرض التالي',
} as const

export type DiscoveryMessage = keyof typeof arabic

export function desktopDiscoveryText(locale: CustomerLanguage, key: DiscoveryMessage, values?: Record<string, string | number>) {
  const message = locale === 'ar' ? arabic[key] : key
  return values ? message.replace(/\{(\w+)\}/g, (placeholder, field: string) => String(values[field] ?? placeholder)) : message
}

export function useDiscoveryText() {
  const locale = useCustomerLanguage()
  return { locale, t: (key: DiscoveryMessage, values?: Record<string, string | number>) => desktopDiscoveryText(locale, key, values) }
}

export function localizedCatalogField(row: Record<string, unknown>, field: string, locale: CustomerLanguage) {
  const keys = locale === 'ar'
    ? [field + '_ar', field, field + '_english', field + '_en']
    : [field + '_english', field + '_en', field, field + '_ar']
  for (const key of keys) {
    const value = row[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}
