import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class ClubsState {
  final List<Club> clubs;
  final bool loading;
  final String? error;

  const ClubsState({
    this.clubs = const [],
    this.loading = false,
    this.error,
  });
}

class ClubsNotifier extends StateNotifier<ClubsState> {
  final Ref _ref;

  ClubsNotifier(this._ref) : super(const ClubsState(loading: true)) {
    loadClubs();
  }

  Future<void> loadClubs() async {
    state = ClubsState(clubs: state.clubs, loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/clubs');
      final rawList = data['clubs'] as List<dynamic>? ?? [];
      state = ClubsState(
        clubs: rawList.map((e) => Club.fromJson(e as Map<String, dynamic>)).toList(),
        loading: false,
      );
    } catch (err) {
      state = ClubsState(clubs: state.clubs, loading: false, error: err.toString());
    }
  }

  /// Join a club. Returns null on success, an error message on failure.
  Future<String?> joinClub(String clubId) async {
    final previous = state.clubs;
    state = ClubsState(
      clubs: previous
          .map((c) => c.id == clubId
              ? c.copyWith(memberCount: c.memberCount + 1, isMember: true)
              : c)
          .toList(),
    );
    try {
      await _ref.read(apiClientProvider).postJson('/clubs/$clubId/join', {});
      return null;
    } catch (err) {
      state = ClubsState(clubs: previous);
      return err.toString();
    }
  }

  /// Leave a club. Returns null on success, an error message on failure.
  Future<String?> leaveClub(String clubId) async {
    final previous = state.clubs;
    state = ClubsState(
      clubs: previous
          .map((c) => c.id == clubId
              ? c.copyWith(memberCount: c.memberCount > 0 ? c.memberCount - 1 : 0, isMember: false)
              : c)
          .toList(),
    );
    try {
      await _ref.read(apiClientProvider).postJson('/clubs/$clubId/leave', {});
      return null;
    } catch (err) {
      state = ClubsState(clubs: previous);
      return err.toString();
    }
  }
}

final clubsProvider = StateNotifierProvider<ClubsNotifier, ClubsState>(
  (ref) => ClubsNotifier(ref),
);
