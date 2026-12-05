import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class RemindersState {
  final List<Reminder> reminders;
  final bool loading;
  final String? error;

  const RemindersState({
    this.reminders = const [],
    this.loading = false,
    this.error,
  });
}

class RemindersNotifier extends StateNotifier<RemindersState> {
  final Ref _ref;

  RemindersNotifier(this._ref) : super(const RemindersState(loading: true)) {
    loadReminders();
  }

  Future<void> loadReminders() async {
    state = RemindersState(reminders: state.reminders, loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/reminders');
      final rawList = data['reminders'] as List<dynamic>? ?? [];
      state = RemindersState(
        reminders: rawList.map((e) => Reminder.fromJson(e as Map<String, dynamic>)).toList(),
        loading: false,
      );
    } catch (err) {
      state = RemindersState(reminders: state.reminders, loading: false, error: err.toString());
    }
  }

  Future<String?> addReminder(String title, String? notes, String? dueDate) async {
    try {
      final api = _ref.read(apiClientProvider);
      await api.postJson('/reminders', {
        'title': title,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
        if (dueDate != null && dueDate.isNotEmpty) 'dueDate': dueDate,
      });
      await loadReminders();
      return null;
    } catch (err) {
      return err.toString();
    }
  }

  Future<void> toggleDone(Reminder r) async {
    try {
      final api = _ref.read(apiClientProvider);
      await api.patchJson('/reminders/${r.id}', {'done': !r.done});
      await loadReminders();
    } catch (err) {
      state = RemindersState(reminders: state.reminders, error: err.toString());
    }
  }

  Future<void> deleteReminder(String id) async {
    try {
      final api = _ref.read(apiClientProvider);
      await api.deleteJson('/reminders/$id');
      await loadReminders();
    } catch (err) {
      state = RemindersState(reminders: state.reminders, error: err.toString());
    }
  }
}

final remindersProvider = StateNotifierProvider<RemindersNotifier, RemindersState>(
  (ref) => RemindersNotifier(ref),
);
