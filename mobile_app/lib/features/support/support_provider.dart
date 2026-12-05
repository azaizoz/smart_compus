import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class SupportState {
  final List<SupportTicket> tickets;
  final bool loading;
  final String? error;

  const SupportState({
    this.tickets = const [],
    this.loading = false,
    this.error,
  });
}

class SupportNotifier extends StateNotifier<SupportState> {
  final Ref _ref;

  SupportNotifier(this._ref) : super(const SupportState(loading: true)) {
    loadTickets();
  }

  Future<void> loadTickets() async {
    state = SupportState(tickets: state.tickets, loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/support/tickets');
      final rawList = data['tickets'] as List<dynamic>? ?? [];
      state = SupportState(
        tickets: rawList.map((e) => SupportTicket.fromJson(e as Map<String, dynamic>)).toList(),
        loading: false,
      );
    } catch (err) {
      state = SupportState(tickets: state.tickets, loading: false, error: err.toString());
    }
  }

  Future<String?> createTicket(String subject, String message) async {
    try {
      final api = _ref.read(apiClientProvider);
      await api.postJson('/support/tickets', {'subject': subject, 'message': message});
      await loadTickets();
      return null;
    } catch (err) {
      return err.toString();
    }
  }
}

final supportProvider = StateNotifierProvider<SupportNotifier, SupportState>(
  (ref) => SupportNotifier(ref),
);
