import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../../core/services/api_client.dart';
import '../../core/services/push_messaging.dart';

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());

final localeProvider = StateProvider<Locale>((ref) => const Locale('fr'));

class AuthState {
  final StudentProfile? profile;
  final bool loading;
  final String? errorKey;

  const AuthState({
    this.profile,
    this.loading = false,
    this.errorKey,
  });

  bool get isAuthenticated => profile != null;

  AuthState copyWith({
    StudentProfile? profile,
    bool clearProfile = false,
    bool? loading,
    String? errorKey,
    bool clearError = false,
  }) {
    return AuthState(
      profile: clearProfile ? null : (profile ?? this.profile),
      loading: loading ?? this.loading,
      errorKey: clearError ? null : (errorKey ?? this.errorKey),
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final Ref _ref;

  AuthNotifier(this._ref) : super(const AuthState(loading: true)) {
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      state = const AuthState(loading: false);
      return;
    }
    await _loadStudentProfile();
  }

  Future<void> signIn(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
      await _loadStudentProfile();
    } catch (_) {
      state = state.copyWith(
        loading: false,
        clearProfile: true,
        errorKey: 'invalidCredentials',
      );
    }
  }

  Future<void> _loadStudentProfile() async {
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/me');
      final profile = StudentProfile.fromMeResponse(data);

      // Professors also use the app now, to generate QR attendance codes
      // (Phase 4). Only admins stay on the web dashboard.
      if (profile.role != 'student' && profile.role != 'professor') {
        await FirebaseAuth.instance.signOut();
        state = const AuthState(
          loading: false,
          errorKey: 'studentOnlyError',
        );
        return;
      }

      _ref.read(localeProvider.notifier).state = Locale(profile.preferredLocale);
      state = AuthState(profile: profile, loading: false);
      // Register this device for push notifications (best-effort, non-blocking).
      unawaited(registerPushToken(_ref, _ref.read(apiClientProvider)));
    } catch (_) {
      await FirebaseAuth.instance.signOut();
      state = const AuthState(
        loading: false,
        errorKey: 'invalidCredentials',
      );
    }
  }

  Future<void> setLanguage(String localeCode) async {
    _ref.read(localeProvider.notifier).state = Locale(localeCode);
    try {
      await _ref.read(apiClientProvider).patchJson('/me/preferences', {
        'preferredLocale': localeCode,
      });
    } catch (_) {
      // Non-blocking preference sync
    }
  }

  /// Sends a Firebase password-reset email. Returns null on success,
  /// or the FirebaseAuthException code (e.g. 'invalid-email',
  /// 'user-not-found') on failure.
  Future<String?> sendPasswordReset(String email) async {
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email.trim());
      return null;
    } on FirebaseAuthException catch (e) {
      return e.code;
    } catch (_) {
      return 'unknown';
    }
  }

  Future<void> signOut() async {
    await FirebaseAuth.instance.signOut();
    state = const AuthState(loading: false);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>(
  (ref) => AuthNotifier(ref),
);
