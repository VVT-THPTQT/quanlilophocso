/**
 * CẤU HÌNH KẾT NỐI FIREBASE CHO "SỔ THI ĐUA LỚP HỌC SỐ"
 * ----------------------------------------------------
 * Để kết nối với Firebase Firestore & Authentication thực tế:
 * 1. Truy cập https://console.firebase.google.com/
 * 2. Tạo Project mới (hoặc chọn project hiện có)
 * 3. Bật Authentication (Email/Password hoặc Google)
 * 4. Bật Cloud Firestore (chọn chế độ Production hoặc Test)
 * 5. Bật Firebase Storage (để tải ảnh minh chứng khen thưởng)
 * 6. Copy cấu hình firebaseConfig và dán vào bên dưới hoặc dùng biến môi trường.
 */

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyDemoKeyMockForClassEmulationApp",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "so-thi-dua-lop-hoc-so.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "so-thi-dua-lop-hoc-so",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "so-thi-dua-lop-hoc-so.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789012",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:123456789012:web:abcdef1234567890",
};

export const FIRESTORE_COLLECTIONS = {
  SCHOOLS: 'schools',
  ACADEMIC_YEARS: 'academicYears',
  CLASSES: 'classes',
  USERS: 'users',
  STUDENTS: 'students',
  PARENTS: 'parents',
  ATTENDANCE: 'attendance',
  COMPETITION_RULES: 'competitionRules',
  COMPETITION_RECORDS: 'competitionRecords',
  VIOLATIONS: 'violations',
  ACHIEVEMENTS: 'achievements',
  NOTIFICATIONS: 'notifications',
  ASSIGNMENTS: 'assignments',
  REPORTS: 'reports',
  AUDIT_LOGS: 'auditLogs',
};

export const FIRESTORE_SECURITY_RULES_TEMPLATE = `
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Hàm tiện ích kiểm tra đăng nhập & quyền
    function isAuthenticated() {
      return request.auth != null;
    }
    function getUserRole() {
      return request.auth.token.role;
    }
    function isAdmin() {
      return isAuthenticated() && getUserRole() == 'ADMIN';
    }
    function isBGH() {
      return isAuthenticated() && (getUserRole() == 'BGH' || isAdmin());
    }
    function isGVCN(classId) {
      return isAuthenticated() && (
        getUserRole() == 'GVCN' && request.auth.token.classId == classId
      ) || isAdmin();
    }
    function isStudent(studentId) {
      return isAuthenticated() && request.auth.uid == studentId;
    }

    // Danh sách học sinh: GVCN chỉ quản lý lớp mình, BGH xem toàn trường
    match /students/{studentId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(resource.data.classId) || isAdmin();
    }

    // Điểm danh & Thi đua: GVCN ghi điểm, HS/PH chỉ đọc
    match /attendance/{attId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(request.resource.data.classId) || isAdmin();
    }
    match /competitionRecords/{recordId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(request.resource.data.classId) || isAdmin();
    }

    // Vi phạm & Thành tích
    match /violations/{vioId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(request.resource.data.classId) || isAdmin();
    }
    match /achievements/{achId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(request.resource.data.classId) || isAdmin();
    }

    // Thông báo & Nhiệm vụ
    match /notifications/{notifId} {
      allow read: if isAuthenticated();
      allow write: if isGVCN(request.resource.data.classId) || isAdmin();
    }
    match /assignments/{asgId} {
      allow read: if isAuthenticated();
      allow create, update, delete: if isGVCN(request.resource.data.classId) || isAdmin();
      allow update: if isAuthenticated(); // Để học sinh đánh dấu hoàn thành
    }

    // Nhật ký hệ thống Audit Logs
    match /auditLogs/{logId} {
      allow read: if isAdmin() || isBGH();
      allow create: if isAuthenticated();
    }
  }
}
`;
