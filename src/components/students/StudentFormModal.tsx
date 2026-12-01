import React, { useState, useEffect } from 'react';
import { Student } from '../../types';
import { useApp } from '../../context/AppContext';
import { X, User, Phone, MapPin, Users, HeartHandshake, Save, KeyRound, ShieldCheck } from 'lucide-react';
import { MediaUploader } from '../common/MediaUploader';

interface StudentFormModalProps {
  student?: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (studentData: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>) => void;
  onUpdate?: (student: Student) => void;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  student,
  isOpen,
  onClose,
  onSave,
  onUpdate,
}) => {
  const { accounts, updateAccountPassword, currentUser, classInfo } = useApp();

  const defaultCode = `HS${classInfo.name.toUpperCase()}${String(Math.floor(Math.random() * 80) + 20)}`;
  const [studentCode, setStudentCode] = useState(student?.studentCode || defaultCode);
  const [fullName, setFullName] = useState(student?.fullName || '');
  const [dob, setDob] = useState(student?.dob || '2008-01-01');
  const [gender, setGender] = useState<'Nam' | 'Nữ'>(student?.gender || 'Nam');
  const [group, setGroup] = useState<'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'>(student?.group || 'Tổ 1');
  const [phoneNumber, setPhoneNumber] = useState(student?.phoneNumber || '');
  const [email, setEmail] = useState(student?.email || '');
  const [address, setAddress] = useState(student?.address || 'Quốc Thái, An Phú, An Giang');
  const [fatherName, setFatherName] = useState(student?.fatherName || '');
  const [fatherPhone, setFatherPhone] = useState(student?.fatherPhone || '');
  const [motherName, setMotherName] = useState(student?.motherName || '');
  const [motherPhone, setMotherPhone] = useState(student?.motherPhone || '');
  const [note, setNote] = useState(student?.note || '');
  const [avatar, setAvatar] = useState(student?.avatar || '');
  const [status, setStatus] = useState<'Đang học' | 'Nghỉ học' | 'Chuyển trường'>(student?.status || 'Đang học');
  
  // Find current password from accounts if editing
  const existingAccount = student ? accounts.find((a) => a.studentId === student.id || a.username.toLowerCase() === student.studentCode.toLowerCase()) : null;
  const [password, setPassword] = useState(existingAccount?.password || '');

  useEffect(() => {
    if (student) {
      setAvatar(student.avatar || '');
      const acc = accounts.find((a) => a.studentId === student.id || a.username.toLowerCase() === student.studentCode.toLowerCase());
      if (acc) {
        setPassword(acc.password);
      }
    }
  }, [student, accounts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !studentCode.trim()) {
      alert('Vui lòng nhập đầy đủ Mã học sinh và Họ và tên!');
      return;
    }

    const payload = {
      studentCode: studentCode.trim().toUpperCase(),
      fullName: fullName.trim(),
      dob,
      gender,
      classId: student?.classId || classInfo.id,
      group,
      phoneNumber: phoneNumber.trim(),
      email: email.trim() || `${studentCode.toLowerCase()}@quocthai.edu.vn`,
      address: address.trim(),
      fatherName: fatherName.trim(),
      fatherPhone: fatherPhone.trim(),
      motherName: motherName.trim(),
      motherPhone: motherPhone.trim(),
      note: note.trim(),
      status,
      avatar: avatar.trim() || student?.avatar || (gender === 'Nam' 
        ? 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80'
        : 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80'),
    };

    if (student && onUpdate) {
      onUpdate({
        ...student,
        ...payload,
      });
      // If password changed, update password
      if (password && password !== existingAccount?.password) {
        updateAccountPassword(student.id, password, currentUser?.fullName || classInfo.homeroomTeacher || 'GVCN');
      }
    } else {
      onSave(payload);
      if (password && password.trim()) {
        setTimeout(() => {
          updateAccountPassword(payload.studentCode, password.trim(), currentUser?.fullName || classInfo.homeroomTeacher || 'GVCN');
        }, 100);
      }
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl animate-fade-in text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {student ? 'Cập Nhật Hồ Sơ Học Sinh' : 'Thêm Mới Học Sinh Vào Lớp 11A2'}
              </h3>
              <p className="text-xs text-slate-500">Điền thông tin học sinh và liên lạc phụ huynh</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs">
          {/* Section 1: Basic Info */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>1. Thông tin cơ bản</span>
            </h4>

            {/* Ảnh đại diện / Chân dung học sinh */}
            <MediaUploader
              value={avatar}
              onChange={(url) => setAvatar(url || '')}
              category="avatar"
              label="Ảnh thẻ / Chân dung học sinh"
              helperText="Chụp ảnh trực tiếp hoặc tải ảnh chân dung học sinh để hiển thị đồng bộ trên mọi thiết bị."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">MÃ HỌC SINH *</label>
                <input
                  type="text"
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 font-mono text-xs font-bold outline-none"
                  placeholder="HS11A201..."
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">HỌ VÀ TÊN *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs font-bold outline-none"
                  placeholder="Nguyễn Văn A..."
                  required
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">NGÀY SINH</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">GIỚI TÍNH</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'Nam' | 'Nữ')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs font-bold outline-none"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">PHÂN TỔ</label>
                  <select
                    value={group}
                    onChange={(e) => setGroup(e.target.value as 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs font-bold outline-none"
                  >
                    <option value="Tổ 1">Tổ 1</option>
                    <option value="Tổ 2">Tổ 2</option>
                    <option value="Tổ 3">Tổ 3</option>
                    <option value="Tổ 4">Tổ 4</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">SĐT HỌC SINH</label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="0901..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">EMAIL HỌC SINH</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="student@quocthai.edu.vn..."
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-bold mb-1">ĐỊA CHỈ THƯỜNG TRÚ</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="Ấp Đồng Ky, Xã Quốc Thái, Huyện An Phú..."
                />
              </div>
            </div>
          </div>

          {/* Section 2: Parent Info */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5" />
              <span>2. Thông tin phụ huynh (Cha / Mẹ)</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">HỌ TÊN CHA</label>
                <input
                  type="text"
                  value={fatherName}
                  onChange={(e) => setFatherName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="Họ tên cha..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">SĐT LIÊN HỆ CHA</label>
                <input
                  type="tel"
                  value={fatherPhone}
                  onChange={(e) => setFatherPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="0913..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">HỌ TÊN MẸ</label>
                <input
                  type="text"
                  value={motherName}
                  onChange={(e) => setMotherName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="Họ tên mẹ..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">SĐT LIÊN HỆ MẸ</label>
                <input
                  type="tel"
                  value={motherPhone}
                  onChange={(e) => setMotherPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="0913..."
                />
              </div>
            </div>
          </div>

          {/* Section 3: Status and Note */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>3. Trạng thái & Ghi chú chủ nhiệm</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">TRẠNG THÁI</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'Đang học' | 'Nghỉ học' | 'Chuyển trường')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs font-bold outline-none"
                >
                  <option value="Đang học">Đang học</option>
                  <option value="Nghỉ học">Nghỉ học</option>
                  <option value="Chuyển trường">Chuyển trường</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-700 font-bold mb-1">GHI CHÚ ĐẶC ĐIỂM HỌC SINH</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 text-xs outline-none"
                  placeholder="Cán sự lớp, tính cách, hoàn cảnh gia đình..."
                />
              </div>
            </div>
          </div>

          {/* Section 4: Login Account & Password Assignment */}
          <div className="space-y-3 pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>4. Cấp Mật Khẩu Đăng Nhập (GVCN Cấp Quyền)</span>
              </h4>
              <span className="text-[10px] text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
                Tài khoản: {studentCode.toLowerCase() || 'hs11a2...'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-indigo-50/50 rounded-2xl border border-indigo-100">
              <div>
                <label className="block text-slate-700 font-bold mb-1 text-xs">MẬT KHẨU ĐĂNG NHẬP CỦA HỌC SINH</label>
                <div className="relative">
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 focus:border-indigo-500 text-indigo-900 text-xs font-mono font-bold outline-none"
                    placeholder="Nhập mật khẩu mới..."
                  />
                </div>
                <p className="text-[10px] text-slate-600 mt-1">Để trống để tự tạo mã mật khẩu theo mã học sinh</p>
              </div>

              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPassword(studentCode ? studentCode.toLowerCase() : String(Math.floor(100000 + Math.random() * 900000)))}
                    className="px-3 py-1.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Tạo theo Mã HS
                  </button>
                  <button
                    type="button"
                    onClick={() => setPassword(String(Math.floor(100000 + Math.random() * 900000)))}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Tạo ngẫu nhiên
                  </button>
                </div>
                <p className="text-[10px] text-slate-600 mt-1.5">
                  Học sinh & phụ huynh sẽ dùng mã học sinh và mật khẩu này để đăng nhập vào cổng thông tin.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition-all active:scale-95 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{student ? 'Cập Nhật Học Sinh' : 'Lưu Học Sinh'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
