import 'package:dio/dio.dart';
import '../../../core/services/api_service.dart';
import '../models/case_model.dart';

class CaseService {
  final ApiService _apiService;

  CaseService(this._apiService);

  Future<List<CaseModel>> getUserCases({String? status, int page = 1}) async {
    try {
      final response = await _apiService.client.get(
        '/cases/user-cases',
        queryParameters: {'status': status, 'page': page},
      );

      final List data = response.data['data'];
      return data.map((e) => CaseModel.fromJson(e)).toList();
    } catch (e) {
      rethrow;
    }
  }

  Future<CaseModel> getCaseDetails(int id) async {
    try {
      final response = await _apiService.client.get('/cases/$id');
      return CaseModel.fromJson(response.data['data']);
    } catch (e) {
      rethrow;
    }
  }

  Future<List<dynamic>> getDocuments(int id) async {
    try {
      final response = await _apiService.client.get('/cases/$id/documents');
      return response.data['data'];
    } catch (e) {
      rethrow;
    }
  }
}
