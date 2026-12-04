class StudentProfile {
  final String uid;
  final String email;
  final String fullNameFr;
  final String fullNameAr;
  final String role;
  final bool isActive;
  final String departmentId;
  final String? groupId;
  final String? studentCode;
  final String preferredLocale;
  final String? departmentNameFr;
  final String? departmentNameAr;
  final String? groupCode;

  const StudentProfile({
    required this.uid,
    required this.email,
    required this.fullNameFr,
    required this.fullNameAr,
    required this.role,
    required this.isActive,
    required this.departmentId,
    required this.groupId,
    required this.studentCode,
    required this.preferredLocale,
    this.departmentNameFr,
    this.departmentNameAr,
    this.groupCode,
  });

  factory StudentProfile.fromMeResponse(Map<String, dynamic> json) {
    final user = json['user'] as Map<String, dynamic>;
    final dept = json['department'] as Map<String, dynamic>?;
    final group = json['group'] as Map<String, dynamic>?;

    return StudentProfile(
      uid: user['uid'] as String,
      email: user['email'] as String,
      fullNameFr: user['fullNameFr'] as String? ?? '',
      fullNameAr: user['fullNameAr'] as String? ?? '',
      role: user['role'] as String,
      isActive: user['isActive'] as bool? ?? false,
      departmentId: user['departmentId'] as String? ?? '',
      groupId: user['groupId'] as String?,
      studentCode: user['studentCode'] as String?,
      preferredLocale: user['preferredLocale'] as String? ?? 'fr',
      departmentNameFr: dept?['nameFr'] as String?,
      departmentNameAr: dept?['nameAr'] as String?,
      groupCode: group?['code'] as String?,
    );
  }
}

class TimetableEntry {
  final String id;
  final String courseId;
  final String courseCode;
  final String courseTitleFr;
  final String courseTitleAr;
  final String professorNameFr;
  final String professorNameAr;
  final String groupId;
  final String roomLabel;
  final int dayOfWeek;
  final int startMinute;
  final int endMinute;
  final String sessionType;

  const TimetableEntry({
    required this.id,
    required this.courseId,
    required this.courseCode,
    required this.courseTitleFr,
    required this.courseTitleAr,
    required this.professorNameFr,
    required this.professorNameAr,
    required this.groupId,
    required this.roomLabel,
    required this.dayOfWeek,
    required this.startMinute,
    required this.endMinute,
    required this.sessionType,
  });

  factory TimetableEntry.fromJson(Map<String, dynamic> json) {
    return TimetableEntry(
      id: json['id'] as String,
      courseId: json['courseId'] as String,
      courseCode: json['courseCode'] as String? ?? '',
      courseTitleFr: json['courseTitleFr'] as String? ?? '',
      courseTitleAr: json['courseTitleAr'] as String? ?? '',
      professorNameFr: json['professorNameFr'] as String? ?? '',
      professorNameAr: json['professorNameAr'] as String? ?? '',
      groupId: json['groupId'] as String? ?? '',
      roomLabel: json['roomLabel'] as String? ?? '',
      dayOfWeek: (json['dayOfWeek'] as num).toInt(),
      startMinute: (json['startMinute'] as num).toInt(),
      endMinute: (json['endMinute'] as num).toInt(),
      sessionType: json['sessionType'] as String? ?? 'CM',
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'courseId': courseId,
        'courseCode': courseCode,
        'courseTitleFr': courseTitleFr,
        'courseTitleAr': courseTitleAr,
        'professorNameFr': professorNameFr,
        'professorNameAr': professorNameAr,
        'groupId': groupId,
        'roomLabel': roomLabel,
        'dayOfWeek': dayOfWeek,
        'startMinute': startMinute,
        'endMinute': endMinute,
        'sessionType': sessionType,
      };

  String formattedTimeRange() {
    String fmt(int m) {
      final hh = (m ~/ 60).toString().padLeft(2, '0');
      final mm = (m % 60).toString().padLeft(2, '0');
      return '$hh:$mm';
    }

    return '${fmt(startMinute)} - ${fmt(endMinute)}';
  }
}
