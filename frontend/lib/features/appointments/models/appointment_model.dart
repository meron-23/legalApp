class Appointment {
  final String id;
  final String title;
  final String? description;
  final String appointmentType;
  final String appointmentDate;
  final String startTime;
  final String endTime;
  final String? location;
  final String status;
  final String? benchName;
  final String? caseNumber;
  final String? caseTitle;

  Appointment({
    required this.id,
    required this.title,
    this.description,
    required this.appointmentType,
    required this.appointmentDate,
    required this.startTime,
    required this.endTime,
    this.location,
    required this.status,
    this.benchName,
    this.caseNumber,
    this.caseTitle,
  });

  factory Appointment.fromJson(Map<String, dynamic> json) {
    return Appointment(
      id: json['id'],
      title: json['title'],
      description: json['description'],
      appointmentType: json['appointment_type'],
      appointmentDate: json['appointment_date'],
      startTime: json['start_time'],
      endTime: json['end_time'],
      location: json['location'],
      status: json['status'],
      benchName: json['bench_name'],
      caseNumber: json['case_number'],
      caseTitle: json['case_title'],
    );
  }
}
