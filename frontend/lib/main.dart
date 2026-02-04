import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/services/api_service.dart';
import 'core/services/storage_service.dart';
import 'features/auth/providers/auth_provider.dart';
import 'features/auth/services/auth_service.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/dashboard/screens/dashboard_screen.dart';
import 'features/announcements/services/announcement_service.dart';
import 'features/appointments/services/appointment_service.dart';
import 'features/cases/services/case_service.dart';
import 'features/complaints/services/complaint_service.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    final storageService = StorageService();
    final apiService = ApiService(storageService);
    final authService = AuthService(apiService);

    // Feature Services
    final announcementService = AnnouncementService(apiService);
    final appointmentService = AppointmentService(apiService);
    final caseService = CaseService(apiService);
    final complaintService = ComplaintService(apiService);

    return MultiProvider(
      providers: [
        Provider<StorageService>.value(value: storageService),
        Provider<ApiService>.value(value: apiService),
        Provider<AnnouncementService>.value(value: announcementService),
        Provider<AppointmentService>.value(value: appointmentService),
        Provider<CaseService>.value(value: caseService),
        Provider<ComplaintService>.value(value: complaintService),
        ChangeNotifierProvider(
          create: (_) => AuthProvider(authService, storageService)..checkAuth(),
        ),
      ],
      child: MaterialApp(
        title: 'Legal Assistant',
        theme: ThemeData(
          primarySwatch: Colors.blue,
          useMaterial3: true,
          appBarTheme: const AppBarTheme(centerTitle: true, elevation: 0),
        ),
        home: const AuthWrapper(),
      ),
    );
  }
}

class AuthWrapper extends StatelessWidget {
  const AuthWrapper({super.key});

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthProvider>(
      builder: (context, auth, child) {
        if (auth.isAuthenticated) {
          return const DashboardScreen();
        } else {
          return const LoginScreen();
        }
      },
    );
  }
}
