import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';
import 'attendance_service.dart';

/// Teacher QR generator (UC5, adapted from Amine's `QrGeneratorPage`).
///
/// Kept from Amine's UX: the QR itself, the `FACNA-XXXXXX` code underneath,
/// the 60 s countdown with a progress bar, and the live present count.
/// Changed: the code is NOT generated on the phone. The screen opens a
/// backend session (`POST /api/attendance/sessions`) and polls the backend
/// for the signed token (`GET /api/attendance/sessions/:id/qr`); the backend
/// rotates the code, signs it with `QR_MASTER_SECRET_V1`, and persists
/// every scan in Firestore. Closing the screen closes the session.
class QrGeneratorScreen extends ConsumerStatefulWidget {
  final TimetableEntry entry;

  const QrGeneratorScreen({super.key, required this.entry});

  @override
  ConsumerState<QrGeneratorScreen> createState() => _QrGeneratorScreenState();
}

class _QrGeneratorScreenState extends ConsumerState<QrGeneratorScreen> {
  AttendanceSession? _session;
  AttendanceQr? _qr;
  List<PresentStudent> _present = [];
  int _secondsLeft = 60;
  Timer? _timer;
  String? _error;
  bool _closing = false;

  bool get _isAr => ref.watch(localeProvider).languageCode == 'ar';

  @override
  void initState() {
    super.initState();
    _openSession();
  }

  AttendanceService get _service =>
      AttendanceService(ref.read(apiClientProvider));

  Future<void> _openSession() async {
    try {
      final session = await _service.createSession(widget.entry.id);
      if (!mounted) return;
      setState(() => _session = session);
      await _refreshQr();
      _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
    } catch (err) {
      if (!mounted) return;
      setState(() => _error = err.toString());
    }
  }

  Future<void> _refreshQr() async {
    final session = _session;
    if (session == null) return;
    try {
      final qr = await _service.fetchQr(session.id);
      final present = await _service.getPresent(session.id);
      if (!mounted) return;
      setState(() {
        _qr = qr;
        _secondsLeft = qr.secondsLeft;
        _present = present;
        _error = null;
      });
    } catch (err) {
      if (!mounted) return;
      setState(() => _error = err.toString());
    }
  }

  void _tick() {
    if (_qr == null) return;
    final next = _secondsLeft - 1;
    if (next <= 0) {
      // Rotation happens on the backend; fetch the new signed token,
      // which also resets the countdown from its `secondsLeft`.
      _refreshQr();
    } else {
      setState(() => _secondsLeft = next);
    }
  }

  Future<void> _closeSession() async {
    final session = _session;
    if (session == null || _closing) return;
    setState(() => _closing = true);
    try {
      await _service.closeSession(session.id);
    } catch (_) {
      // Closing is best-effort: the session can also be closed later.
    }
    if (mounted) Navigator.of(context).pop();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = _isAr;
    final entry = widget.entry;
    final qr = _qr;

    return Scaffold(
      appBar: AppBar(
        title: Text(isAr ? 'رمز الحضور' : 'QR de présence'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: _session == null
            ? Center(
                child: _error != null
                    ? Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(_error!, textAlign: TextAlign.center),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: () {
                              setState(() => _error = null);
                              _openSession();
                            },
                            child: const Text('Réessayer'),
                          ),
                        ],
                      )
                    : const CircularProgressIndicator(),
              )
            : Column(
                children: [
                  Text(
                    '${entry.courseCode} · ${entry.sessionType}',
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
                  ),
                  Text(
                    '${isAr ? entry.courseTitleAr : entry.courseTitleFr} — ${entry.roomLabel}',
                    style: const TextStyle(color: Colors.grey),
                  ),
                  Text(
                    entry.formattedTimeRange(),
                    style: const TextStyle(color: Colors.grey),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    isAr ? 'اعرض رمز QR هذا على الطلبة' : 'Affichez ce QR aux étudiants',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 12),
                  if (qr != null)
                    Container(
                      padding: const EdgeInsets.all(16),
                      color: Colors.white,
                      child: QrImageView(
                        data: qr.token,
                        version: QrVersions.auto,
                        size: 240,
                      ),
                    ),
                  const SizedBox(height: 12),
                  if (qr != null)
                    Text(
                      '${isAr ? 'الرمز' : 'Code'} : ${qr.code}',
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                  const SizedBox(height: 4),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.timer, size: 16, color: Colors.grey),
                      const SizedBox(width: 4),
                      Text(
                        isAr
                            ? 'رمز جديد خلال $_secondsLeft ث'
                            : 'Nouveau code dans $_secondsLeft s',
                        style: const TextStyle(color: Colors.grey),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  LinearProgressIndicator(
                    value: _secondsLeft / 60,
                    backgroundColor: Colors.grey[300],
                    color: Colors.teal,
                  ),
                  const SizedBox(height: 20),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        isAr
                            ? 'الحاضرون: ${_present.length}'
                            : 'Présents : ${_present.length}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                      ),
                      if (_error != null)
                        Text(_error!, style: const TextStyle(color: Colors.red)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Expanded(
                    child: _present.isEmpty
                        ? Center(
                            child: Text(
                              isAr
                                  ? 'لم يمسح أي طالب بعد.'
                                  : 'Aucun étudiant n’a encore scanné.',
                              style: const TextStyle(color: Colors.grey),
                            ),
                          )
                        : ListView.builder(
                            itemCount: _present.length,
                            itemBuilder: (context, i) {
                              final p = _present[i];
                              return ListTile(
                                leading: const Icon(Icons.check_circle, color: Colors.green),
                                title: Text(p.studentFullNameFr),
                                subtitle: Text(p.studentCode ?? ''),
                              );
                            },
                          ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: _closing ? null : _closeSession,
                      child: Text(isAr ? 'إنهاء الحصة' : 'Terminer la séance'),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}
