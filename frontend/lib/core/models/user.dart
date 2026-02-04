class User {
  final String id;
  final String email;
  final String fullName;
  final String? phoneNumber;
  final String userType;

  User({
    required this.id,
    required this.email,
    required this.fullName,
    this.phoneNumber,
    required this.userType,
  });

  factory User.fromJson(Map<String, dynamic> json) {
    return User(
      id: json['id'],
      email: json['email'],
      fullName: json['full_name'],
      phoneNumber: json['phone_number'],
      userType: json['user_type'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'full_name': fullName,
      'phone_number': phoneNumber,
      'user_type': userType,
    };
  }
}
