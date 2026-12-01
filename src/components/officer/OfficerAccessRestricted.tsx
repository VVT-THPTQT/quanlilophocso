import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldAlert,
  Lock,
  Users,
  GraduationCap,
  ArrowLeft,
  Phone,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';

interface OfficerAccessRestrictedProps {
  onBackToStudentPortal?: () => void;
}

export const OfficerAccessRestricted: React.FC<OfficerAccessRestrictedProps> = ({
  onBackToStudentPortal,
}) => {
  const {
    currentUser,
    currentStudent,
    classInfo,
    officerAppointments,
    setActiveTab,
    loginAs,
    setIsOfficerAppointmentModalOpen,
  } = useApp();

  const teacherName = classInfo.homeroomTeacher || 'Thầy Võ Văn Triết';
  const teacherPhone = classInfo.teacherPhone || '0919566710';

  // Get active appointments for this class
  const classAppointments = officerAppointments.filter(
    (a) => a.classId === classInfo.id || (!a.classId && classInfo.id === 'cls-11a2')
  );

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6 animate-fadeIn">
      {/* Access Denied Main Card */}
      <div className="bg-white rounded-3xl border border-rose-200 shadow-sm overflow-hidden">
        {/* Top Warning Banner */}
        <div className="bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 p-6 sm:p-8 text-white relative">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30 shadow-inner">
              <Lock className="w-8 h-8 text-white" />
            </div>
            <div className="space-y-1.5 flex-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/25 backdrop-blur-sm text-xs font-black uppercase tracking-wider text-rose-50 border border-white/30">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Giới Hạn Quyền Truy Cập • Phân Quyền GVCN</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Mục Cán Bộ Lớp Báo Cáo - Chỉ Dành Cho Cán Bộ Được Bổ Nhiệm
              </h2>
              <p className="text-rose-100 text-xs sm:text-sm leading-relaxed">
                Theo quy định của Giáo viên chủ nhiệm <strong>{teacherName}</strong>, chỉ những học sinh được GVCN chính thức <strong>bổ nhiệm vào Ban cán bộ lớp</strong> mới có quyền truy cập vào mục này để thực hiện nhiệm vụ ghi sổ nề nếp, chấm điểm thi đua và gửi báo cáo.
              </p>
            </div>
          </div>
        </div>

        {/* Current User Verification Details */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-rose-600 block uppercase tracking-wider">
                  Tài khoản đang đăng nhập
                </span>
                <span className="font-extrabold text-sm text-slate-900">
                  {currentUser?.fullName || currentStudent?.fullName || 'Học sinh'}
                </span>
                <span className="text-xs text-slate-600 ml-2">
                  (Mã HS: <span className="font-mono font-bold text-slate-800">{currentUser?.studentCode || currentStudent?.studentCode || 'N/A'}</span>)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-rose-300 text-rose-700 text-xs font-bold shadow-2xs">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                Chưa được bổ nhiệm Cán bộ lớp
              </span>
            </div>
          </div>

          {/* List of Appointed Officers */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  Danh Sách Cán Bộ Lớp {classInfo.name} Được GVCN Bổ Nhiệm
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nếu bạn cần báo cáo vi phạm, đề xuất điểm thưởng hoặc thắc mắc nề nếp, vui lòng liên hệ các bạn cán sự lớp dưới đây:
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                {classAppointments.length} Cán bộ đã bổ nhiệm
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {classAppointments.map((officer) => (
                <div
                  key={officer.id}
                  className="p-3.5 rounded-2xl bg-slate-50 hover:bg-blue-50/50 border border-slate-200 hover:border-blue-300 transition-all space-y-2 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-900 font-extrabold text-[11px] border border-blue-200">
                      {officer.role}
                    </span>
                    <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Đang giữ chức
                    </span>
                  </div>

                  <div>
                    <h4 className="font-bold text-xs text-slate-900 group-hover:text-blue-700 transition-colors">
                      {officer.studentName}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-mono">
                      Mã HS: {officer.studentCode}
                    </p>
                  </div>

                  {officer.responsibilities && (
                    <p className="text-[10px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200/60 line-clamp-2">
                      {officer.responsibilities}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                if (onBackToStudentPortal) {
                  onBackToStudentPortal();
                } else {
                  setActiveTab('student_portal');
                }
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition-all active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay Lại Cổng Học Sinh Cá Nhân</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${teacherPhone}`}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-blue-600" />
                <span>Liên hệ GVCN: {teacherPhone}</span>
              </a>

              {/* Demo / Tester convenience: Switch to GVCN or an appointed officer */}
              <button
                onClick={() => {
                  loginAs('GVCN', undefined, classInfo.homeroomTeacher || 'VÕ VĂN TRIẾT');
                  setIsOfficerAppointmentModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold text-xs border border-purple-200 transition-colors"
                title="Dành cho Giáo viên: Đăng nhập vai trò GVCN để mở giao diện bổ nhiệm cán bộ lớp"
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Đổi sang GVCN để bổ nhiệm cán bộ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
