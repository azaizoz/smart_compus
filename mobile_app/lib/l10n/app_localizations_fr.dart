// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'Mon Campus';

  @override
  String get campusSubtitle => 'FST Sidi Bouzid — Espace Étudiant';

  @override
  String get emailLabel => 'Adresse e-mail universitaire';

  @override
  String get passwordLabel => 'Mot de passe';

  @override
  String get signIn => 'Se connecter';

  @override
  String get signOut => 'Déconnexion';

  @override
  String get studentOnlyError =>
      'Cette application est réservée aux étudiants et aux enseignants. Veuillez utiliser le portail web.';

  @override
  String get invalidCredentials =>
      'Identifiants invalides ou serveur local indisponible.';

  @override
  String get timetableTab => 'Emploi du temps';

  @override
  String get profileTab => 'Profil';

  @override
  String get offlineBanner =>
      'Mode hors ligne — affichage du dernier emploi du temps synchronisé.';

  @override
  String get noSchedule => 'Aucune séance programmée pour votre groupe.';

  @override
  String get studentCodeLabel => 'Matricule';

  @override
  String get departmentLabel => 'Département';

  @override
  String get groupLabel => 'Groupe';

  @override
  String get languageLabel => 'Langue';

  @override
  String get retry => 'Réessayer';
}
