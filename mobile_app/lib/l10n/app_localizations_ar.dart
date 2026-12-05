// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'Mon Campus';

  @override
  String get campusSubtitle =>
      'كلية العلوم والتقنيات بسيدي بوزيد — فضاء الطالب';

  @override
  String get emailLabel => 'البريد الإلكتروني الجامعي';

  @override
  String get passwordLabel => 'كلمة المرور';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get studentOnlyError =>
      'هذا التطبيق مخصص للطلبة والأساتذة فقط. يرجى استخدام البوابة الإلكترونية.';

  @override
  String get invalidCredentials =>
      'بيانات الدخول غير صحيحة أو الخادم المحلي غير متاح.';

  @override
  String get timetableTab => 'جدول الأوقات';

  @override
  String get profileTab => 'الملف الشخصي';

  @override
  String get offlineBanner =>
      'وضع عدم الاتصال — عرض آخر جدول أوقات تمت مزامنته.';

  @override
  String get noSchedule => 'لا توجد حصص مسجلة لفوجك حالياً.';

  @override
  String get studentCodeLabel => 'رقم التسجيل';

  @override
  String get departmentLabel => 'القسم';

  @override
  String get groupLabel => 'الفوج';

  @override
  String get languageLabel => 'اللغة';

  @override
  String get retry => 'إعادة المحاولة';
}
