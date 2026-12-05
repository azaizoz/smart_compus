import '../../core/contracts/models.dart';
import '../../core/services/api_client.dart';

/// Thin wrapper over [ApiClient] for the QR attendance endpoints
/// (`POST /api/attendance/sessions`, `GET .../qr`, `POST /api/attendance/scan`,
/// `POST .../close`). All verification happens on the backend; the app only
/// displays the signed token and forwards scanned values.
class AttendanceService {
  final ApiClient _api;

  AttendanceService(this._api);

  Future<AttendanceSession> createSession(String timetableEntryId) async {
    final data = await _api.postJson('/attendance/sessions', {
      'timetableEntryId': timetableEntryId,
    });
    return AttendanceSession.fromJson(data['session'] as Map<String, dynamic>);
  }

  Future<AttendanceQr> fetchQr(String sessionId) async {
    final data = await _api.getJson('/attendance/sessions/$sessionId/qr');
    return AttendanceQr.fromJson(data);
  }

  Future<AttendanceSession> closeSession(String sessionId) async {
    final data = await _api.postJson('/attendance/sessions/$sessionId/close', {});
    return AttendanceSession.fromJson(data['session'] as Map<String, dynamic>);
  }

  Future<List<PresentStudent>> getPresent(String sessionId) async {
    final data = await _api.getJson('/attendance/sessions/$sessionId');
    final raw = data['present'] as List<dynamic>? ?? [];
    return raw.map((e) => PresentStudent.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Sends a scanned signed token or a manually typed `FACNA-XXXXXX` code.
  /// Never returns an error for `deja` / `expire` / `invalide`: those are
  /// scan outcomes, delivered as a result (Amine's `marquerPresence` vocabulary).
  Future<AttendanceScanResult> scan(String token) async {
    final data = await _api.postJson('/attendance/scan', {'token': token});
    return AttendanceScanResult.fromJson(data);
  }
}
