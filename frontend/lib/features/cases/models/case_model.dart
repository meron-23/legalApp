class CaseModel {
  final String id;
  final String caseNumber;
  final String caseTitle;
  final String filingDate;
  final String? caseStatus;
  final String? caseType;
  final String? benchName;
  final String? nextHearingDate;
  final String? plaintiffs;
  final String? description;
  final List<dynamic>? timeline;
  final List<dynamic>? documents;

  CaseModel({
    required this.id,
    required this.caseNumber,
    required this.caseTitle,
    required this.filingDate,
    this.caseStatus,
    this.caseType,
    this.benchName,
    this.nextHearingDate,
    this.plaintiffs,
    this.description,
    this.timeline,
    this.documents,
  });

  factory CaseModel.fromJson(Map<String, dynamic> json) {
    return CaseModel(
      id: json['id'],
      caseNumber: json['case_number'],
      caseTitle: json['case_title'],
      filingDate: json['filing_date'],
      caseStatus: json['case_status'],
      caseType: json['case_type'],
      benchName: json['bench_name'],
      nextHearingDate: json['next_hearing_date'],
      plaintiffs: json['plaintiffs'],
      description: json['description'],
      timeline: json['timeline'],
      documents: json['documents'], // Might be fetched separately or included
    );
  }
}
