import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  User,
  Phone,
  Mail,
  Sparkles,
  Cloud,
} from 'lucide-react';

interface AdminPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminPasswordModal: React.FC<AdminPasswordModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    accounts,
    updateAdminPassword,
    syncCloudNow,
    cloudSyncStatus,
  } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);

  // Find admin account
  const adminAcc = accounts.find((a) => a.role === 'ADMIN' || a.username === 'admin');

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword(adminAcc?.password || 'admin123');
      setNewPassword('');
      setConfirmPassword('');
      setAdminFullName(adminAcc?.fullName || currentUser?.fullName || 'Quản trị viên Hệ thống');
      setAdminPhone(adminAcc?.phoneNumber || currentUser?.phoneNumber || '0919566710');
      setAdminEmail(adminAcc?.email || currentUser?.email || 'votrietqt@gmail.com');
      setErrorMsg('');
      setSuccessMsg('');
      setCopiedPass(false);
    }
  }, [isOpen, adminAcc, currentUser]);

  if (!isOpen) return null;

  const handleCopyNewPassword = () => {
    if (!newPassword) return;
    navigator.clipboard.writeText(newPassword);
    setCopiedPass(true);
    setTimeout(() => setCopiedPass(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!newPassword.trim()) {
      setErrorMsg('Vui lòng nhập mật khẩu mới cho tài khoản Admin!');
      return;
    }

    if (newPassword.trim().length < 6) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 6 ký tự để bảo mật an toàn!');
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      setErrorMsg('Xác nhận mật khẩu mới không khớp, vui lòng nhập lại chính xác!');
      return;
    }

    setIsLoading(true);
    try {
      const res = await updateAdminPassword(newPassword.trim(), {
        fullName: adminFullName.trim() || 'Quản trị viên Hệ thống',
        phoneNumber: adminPhone.trim(),
        email: adminEmail.trim(),
      });

      if (res.success) {
        setSuccessMsg(res.message || 'Đã cập nhật mật khẩu Admin thành công!');
        setTimeout(() => {
          onClose();
        }, 2000);
      } else {
        setErrorMsg(res.message || 'Không thể đổi mật khẩu, vui lòng thử lại!');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi xử lý đổi mật khẩu');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight flex items-center gap-2">
                Đổi Mật Khẩu Admin
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-200 font-mono text-[10px] border border-indigo-400/30">
                  ROOT
                </span>
              </h3>
              <p className="text-xs text-slate-300">
                Quản trị viên toàn quyền hệ thống THPT Quốc Thái (An Giang)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-semibold">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="font-bold">{successMsg}</span>
            </div>
          )}

          {/* Account Username & Role Card */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-700">Tài khoản quản trị:</span>
              </div>
              <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                {adminAcc?.username || 'admin'}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Mật khẩu hiện tại:</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-slate-800">
                  {showCurrentPass ? currentPassword : '••••••••'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCurrentPass(!showCurrentPass)}
                  className="text-slate-400 hover:text-slate-700 p-0.5"
                  title={showCurrentPass ? 'Ẩn' : 'Hiện'}
                >
                  {showCurrentPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Admin Full Name & Contact info */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Họ và tên Quản trị viên
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="Quản trị viên Hệ thống"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 text-xs font-semibold outline-none transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    placeholder="0919566710"
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 text-xs font-medium outline-none transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Email liên hệ
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="votrietqt@gmail.com"
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 text-xs font-medium outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-3">
            {/* New Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-indigo-600" />
                  Mật khẩu mới <span className="text-rose-500">*</span>
                </label>
                {newPassword && (
                  <button
                    type="button"
                    onClick={handleCopyNewPassword}
                    className="text-[11px] text-indigo-600 hover:text-indigo-700 font-bold flex items-center gap-1"
                  >
                    {copiedPass ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedPass ? 'Đã sao chép' : 'Sao chép'}</span>
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập tối thiểu 6 ký tự..."
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-300 focus:border-indigo-600 font-mono text-xs font-bold outline-none shadow-xs"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới..."
                  className={`w-full pl-3 pr-10 py-2.5 rounded-xl border font-mono text-xs font-bold outline-none shadow-xs ${
                    confirmPassword && newPassword !== confirmPassword
                      ? 'border-rose-400 bg-rose-50/50'
                      : 'border-slate-300 focus:border-indigo-600'
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-[11px] text-rose-600 font-semibold mt-1">
                  Mật khẩu xác nhận chưa trùng khớp
                </p>
              )}
            </div>
          </div>

          {/* Cloud persistence notice */}
          <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 text-[11px] text-indigo-900 flex items-start gap-2">
            <Cloud className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <span>
              Mật khẩu mới sẽ được lưu trực tiếp vào máy chủ đám mây, có hiệu lực ngay lập tức cho các lần đăng nhập tiếp theo trên mọi thiết bị.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs transition-colors"
            >
              Hủy Bỏ
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Lưu Mật Khẩu Admin</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
