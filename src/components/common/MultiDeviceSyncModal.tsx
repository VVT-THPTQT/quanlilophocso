import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { MediaService } from '../../services/mediaService';
import { FIRESTORE_QUOTA_CONSOLE_URL, formatFriendlyFirestoreError } from '../../firebase';
import {
  X,
  Cloud,
  CheckCircle2,
  RefreshCw,
  Smartphone,
  Laptop,
  Tablet,
  Image as ImageIcon,
  ShieldCheck,
  Users,
  Check,
  Server,
  Zap,
  ArrowRight,
  FolderOpen,
  Award,
  AlertTriangle,
  Database,
  LogIn,
  LogOut,
} from 'lucide-react';

interface MultiDeviceSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CloudHealthInfo {
  platform: 'vercel' | 'node';
  storage: string;
  persistent: boolean;
  cloudError: string | null;
}

export const MultiDeviceSyncModal: React.FC<MultiDeviceSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    school,
    classInfo,
    allClasses,
    teachers,
    cloudSyncStatus,
    syncCloudNow,
    firebaseSyncStatus,
    connectFirebaseCloud,
    disconnectFirebaseCloud,
    lastSyncedTime,
    currentUser,
  } = useApp();

  const [isSyncing, setIsSyncing] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const [cloudHealth, setCloudHealth] = useState<CloudHealthInfo | null>(null);
  const [mediaStats, setMediaStats] = useState<{
    isReady: boolean;
    totalFiles: number;
    totalSizeKB: number;
    statusText: string;
  }>({
    isReady: true,
    totalFiles: 0,
    totalSizeKB: 0,
    statusText: 'Đồng bộ đa phương tiện sẵn sàng trên mọi thiết bị',
  });

  const fetchCloudHealth = async () => {
    try {
      const res = await fetch(`/api/health?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setCloudHealth({
          platform: data.platform === 'vercel' ? 'vercel' : 'node',
          storage: data.storage || 'disk',
          persistent: data.persistent !== false,
          cloudError: data.cloudError || null,
        });
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchCloudHealth();
      MediaService.checkStatus().then((stats) => {
        setMediaStats(stats);
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isFirebaseLive = Boolean(firebaseSyncStatus?.connected && firebaseSyncStatus?.isAuthorized);
  const isVercelPersistent = Boolean(
    cloudHealth?.persistent &&
      (cloudHealth.storage === 'redis' ||
        cloudHealth.storage === 'vercel-blob' ||
        cloudHealth.storage === 'firebase-rtdb')
  );
  const isVercelEphemeral = !isFirebaseLive && cloudHealth?.platform === 'vercel' && !cloudHealth.persistent;
  const storageLabelMap: Record<string, string> = {
    'firebase-firestore': 'Firebase Cloud Firestore (Đã nén Gzip tiết kiệm 15-30x hạn mức)',
    redis: 'Upstash Redis / Vercel KV (Đồng bộ mọi thiết bị trên Vercel)',
    'vercel-blob': 'Vercel Blob Storage (Đồng bộ mọi thiết bị trên Vercel)',
    'firebase-rtdb': 'Firebase Realtime DB (Lưu vĩnh viễn)',
    disk: 'Máy chủ Node.js (Lưu vĩnh viễn)',
    'vercel-tmp': 'Bộ nhớ tạm /tmp trên Vercel (Cần gắn Upstash Redis / Vercel Blob hoặc Firebase)',
  };

  const handleConnectGoogle = async () => {
    setIsGoogleLoading(true);
    setSyncFeedback(null);
    try {
      const res = await connectFirebaseCloud();
      setSyncFeedback({
        type: res.success ? 'success' : 'warning',
        text: res.message,
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    setIsGoogleLoading(true);
    try {
      await disconnectFirebaseCloud();
      setSyncFeedback({
        type: 'warning',
        text: 'Đã ngắt kết nối đồng bộ Firebase trên thiết bị này.',
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleForceSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncCloudNow();
      await fetchCloudHealth();
      const stats = await MediaService.checkStatus();
      setMediaStats(stats);
      const timeStr = new Date().toLocaleTimeString('vi-VN');
      if (res.success) {
        setSyncFeedback({
          type: 'success',
          text: `Đồng bộ dữ liệu đa thiết bị & đa phương tiện thành công lúc ${timeStr}!`,
        });
      } else {
        setSyncFeedback({
          type: 'warning',
          text: res.message || 'Cần kết nối Kho lưu trữ đám mây (Upstash Redis / Vercel Blob) trên Vercel.',
        });
      }
      setTimeout(() => setSyncFeedback(null), 6000);
    } catch {
      setSyncFeedback({
        type: 'warning',
        text: 'Đã lưu tạm trên thiết bị. Vui lòng kiểm tra kết nối máy chủ.',
      });
      setTimeout(() => setSyncFeedback(null), 5000);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[92vh] bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-linear-to-r from-blue-700 via-indigo-700 to-blue-800 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/15 text-white backdrop-blur-xs border border-white/20">
              <Cloud className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base text-white">
                  Trung Tâm Đồng Bộ Đa Thiết Bị & Đa Phương Tiện
                </h3>
                {isVercelEphemeral ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black text-[10px]">
                    CẦN KẾT NỐI KHO LƯU TRỮ
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 font-black text-[10px]">
                    LIVE
                  </span>
                )}
              </div>
              <p className="text-xs text-blue-100">
                {school.name} • Sở GD&ĐT An Giang
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Feedback Notice */}
          {syncFeedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2.5 animate-in fade-in duration-200 border ${
                syncFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              {syncFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>{syncFeedback.text}</span>
            </div>
          )}

          {/* Primary Vercel Server Cloud Sync Card (Works for ALL devices & ALL roles without Google login) */}
          <div
            className={`p-4 rounded-2xl border-2 space-y-2.5 ${
              isVercelPersistent
                ? 'bg-emerald-50/90 border-emerald-300'
                : 'bg-indigo-50/70 border-indigo-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Server className={`w-4 h-4 shrink-0 ${isVercelPersistent ? 'text-emerald-700' : 'text-indigo-700'}`} />
                <h4 className="font-black text-xs sm:text-sm text-slate-900">
                  Đồng Bộ Mọi Thiết Bị Trên Vercel (Không Giới Hạn Ngày • Mọi Tài Khoản)
                </h4>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  isVercelPersistent
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 text-white'
                }`}
              >
                {isVercelPersistent ? '✓ ĐANG HOẠT ĐỘNG' : 'KHUYÊN DÙNG CHO VERCEL'}
              </span>
            </div>

            {isVercelPersistent ? (
              <p className="text-xs text-emerald-950 leading-relaxed">
                Hệ thống đang kết nối <strong>{storageLabelMap[cloudHealth?.storage || 'redis']}</strong>. Mọi dữ liệu (điểm số, vi phạm, điểm danh, sổ điểm...) tự động đồng bộ tức thời giữa Điện thoại, Laptop, Máy tính bảng cho tất cả GVCN, Cán bộ lớp, Học sinh & Phụ huynh — không phụ thuộc hạn mức ngày của Firebase!
              </p>
            ) : (
              <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
                <p>
                  Để đồng bộ <strong>trên mọi thiết bị & mọi tài khoản</strong> trên Vercel mà <strong>không bao giờ bị hết hạn mức đọc/ghi ngày</strong> của Firebase (và không cần đăng nhập Google trên từng máy):
                </p>
                <ol className="list-decimal list-inside space-y-1 bg-white/90 rounded-xl p-3 border border-indigo-200/80 text-[11px] text-slate-800">
                  <li>
                    Mở <strong>Vercel Dashboard</strong> → chọn dự án của Thầy → vào tab <strong>Storage</strong>.
                  </li>
                  <li>
                    Bấm <strong>Create Database</strong> → chọn <strong>Upstash Redis</strong> (miễn phí 500.000 lượt/tháng) hoặc <strong>Vercel Blob</strong> → bấm <strong>Connect to Project</strong> (Vercel tự gắn biến môi trường).
                  </li>
                  <li>
                    Vào tab <strong>Deployments</strong> → bấm <strong>Redeploy</strong> 1 lần. Từ đó mọi thiết bị trên Vercel tự động đồng bộ 24/7!
                  </li>
                </ol>
              </div>
            )}
          </div>

          {/* Secondary / Built-in Firebase Cloud Firestore Multi-Device Sync Card (Gzip Compressed) */}
          <div
            className={`p-4 rounded-2xl border-2 space-y-3 ${
              isFirebaseLive && !firebaseSyncStatus?.quotaExceeded
                ? 'bg-emerald-50/70 border-emerald-300'
                : 'bg-blue-50/60 border-blue-200'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Database
                    className={`w-4 h-4 shrink-0 ${
                      isFirebaseLive && !firebaseSyncStatus?.quotaExceeded ? 'text-emerald-700' : 'text-[#0B5ED7]'
                    }`}
                  />
                  <h4 className="font-black text-xs sm:text-sm text-slate-900">
                    Đồng Bộ Qua Google Cloud (Firebase Firestore — Đã Nén Gzip 15–30x)
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isFirebaseLive && !firebaseSyncStatus?.quotaExceeded
                        ? 'bg-emerald-600 text-white'
                        : firebaseSyncStatus?.quotaExceeded
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0B5ED7] text-white'
                    }`}
                  >
                    {isFirebaseLive && !firebaseSyncStatus?.quotaExceeded
                      ? 'ĐANG HOẠT ĐỘNG'
                      : firebaseSyncStatus?.quotaExceeded
                      ? 'TẠM HẾT HẠN MỨC NGÀY'
                      : 'TÙY CHỌN'}
                  </span>
                </div>
                {isFirebaseLive ? (
                  <p className="text-xs text-slate-800 leading-relaxed">
                    Đã kết nối tài khoản Google <strong>{firebaseSyncStatus.userEmail}</strong> ({firebaseSyncStatus.shardCount} gói nén). Dữ liệu đã được nén Gzip siêu nhẹ để tiết kiệm tối đa lượt đọc/ghi miễn phí trong ngày.
                  </p>
                ) : (
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Đăng nhập bằng tài khoản Google GVCN (<strong>votrietqt@gmail.com</strong>) trên các thiết bị để đồng bộ dữ liệu nén Gzip trực tiếp qua Firebase Cloud Firestore.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isFirebaseLive ? (
                  <button
                    type="button"
                    onClick={handleDisconnectGoogle}
                    disabled={isGoogleLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-700 hover:text-rose-700 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Ngắt kết nối</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={isGoogleLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B5ED7] hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>
                      {isGoogleLoading ? 'Đang kết nối...' : 'Đăng nhập Google'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {firebaseSyncStatus?.error && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-medium space-y-1.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{formatFriendlyFirestoreError(firebaseSyncStatus.error)}</span>
                </div>
                {firebaseSyncStatus?.quotaExceeded && (
                  <div className="pl-6 text-[11px] text-amber-900 space-y-1">
                    <p>
                      Hạn mức miễn phí của Firebase tự động đặt lại lúc <strong>00:00 giờ Thái Bình Dương (khoảng 14:00–15:00 giờ Việt Nam)</strong>. Phiên bản mới đã nén dữ liệu nhỏ hơn 15–30 lần để không còn cạn hạn mức sau khi đặt lại.
                    </p>
                    <a
                      href={FIRESTORE_QUOTA_CONSOLE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#0B5ED7] hover:underline"
                    >
                      <span>Mở Firebase Console kiểm tra / nâng cấp hạn mức Firestore</span>
                      <ArrowRight className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cloud Backend Status Strip */}
          {(isVercelPersistent || isFirebaseLive || cloudHealth) && (
            <div
              className={`px-4 py-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                isVercelPersistent || (isFirebaseLive && !firebaseSyncStatus?.quotaExceeded) || cloudHealth?.persistent
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                <Database className="w-4 h-4 shrink-0" />
                <span>
                  Kho lưu trữ chính:{' '}
                  {isVercelPersistent
                    ? storageLabelMap[cloudHealth?.storage || 'redis']
                    : isFirebaseLive
                    ? storageLabelMap['firebase-firestore']
                    : storageLabelMap[cloudHealth?.storage || 'disk'] || cloudHealth?.storage}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full font-extrabold text-[10px] ${
                  isVercelPersistent || (isFirebaseLive && !firebaseSyncStatus?.quotaExceeded) || cloudHealth?.persistent
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-200 text-amber-950'
                }`}
              >
                {isVercelPersistent || (isFirebaseLive && !firebaseSyncStatus?.quotaExceeded) || cloudHealth?.persistent
                  ? '✓ Đồng bộ đa thiết bị BẬT'
                  : isVercelEphemeral
                  ? '⚠ Chưa gắn Storage trên Vercel'
                  : '⚠ Tạm nghỉ hạn mức ngày'}
              </span>
            </div>
          )}

          {/* 3 Main Pillars Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Pillar 1: Multi-device sync */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Đa Thiết Bị
                </span>
                <span
                  className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                    isVercelEphemeral ? 'bg-amber-500' : 'bg-emerald-500'
                  }`}
                ></span>
              </div>
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                <Smartphone className="w-4 h-4 text-blue-600" />
                <Tablet className="w-4 h-4 text-indigo-600" />
                <Laptop className="w-4 h-4 text-slate-700" />
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Đồng bộ tức thời thời gian thực (SSE & Polling 2.5s) trên Điện thoại, Máy tính bảng, Laptop và PC.
              </p>
            </div>

            {/* Pillar 2: Multimedia sync */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Đa Phương Tiện
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                  Sẵn Sàng
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-blue-900 font-black text-sm">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <span>Ảnh Minh Chứng & Giấy Khen</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Hỗ trợ chụp từ camera hoặc tải ảnh từ máy tính, tự động nén và đồng bộ lưu trữ an toàn trên đám mây.
              </p>
            </div>

            {/* Pillar 3: Authorized Teachers sync */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  GVCN Phân Quyền
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  {teachers.length} Thầy Cô
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-900 font-black text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Toàn Trường THPT</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Tất cả GVCN các khối 10, 11, 12 đều được đồng bộ điểm số, nề nếp, cán bộ lớp và hồ sơ theo thời gian thực.
              </p>
            </div>
          </div>

          {/* Multimedia Sync Health Details */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-blue-950 flex items-center gap-1.5">
                <FolderOpen className="w-4 h-4 text-blue-700" />
                <span>Tình Trạng Kho Lưu Trữ Đa Phương Tiện (/uploads/)</span>
              </h4>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-300">
                ✓ Hoạt động bình thường
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
              <div className="p-2.5 rounded-xl bg-white border border-blue-200/60">
                <span className="text-slate-500 block">Số tệp minh chứng:</span>
                <strong className="text-slate-900 text-xs">{mediaStats.totalFiles} tệp đã đồng bộ</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-blue-200/60">
                <span className="text-slate-500 block">Dung lượng kho:</span>
                <strong className="text-slate-900 text-xs">{mediaStats.totalSizeKB} KB</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-blue-200/60 col-span-2 sm:col-span-1">
                <span className="text-slate-500 block">Chế độ hiển thị:</span>
                <strong className="text-blue-700 text-xs">Xem phóng to & Xoay ảnh</strong>
              </div>
            </div>
          </div>

          {/* List of Authorized Homeroom Teachers synchronized */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Danh Sách GVCN Được Phân Quyền & Đồng Bộ ({teachers.length} Lớp)</span>
              </h4>
              <span className="text-[11px] text-slate-500">
                Năm học {classInfo.academicYear}
              </span>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 divide-y divide-slate-100 bg-white">
              {teachers.map((t) => {
                const isTriet = t.fullName.includes('Võ Văn Triết') || t.classId === 'cls-11a2';
                const cls = (allClasses || []).find((c) => c.id === t.classId || c.name === t.className);

                return (
                  <div
                    key={t.id}
                    className={`p-3 flex items-center justify-between gap-3 text-xs transition-colors ${
                      isTriet ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                          isTriet
                            ? 'bg-amber-500 text-slate-950 font-black ring-2 ring-amber-300'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {t.className || (cls?.name) || 'Lớp'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <strong className="text-slate-900 truncate">{t.fullName}</strong>
                          {isTriet && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 font-extrabold text-[9px]">
                              GVCN 11A2
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span>Môn: {t.subject}</span>
                          <span>•</span>
                          <span>SĐT: {t.phoneNumber}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="hidden sm:inline">Đã phân quyền &</span> Đồng bộ
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>
              {lastSyncedTime
                ? `Cập nhật lúc: ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}`
                : 'Đã kết nối máy chủ đám mây'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleForceSync}
              disabled={isSyncing || cloudSyncStatus === 'syncing'}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isSyncing || cloudSyncStatus === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay tức thì'}</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
