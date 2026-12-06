import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';
import '../reminders/reminders_provider.dart';

class ExamsState {
  final List<Exam> exams;
  final bool loading;
  final String? error;
  final Set<String> remindedIds;

  const ExamsState({
    this.exams = const [],
    this.loading = false,
    this.error,
    this.remindedIds = const {},
  });
}

class ExamsNotifier extends StateNotifier<ExamsState> {
  final Ref _ref;

  ExamsNotifier(this._ref) : super(const ExamsState(loading: true)) {
    loadExams();
  }

  Future<void> loadExams() async {
    state = ExamsState(exams: state.exams, loading: true, remindedIds: state.remindedIds);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/exams');
      final rawList = data['exams'] as List<dynamic>? ?? [];
      state = ExamsState(
        exams: rawList.map((e) => Exam.fromJson(e as Map<String, dynamic>)).toList(),
        loading: false,
        remindedIds: state.remindedIds,
      );
    } catch (err) {
      state = ExamsState(exams: state.exams, loading: false, error: err.toString(), remindedIds: state.remindedIds);
    }
  }

  /// Creates a student reminder for [exam] on the exam date.
  /// Returns null on success, an error message on failure.
  Future<String?> createReminder(Exam exam) async {
    try {
      final isAr = _ref.read(localeProvider).languageCode == 'ar';
      final title = isAr
          ? 'امتحان: ${exam.courseTitleAr} (${exam.courseCode})'
          : 'Examen : ${exam.courseTitleFr} (${exam.courseCode})';
      final notes = isAr
          ? 'القاعة ${exam.roomLabel} — ${exam.start}–${exam.end}'
          : 'Salle ${exam.roomLabel} — ${exam.start}–${exam.end}';
      final err = await _ref.read(remindersProvider.notifier).addReminder(title, notes, exam.date);
      if (err != null) return err;
      state = ExamsState(exams: state.exams, remindedIds: {...state.remindedIds, exam.id});
      return null;
    } catch (err) {
      return err.toString();
    }
  }
}

final examsProvider = StateNotifierProvider<ExamsNotifier, ExamsState>(
  (ref) => ExamsNotifier(ref),
);
