import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/contracts/models.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_provider.dart';
import 'timetable_provider.dart';

class TimetableScreen extends ConsumerWidget {
  const TimetableScreen({super.key});

  String _dayName(int day, bool isAr) {
    const fr = {
      1: 'Lundi',
      2: 'Mardi',
      3: 'Mercredi',
      4: 'Jeudi',
      5: 'Vendredi',
      6: 'Samedi',
      7: 'Dimanche',
    };
    const ar = {
      1: 'الإثنين',
      2: 'الثلاثاء',
      3: 'الأربعاء',
      4: 'الخميس',
      5: 'الجمعة',
      6: 'السبت',
      7: 'الأحد',
    };
    return (isAr ? ar[day] : fr[day]) ?? '';
  }

  String _todayStr() {
    final now = DateTime.now();
    final m = now.month.toString().padLeft(2, '0');
    final d = now.day.toString().padLeft(2, '0');
    return '${now.year}-$m-$d';
  }

  String _nextOccurrence(int dayOfWeek) {
    final now = DateTime.now();
    final base = DateTime(now.year, now.month, now.day);
    for (var i = 0; i < 14; i++) {
      final dt = base.add(Duration(days: i));
      final js = dt.weekday;
      if (js == dayOfWeek) {
        final m = dt.month.toString().padLeft(2, '0');
        final d = dt.day.toString().padLeft(2, '0');
        return '${dt.year}-$m-$d';
      }
    }
    return _todayStr();
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context)!;
    final state = ref.watch(timetableProvider);
    final isAr = ref.watch(localeProvider).languageCode == 'ar';
    final role = ref.watch(authProvider).profile?.role;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.timetableTab),
        actions: [
          if (role == 'student')
            IconButton(
              icon: const Icon(Icons.qr_code_scanner),
              tooltip: isAr ? 'مسح رمز QR' : 'Scanner le QR',
              onPressed: () => context.push('/attendance/scan'),
            ),
          IconButton(
            icon: const Icon(Icons.campaign_outlined),
            tooltip: isAr ? 'الإعلانات' : 'Annonces',
            onPressed: () => context.push('/announcements'),
          ),
          IconButton(
            icon: const Icon(Icons.restaurant),
            tooltip: 'Ftouri',
            onPressed: () => context.push('/ftouri'),
          ),
          IconButton(
            icon: const Icon(Icons.school_outlined),
            tooltip: isAr ? 'النتائج' : 'Notes',
            onPressed: () => context.push('/grades'),
          ),
          IconButton(
            icon: const Icon(Icons.person_outline),
            onPressed: () => context.go('/profile'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(timetableProvider.notifier).loadTimetable(),
        child: Builder(
          builder: (context) {
            if (state.loading && state.entries.isEmpty) {
              return const Center(child: CircularProgressIndicator());
            }

            if (state.error != null && state.entries.isEmpty) {
              return Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(state.error!, textAlign: TextAlign.center),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () => ref.read(timetableProvider.notifier).loadTimetable(),
                      child: Text(l10n.retry),
                    ),
                  ],
                ),
              );
            }

            return ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (state.isOfflineFallback)
                  Container(
                    padding: const EdgeInsets.all(12),
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: Colors.amber.shade50,
                      border: Border.all(color: Colors.amber.shade300),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      l10n.offlineBanner,
                      style: TextStyle(color: Colors.amber.shade900),
                    ),
                  ),
                if (state.entries.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 48),
                    child: Center(child: Text(l10n.noSchedule)),
                  ),
                ...state.entries.map((entry) {
                  final next = _nextOccurrence(entry.dayOfWeek);
                  ClassCancellation? cancelled;
                  for (final c in state.cancellations) {
                    if (c.timetableEntryId == entry.id && c.occurrenceDate == next) {
                      cancelled = c;
                      break;
                    }
                  }
                  final cancelledToday = cancelled != null && cancelled.occurrenceDate == _todayStr();
                  return Card(
                    margin: const EdgeInsets.only(bottom: 12),
                    color: cancelled != null ? Colors.red.shade50 : null,
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                '${entry.courseCode} · ${entry.sessionType}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: Colors.indigo,
                                ),
                              ),
                              Text(
                                _dayName(entry.dayOfWeek, isAr),
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            isAr ? entry.courseTitleAr : entry.courseTitleFr,
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            isAr ? entry.professorNameAr : entry.professorNameFr,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 8),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(entry.roomLabel),
                              Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(entry.formattedTimeRange()),
                              ),
                            ],
                          ),
                          if (cancelled != null) ...[
                            const SizedBox(height: 10),
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: Colors.red.shade100,
                                border: Border.all(color: Colors.red.shade300),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                isAr
                                    ? 'ملغاة في ${cancelled.occurrenceDate}${cancelled.reason.isNotEmpty ? ' — ${cancelled.reason}' : ''}'
                                    : 'Annulée le ${cancelled.occurrenceDate}${cancelled.reason.isNotEmpty ? ' — ${cancelled.reason}' : ''}',
                                style: TextStyle(
                                  color: Colors.red.shade800,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                          if (role == 'professor') ...[
                            const SizedBox(height: 12),
                            SizedBox(
                              width: double.infinity,
                              child: FilledButton.icon(
                                onPressed: cancelledToday
                                    ? null
                                    : () => context.push(
                                          '/attendance/generate',
                                          extra: entry,
                                        ),
                                icon: const Icon(Icons.qr_code_2),
                                label: Text(
                                  cancelledToday
                                      ? (isAr ? 'الحصة ملغاة اليوم' : 'Séance annulée aujourd’hui')
                                      : (isAr ? 'إنشاء رمز QR للحضور' : 'Générer le QR de présence'),
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  );
                }),
              ],
            );
          },
        ),
      ),
    );
  }
}
