class Announcement {
  final String id;
  final String title;
  final String content;
  final String announcementType;
  final String priority;
  final String publishDate;
  final String? expiryDate;
  final bool isPublished;
  final String? createdByName;
  final bool? readStatus;
  final String? readAt;

  Announcement({
    required this.id,
    required this.title,
    required this.content,
    required this.announcementType,
    required this.priority,
    required this.publishDate,
    this.expiryDate,
    required this.isPublished,
    this.createdByName,
    this.readStatus,
    this.readAt,
  });

  factory Announcement.fromJson(Map<String, dynamic> json) {
    return Announcement(
      id: json['id'],
      title: json['title'],
      content: json['content'],
      announcementType: json['announcement_type'],
      priority: json['priority'],
      publishDate: json['publish_date'],
      expiryDate: json['expiry_date'],
      isPublished: json['is_published'],
      createdByName: json['created_by_name'],
      readStatus: json['read_status'],
      readAt: json['read_at'],
    );
  }
}
