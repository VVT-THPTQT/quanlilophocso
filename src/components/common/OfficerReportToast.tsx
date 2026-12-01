import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldCheck,
  AlertTriangle,
  Star,
  X,
  ArrowRight,
  Clock,
  CheckCircle2,
  BellRing,
} from 'lucide-react';

interface ToastItem {
  id: string;
  kind: 'violation' | 'achievement' | 'batch';
  title: string;
  studentSummary: string;
  content: string;
  pointsLabel?: string;
  reporterLabel: string;
  createdAtLabel: string;
  count: number;
  isConfirmation?: boolean;
}

const isPendingStatus = (status?: string): boolean => {
  if (!status) return false;
  const normalized = status.toLowerCase().trim();
  return (
    normalized === 'chờ gvcn duyệt' ||
    normalized === 'chờ xử lý' ||
    normalized === 'chờ duyệt' ||
    normalized.includes('chờ')
  );
};

// Gentle, non-intrusive pedagogical chime via Web Audio API (fails silently if blocked)
const playSubtleChime = () => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number, peakGain: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(784, now, 0.18, 0.045); // G5
    playTone(1046.5, now + 0.11, 0.24, 0.04); // C6

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore autoplay or unsupported Web Audio restrictions
  }
};

export const OfficerReportToast: React.FC = () => {
  const {
    currentUser,
    activeRole,
    classInfo,
    violations,
    achievements,
    setActiveTab,
    isCurrentUserOfficer,
  } = useApp();

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const isBootstrappedRef = useRef<boolean>(false);
  const lastClassIdRef = useRef<string>(classInfo?.id || '');
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, delayMs = 8500) => {
      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, delayMs);
      timersRef.current.set(id, timer);
    },
    []
  );

  // Clean up all timers on unmount
  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current.clear();
    };
  }, []);

  // Re-seed seen IDs cleanly when switching classes or logging in/out so old records never spam
  useEffect(() => {
    if (!currentUser) {
      seenIdsRef.current.clear();
      isBootstrappedRef.current = false;
      setToasts([]);
      return;
    }

    if (lastClassIdRef.current !== (classInfo?.id || '')) {
      lastClassIdRef.current = classInfo?.id || '';
      const nextSeen = new Set<string>();
      violations.forEach((v) => nextSeen.add(`v:${v.id}`));
      achievements.forEach((a) => nextSeen.add(`a:${a.id}`));
      seenIdsRef.current = nextSeen;
      isBootstrappedRef.current = true;
    }
  }, [currentUser, classInfo?.id, violations, achievements]);

  // Detect newly arrived pending Class Officer reports (from realtime SSE, cloud sync, other tab, or local submit)
  useEffect(() => {
    if (!currentUser) return;

    const currentClassId = classInfo?.id || 'cls-11a2';

    const classViolations = (violations || []).filter(
      (v) => !v.classId || v.classId === currentClassId
    );
    const classAchievements = (achievements || []).filter(
      (a) => !a.classId || a.classId === currentClassId
    );

    // First hydration pass: record all existing IDs silently
    if (!isBootstrappedRef.current) {
      classViolations.forEach((v) => seenIdsRef.current.add(`v:${v.id}`));
      classAchievements.forEach((a) => seenIdsRef.current.add(`a:${a.id}`));
      isBootstrappedRef.current = true;
      return;
    }

    const newPendingViolations = classViolations.filter(
      (v) => !seenIdsRef.current.has(`v:${v.id}`) && isPendingStatus(v.status)
    );
    const newPendingAchievements = classAchievements.filter(
      (a) => !seenIdsRef.current.has(`a:${a.id}`) && isPendingStatus(a.status)
    );

    // Mark all current IDs as seen regardless of status
    classViolations.forEach((v) => seenIdsRef.current.add(`v:${v.id}`));
    classAchievements.forEach((a) => seenIdsRef.current.add(`a:${a.id}`));

    const totalNew = newPendingViolations.length + newPendingAchievements.length;
    if (totalNew === 0) return;

    // Only notify authorized roles: GVCN, BGH, ADMIN, or CANBOLOP / appointed officer
    const canSeeOfficerAlerts =
      activeRole === 'GVCN' ||
      activeRole === 'BGH' ||
      activeRole === 'ADMIN' ||
      activeRole === 'CANBOLOP' ||
      (activeRole === 'HOCSINH' && isCurrentUserOfficer);

    if (!canSeeOfficerAlerts) return;

    const isOfficerSelfView =
      activeRole === 'CANBOLOP' || (activeRole === 'HOCSINH' && isCurrentUserOfficer);
    const nowTime = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    let newToast: ToastItem;

    if (totalNew === 1) {
      if (newPendingViolations.length === 1) {
        const v = newPendingViolations[0];
        newToast = {
          id: `toast-v-${v.id}-${Date.now()}`,
          kind: 'violation',
          title: isOfficerSelfView
            ? 'Đã gửi báo cáo vi phạm lên GVCN'
            : 'Báo cáo mới từ Ban cán sự lớp',
          studentSummary: `${v.studentName}${v.group ? ` · ${v.group}` : ''}`,
          content: v.content || v.type || 'Vi phạm nề nếp',
          pointsLabel: `-${v.pointsDeducted}đ`,
          reporterLabel: `${v.reportedBy || 'Cán bộ lớp'} (${v.reporterRole || 'Ban cán sự'})`,
          createdAtLabel: nowTime,
          count: 1,
          isConfirmation: isOfficerSelfView,
        };
      } else {
        const a = newPendingAchievements[0];
        const isZeroPts = a.pointsBonus === 0;
        newToast = {
          id: `toast-a-${a.id}-${Date.now()}`,
          kind: 'achievement',
          title: isOfficerSelfView
            ? 'Đã gửi đề xuất khen thưởng lên GVCN'
            : 'Đề xuất khen thưởng mới từ Cán bộ lớp',
          studentSummary: `${a.studentName}${a.group ? ` · ${a.group}` : ''}`,
          content: a.title || a.category || 'Thành tích thi đua',
          pointsLabel: isZeroPts ? '0đ' : `+${a.pointsBonus}đ`,
          reporterLabel: `${a.reportedBy || 'Cán bộ lớp'} (${a.reporterRole || 'Ban cán sự'})`,
          createdAtLabel: nowTime,
          count: 1,
          isConfirmation: isOfficerSelfView,
        };
      }
    } else {
      const names = [
        ...newPendingViolations.map((v) => v.studentName),
        ...newPendingAchievements.map((a) => a.studentName),
      ];
      const uniqueNames = Array.from(new Set(names));
      const previewNames =
        uniqueNames.length > 2
          ? `${uniqueNames.slice(0, 2).join(', ')} và ${uniqueNames.length - 2} HS khác`
          : uniqueNames.join(', ');

      const firstReporter =
        newPendingViolations[0]?.reportedBy ||
        newPendingAchievements[0]?.reportedBy ||
        'Ban cán sự lớp';
      const firstRole =
        newPendingViolations[0]?.reporterRole ||
        newPendingAchievements[0]?.reporterRole ||
        'Cán bộ lớp';

      const parts: string[] = [];
      if (newPendingViolations.length > 0) parts.push(`${newPendingViolations.length} vi phạm`);
      if (newPendingAchievements.length > 0) parts.push(`${newPendingAchievements.length} khen thưởng`);

      newToast = {
        id: `toast-batch-${Date.now()}`,
        kind: 'batch',
        title: isOfficerSelfView
          ? `Đã gửi ${totalNew} báo cáo lên GVCN chờ duyệt`
          : `Có ${totalNew} báo cáo mới chờ GVCN phê duyệt`,
        studentSummary: previewNames,
        content: `Gồm ${parts.join(' và ')} vừa được đồng bộ lên hệ thống.`,
        pointsLabel: `${totalNew} mục`,
        reporterLabel: `${firstReporter} (${firstRole})`,
        createdAtLabel: nowTime,
        count: totalNew,
        isConfirmation: isOfficerSelfView,
      };
    }

    setToasts((prev) => [newToast, ...prev].slice(0, 3));
    scheduleDismiss(newToast.id, 9000);

    if (!isOfficerSelfView) {
      playSubtleChime();
    }
  }, [
    currentUser,
    activeRole,
    isCurrentUserOfficer,
    classInfo?.id,
    violations,
    achievements,
    scheduleDismiss,
  ]);

  const handleOpenPendingQueue = (toastId: string) => {
    dismissToast(toastId);

    if (activeRole === 'CANBOLOP' || activeRole === 'HOCSINH') {
      setActiveTab('officer_portal');
      return;
    }

    setActiveTab('dashboard');
    window.dispatchEvent(new CustomEvent('vnedu_focus_pending_reports'));
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('vnedu_focus_pending_reports'));
      const el = document.getElementById('pending-officer-reports-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.add('ring-2', 'ring-[#0B5ED7]');
        setTimeout(() => el.classList.remove('ring-2', 'ring-[#0B5ED7]'), 2200);
      }
    }, 150);
  };

  if (!currentUser || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-[72px] right-3 left-3 sm:left-auto sm:top-auto sm:bottom-5 sm:right-5 z-[60] flex flex-col gap-3 sm:w-[390px] pointer-events-none"
    >
      {toasts.map((toast) => {
        const isPaused = hoveredId === toast.id;
        const isViolation = toast.kind === 'violation';
        const isAchievement = toast.kind === 'achievement';

        return (
          <div
            key={toast.id}
            role="status"
            onMouseEnter={() => {
              setHoveredId(toast.id);
              const timer = timersRef.current.get(toast.id);
              if (timer) {
                clearTimeout(timer);
                timersRef.current.delete(toast.id);
              }
            }}
            onMouseLeave={() => {
              setHoveredId(null);
              scheduleDismiss(toast.id, 4500);
            }}
            className="pointer-events-auto vnedu-toast-enter bg-white rounded-xl border border-[#0B5ED7]/30 shadow-[0_12px_32px_rgba(15,23,42,0.14)] overflow-hidden"
          >
            {/* Top VNEDU Accent Strip */}
            <div className="px-4 py-2.5 bg-[#EFF6FF] border-b border-blue-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-md bg-[#0B5ED7] text-white flex items-center justify-center shrink-0">
                  {toast.isConfirmation ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <BellRing className="w-3.5 h-3.5" />
                  )}
                </div>
                <span className="text-xs font-bold text-[#0B5ED7] truncate">
                  {toast.title}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] font-medium text-slate-500 tabular-nums flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {toast.createdAtLabel}
                </span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-blue-100/70 transition-colors cursor-pointer"
                  aria-label="Đóng thông báo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Toast Body */}
            <div className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-extrabold text-slate-950 truncate">
                    {toast.studentSummary}
                  </p>
                  <p className="text-xs text-slate-700 font-medium line-clamp-2 leading-relaxed">
                    {toast.content}
                  </p>
                </div>

                {toast.pointsLabel && (
                  <span
                    className={`px-2 py-1 rounded-md text-xs font-extrabold tabular-nums border shrink-0 flex items-center gap-1 ${
                      isViolation
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : isAchievement
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-blue-50 text-[#0B5ED7] border-blue-200'
                    }`}
                  >
                    {isViolation && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                    {isAchievement && <Star className="w-3 h-3 text-emerald-600" />}
                    {!isViolation && !isAchievement && <ShieldCheck className="w-3 h-3 text-[#0B5ED7]" />}
                    <span>{toast.pointsLabel}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-500 truncate">
                  Từ: <strong className="text-slate-800 font-semibold">{toast.reporterLabel}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => handleOpenPendingQueue(toast.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  <span>{toast.isConfirmation ? 'Xem sổ báo cáo' : 'Xem & Duyệt ngay'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Subtle Auto-Dismiss Progress Bar */}
            <div className="h-[3px] w-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#0B5ED7] vnedu-toast-progress"
                style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
