import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../auth/auth_provider.dart';

class ChatMessage {
  final String role; // 'user' | 'bot'
  final String text;
  const ChatMessage({required this.role, required this.text});
}

class ChatbotState {
  final List<ChatMessage> messages;
  final List<String> suggestions;
  final bool sending;
  final String? error;

  const ChatbotState({
    this.messages = const [],
    this.suggestions = const [],
    this.sending = false,
    this.error,
  });

  ChatbotState copyWith({
    List<ChatMessage>? messages,
    List<String>? suggestions,
    bool? sending,
    String? error,
  }) {
    return ChatbotState(
      messages: messages ?? this.messages,
      suggestions: suggestions ?? this.suggestions,
      sending: sending ?? this.sending,
      error: error,
    );
  }
}

class ChatbotNotifier extends StateNotifier<ChatbotState> {
  final Ref _ref;

  ChatbotNotifier(this._ref)
      : super(ChatbotState(messages: [ChatMessage(role: 'bot', text: _welcomeStatic(_ref))]));

  static String _welcomeStatic(Ref ref) {
    final isAr = ref.read(localeProvider).languageCode == 'ar';
    return isAr
        ? 'أهلا! أنا مساعد Mon Campus. اسألني على الجدول، النتائج، Ftouri ولا الإعلانات.'
        : 'Salut ! Je suis l’assistant Mon Campus. Demande-moi ton emploi du temps, tes notes, Ftouri ou les annonces.';
  }

  Future<void> send(String text) async {
    final trimmed = text.trim();
    if (trimmed.isEmpty || state.sending) return;
    final locale = _ref.read(localeProvider).languageCode;
    state = state.copyWith(
      messages: [...state.messages, ChatMessage(role: 'user', text: trimmed)],
      sending: true,
      error: null,
      suggestions: const [],
    );
    try {
      final api = _ref.read(apiClientProvider);
      final res = await api.postJson('/chatbot/ask', {'message': trimmed, 'locale': locale});
      final reply = res['reply'] as String? ?? '';
      final sugg = (res['suggestions'] as List<dynamic>? ?? []).map((e) => e.toString()).toList();
      state = state.copyWith(
        messages: [...state.messages, ChatMessage(role: 'bot', text: reply)],
        suggestions: sugg,
        sending: false,
      );
    } catch (err) {
      state = state.copyWith(sending: false, error: err.toString());
    }
  }
}

final chatbotProvider = StateNotifierProvider<ChatbotNotifier, ChatbotState>(
  (ref) => ChatbotNotifier(ref),
);
