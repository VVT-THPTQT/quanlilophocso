import React from 'react';
import { Student } from '../../types';
import { useApp } from '../../context/AppContext';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import {
  X,
  Phone,
  Mail,
  MapPin,
  HeartHandshake,
  Trophy,
  Calendar,
  AlertTriangle,
  Star,
  Award,
  CheckCircle2,
  Clock,
  UserX,
  Sparkles,
  Trash2,
  Edit2,
} from 'lucide-react';

interface StudentDetailModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (student: Student) => void;
  onDelete?: (student: Student) => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  student,
  isOpen,
  onClose,
  onEdit,
  onDelete,
}) => {
  const { attendance, competitionLogs, violations, achievements } = useApp();

  if (!isOpen || !student) return null;

  // Student specific data
  const studentAttendance = attendance.filter((a) => a.studentId === student.id);
  const presentCount = studentAttendance.filter((a) => a.status === 'present').length;
  const lateCount = studentAttendance.filter((a) => a.status === 'late').length;
  const excusedCount = studentAttendance.filter((a) => a.status === 'excused').length;
  const unexcusedCount = studentAttendance.filter((a) => a.status === 'unexcused').length;
  const totalDays = studentAttendance.length || 1;
  const attendanceRate = Math.round(((presentCount + lateCount) / totalDays) * 100);

  const studentLogs = sortRecordsByEventDate(
    competitionLogs.filter((l) => l.studentId === student.id),
    'desc'
  );
  const studentViolations = sortRecordsByEventDate(
    violations.filter((v) => v.studentId === student.id),
    'desc'
  );
  const studentAchievements = sortRecordsByEventDate(
    achievements.filter((a) => a.studentId === student.id),
    'desc'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800">
        {/* Header Banner */}
        <div className="relative p-5 sm:p-6 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white rounded-t-3xl shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <img
              src={student.avatar}
              alt={student.fullName}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover ring-4 ring-white/30 shadow-xl"
            />
            <div className="text-center sm:text-left space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-white">{student.fullName}</h2>
                <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-white font-mono font-bold text-[11px]">
                  {student.studentCode}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[11px]">
                  {student.group}
                </span>
              </div>

              <p className="text-blue-100 text-xs font-medium">
                Lớp 11A2 • {student.gender} • Sinh ngày: {student.dob}
              </p>

              <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/20 text-emerald-200 font-bold border border-emerald-400/30">
                  {student.status}
                </span>
                {onEdit && (
                  <button
                    onClick={() => {
                      onClose();
                      onEdit(student);
                    }}
                    className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white font-semibold transition-colors cursor-pointer"
                  >
                    Sửa hồ sơ
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[11px] text-slate-500 font-bold block mb-1">ĐIỂM TÍCH LŨY</span>
              <span className="text-2xl font-black text-amber-600">{student.totalScore} đ</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[11px] text-slate-500 font-bold block mb-1">ĐIỂM TUẦN NÀY</span>
              <span className="text-2xl font-black text-emerald-600">+{student.weeklyScore}</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[11px] text-slate-500 font-bold block mb-1">TỶ LỆ CHUYÊN CẦN</span>
              <span className="text-2xl font-black text-blue-600">{attendanceRate}%</span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
              <span className="text-[11px] text-slate-500 font-bold block mb-1">KHEN THƯỞNG / VI PHẠM</span>
              <div className="text-base font-black flex items-center justify-center gap-2 mt-1">
                <span className="text-amber-600">⭐ {studentAchievements.length}</span>
                <span className="text-rose-600">⚠️ {studentViolations.length}</span>
              </div>
            </div>
          </div>

          {/* Contact & Parent Info Card */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold uppercase text-blue-700 tracking-wider flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" />
              <span>Thông tin liên lạc & Gia đình</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-slate-500">SĐT Học sinh: </span>
                  <a href={`tel:${student.phoneNumber}`} className="text-blue-700 font-bold hover:underline">
                    {student.phoneNumber || 'Chưa cập nhật'}
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-slate-500">Email: </span>
                  <span className="text-slate-900 font-medium">{student.email}</span>
                </div>

                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                  <span className="text-slate-500">Địa chỉ: </span>
                  <span className="text-slate-900 font-medium">{student.address}</span>
                </div>
              </div>

              <div className="space-y-1.5 p-2.5 rounded-xl bg-white border border-slate-200">
                <div className="font-bold text-amber-700 flex items-center gap-1">
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>Phụ huynh học sinh:</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Cha: <strong>{student.fatherName || 'Chưa có tên'}</strong></span>
                  {student.fatherPhone && (
                    <a
                      href={`tel:${student.fatherPhone}`}
                      className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200"
                    >
                      📞 {student.fatherPhone}
                    </a>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span>Mẹ: <strong>{student.motherName || 'Chưa có tên'}</strong></span>
                  {student.motherPhone && (
                    <a
                      href={`tel:${student.motherPhone}`}
                      className="px-2 py-0.5 rounded-md bg-pink-100 text-pink-800 font-bold hover:bg-pink-200"
                    >
                      📞 {student.motherPhone}
                    </a>
                  )}
                </div>
              </div>
            </div>

            {student.note && (
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700">
                <strong className="text-blue-700">Ghi chú của GVCN:</strong> {student.note}
              </div>
            )}
          </div>

          {/* Section: Competition Point Log */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase text-amber-700 tracking-wider flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>Lịch sử cộng/trừ điểm thi đua ({studentLogs.length})</span>
            </h4>

            {studentLogs.length === 0 ? (
              <p className="text-slate-400 italic">Chưa có bản ghi điểm thi đua nào.</p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {studentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{log.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {log.date} • Ghi bởi: {log.recordedBy} {log.note ? `• (${log.note})` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold text-xs shrink-0 ${
                        log.points > 0
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {log.points > 0 ? `+${log.points}` : log.points}đ
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section: Achievements & Violations tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Achievements */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-amber-700 tracking-wider flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5" />
                <span>Thành tích khen thưởng ({studentAchievements.length})</span>
              </h4>
              {studentAchievements.length === 0 ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-center">
                  Chưa có thành tích ghi nhận
                </div>
              ) : (
                <div className="space-y-2">
                  {studentAchievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-900">{ach.title}</span>
                        <span className="text-[10px] text-amber-800 font-bold">+{ach.pointsBonus}đ</span>
                      </div>
                      <p className="text-[11px] text-slate-700">{ach.description}</p>
                      <div className="text-[10px] text-slate-500">
                        {ach.date}{ach.status ? ` • ${ach.status}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Violations */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-rose-700 tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Nhắc nhở vi phạm ({studentViolations.length})</span>
              </h4>
              {studentViolations.length === 0 ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-center font-medium">
                  ✅ Học sinh chấp hành tốt nề nếp
                </div>
              ) : (
                <div className="space-y-2">
                  {studentViolations.map((vio) => (
                    <div
                      key={vio.id}
                      className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-rose-900">{vio.type}</span>
                        <span className="text-[10px] text-rose-800 font-bold">-{vio.pointsDeducted}đ</span>
                      </div>
                      <p className="text-[11px] text-slate-700">{vio.content}</p>
                      <div className="text-[10px] text-slate-500">{vio.date} • {vio.status}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 flex items-center justify-between shrink-0 bg-slate-50 rounded-b-3xl">
          <div>
            {onDelete && (
              <button
                onClick={() => {
                  onClose();
                  onDelete(student);
                }}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa học sinh này</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(student);
                }}
                className="px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
              >
                <Edit2 className="w-4 h-4" />
                <span>Sửa thông tin</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold transition-colors cursor-pointer text-xs"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
