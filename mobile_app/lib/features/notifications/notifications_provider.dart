import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class NotificationsState {
  final List<AppNotification> items;
  final bool loading;

  const NotificationsState({this.items = const [], this.loading = false});

  int get unreadCount => items.where((n) => !n.isRead).length;

  NotificationsState copyWith({List<AppNotification>? items, bool? loading}) {
    return NotificationsState(
      items: items ?? this.items,
      loading: loading ?? this.loading,
    );
  }
}

class NotificationsNotifier extends StateNotifier<NotificationsState> {
  final Ref _ref;

  NotificationsNotifier(this._ref) : super(const NotificationsState()) {
    refresh();
  }

  Future<void> refresh() async {
    state = state.copyWith(loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/notifications');
      final list = (data['notifications'] as List? ?? [])
          .map((e) => AppNotification.fromJson(e as Map<String, dynamic>))
          .toList();
      state = NotificationsState(items: list);
    } catch (_) {
      state = state.copyWith(loading: false);
    }
  }

  Future<void> markRead(String id) async {
    state = state.copyWith(
      items: state.items.map((n) => n.id == id ? n.copyWith(isRead: true) : n).toList(),
    );
    try {
      await _ref.read(apiClientProvider).postJson('/notifications/$id/read', {});
    } catch (_) {}
  }
}

final notificationsProvider =
    StateNotifierProvider<NotificationsNotifier, NotificationsState>(
  (ref) => NotificationsNotifier(ref),
);
