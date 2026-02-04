import 'package:dio/dio.dart';
import '../../../core/services/api_service.dart';
import '../models/appointment_model.dart';

class AppointmentService {
  final ApiService _apiService;

  AppointmentService(this._apiService);

  Future<List<Appointment>> getUserAppointments({
    String? status,
    String? dateFrom,
    String? dateTo,
    int page = 1,
  }) async {
    try {
      final response = await _apiService.client.get(
        '/appointments',
        queryParameters: {
          'status': status,
          'dateFrom': dateFrom,
          'dateTo': dateTo,
          'page': page,
        },
      );

      final List data = response.data['data'];
      return data.map((e) => Appointment.fromJson(e)).toList();
    } catch (e) {
      rethrow;
    }
  }

  Future<Appointment> getAppointmentDetails(int id) async {
    try {
      final response = await _apiService.client.get('/appointments/$id');
      return Appointment.fromJson(response.data['data']);
    } catch (e) {
      rethrow;
    }
  }

  Future<void> updateStatus(int id, String status) async {
    try {
      await _apiService.client.put(
        '/appointments/$id/status',
        data: {'status': status},
      );
    } catch (e) {
      rethrow;
    }
  }

  Future<void> updateResponse(int id, String status, String? note) async {
    try {
      await _apiService.client.put(
        '/appointments/$id/response',
        data: {'status': status, 'response_note': note},
      );
    } catch (e) {
      rethrow;
    }
  }
}
