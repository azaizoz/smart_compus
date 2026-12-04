import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../contracts/models.dart';

class OfflineCache {
  static String _timetableKey(String uid) => 'cached_timetable_$uid';

  Future<void> saveTimetable(String uid, List<TimetableEntry> entries) async {
    final prefs = await SharedPreferences.getInstance();
    final encoded = jsonEncode(entries.map((e) => e.toJson()).toList());
    await prefs.setString(_timetableKey(uid), encoded);
  }

  Future<List<TimetableEntry>> loadTimetable(String uid) async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_timetableKey(uid));
    if (raw == null || raw.isEmpty) return [];
    final list = jsonDecode(raw) as List<dynamic>;
    return list
        .map((item) => TimetableEntry.fromJson(item as Map<String, dynamic>))
        .toList();
  }
}
