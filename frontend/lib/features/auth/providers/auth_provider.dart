import 'package:flutter/material.dart';
import '../../../core/models/user.dart';
import '../../../core/services/storage_service.dart';
import '../services/auth_service.dart';

class AuthProvider extends ChangeNotifier {
  final AuthService _authService;
  final StorageService _storageService;

  User? _user;
  bool _isLoading = false;
  String? _error;

  User? get user => _user;
  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get isAuthenticated => _user != null;

  AuthProvider(this._authService, this._storageService);

  Future<bool> login(String email, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final data = await _authService.login(email, password);

      if (data['success']) {
        final token = data['data']['token'];
        final userData = data['data']['user'];

        await _storageService.saveToken(token);
        _user = User.fromJson(userData);

        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = data['message'];
        _isLoading = false;
        notifyListeners();
        return false;
      }
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<bool> register(
    String email,
    String password,
    String fullName,
    String phoneNumber,
  ) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final data = await _authService.register(
        email,
        password,
        fullName,
        phoneNumber,
      );

      if (data['success']) {
        final token = data['data']['token'];
        final userData = data['data']['user'];

        await _storageService.saveToken(token);
        _user = User.fromJson(userData);

        _isLoading = false;
        notifyListeners();
        return true;
      } else {
        _error = data['message'];
        _isLoading = false;
        notifyListeners();
        return false;
      }
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    await _storageService.deleteToken();
    _user = null;
    notifyListeners();
  }

  Future<void> checkAuth() async {
    final token = await _storageService.getToken();
    if (token != null) {
      try {
        final data = await _authService.getProfile();
        if (data['success']) {
          _user = User.fromJson(data['data']);
        } else {
          await logout();
        }
      } catch (e) {
        await logout();
      }
    }
    notifyListeners();
  }
}
