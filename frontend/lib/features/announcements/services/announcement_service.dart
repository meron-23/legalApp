import 'package:dio/dio.dart';
import '../../../core/services/api_service.dart';
import '../models/announcement_model.dart';

class AnnouncementService {
  final ApiService _apiService;

  AnnouncementService(this._apiService);

  Future<List<Announcement>> getAnnouncements({
    String? type,
    String? priority,
    bool? unreadOnly,
    int page = 1,
  }) async {
    try {
      final response = await _apiService.client.get(
        '/announcements',
        queryParameters: {
          'type': type,
          'priority': priority,
          'unreadOnly': unreadOnly,
          'page': page,
        },
      );

      final List data = response.data['data'];
      return data.map((e) => Announcement.fromJson(e)).toList();
    } catch (e) {
      rethrow;
    }
  }

  Future<void> markAsRead(int id) async {
    try {
      await _apiService.client.post('/announcements/$id/read');
    } catch (e) {
      rethrow;
    }
  }

  Future<int> getUnreadCount() async {
    try {
      final response = await _apiService.client.get(
        '/announcements/unread-count',
      );
      return response.data['data']['unread_count'];
    } catch (e) {
      return 0;
    }
  }
}
