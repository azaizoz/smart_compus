import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class AnnouncementsState {
  final List<Announcement> announcements;
  final bool loading;
  final String? error;

  const AnnouncementsState({
    this.announcements = const [],
    this.loading = false,
    this.error,
  });
}

class AnnouncementsNotifier extends StateNotifier<AnnouncementsState> {
  final Ref _ref;

  AnnouncementsNotifier(this._ref) : super(const AnnouncementsState(loading: true)) {
    loadAnnouncements();
  }

  Future<void> loadAnnouncements() async {
    state = AnnouncementsState(announcements: state.announcements, loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/announcements');
      final rawList = data['announcements'] as List<dynamic>? ?? [];
      final items = rawList
          .map((e) => Announcement.fromJson(e as Map<String, dynamic>))
          .toList();
      state = AnnouncementsState(announcements: items, loading: false);
    } catch (err) {
      state = AnnouncementsState(
        announcements: state.announcements,
        loading: false,
        error: err.toString(),
      );
    }
  }
}

final announcementsProvider =
    StateNotifierProvider<AnnouncementsNotifier, AnnouncementsState>(
  (ref) => AnnouncementsNotifier(ref),
);
