import 'package:dio/dio.dart';
import 'package:frontend/core/services/api_service.dart';
import 'package:frontend/core/constants/api_constants.dart';

class AuthService {
  final ApiService _apiService;

  AuthService(this._apiService);

  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await _apiService.client.post(
        ApiConstants.login,
        data: {'email': email, 'password': password},
      );
      return response.data;
    } catch (e) {
      rethrow;
    }
  }

  Future<Map<String, dynamic>> register(
    String email,
    String password,
    String fullName,
    String phoneNumber,
  ) async {
    try {
      final response = await _apiService.client.post(
        ApiConstants.register,
        data: {
          'email': email,
          'password': password,
          'full_name': fullName,
          'phone_number': phoneNumber,
          'user_type': 'client', // Default to client as per analysis
        },
      );
      return response.data;
    } catch (e) {
      rethrow;
    }
  }

  Future<Map<String, dynamic>> getProfile() async {
    try {
      final response = await _apiService.client.get(ApiConstants.profile);
      return response.data;
    } catch (e) {
      rethrow;
    }
  }
}
