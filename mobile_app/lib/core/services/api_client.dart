import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

class ApiException implements Exception {
  final int statusCode;
  final String message;

  const ApiException(this.statusCode, this.message);

  @override
  String toString() => 'ApiException($statusCode): $message';
}

class ApiClient {
  Future<Map<String, dynamic>> getJson(String path) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http.get(uri, headers: headers).timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  Future<Map<String, dynamic>> postJson(String path, Map<String, dynamic> body) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http
        .post(uri, headers: headers, body: jsonEncode(body))
        .timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  /// POST without a Firebase token — for public endpoints only
  /// (e.g. POST /auth/register, GET /auth/reference). Authenticated
  /// calls must keep using postJson/getJson.
  Future<Map<String, dynamic>> publicPostJson(
      String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http
        .post(uri,
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body))
        .timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  /// GET without a Firebase token — for public endpoints only.
  Future<Map<String, dynamic>> publicGetJson(String path) async {
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http
        .get(uri, headers: {'Content-Type': 'application/json'})
        .timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  Future<Map<String, dynamic>> patchJson(String path, Map<String, dynamic> body) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http
        .patch(uri, headers: headers, body: jsonEncode(body))
        .timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  Future<Map<String, dynamic>> deleteJson(String path) async {
    final headers = await _authHeaders();
    final uri = Uri.parse('${AppConfig.apiBaseUrl}$path');
    final res = await http
        .delete(uri, headers: headers)
        .timeout(const Duration(seconds: 10));
    return _decode(res);
  }

  Future<Map<String, String>> _authHeaders() async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw const ApiException(401, 'Not authenticated');
    }
    final token = await user.getIdToken();
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };
  }

  Map<String, dynamic> _decode(http.Response res) {
    final decoded = jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException(
        res.statusCode,
        decoded['message'] as String? ?? decoded['error'] as String? ?? 'Request failed',
      );
    }
    return decoded;
  }
}
