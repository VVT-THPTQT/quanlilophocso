import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  UserCheck,
  Phone,
  Mail,
  BookOpen,
  KeyRound,
  ShieldCheck,
  Save,
  X,
  Eye,
  EyeOff,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Sparkles,
  School,
  Building,
  GraduationCap,
  MessageSquare,
} from 'lucide-react';

interface TeacherProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COMMON_SUBJECTS = [
  'Toán học',
  'Tin học',
  'Ngữ văn',
  'Tiếng Anh',
  'Vật lý',
  'Hóa học',
  'Sinh học',
  'Lịch sử',
  'Địa lý',
  'GDCD',
  'Công nghệ',
  'Giáo dục thể chất',
  'Giáo dục Quốc phòng',
];

export const TeacherProfileModal: React.FC<TeacherProfileModalProps> = ({ isOpen, onClose }) => {
  const {
    classInfo,
    teachers,
    accounts,
    currentUser,
    updateGVCNProfile,
    syncCloudNow,
    school,
  } = useApp();

  // Find current teacher information from teachers list or classInfo
  const currentTeacher = useMemo(() => {
    const byClass = teachers.find(
      (t) => t.classId === classInfo.id || t.assignedClassId === classInfo.id || t.className === classInfo.name
    );
    if (byClass) return byClass;

    const byName = teachers.find(
      (t) => t.fullName && t.fullName.toLowerCase().trim() === (classInfo.homeroomTeacher || '').toLowerCase().trim()
    );
    if (byName) return byName;

    return null;
  }, [teachers, classInfo]);

  // Find GVCN account
  const gvcnAccount = useMemo(() => {
    return accounts.find(
      (a) =>
        (a.classId === classInfo.id && a.role === 'GVCN') ||
        (a.className === classInfo.name && a.role === 'GVCN') ||
        (a.role === 'GVCN' && a.fullName === (currentTeacher?.fullName || classInfo.homeroomTeacher))
    );
  }, [accounts, classInfo, currentTeacher]);

  // Form states
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Toán học');
  const [gender, setGender] = useState<'Nam' | 'Nữ'>('Nam');
  const [room, setRoom] = useState('');
  const [slogan, setSlogan] = useState('');
  const [notes, setNotes] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // UI status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const prevIsOpenRef = useRef(false);

  // Populate form ONLY upon opening the modal (prevents background auto-save or polling from wiping out edited values)
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setFullName(currentTeacher?.fullName || classInfo.homeroomTeacher || currentUser?.fullName || 'Võ Văn Triết');
      setPhoneNumber(currentTeacher?.phoneNumber || classInfo.teacherPhone || currentUser?.phoneNumber || '');
      setEmail(currentTeacher?.email || classInfo.teacherEmail || currentUser?.email || '');
      setSubject(currentTeacher?.subject || 'Toán học');
      setGender(currentTeacher?.gender || 'Nam');
      setRoom(classInfo.room || 'Phòng 204 (Dãy A)');
      setSlogan(classInfo.slogan || 'Kỷ luật - Tự giác - Đoàn kết - Thi đua xuất sắc');
      setNotes(currentTeacher?.notes || '');
      setPassword(gvcnAccount?.password || currentTeacher?.password || 'gvcn123');
      setStatusMessage(null);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, currentTeacher, classInfo, currentUser, gvcnAccount]);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setStatusMessage({ type: 'error', text: 'Vui lòng nhập họ và tên Giáo viên chủ nhiệm!' });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await updateGVCNProfile({
        teacherId: currentTeacher?.id,
        classId: classInfo.id,
        className: classInfo.name,
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        subject: subject.trim(),
        gender,
        room: room.trim(),
        slogan: slogan.trim(),
        notes: notes.trim(),
        password: password.trim(),
      });

      if (res.success) {
        // Push state to cloud immediately to ensure all devices and sessions sync
        try {
          await syncCloudNow();
        } catch {
          // background sync is fine
        }

        setStatusMessage({
          type: 'success',
          text: `Đã cập nhật thông tin Thầy/Cô ${fullName.trim()} và lưu thành công lên máy chủ!`,
        });
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setStatusMessage({
          type: 'error',
          text: res.message || 'Lỗi khi lưu thông tin lên máy chủ. Vui lòng thử lại!',
        });
      }
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Có lỗi xảy ra trong quá trình lưu dữ liệu: ' + (err?.message || 'Lỗi kết nối'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden my-6">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
                <GraduationCap className="w-6 h-6 text-amber-300" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 uppercase tracking-wide">
                    HỒ SƠ GVCN
                  </span>
                  <span className="text-xs text-blue-200 font-medium">
                    Lớp {classInfo.name} • {school.name || 'THPT Quốc Thái'}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black tracking-tight text-white">
                  Thay Đổi Thông Tin Giáo Viên Chủ Nhiệm
                </h3>
                <p className="text-xs text-blue-100 font-medium">
                  Thông tin sẽ được lưu trực tiếp vào cơ sở dữ liệu máy chủ và đồng bộ tức thì cho học sinh và phụ huynh.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cloud Sync Status Indicator */}
          <div className="mt-4 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[11px] text-blue-100">
            <div className="flex items-center gap-1.5 font-medium">
              <Cloud className="w-4 h-4 text-emerald-300 animate-pulse" />
              <span>Chế độ: <strong>Lưu & Đồng bộ máy chủ thời gian thực</strong></span>
            </div>
            <div className="font-mono text-amber-300 font-bold">
              Mã lớp: {classInfo.classCode || '1211A2'}
            </div>
          </div>
        </div>

        {/* Feedback message */}
        {statusMessage && (
          <div
            className={`p-3.5 mx-6 mt-4 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold animate-fade-in ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Họ và tên GVCN */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Họ và tên Giáo viên chủ nhiệm <span className="text-rose-600">*</span></span>
                <span className="text-[11px] text-blue-600 font-normal">Hiển thị trong sổ thi đua & báo cáo</span>
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ví dụ: Thầy Võ Văn Triết"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-bold outline-none transition-all"
                />
              </div>
            </div>

            {/* Giới tính */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Danh xưng / Giới tính</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGender('Nam')}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    gender === 'Nam'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  👨‍🏫 Thầy giáo (Nam)
                </button>
                <button
                  type="button"
                  onClick={() => setGender('Nữ')}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    gender === 'Nữ'
                      ? 'bg-pink-600 text-white border-pink-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  👩‍🏫 Cô giáo (Nữ)
                </button>
              </div>
            </div>

            {/* Môn giảng dạy */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Môn giảng dạy chính</label>
              <div className="relative">
                <BookOpen className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-bold outline-none transition-all appearance-none cursor-pointer"
                >
                  {COMMON_SUBJECTS.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="Khác">Môn học khác...</option>
                </select>
              </div>
            </div>

            {/* Số điện thoại / Zalo */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Số điện thoại / Zalo GVCN</span>
                <span className="text-[10px] text-slate-400">Liên hệ phụ huynh</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Ví dụ: 0912 345 678"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Địa chỉ Email liên hệ</span>
                <span className="text-[10px] text-slate-400">Nhận báo cáo</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ví dụ: votrietqt@gmail.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>
            </div>

            {/* Phòng học cố định */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Phòng học cố định</label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Ví dụ: P.204 (Dãy A)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>
            </div>

            {/* Mật khẩu đăng nhập tài khoản GVCN */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Mật khẩu đăng nhập GVCN</span>
                <span className="text-[10px] text-amber-700 font-bold">Lưu lên máy chủ</span>
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu GVCN..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-mono font-bold outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Khẩu hiệu / Phương châm lớp */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Phương châm & Thông điệp của GVCN tới Lớp {classInfo.name}</span>
                <span className="text-[10px] text-slate-400">Hiển thị ở trang chủ học sinh</span>
              </label>
              <div className="relative">
                <Sparkles className="w-4 h-4 text-amber-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={slogan}
                  onChange={(e) => setSlogan(e.target.value)}
                  placeholder="Ví dụ: Đoàn kết - Kỷ luật - Tự giác - Học tập tốt"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>
            </div>

            {/* Ghi chú cá nhân */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-800">Ghi chú cá nhân của GVCN</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú về phân công, nhắc nhở hoặc thông tin liên lạc bổ sung..."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all resize-none"
              ></textarea>
            </div>
          </div>

          {/* Account information helper box */}
          <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>Tài khoản đăng nhập hệ thống:</span>
              </div>
              <div className="text-slate-600 text-[11px]">
                Tên đăng nhập: <strong className="text-slate-900 font-mono">{gvcnAccount?.username || `gvcn_${classInfo.name.toLowerCase()}`}</strong> | Mật khẩu: <strong className="text-slate-900 font-mono">{password || 'gvcn123'}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(`${gvcnAccount?.username || `gvcn_${classInfo.name.toLowerCase()}`}|${password}`, 'account')}
              className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-blue-200 hover:bg-blue-100 text-blue-700 font-bold text-[11px] transition-all cursor-pointer"
            >
              {copiedKey === 'account' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'account' ? 'Đã chép tài khoản' : 'Chép tài khoản'}</span>
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Đang lưu lên máy chủ...' : 'Lưu Thay Đổi Lên Máy Chủ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
