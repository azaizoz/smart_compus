import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/notifications/notifications_provider.dart';
import 'api_client.dart';

bool _pushMessagingStarted = false;

/// Registers this device for push notifications (best-effort, never throws)
/// and starts the foreground-message listener (refreshes the inbox).
/// Call after the user is authenticated (sign-in or session restore).
Future<void> registerPushToken(Ref ref, ApiClient api) async {
  try {
    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission(alert: true, badge: true, sound: true);
    final token = await messaging.getToken();
    if (token != null) {
      await api.postJson('/notifications/token', {
        'token': token,
        'platform': 'android',
      });
    }
    if (!_pushMessagingStarted) {
      _pushMessagingStarted = true;
      messaging.onTokenRefresh.listen((newToken) async {
        try {
          await api.postJson('/notifications/token', {
            'token': newToken,
            'platform': 'android',
          });
        } catch (_) {}
      });
      FirebaseMessaging.onMessage.listen((_) {
        ref.read(notificationsProvider.notifier).refresh();
      });
    }
  } catch (_) {
    // Push is best-effort: the inbox still works without a token.
  }
}
