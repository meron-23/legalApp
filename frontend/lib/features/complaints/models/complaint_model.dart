class Complaint {
  final String id;
  final String? complaintNumber;
  final String title;
  final String description;
  final String complaintType;
  final String priority;
  final String status;
  final String createdAt;
  final List<dynamic>? tracking;
  final List<dynamic>? attachments;

  Complaint({
    required this.id,
    this.complaintNumber,
    required this.title,
    required this.description,
    required this.complaintType,
    required this.priority,
    required this.status,
    required this.createdAt,
    this.tracking,
    this.attachments,
  });

  factory Complaint.fromJson(Map<String, dynamic> json) {
    return Complaint(
      id: json['id'],
      complaintNumber: json['complaint_number'],
      title: json['title'],
      description: json['description'],
      complaintType: json['complaint_type'],
      priority: json['priority'],
      status: json['status'],
      createdAt: json['created_at'],
      tracking: json['tracking'],
      attachments: json['attachments'],
    );
  }
}
