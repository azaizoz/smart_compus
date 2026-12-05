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

class ClassCancellation {
  final String id;
  final String timetableEntryId;
  final String occurrenceDate;
  final String reason;
  final String courseCode;

  const ClassCancellation({
    required this.id,
    required this.timetableEntryId,
    required this.occurrenceDate,
    required this.reason,
    required this.courseCode,
  });

  factory ClassCancellation.fromJson(Map<String, dynamic> json) {
    return ClassCancellation(
      id: json['id'] as String,
      timetableEntryId: json['timetableEntryId'] as String? ?? '',
      occurrenceDate: json['occurrenceDate'] as String? ?? '',
      reason: json['reason'] as String? ?? '',
      courseCode: json['courseCode'] as String? ?? '',
    );
  }
}

class Grade {
  final String id;
  final String courseId;
  final String courseCode;
  final String courseTitleFr;
  final String courseTitleAr;
  final String studentId;
  final String studentFullNameFr;
  final String groupId;
  final String semester;
  final double? tp;
  final double? ds;
  final double? examen;
  final double? average;
  final bool published;

  const Grade({
    required this.id,
    required this.courseId,
    required this.courseCode,
    required this.courseTitleFr,
    required this.courseTitleAr,
    required this.studentId,
    required this.studentFullNameFr,
    required this.groupId,
    required this.semester,
    required this.tp,
    required this.ds,
    required this.examen,
    required this.average,
    required this.published,
  });

  factory Grade.fromJson(Map<String, dynamic> json) {
    double? numOrNull(dynamic v) => v == null ? null : (v as num).toDouble();
    return Grade(
      id: json['id'] as String,
      courseId: json['courseId'] as String? ?? '',
      courseCode: json['courseCode'] as String? ?? '',
      courseTitleFr: json['courseTitleFr'] as String? ?? '',
      courseTitleAr: json['courseTitleAr'] as String? ?? '',
      studentId: json['studentId'] as String? ?? '',
      studentFullNameFr: json['studentFullNameFr'] as String? ?? '',
      groupId: json['groupId'] as String? ?? '',
      semester: json['semester'] as String? ?? '',
      tp: numOrNull(json['tp']),
      ds: numOrNull(json['ds']),
      examen: numOrNull(json['examen']),
      average: numOrNull(json['average']),
      published: json['published'] as bool? ?? false,
    );
  }
}

class FtouriTransaction {
  final String id;
  final String type;
  final int quantity;
  final double? amountDt;
  final String? fromName;
  final String? toName;
  final String? code;
  final String status;
  final String? createdAt;

  const FtouriTransaction({
    required this.id,
    required this.type,
    required this.quantity,
    required this.amountDt,
    required this.fromName,
    required this.toName,
    required this.code,
    required this.status,
    required this.createdAt,
  });

  factory FtouriTransaction.fromJson(Map<String, dynamic> json) {
    return FtouriTransaction(
      id: json['id'] as String? ?? '',
      type: json['type'] as String? ?? '',
      quantity: (json['quantity'] as num?)?.toInt() ?? 0,
      amountDt: (json['amountDt'] as num?)?.toDouble(),
      fromName: json['fromName'] as String?,
      toName: json['toName'] as String?,
      code: json['code'] as String?,
      status: json['status'] as String? ?? '',
      createdAt: json['createdAt'] as String?,
    );
  }
}

class Announcement {
  final String id;
  final String titleFr;
  final String titleAr;
  final String bodyFr;
  final String bodyAr;
  final String targetScope;
  final List<String> targetIds;
  final bool published;
  final String createdByName;
  final String? createdAt;

  const Announcement({
    required this.id,
    required this.titleFr,
    required this.titleAr,
    required this.bodyFr,
    required this.bodyAr,
    required this.targetScope,
    required this.targetIds,
    required this.published,
    required this.createdByName,
    required this.createdAt,
  });

  factory Announcement.fromJson(Map<String, dynamic> json) {
    return Announcement(
      id: json['id'] as String? ?? '',
      titleFr: json['titleFr'] as String? ?? '',
      titleAr: json['titleAr'] as String? ?? '',
      bodyFr: json['bodyFr'] as String? ?? '',
      bodyAr: json['bodyAr'] as String? ?? '',
      targetScope: json['targetScope'] as String? ?? 'all',
      targetIds: (json['targetIds'] as List<dynamic>? ?? []).map((e) => e.toString()).toList(),
      published: json['published'] as bool? ?? false,
      createdByName: json['createdByName'] as String? ?? '',
      createdAt: json['createdAt'] as String?,
    );
  }
}

class Reminder {
  final String id;
  final String userId;
  final String title;
  final String? notes;
  final String? dueDate;
  final bool done;
  final String? createdAt;

  const Reminder({
    required this.id,
    required this.userId,
    required this.title,
    required this.notes,
    required this.dueDate,
    required this.done,
    required this.createdAt,
  });

  factory Reminder.fromJson(Map<String, dynamic> json) {
    return Reminder(
      id: json['id'] as String? ?? '',
      userId: json['userId'] as String? ?? '',
      title: json['title'] as String? ?? '',
      notes: json['notes'] as String?,
      dueDate: json['dueDate'] as String?,
      done: json['done'] as bool? ?? false,
      createdAt: json['createdAt'] as String?,
    );
  }
}

class SupportTicket {
  final String id;
  final String studentId;
  final String studentName;
  final String subject;
  final String message;
  final String status;
  final String? adminReply;
  final String? createdAt;
  final String? closedAt;

  const SupportTicket({
    required this.id,
    required this.studentId,
    required this.studentName,
    required this.subject,
    required this.message,
    required this.status,
    required this.adminReply,
    required this.createdAt,
    required this.closedAt,
  });

  factory SupportTicket.fromJson(Map<String, dynamic> json) {
    return SupportTicket(
      id: json['id'] as String? ?? '',
      studentId: json['studentId'] as String? ?? '',
      studentName: json['studentName'] as String? ?? '',
      subject: json['subject'] as String? ?? '',
      message: json['message'] as String? ?? '',
      status: json['status'] as String? ?? 'open',
      adminReply: json['adminReply'] as String?,
      createdAt: json['createdAt'] as String?,
      closedAt: json['closedAt'] as String?,
    );
  }
}

// --- QR attendance (Phase 4) ---

class AttendanceSession {
  final String id;
  final String timetableEntryId;
  final String courseId;
  final String courseCode;
  final String courseTitleFr;
  final String courseTitleAr;
  final String professorId;
  final String groupId;
  final String roomLabel;
  final String sessionType;
  final String sessionDate;
  final String status;
  final int presentCount;

  const AttendanceSession({
    required this.id,
    required this.timetableEntryId,
    required this.courseId,
    required this.courseCode,
    required this.courseTitleFr,
    required this.courseTitleAr,
    required this.professorId,
    required this.groupId,
    required this.roomLabel,
    required this.sessionType,
    required this.sessionDate,
    required this.status,
    required this.presentCount,
  });

  factory AttendanceSession.fromJson(Map<String, dynamic> json) {
    return AttendanceSession(
      id: json['id'] as String,
      timetableEntryId: json['timetableEntryId'] as String? ?? '',
      courseId: json['courseId'] as String? ?? '',
      courseCode: json['courseCode'] as String? ?? '',
      courseTitleFr: json['courseTitleFr'] as String? ?? '',
      courseTitleAr: json['courseTitleAr'] as String? ?? '',
      professorId: json['professorId'] as String? ?? '',
      groupId: json['groupId'] as String? ?? '',
      roomLabel: json['roomLabel'] as String? ?? '',
      sessionType: json['sessionType'] as String? ?? 'CM',
      sessionDate: json['sessionDate'] as String? ?? '',
      status: json['status'] as String? ?? 'open',
      presentCount: (json['presentCount'] as num?)?.toInt() ?? 0,
    );
  }
}

class AttendanceQr {
  final String sessionId;
  final String token;
  final String code;
  final int windowIndex;
  final int expiresAtMs;
  final int secondsLeft;
  final int presentCount;

  const AttendanceQr({
    required this.sessionId,
    required this.token,
    required this.code,
    required this.windowIndex,
    required this.expiresAtMs,
    required this.secondsLeft,
    required this.presentCount,
  });

  factory AttendanceQr.fromJson(Map<String, dynamic> json) {
    return AttendanceQr(
      sessionId: json['sessionId'] as String,
      token: json['token'] as String,
      code: json['code'] as String,
      windowIndex: (json['windowIndex'] as num).toInt(),
      expiresAtMs: (json['expiresAtMs'] as num).toInt(),
      secondsLeft: (json['secondsLeft'] as num).toInt(),
      presentCount: (json['presentCount'] as num?)?.toInt() ?? 0,
    );
  }
}

class PresentStudent {
  final String studentId;
  final String? studentCode;
  final String studentFullNameFr;
  final int scannedAtMs;

  const PresentStudent({
    required this.studentId,
    required this.studentCode,
    required this.studentFullNameFr,
    required this.scannedAtMs,
  });

  factory PresentStudent.fromJson(Map<String, dynamic> json) {
    return PresentStudent(
      studentId: json['studentId'] as String,
      studentCode: json['studentCode'] as String?,
      studentFullNameFr: json['studentFullNameFr'] as String? ?? '',
      scannedAtMs: (json['scannedAtMs'] as num?)?.toInt() ?? 0,
    );
  }
}

class AttendanceScanResult {
  final String result;
  final String message;
  final String? courseCode;
  final String? courseTitleFr;
  final String? courseTitleAr;

  const AttendanceScanResult({
    required this.result,
    required this.message,
    this.courseCode,
    this.courseTitleFr,
    this.courseTitleAr,
  });

  factory AttendanceScanResult.fromJson(Map<String, dynamic> json) {
    final session = json['session'] as Map<String, dynamic>?;
    return AttendanceScanResult(
      result: json['result'] as String? ?? 'invalide',
      message: json['message'] as String? ?? '',
      courseCode: session?['courseCode'] as String?,
      courseTitleFr: session?['courseTitleFr'] as String?,
      courseTitleAr: session?['courseTitleAr'] as String?,
    );
  }
}
