import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/contracts/models.dart';
import '../auth/auth_provider.dart';

class GradesState {
  final List<Grade> grades;
  final bool loading;
  final String? error;

  const GradesState({
    this.grades = const [],
    this.loading = false,
    this.error,
  });

  double? get semesterAverage {
    final avgs = grades.where((g) => g.average != null).map((g) => g.average!).toList();
    if (avgs.isEmpty) return null;
    final sum = avgs.reduce((a, b) => a + b);
    return (sum / avgs.length * 100).round() / 100;
  }
}

class GradesNotifier extends StateNotifier<GradesState> {
  final Ref _ref;

  GradesNotifier(this._ref) : super(const GradesState(loading: true)) {
    loadGrades();
  }

  Future<void> loadGrades() async {
    state = GradesState(grades: state.grades, loading: true);
    try {
      final api = _ref.read(apiClientProvider);
      final data = await api.getJson('/grades');
      final rawList = data['grades'] as List<dynamic>? ?? [];
      final grades = rawList
          .map((e) => Grade.fromJson(e as Map<String, dynamic>))
          .toList();
      state = GradesState(grades: grades, loading: false);
    } catch (err) {
      state = GradesState(
        grades: state.grades,
        loading: false,
        error: err.toString(),
      );
    }
  }
}

final gradesProvider = StateNotifierProvider<GradesNotifier, GradesState>(
  (ref) => GradesNotifier(ref),
);
