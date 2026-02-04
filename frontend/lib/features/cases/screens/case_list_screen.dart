import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../services/case_service.dart';
import '../models/case_model.dart';
import '../../../core/widgets/mobile_container.dart';

class CaseListScreen extends StatefulWidget {
  const CaseListScreen({super.key});

  @override
  State<CaseListScreen> createState() => _CaseListScreenState();
}

class _CaseListScreenState extends State<CaseListScreen> {
  late Future<List<CaseModel>> _casesFuture;

  @override
  void initState() {
    super.initState();
    _casesFuture = context.read<CaseService>().getUserCases();
  }

  @override
  Widget build(BuildContext context) {
    return MobileContainer(
      child: FutureBuilder<List<CaseModel>>(
        future: _casesFuture,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          } else if (snapshot.hasError) {
            return Center(child: Text('Error: ${snapshot.error}'));
          } else if (!snapshot.hasData || snapshot.data!.isEmpty) {
            return const Center(child: Text('No cases found'));
          }

          final cases = snapshot.data!;
          return ListView.builder(
            itemCount: cases.length,
            itemBuilder: (context, index) {
              final caseItem = cases[index];
              return Card(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: ListTile(
                  title: Text(caseItem.caseTitle),
                  subtitle: Text(
                    'Case No: ${caseItem.caseNumber}\nStatus: ${caseItem.caseStatus ?? "N/A"}',
                  ),
                  isThreeLine: true,
                  onTap: () {
                    // TODO: Navigate to details
                  },
                ),
              );
            },
          );
        },
      ),
    );
  }
}
