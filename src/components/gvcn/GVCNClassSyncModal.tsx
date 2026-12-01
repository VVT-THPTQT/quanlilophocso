import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  UserCheck,
  Phone,
  Mail,
  GraduationCap,
  Cloud,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  Save,
  Building2,
  Calendar,
  Compass,
} from 'lucide-react';

interface GVCNClassSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GVCNClassSyncModal: React.FC<GVCNClassSyncModalProps> = ({ isOpen, onClose }) => {
  const {
    classInfo,
    updateClassInfo,
    updateGVCNProfile,
    cloudSyncStatus,
    syncCloudNow,
    lastSyncedTime,
    lastAutoSavedAt,
  } = useApp();

  const [formData, setFormData] = useState({
    homeroomTeacher: classInfo.homeroomTeacher || '',
    teacherPhone: classInfo.teacherPhone || '',
    teacherEmail: classInfo.teacherEmail || '',
    name: classInfo.name || '',
    grade: classInfo.grade || '11',
    room: classInfo.room || '',
    academicYear: classInfo.academicYear || '2026 - 2027',
    slogan: classInfo.slogan || '',
  });

  const prevIsOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setFormData({
        homeroomTeacher: classInfo.homeroomTeacher || '',
        teacherPhone: classInfo.teacherPhone || '',
        teacherEmail: classInfo.teacherEmail || '',
        name: classInfo.name || '',
        grade: classInfo.grade || '11',
        room: classInfo.room || '',
        academicYear: classInfo.academicYear || '2026 - 2027',
        slogan: classInfo.slogan || '',
      });
      setSuccessMsg(null);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, classInfo]);

  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.homeroomTeacher.trim() || !formData.name.trim()) {
      alert('Vui lòng nhập đầy đủ Họ tên GVCN và Tên lớp!');
      return;
    }

    setIsSaving(true);
    try {
      const updated = {
        ...classInfo,
        homeroomTeacher: formData.homeroomTeacher.trim(),
        teacherPhone: formData.teacherPhone.trim(),
        teacherEmail: formData.teacherEmail.trim(),
        name: formData.name.trim(),
        grade: Number(formData.grade) || 11,
        room: formData.room.trim(),
        academicYear: formData.academicYear.trim(),
        slogan: formData.slogan.trim(),
      };

      // 1. Save and synchronize locally + allClasses + teachers
      updateClassInfo(updated);

      // 2. Call updateGVCNProfile to sync teachers, accounts, and server endpoint
      await updateGVCNProfile({
        classId: classInfo.id,
        className: updated.name,
        fullName: updated.homeroomTeacher,
        phoneNumber: updated.teacherPhone,
        email: updated.teacherEmail,
        room: updated.room,
        slogan: updated.slogan,
      });

      // 3. Push to cloud server immediately
      await syncCloudNow();

      const timeStr = new Date().toLocaleTimeString('vi-VN');
      setSuccessMsg(`Đã lưu và đồng bộ thông tin GVCN ${formData.homeroomTeacher} lên máy chủ lúc ${timeStr}!`);
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 1500);
    } catch {
      setSuccessMsg('Đã lưu dữ liệu nội bộ và xếp hàng đồng bộ máy chủ.');
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 1800);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white flex items-start justify-between relative shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner">
              <UserCheck className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold uppercase tracking-wider mb-1">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>Đồng Bộ & Tự Lưu Thời Gian Thực</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Hồ Sơ Giáo Viên Chủ Nhiệm & Lớp Học
              </h2>
              <p className="text-xs text-blue-100 font-medium">
                Cập nhật thông tin GVCN, số điện thoại, email và đồng bộ tự động đa thiết bị
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Real-time sync status pill */}
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border-b border-emerald-200 px-5 sm:px-6 py-2.5 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-emerald-900 font-medium">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span>
              <strong>Tự động lưu:</strong> Đang hoạt động • Đồng bộ đám mây tức thì
            </span>
          </div>
          <span className="text-slate-500 text-[11px] font-semibold">
            {lastSyncedTime
              ? `Lần đồng bộ gần nhất: ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}`
              : `Lưu gần nhất: ${lastAutoSavedAt || 'Vừa xong'}`}
          </span>
        </div>

        {/* Success Alert */}
        {successMsg && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-3 text-emerald-800 font-bold text-xs flex items-center gap-2 animate-fadeIn shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-4">
            <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <span>Thông tin Giáo Viên Chủ Nhiệm (GVCN)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên Giáo Viên Chủ Nhiệm <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={formData.homeroomTeacher}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacher: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Ví dụ: Thầy Võ Văn Triết"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại GVCN (Zalo / Hotline)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={formData.teacherPhone}
                    onChange={(e) => setFormData({ ...formData, teacherPhone: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="0912 345 678"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email liên hệ GVCN
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={formData.teacherEmail}
                    onChange={(e) => setFormData({ ...formData, teacherEmail: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="gvcn.lop11a2@thpt.edu.vn"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-4">
            <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <span>Thông tin Lớp Học & Cơ sở vật chất</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tên Lớp <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  placeholder="11A2"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Khối Lớp
                </label>
                <select
                  value={formData.grade}
                  onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                >
                  <option value="10">Khối 10</option>
                  <option value="11">Khối 11</option>
                  <option value="12">Khối 12</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phòng học
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.room}
                    onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    placeholder="Phòng 204 - Dãy B"
                  />
                </div>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Năm học
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.academicYear}
                    onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    placeholder="2026 - 2027"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Khẩu hiệu thi đua của Lớp (Slogan)
                </label>
                <div className="relative">
                  <Compass className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formData.slogan}
                    onChange={(e) => setFormData({ ...formData, slogan: e.target.value })}
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                    placeholder="Kỷ luật tạo nên sức mạnh - Đoàn kết là thành công"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 leading-relaxed">
            <p className="font-bold flex items-center gap-1.5 mb-1 text-amber-950">
              <Sparkles className="w-4 h-4 text-amber-600" />
              Cơ chế đồng bộ tự động toàn diện:
            </p>
            <span>
              Khi nhấn Lưu, dữ liệu GVCN sẽ được tự động cập nhật đồng bộ vào danh sách lớp của BGH, danh sách giáo viên của trường, giao diện đăng nhập và sao lưu tức thì lên máy chủ đám mây.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Cloud className="w-4 h-4 text-blue-600" />
              <span>Đồng bộ máy chủ đa nền tảng PC & Điện thoại</span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isSaving || cloudSyncStatus === 'syncing'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Đang lưu & đồng bộ...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Lưu & Đồng Bộ Ngay</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
