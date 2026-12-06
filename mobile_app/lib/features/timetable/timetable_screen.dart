import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/contracts/models.dart';
import '../../l10n/app_localizations.dart';
import '../auth/auth_provider.dart';
import 'timetable_provider.dart';
import '../notifications/notifications_provider.dart';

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
    final unreadCount = ref.watch(notificationsProvider).unreadCount;

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.timetableTab),
      ),
      bottomNavigationBar: BottomNavigationBar(
        type: BottomNavigationBarType.fixed,
        currentIndex: 0,
        selectedItemColor: Colors.indigo,
        unselectedItemColor: Colors.grey,
        showUnselectedLabels: true,
        onTap: (index) {
          if (index == 0) return;
          if (index == 4) {
            showModalBottomSheet<void>(
              context: context,
              builder: (sheetContext) => SafeArea(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ListTile(
                      leading: const Icon(Icons.campaign_outlined),
                      title: Text(isAr ? 'الإعلانات' : 'Annonces'),
                      onTap: () {
                        Navigator.of(sheetContext).pop();
                        context.push('/announcements');
                      },
                    ),
                    if (role == 'student' || role == 'professor')
                      ListTile(
                        leading: const Icon(Icons.groups_outlined),
                        title: Text(isAr ? 'النوادي' : 'Clubs'),
                        onTap: () {
                          Navigator.of(sheetContext).pop();
                          context.push('/clubs');
                        },
                      ),
                    if (role == 'student' || role == 'professor')
                      ListTile(
                        leading: const Icon(Icons.event_note_outlined),
                        title: Text(isAr ? 'الامتحانات' : 'Examens'),
                        onTap: () {
                          Navigator.of(sheetContext).pop();
                          context.push('/exams');
                        },
                      ),
                    ListTile(
                      leading: const Icon(Icons.notifications_outlined),
                      title: Text(isAr ? 'الإشعارات' : 'Notifications'),
                      trailing: unreadCount > 0
                          ? CircleAvatar(
                              radius: 10,
                              backgroundColor: Colors.red,
                              child: Text(
                                '$unreadCount',
                                style: const TextStyle(color: Colors.white, fontSize: 11),
                              ),
                            )
                          : null,
                      onTap: () {
                        Navigator.of(sheetContext).pop();
                        context.push('/notifications');
                      },
                    ),
                    ListTile(
                      leading: const Icon(Icons.meeting_room_outlined),
                      title: Text(isAr ? 'قاعة فارغة' : 'Salle libre'),
                      onTap: () {
                        Navigator.of(sheetContext).pop();
                        context.push('/rooms/free');
                      },
                    ),
                    if (role == 'student')
                      ListTile(
                        leading: const Icon(Icons.checklist),
                        title: Text(isAr ? 'التذكيرات' : 'Rappels'),
                        onTap: () {
                          Navigator.of(sheetContext).pop();
                          context.push('/reminders');
                        },
                      ),
                    if (role == 'student')
                      ListTile(
                        leading: const Icon(Icons.support_agent),
                        title: Text(isAr ? 'الدعم' : 'Support'),
                        onTap: () {
                          Navigator.of(sheetContext).pop();
                          context.push('/support');
                        },
                      ),
                    ListTile(
                      leading: const Icon(Icons.person_outline),
                      title: Text(isAr ? 'الملف الشخصي' : 'Profil'),
                      onTap: () {
                        Navigator.of(sheetContext).pop();
                        context.go('/profile');
                      },
                    ),
                  ],
                ),
              ),
            );
            return;
          }
          if (index == 1) {
            if (role == 'student') {
              context.push('/attendance/scan');
            } else {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(isAr
                      ? 'اضغط على زر بدء الحضور QR في بطاقة الحصة'
                      : 'Utilise le bouton QR de la séance'),
                ),
              );
            }
            return;
          }
          if (index == 2) {
            context.push('/grades');
            return;
          }
          if (index == 3) {
            context.push('/ftouri');
            return;
          }
        },
        items: [
          BottomNavigationBarItem(
            icon: const Icon(Icons.calendar_month),
            label: isAr ? 'الجدول' : 'Emploi du temps',
          ),
          BottomNavigationBarItem(
            icon: const Icon(Icons.qr_code_scanner),
            label: isAr ? 'الحضور' : 'Présence',
          ),
          BottomNavigationBarItem(
            icon: const Icon(Icons.school_outlined),
            label: isAr ? 'النتائج' : 'Notes',
          ),
          BottomNavigationBarItem(
            icon: const Icon(Icons.restaurant),
            label: 'Ftouri',
          ),
          BottomNavigationBarItem(
            icon: const Icon(Icons.more_horiz),
            label: isAr ? 'المزيد' : 'Plus',
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        tooltip: isAr ? 'المساعد الذكي' : 'Assistant',
        onPressed: () => context.push('/chatbot'),
        child: const Icon(Icons.chat_bubble_outline),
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
