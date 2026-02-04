import 'package:dio/dio.dart';
import '../../../core/services/api_service.dart';
import '../models/complaint_model.dart';

class ComplaintService {
  final ApiService _apiService;

  ComplaintService(this._apiService);

  Future<List<Complaint>> getUserComplaints({
    String? status,
    String? priority,
    int page = 1,
  }) async {
    try {
      final response = await _apiService.client.get(
        '/complaints',
        queryParameters: {'status': status, 'priority': priority, 'page': page},
      );

      final List data = response.data['data'];
      return data.map((e) => Complaint.fromJson(e)).toList();
    } catch (e) {
      rethrow;
    }
  }

  Future<Complaint> getComplaintDetails(int id) async {
    try {
      final response = await _apiService.client.get('/complaints/$id');
      return Complaint.fromJson(response.data['data']);
    } catch (e) {
      rethrow;
    }
  }

  Future<void> createComplaint(
    String title,
    String description,
    String type,
    String priority,
  ) async {
    try {
      await _apiService.client.post(
        '/complaints',
        data: {
          'title': title,
          'description': description,
          'complaint_type': type,
          'priority': priority,
        },
      );
    } catch (e) {
      rethrow;
    }
  }
}
