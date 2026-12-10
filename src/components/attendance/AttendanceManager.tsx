import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useApp } from '../../context/AppContext';
import { AttendanceRecord, AttendanceStatus, AttendanceSession } from '../../types';
import { ExportService } from '../../services/exportService';
import { FirebaseSyncService } from '../../services/firebaseSyncService';
import {
  ClipboardCheck,
  Calendar,
  CheckCircle2,
  Clock,
  UserX,
  AlertOctagon,
  AlertTriangle,
  Download,
  Save,
  Sparkles,
  Users,
  Search,
  Check,
  ChevronRight,
  ShieldCheck,
  Building2,
  Sun,
  Sunset,
  CheckCheck,
  Edit3,
  MessageSquare,
  X,
} from 'lucide-react';

const QUICK_EXCUSED_REASONS = [
  'Ốm / Sốt nhẹ',
  'PH gọi điện xin phép',
  'Có giấy xin phép',
  'Gia đình có việc bận',
  'Đi khám bệnh',
];

const QUICK_UNEXCUSED_REASONS = [
  'Không rõ lý do',
  'Chưa liên lạc được PH',
  'Bỏ tiết / Trốn học',
  'Nghỉ tự do không phép',
];

const QUICK_LATE_REASONS = [
  'Hỏng xe',
  'Mưa to / Kẹt xe',
  'Ngủ quên',
  'Việc đột xuất',
];

export const AttendanceManager: React.FC = () => {
  const {
    students,
    attendance,
    classInfo,
    allClasses,
    selectClassForManagement,
    currentUser,
    saveAttendanceForDate,
    recordSingleAttendance,
    quickCheckInAllPresent,
    syncAllAttendanceScoresWithQD88,
  } = useApp();

  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    studentName: string;
    text: string;
    type: 'penalty' | 'present' | 'excused';
  } | null>(null);

  const handleSyncWithQD88 = () => {
    const res = syncAllAttendanceScoresWithQD88();
    setSyncNotice(res.message);
    setTimeout(() => setSyncNotice(null), 4500);
  };

  // Determine today's ISO date string
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const sampleDateStr = '2026-09-11';

  // Available dates that have attendance in database
  const recordedDates = useMemo(() => {
    return Array.from(new Set(attendance.map((a) => a.date))).sort().reverse();
  }, [attendance]);

  // Initial selected date: today if has records, else latest recorded date or today
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    if (attendance.some((a) => a.date === todayStr)) return todayStr;
    if (recordedDates.length > 0) return recordedDates[0];
    return todayStr;
  });

  // Selected session: morning (Sáng) or afternoon (Chiều)
  const [selectedSession, setSelectedSession] = useState<AttendanceSession>(() => {
    const hour = new Date().getHours();
    return hour >= 12 ? 'afternoon' : 'morning';
  });

  const [localRecords, setLocalRecords] = useState<
    Record<string, { status: AttendanceStatus; lateMinutes?: number; reason?: string }>
  >({});
  const [searchTerm, setSearchTerm] = useState('');

  // Initial group filter: if current user is an appointed Tổ trưởng, default to their group!
  const [selectedGroup, setSelectedGroup] = useState<string>(() => {
    if (currentUser?.officerRole?.includes('Tổ 1')) return 'Tổ 1';
    if (currentUser?.officerRole?.includes('Tổ 2')) return 'Tổ 2';
    if (currentUser?.officerRole?.includes('Tổ 3')) return 'Tổ 3';
    if (currentUser?.officerRole?.includes('Tổ 4')) return 'Tổ 4';
    return 'all';
  });

  const [isSavedNotice, setIsSavedNotice] = useState(false);
  const [lastSavedStudentId, setLastSavedStudentId] = useState<string | null>(null);

  // Modal state for Absence Reason (guarantees GVCN can enter/select reasons reliably on mobile/desktop)
  const [reasonModalStudent, setReasonModalStudent] = useState<{
    id: string;
    fullName: string;
    avatar?: string;
    studentCode: string;
    group: string;
    status: AttendanceStatus;
    currentReason: string;
  } | null>(null);
  const [modalReasonText, setModalReasonText] = useState('');
  const [modalStatus, setModalStatus] = useState<AttendanceStatus>('excused');

  // Keep a fresh reference to localRecords to prevent stale closures and avoid side-effects in setState
  const localRecordsRef = useRef(localRecords);
  localRecordsRef.current = localRecords;

  // Track active edits and debounce timers to NEVER wipe out teacher typing during background sync
  const activeEditingRef = useRef<Record<string, number>>({});
  const debounceTimersRef = useRef<Record<string, NodeJS.Timeout>>({});

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      Object.values(debounceTimersRef.current).forEach((timer) => clearTimeout(timer));
    };
  }, []);

  // Open modal to enter/edit reason
  const openReasonModal = useCallback(
    (
      student: { id: string; fullName: string; avatar?: string; studentCode: string; group: string },
      status: AttendanceStatus,
      currentReason?: string
    ) => {
      const activeReason = currentReason !== undefined 
        ? currentReason 
        : (localRecordsRef.current[student.id]?.reason || '');
      const validStatus = status === 'present' ? 'excused' : status;

      setReasonModalStudent({
        id: student.id,
        fullName: student.fullName,
        avatar: student.avatar,
        studentCode: student.studentCode,
        group: student.group,
        status: validStatus,
        currentReason: activeReason,
      });
      setModalStatus(validStatus);
      setModalReasonText(activeReason);
    },
    []
  );

  // Track previous date and session to prevent leaking local state across date/session switches
  const prevDateSessionRef = useRef(`${selectedDate}_${selectedSession}`);

  // On-demand scoped Firestore pull when switching class or date/month (reads localStorage cache first)
  useEffect(() => {
    if (!classInfo?.id || !selectedDate) return;
    if (!FirebaseSyncService.isActive()) return;
    FirebaseSyncService.syncScopeOnDemand({
      classId: classInfo.id,
      date: selectedDate,
    }).catch(() => {});
  }, [classInfo?.id, selectedDate]);

  // Sync state when selectedDate, selectedSession or attendance changes, protecting local edits on the ACTIVE view
  useEffect(() => {
    const isDateOrSessionSwitched = prevDateSessionRef.current !== `${selectedDate}_${selectedSession}`;
    prevDateSessionRef.current = `${selectedDate}_${selectedSession}`;

    const existing = attendance.filter(
      (r) => r.date === selectedDate && (r.session || 'morning') === selectedSession
    );

    setLocalRecords((prevLocal) => {
      const map: Record<string, { status: AttendanceStatus; lateMinutes?: number; reason?: string }> = {};
      const now = Date.now();

      students.forEach((st) => {
        const studentKey = `${selectedDate}_${selectedSession}_${st.id}`;
        // Protect students actively being typed/edited on THIS date & session in the last 15 seconds
        const lastEdited = activeEditingRef.current[studentKey] || 0;
        const isLocallyActive = !isDateOrSessionSwitched && (now - lastEdited < 15000);
        if (isLocallyActive && prevLocal[st.id]) {
          map[st.id] = prevLocal[st.id];
          return;
        }

        const found = existing.find((r) => r.studentId === st.id);
        if (found) {
          // If local already has a typed reason on this view, preserve it instead of reverting to undefined
          const localReason = (!isDateOrSessionSwitched && prevLocal[st.id]?.reason) ? prevLocal[st.id]?.reason : undefined;
          const mergedReason = (localReason && localReason.trim()) ? localReason : found.reason;

          map[st.id] = {
            status: found.status,
            lateMinutes: found.lateMinutes,
            reason: mergedReason,
          };
        } else {
          // When date or session is switched, or student has no record on this date, default cleanly to 'present'
          map[st.id] = {
            status: 'present',
          };
        }
      });

      // Synchronously update localRecordsRef so callbacks always have fresh data
      localRecordsRef.current = map;
      return map;
    });
  }, [selectedDate, selectedSession, attendance, students]);

  // Check whether current selectedDate and selectedSession has recorded data
  const isSessionAlreadyRecorded = useMemo(() => {
    return attendance.some(
      (r) => r.date === selectedDate && (r.session || 'morning') === selectedSession
    );
  }, [attendance, selectedDate, selectedSession]);

  // Quick check counts for both sessions on the selected date
  const morningCount = useMemo(() => {
    return attendance.filter((r) => r.date === selectedDate && (r.session || 'morning') === 'morning').length;
  }, [attendance, selectedDate]);

  const afternoonCount = useMemo(() => {
    return attendance.filter((r) => r.date === selectedDate && r.session === 'afternoon').length;
  }, [attendance, selectedDate]);

  // Core helper to save a single student's attendance record cleanly and deterministically
  const saveStudentRecord = useCallback(
    (
      studentId: string,
      overrides?: { status?: AttendanceStatus; reason?: string; lateMinutes?: number }
    ) => {
      const studentKey = `${selectedDate}_${selectedSession}_${studentId}`;
      activeEditingRef.current[studentKey] = Date.now();

      const current = localRecordsRef.current[studentId] || { status: 'present' };
      const status = overrides?.status !== undefined ? overrides.status : current.status;
      const reason = overrides?.reason !== undefined ? overrides.reason : current.reason;
      const lateMinutes =
        overrides?.lateMinutes !== undefined ? overrides.lateMinutes : current.lateMinutes;

      const updated = {
        ...current,
        status,
        reason,
        lateMinutes,
      };

      // 1. Update local state immediately for instant responsive UI and update ref synchronously
      localRecordsRef.current = {
        ...localRecordsRef.current,
        [studentId]: updated,
      };
      setLocalRecords((prev) => ({
        ...prev,
        [studentId]: updated,
      }));

      // 2. Prepare payload with full ISO timestamp (with ms)
      const recorderName = currentUser?.fullName
        ? `${currentUser.fullName}${currentUser.officerRole ? ` (${currentUser.officerRole})` : ''}`
        : classInfo.homeroomTeacher || 'GVCN';

      const recordToSave: AttendanceRecord = {
        id: `att-${selectedDate}-${selectedSession}-${studentId}`,
        classId: classInfo.id,
        studentId,
        date: selectedDate,
        session: selectedSession,
        status,
        lateMinutes: status === 'late' ? lateMinutes || 15 : undefined,
        reason: reason?.trim() || undefined,
        recordedBy: recorderName,
        updatedAt: new Date().toISOString(),
      };

      recordSingleAttendance(recordToSave);

      setLastSavedStudentId(studentId);
      setTimeout(() => {
        setLastSavedStudentId(null);
      }, 1800);
    },
    [classInfo.homeroomTeacher, classInfo.id, currentUser?.fullName, currentUser?.officerRole, recordSingleAttendance, selectedDate, selectedSession]
  );

  // Save reason from the dedicated Reason Modal
  const handleSaveModalReason = useCallback(() => {
    if (!reasonModalStudent) return;
    const finalReason = modalReasonText.trim();
    saveStudentRecord(reasonModalStudent.id, {
      status: modalStatus,
      reason: finalReason,
    });
    setReasonModalStudent(null);
  }, [reasonModalStudent, modalReasonText, modalStatus, saveStudentRecord]);

  // Handler for instant status change with auto-save
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    const studentKey = `${selectedDate}_${selectedSession}_${studentId}`;
    activeEditingRef.current[studentKey] = Date.now();
    if (debounceTimersRef.current[studentId]) {
      clearTimeout(debounceTimersRef.current[studentId]);
    }

    const prevEntry = localRecordsRef.current[studentId] || { status: 'present' };
    const keepReason = status === 'present' ? undefined : prevEntry.reason;

    saveStudentRecord(studentId, {
      status,
      reason: keepReason,
      lateMinutes: status === 'late' ? prevEntry.lateMinutes || 15 : undefined,
    });

    const targetStudent = students.find((s) => s.id === studentId);
    if (targetStudent) {
      if (status === 'unexcused') {
        setStatusFeedback({
          studentName: targetStudent.fullName,
          text: 'Vắng không phép: Tự động trừ 10 điểm theo Điều 5 QĐ 88',
          type: 'penalty',
        });
      } else if (status === 'late') {
        const pts = (prevEntry.lateMinutes && prevEntry.lateMinutes > 15) ? '3' : '2';
        setStatusFeedback({
          studentName: targetStudent.fullName,
          text: `Đi trễ: Tự động trừ ${pts} điểm theo Điều 5 QĐ 88`,
          type: 'penalty',
        });
      } else if (status === 'present' || status === 'excused') {
        if (prevEntry.status === 'unexcused' || prevEntry.status === 'late') {
          setStatusFeedback({
            studentName: targetStudent.fullName,
            text: `Đã chuyển sang ${status === 'present' ? 'Có mặt' : 'Có phép'}: Tự động hoàn lại điểm thi đua theo QĐ 88`,
            type: status,
          });
        }
      }
      setTimeout(() => setStatusFeedback(null), 3500);
    }
  };

  // Typing in reason input with Debounced Auto-Save
  const handleReasonChange = (studentId: string, reason: string) => {
    const studentKey = `${selectedDate}_${selectedSession}_${studentId}`;
    activeEditingRef.current[studentKey] = Date.now();

    localRecordsRef.current = {
      ...localRecordsRef.current,
      [studentId]: {
        ...localRecordsRef.current[studentId],
        reason,
      },
    };
    setLocalRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        reason,
      },
    }));

    if (debounceTimersRef.current[studentId]) {
      clearTimeout(debounceTimersRef.current[studentId]);
    }

    debounceTimersRef.current[studentId] = setTimeout(() => {
      saveStudentRecord(studentId, { reason });
    }, 600);
  };

  const handleLateMinutesChange = (studentId: string, minutes: number) => {
    const studentKey = `${selectedDate}_${selectedSession}_${studentId}`;
    activeEditingRef.current[studentKey] = Date.now();

    localRecordsRef.current = {
      ...localRecordsRef.current,
      [studentId]: {
        ...localRecordsRef.current[studentId],
        lateMinutes: minutes,
      },
    };
    setLocalRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        lateMinutes: minutes,
      },
    }));

    if (debounceTimersRef.current[studentId]) {
      clearTimeout(debounceTimersRef.current[studentId]);
    }

    debounceTimersRef.current[studentId] = setTimeout(() => {
      saveStudentRecord(studentId, { lateMinutes: minutes });
    }, 500);
  };

  // Immediate save on blur or Enter
  const handleBlurSave = (studentId: string) => {
    if (debounceTimersRef.current[studentId]) {
      clearTimeout(debounceTimersRef.current[studentId]);
    }
    const currentReason = localRecordsRef.current[studentId]?.reason;
    saveStudentRecord(studentId, { reason: currentReason });
  };

  // Quick 1-click select reason from suggestion chips
  const handleQuickSelectReason = (studentId: string, quickReason: string) => {
    activeEditingRef.current[studentId] = Date.now();
    if (debounceTimersRef.current[studentId]) {
      clearTimeout(debounceTimersRef.current[studentId]);
    }
    saveStudentRecord(studentId, { reason: quickReason });
  };

  // Bulk save all students in current class for this date & session
  const handleSaveAll = () => {
    const recorderName = currentUser?.fullName
      ? `${currentUser.fullName}${currentUser.officerRole ? ` (${currentUser.officerRole})` : ''}`
      : classInfo.homeroomTeacher || 'GVCN';

    const recordsToSave: AttendanceRecord[] = students.map((st) => {
      const entry = localRecords[st.id] || { status: 'present' };
      return {
        id: `att-${selectedDate}-${selectedSession}-${st.id}`,
        classId: classInfo.id,
        studentId: st.id,
        date: selectedDate,
        session: selectedSession,
        status: entry.status,
        lateMinutes: entry.lateMinutes,
        reason: entry.reason?.trim() || undefined,
        recordedBy: recorderName,
        updatedAt: new Date().toISOString(),
      };
    });

    saveAttendanceForDate(recordsToSave);
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 3000);
  };

  // 1-Click All Present for the whole class
  const handleCheckAllPresent = () => {
    quickCheckInAllPresent(selectedDate, selectedSession);
    const newMap: Record<string, { status: AttendanceStatus }> = {};
    students.forEach((s) => {
      newMap[s.id] = { status: 'present' };
    });
    localRecordsRef.current = newMap;
    setLocalRecords(newMap);
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 3000);
  };

  // 1-Click All Present for selected group (Tổ)
  const handleCheckGroupPresent = (groupName: string) => {
    const groupStudents = students.filter((s) => s.group === groupName);
    if (groupStudents.length === 0) return;

    const recorderName = currentUser?.fullName
      ? `${currentUser.fullName}${currentUser.officerRole ? ` (${currentUser.officerRole})` : ''}`
      : classInfo.homeroomTeacher || 'GVCN';

    const recordsToSave: AttendanceRecord[] = groupStudents.map((st) => ({
      id: `att-${selectedDate}-${selectedSession}-${st.id}`,
      classId: classInfo.id,
      studentId: st.id,
      date: selectedDate,
      session: selectedSession,
      status: 'present',
      recordedBy: recorderName,
      updatedAt: new Date().toISOString(),
    }));

    saveAttendanceForDate(recordsToSave);

    setLocalRecords((prev) => {
      const next = { ...prev };
      groupStudents.forEach((st) => {
        next[st.id] = { status: 'present' };
      });
      localRecordsRef.current = next;
      return next;
    });

    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 3000);
  };

  // Auto-fill missing reasons for all absent students who don't have a reason yet
  const handleAutoFillMissingReasons = (defaultReason: string = 'Không rõ lý do') => {
    const recorderName = currentUser?.fullName
      ? `${currentUser.fullName}${currentUser.officerRole ? ` (${currentUser.officerRole})` : ''}`
      : classInfo.homeroomTeacher || 'GVCN';

    const recordsToUpdate: AttendanceRecord[] = [];
    const newLocal = { ...localRecords };

    students.forEach((st) => {
      const rec = newLocal[st.id];
      if (rec && (rec.status === 'unexcused' || rec.status === 'excused') && !rec.reason?.trim()) {
        const assignedReason = rec.status === 'excused' ? 'Gia đình xin phép' : defaultReason;
        newLocal[st.id] = {
          ...rec,
          reason: assignedReason,
        };
        const studentKey = `${selectedDate}_${selectedSession}_${st.id}`;
        activeEditingRef.current[studentKey] = Date.now();

        recordsToUpdate.push({
          id: `att-${selectedDate}-${selectedSession}-${st.id}`,
          classId: classInfo.id,
          studentId: st.id,
          date: selectedDate,
          session: selectedSession,
          status: rec.status,
          lateMinutes: rec.lateMinutes,
          reason: assignedReason,
          recordedBy: recorderName,
          updatedAt: new Date().toISOString(),
        });
      }
    });

    if (recordsToUpdate.length > 0) {
      localRecordsRef.current = newLocal;
      setLocalRecords(newLocal);
      saveAttendanceForDate(recordsToUpdate);
      setIsSavedNotice(true);
      setTimeout(() => setIsSavedNotice(false), 3500);
    }
  };

  const handleExportExcel = () => {
    const existing = attendance.filter(
      (r) => r.date === selectedDate && (r.session || 'morning') === selectedSession
    );
    const sessionLabel = selectedSession === 'afternoon' ? 'Chieu' : 'Sang';
    ExportService.exportAttendanceToExcel(existing, students, `${selectedDate}_${sessionLabel}`, classInfo);
  };

  // Live counters for current selected day
  const recordList = Object.values(localRecords) as {
    status: AttendanceStatus;
    lateMinutes?: number;
    reason?: string;
  }[];
  const presentCount = recordList.filter((r) => r.status === 'present').length;
  const lateCount = recordList.filter((r) => r.status === 'late').length;
  const excusedCount = recordList.filter((r) => r.status === 'excused').length;
  const unexcusedCount = recordList.filter((r) => r.status === 'unexcused').length;
  const totalAbsent = excusedCount + unexcusedCount;
  const attendanceRate =
    students.length > 0
      ? Math.round(((presentCount + lateCount) / students.length) * 100)
      : 100;

  // Count absent students who do not have a reason yet
  const absentWithoutReasonCount = useMemo(() => {
    return students.filter((s) => {
      const rec = localRecords[s.id];
      if (!rec) return false;
      return (rec.status === 'excused' || rec.status === 'unexcused') && !rec.reason?.trim();
    }).length;
  }, [students, localRecords]);

  const filteredStudents = students.filter((s) => {
    const matchSearch =
      s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.studentCode.includes(searchTerm);
    const matchGroup = selectedGroup === 'all' || s.group === selectedGroup;
    return matchSearch && matchGroup;
  });

  return (
    <div className="space-y-5 pb-12 text-xs text-slate-800">
      {/* Top Header & Context */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-extrabold text-[11px] border border-blue-200">
              <Building2 className="w-3.5 h-3.5" />
              <span>{classInfo.name} ({classInfo.academicYear})</span>
            </span>

            {currentUser?.officerRole && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-extrabold text-[11px] border border-purple-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Quyền: {currentUser.officerRole}</span>
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isSessionAlreadyRecorded
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  : 'bg-amber-100 text-amber-800 border-amber-200'
              }`}
            >
              {isSessionAlreadyRecorded ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Đã lưu: {selectedSession === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'}</span>
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Chưa lưu {selectedSession === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'} (Tự động lưu khi tích)</span>
                </>
              )}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span className="w-2 h-6 bg-emerald-600 rounded-full"></span>
            <span>
              Sổ Điểm Danh Sĩ Số {classInfo.name} -{' '}
              <span className={selectedSession === 'afternoon' ? 'text-indigo-600' : 'text-amber-600'}>
                {selectedSession === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'}
              </span>
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Điểm danh 2 buổi Sáng & Chiều mỗi ngày. Mọi thao tác tích chọn đều được <strong>tự động lưu ngay lập tức</strong>.
          </p>
        </div>

        {/* Date & Session Selector & Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Session Switcher (Buổi Sáng / Buổi Chiều) */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setSelectedSession('morning')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold text-xs transition-all cursor-pointer ${
                selectedSession === 'morning'
                  ? 'bg-amber-500 text-white shadow-xs scale-102'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
              title="Điểm danh buổi sáng"
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Buổi Sáng</span>
              {morningCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    selectedSession === 'morning' ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {morningCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSelectedSession('afternoon')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold text-xs transition-all cursor-pointer ${
                selectedSession === 'afternoon'
                  ? 'bg-indigo-600 text-white shadow-xs scale-102'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
              title="Điểm danh buổi chiều"
            >
              <Sunset className="w-3.5 h-3.5" />
              <span>Buổi Chiều</span>
              {afternoonCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    selectedSession === 'afternoon' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {afternoonCount}
                </span>
              )}
            </button>
          </div>

          {/* Quick Date Shortcuts */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
            <button
              onClick={() => setSelectedDate(todayStr)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                selectedDate === todayStr
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hôm nay
            </button>
            <button
              onClick={() => {
                const yest = new Date();
                yest.setDate(yest.getDate() - 1);
                setSelectedDate(yest.toISOString().split('T')[0]);
              }}
              className="px-2.5 py-1.5 rounded-lg font-bold text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Hôm qua
            </button>
            <button
              onClick={() => setSelectedDate(sampleDateStr)}
              className={`px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                selectedDate === sampleDateStr
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Dữ liệu mẫu 29/08"
            >
              29/08
            </button>
          </div>

          {/* Calendar picker */}
          <div className="flex items-center gap-2 bg-white border border-slate-300 px-3 py-1.5 rounded-xl text-slate-800 shadow-2xs hover:border-blue-500 transition-colors">
            <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-slate-900 font-bold outline-none cursor-pointer text-xs"
            />
          </div>

          {/* 1-Click All Present */}
          <button
            onClick={handleCheckAllPresent}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm shadow-emerald-600/20 transition-all active:scale-95 cursor-pointer"
            title="Đánh dấu tất cả học sinh trong lớp có mặt"
          >
            <Sparkles className="w-4 h-4" />
            <span>TẤT CẢ CÓ MẶT</span>
          </button>

          {/* Manual Save All Button */}
          <button
            onClick={handleSaveAll}
            className="bg-blue-600 hover:bg-blue-700 px-3.5 py-2 rounded-xl font-bold text-xs shadow-sm shadow-blue-600/20 flex items-center gap-1.5 text-white transition-all active:scale-95 cursor-pointer"
            title="Lưu đồng bộ toàn bộ bảng điểm danh"
          >
            <Save className="w-4 h-4" />
            <span>LƯU TẤT CẢ</span>
          </button>

          {/* Export Excel */}
          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold transition-colors cursor-pointer shadow-2xs"
            title="Xuất bảng điểm danh ngày ra file Excel"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">Xuất Excel</span>
          </button>

          {/* Sync Scores with Decision 88 */}
          <button
            type="button"
            onClick={handleSyncWithQD88}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm shadow-amber-500/20 transition-all active:scale-95 cursor-pointer"
            title="Rà soát và đồng bộ tự động cộng trừ điểm toàn bộ lịch sử điểm danh theo Quyết định số 88"
          >
            <Sparkles className="w-4 h-4" />
            <span>Rà Soát Điểm QĐ 88</span>
          </button>
        </div>
      </div>

      {/* Decision 88 Automatic Scoring Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-linear-to-r from-amber-50 via-orange-50 to-amber-50/80 rounded-2xl border border-amber-200 shadow-2xs">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-linear-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm">
            88
          </div>
          <div>
            <div className="font-extrabold text-amber-950 flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm">Quyết Định Số 88/QĐ-THPTQT: Tự Động Cộng Trừ Điểm Thi Đua</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Hệ thống tự động trừ điểm khi điểm danh
              </span>
            </div>
            <p className="text-[11px] text-amber-900/90 mt-0.5 leading-relaxed">
              Theo <strong>Điều 5 Quyết định 88</strong>: Học sinh <strong>Vắng không phép trừ 10 điểm</strong> • <strong>Đi trễ trừ 2 điểm</strong> (tập trung đầu buổi) hoặc <strong>3 điểm</strong> (đã vào lớp) • Đính chính lại <strong>Có mặt / Có phép sẽ tự động hoàn trả điểm</strong> ngay lập tức.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <button
            type="button"
            onClick={handleSyncWithQD88}
            className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Đồng bộ ngay</span>
          </button>
        </div>
      </div>

      {/* Status Feedback Toast */}
      {statusFeedback && (
        <div className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-sm animate-fade-in ${
          statusFeedback.type === 'penalty'
            ? 'bg-rose-50 border-rose-300 text-rose-900'
            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
        }`}>
          <div className="flex items-center gap-2">
            {statusFeedback.type === 'penalty' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>
              <strong>{statusFeedback.studentName}</strong>: {statusFeedback.text}
            </span>
          </div>
          <span className="text-[10px] font-mono opacity-80">QĐ 88/QĐ-THPTQT ✓</span>
        </div>
      )}

      {/* Sync Notice Toast */}
      {syncNotice && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-bold flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{syncNotice}</span>
          </div>
          <span className="text-[10px] font-mono text-amber-800">Đã cập nhật ✓</span>
        </div>
      )}

      {/* Save Notification Toast */}
      {isSavedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between shadow-xs animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Đã lưu thành công dữ liệu điểm danh <strong>{selectedSession === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'}</strong> ngày <strong>{selectedDate}</strong> cho lớp {classInfo.name} ({students.length} học sinh)!
            </span>
          </div>
          <span className="text-[11px] text-emerald-700 font-mono">Tự động đồng bộ ✓</span>
        </div>
      )}

      {/* 5 Summary Stats Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">Có Mặt</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-emerald-700">{presentCount}</span>
              <span className="text-xs font-semibold text-slate-400">/{students.length}</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">Đi Trễ</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-amber-600">{lateCount}</span>
              <span className="text-xs font-semibold text-slate-400">em</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">Vắng Có Phép</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-blue-700">{excusedCount}</span>
              <span className="text-xs font-semibold text-slate-400">em</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserX className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">Vắng Không Phép</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-rose-600">{unexcusedCount}</span>
              <span className="text-xs font-semibold text-slate-400">em</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertOctagon className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between col-span-2 sm:col-span-1">
          <div>
            <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">Tỷ Lệ Chuyên Cần</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-black text-indigo-700">{attendanceRate}%</span>
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Bar & Quick Group Check-in */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm tên hoặc mã học sinh..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white text-xs font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">Lọc theo Tổ:</span>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-800 font-bold outline-none focus:border-blue-500 text-xs cursor-pointer"
            >
              <option value="all">Tất cả các Tổ ({students.length} em)</option>
              <option value="Tổ 1">Tổ 1</option>
              <option value="Tổ 2">Tổ 2</option>
              <option value="Tổ 3">Tổ 3</option>
              <option value="Tổ 4">Tổ 4</option>
            </select>
          </div>

          {selectedGroup !== 'all' && (
            <button
              onClick={() => handleCheckGroupPresent(selectedGroup)}
              className="px-3 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-xs transition-all active:scale-95 flex items-center gap-1 cursor-pointer border border-emerald-300"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              <span>Cả {selectedGroup} Có Mặt</span>
            </button>
          )}

          {allClasses && allClasses.length > 1 && (
            <div className="flex items-center gap-1.5 ml-auto sm:ml-2">
              <span className="text-slate-500 font-medium">Lớp:</span>
              <select
                value={classInfo.id}
                onChange={(e) => selectClassForManagement(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 font-bold outline-none text-xs cursor-pointer"
              >
                {allClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Alert Banner if any student is absent without reason */}
      {absentWithoutReasonCount > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs font-bold text-sm">
              !
            </div>
            <div>
              <div className="font-bold text-xs text-amber-950 flex items-center gap-1.5">
                <span>Phát hiện {absentWithoutReasonCount} học sinh vắng chưa có lý do ghi chú</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-900 text-[10px] font-extrabold">Cần bổ sung</span>
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                Thầy/Cô có thể bấm các thẻ chọn nhanh dưới từng học sinh hoặc bấm nút bên cạnh để điền tự động.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleAutoFillMissingReasons('Không rõ lý do')}
              className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Điền nhanh "Không rõ lý do" ({absentWithoutReasonCount} em)</span>
            </button>
          </div>
        </div>
      )}

      {/* Attendance Student List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-100 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
              <tr>
                <th className="p-3.5 w-12 text-center">STT</th>
                <th className="p-3.5 min-w-[200px]">Học Sinh</th>
                <th className="p-3.5 w-24 text-center">Tổ</th>
                <th className="p-3.5 text-center min-w-[320px]">Trạng Thái Hiện Diện</th>
                <th className="p-3.5 min-w-[280px]">Chi Tiết / Lý Do / Ghi Chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    Không tìm thấy học sinh nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st, idx) => {
                  const cur = localRecords[st.id] || { status: 'present' };
                  const isJustSaved = lastSavedStudentId === st.id;

                  return (
                    <tr
                      key={st.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isJustSaved ? 'bg-emerald-50/50' : ''
                      }`}
                    >
                      <td className="p-3.5 text-center text-slate-500 font-semibold">{idx + 1}</td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={st.avatar}
                            alt={st.fullName}
                            className="w-8 h-8 rounded-xl object-cover ring-1 ring-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{st.fullName}</span>
                              {isJustSaved && (
                                <span className="inline-flex items-center text-[10px] text-emerald-700 font-bold bg-emerald-100 px-1.5 py-0.2 rounded-md">
                                  ✓ Đã lưu
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-blue-700">{st.studentCode}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 text-center font-bold text-purple-700">
                        <span className="px-2 py-0.5 rounded-lg bg-purple-50 border border-purple-100">
                          {st.group}
                        </span>
                      </td>

                      {/* Status Button Toggle Group with Instant Auto-Save */}
                      <td className="p-3.5 text-center">
                        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'present')}
                            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1 cursor-pointer ${
                              cur.status === 'present'
                                ? 'bg-emerald-600 text-white shadow-xs scale-102'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                            }`}
                            title="Có mặt đúng giờ (Không trừ điểm theo QĐ 88)"
                          >
                            <span>✅</span>
                            <span>Có mặt</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'late')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1 cursor-pointer ${
                              cur.status === 'late'
                                ? 'bg-amber-600 text-white shadow-xs scale-102'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                            }`}
                            title="Đi trễ: Tự động trừ 2đ (tập trung đầu buổi) hoặc 3đ (đã vào lớp) theo Điều 5 QĐ 88"
                          >
                            <span>🕐</span>
                            <span>Đi trễ</span>
                            <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-md ${
                              cur.status === 'late' ? 'bg-amber-800 text-white' : 'bg-amber-200/80 text-amber-900'
                            }`}>
                              {cur.lateMinutes && cur.lateMinutes > 15 ? '-3đ' : '-2đ'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'excused')}
                            className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1 cursor-pointer ${
                              cur.status === 'excused'
                                ? 'bg-blue-600 text-white shadow-xs scale-102'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                            }`}
                            title="Vắng có phép (0đ theo QĐ 88)"
                          >
                            <span>📝</span>
                            <span>Có phép</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'unexcused')}
                            className={`px-2.5 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center gap-1 cursor-pointer ${
                              cur.status === 'unexcused'
                                ? 'bg-rose-600 text-white shadow-xs scale-102'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                            }`}
                            title="Vắng học không phép: Tự động trừ 10 điểm theo Điều 5 QĐ 88"
                          >
                            <span>⚠️</span>
                            <span>Không phép</span>
                            <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-md ${
                              cur.status === 'unexcused' ? 'bg-rose-800 text-white' : 'bg-rose-200/80 text-rose-900'
                            }`}>
                              -10đ
                            </span>
                          </button>
                        </div>

                        {/* Quick Action Button for Absence Reason under buttons for instant access */}
                        {(cur.status === 'excused' || cur.status === 'unexcused') && (
                          <div className="mt-1.5 flex items-center justify-center">
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => openReasonModal(st, cur.status, cur.reason)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                                cur.reason?.trim()
                                  ? 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200 animate-pulse'
                              }`}
                              title="Bấm để mở hộp thoại nhập/chọn lý do vắng"
                            >
                              <Edit3 className="w-3 h-3 text-amber-700" />
                              <span className="max-w-[200px] truncate">
                                {cur.reason?.trim() ? `Lý do: ${cur.reason}` : '⚠️ Bấm nhập lý do vắng'}
                              </span>
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Reason / Minutes input with Auto-Save and Quick Suggestion Chips */}
                      <td className="p-3.5">
                        {cur.status === 'late' && (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min="1"
                                max="120"
                                value={cur.lateMinutes || 15}
                                onChange={(e) => handleLateMinutesChange(st.id, Number(e.target.value))}
                                onBlur={() => handleBlurSave(st.id)}
                                onKeyDown={(e) => e.key === 'Enter' && handleBlurSave(st.id)}
                                placeholder="Số phút"
                                className="w-20 px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 font-bold outline-none text-xs"
                                title="Số phút đi trễ"
                              />
                              <span className="text-slate-500 font-medium">phút</span>
                              <input
                                type="text"
                                value={cur.reason || ''}
                                onChange={(e) => handleReasonChange(st.id, e.target.value)}
                                onBlur={() => handleBlurSave(st.id)}
                                onKeyDown={(e) => e.key === 'Enter' && handleBlurSave(st.id)}
                                onFocus={() => {
                                  activeEditingRef.current[st.id] = Date.now();
                                }}
                                placeholder="Lý do trễ (hỏng xe, mưa...)"
                                className="flex-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-blue-500 focus:bg-white text-xs font-medium"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] text-slate-400 font-medium">Chọn nhanh:</span>
                              {QUICK_LATE_REASONS.map((qr) => (
                                <button
                                  key={qr}
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => handleQuickSelectReason(st.id, qr)}
                                  className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${
                                    cur.reason === qr
                                      ? 'bg-amber-600 text-white font-bold shadow-2xs'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {qr}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {(cur.status === 'excused' || cur.status === 'unexcused') && (
                          <div className="space-y-1.5 min-w-[280px]">
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1 flex items-center">
                                <input
                                  type="text"
                                  value={cur.reason || ''}
                                  onChange={(e) => handleReasonChange(st.id, e.target.value)}
                                  onBlur={() => handleBlurSave(st.id)}
                                  onKeyDown={(e) => e.key === 'Enter' && handleBlurSave(st.id)}
                                  onFocus={() => {
                                    activeEditingRef.current[st.id] = Date.now();
                                  }}
                                  placeholder={
                                    cur.status === 'excused'
                                      ? 'Nhập lý do xin phép (ốm, việc gia đình, khám bệnh...)'
                                      : 'Ghi chú lý do vắng không phép...'
                                  }
                                  className={`w-full pl-2.5 pr-7 py-1.5 rounded-lg border text-slate-900 outline-none text-xs transition-colors font-medium ${
                                    cur.status === 'unexcused'
                                      ? cur.reason?.trim()
                                        ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500 focus:bg-white'
                                        : 'bg-rose-50 border-rose-300 focus:border-rose-500 focus:bg-white'
                                      : cur.reason?.trim()
                                      ? 'bg-blue-50/40 border-blue-300 focus:border-blue-500 focus:bg-white'
                                      : 'bg-blue-50 border-blue-300 focus:border-blue-500 focus:bg-white'
                                  }`}
                                />
                                {cur.reason?.trim() && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleQuickSelectReason(st.id, '')}
                                    className="absolute right-2 text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer font-bold"
                                    title="Xóa lý do"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => openReasonModal(st, cur.status, cur.reason)}
                                className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                                title="Mở hộp thoại chọn lý do nhanh"
                              >
                                <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                                <span className="hidden sm:inline">Hộp thoại</span>
                              </button>
                            </div>

                            {/* Quick Select Reason Chips */}
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="text-[10px] text-slate-400 font-medium">Chọn nhanh:</span>
                              {(cur.status === 'excused' ? QUICK_EXCUSED_REASONS : QUICK_UNEXCUSED_REASONS).map((qr) => {
                                const isSelected = cur.reason === qr;
                                return (
                                  <button
                                    key={qr}
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleQuickSelectReason(st.id, qr)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] transition-all cursor-pointer ${
                                      isSelected
                                        ? cur.status === 'unexcused'
                                          ? 'bg-rose-600 text-white font-bold shadow-2xs'
                                          : 'bg-blue-600 text-white font-bold shadow-2xs'
                                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                    }`}
                                  >
                                    {qr}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Status Prompt */}
                            {!cur.reason?.trim() ? (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => openReasonModal(st, cur.status, cur.reason)}
                                className="flex items-center gap-1 text-[10px] text-amber-700 font-semibold hover:underline cursor-pointer"
                              >
                                <AlertOctagon className="w-3 h-3 text-amber-500 shrink-0" />
                                <span>Chưa có lý do (Bấm để mở hộp thoại hoặc gõ trực tiếp)</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-bold">
                                <CheckCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>Đã ghi nhận: {cur.reason}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {cur.status === 'present' && (
                          <div className="flex items-center gap-1 text-emerald-700 font-bold">
                            <Check className="w-3.5 h-3.5" />
                            <span>Đúng giờ</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED ABSENCE REASON MODAL (Ghi Nhận Lý Do Vắng Học Sinh) */}
      {reasonModalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col text-slate-800">
            {/* Modal Header */}
            <div className={`p-5 text-white flex items-center justify-between ${
              modalStatus === 'unexcused'
                ? 'bg-gradient-to-r from-rose-600 to-red-700'
                : 'bg-gradient-to-r from-blue-600 to-indigo-700'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-xs border border-white/30">
                  <UserX className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight">
                    Ghi Chú Lý Do Vắng Tiết / Buổi Học
                  </h3>
                  <p className="text-xs text-white/80 mt-0.5">
                    {selectedSession === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'} • Ngày {selectedDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReasonModalStudent(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Student Summary Card */}
              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <img
                  src={reasonModalStudent.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                  alt={reasonModalStudent.fullName}
                  className="w-11 h-11 rounded-xl object-cover ring-1 ring-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-extrabold text-slate-900 text-sm truncate">
                    {reasonModalStudent.fullName}
                  </div>
                  <div className="text-xs text-slate-500 font-medium flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-blue-700 font-bold">{reasonModalStudent.studentCode}</span>
                    <span>•</span>
                    <span className="text-purple-700 font-bold">{reasonModalStudent.group}</span>
                    <span>•</span>
                    <span className="text-slate-600">{classInfo.name}</span>
                  </div>
                </div>
              </div>

              {/* Status Switcher (Có phép / Không phép) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  Phân Loại Vắng:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalStatus('excused');
                      if (!modalReasonText.trim() || modalReasonText === 'Không rõ lý do') {
                        setModalReasonText('PH gọi điện xin phép');
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                      modalStatus === 'excused'
                        ? 'bg-blue-600 text-white border-blue-700 shadow-md shadow-blue-500/20'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>📝</span>
                    <span>Vắng Có Phép</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModalStatus('unexcused');
                      if (modalReasonText === 'PH gọi điện xin phép') {
                        setModalReasonText('Không rõ lý do');
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                      modalStatus === 'unexcused'
                        ? 'bg-rose-600 text-white border-rose-700 shadow-md shadow-rose-500/20'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>⚠️</span>
                    <span>Vắng Không Phép</span>
                  </button>
                </div>
              </div>

              {/* Quick Preset Reasons */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  Gợi Ý Lý Do Nhanh (Bấm 1 chạm):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(modalStatus === 'excused' ? QUICK_EXCUSED_REASONS : QUICK_UNEXCUSED_REASONS).map((preset) => {
                    const isSelected = modalReasonText === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setModalReasonText(preset)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                          isSelected
                            ? modalStatus === 'unexcused'
                              ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                              : 'bg-blue-600 text-white border-blue-700 shadow-xs'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Detailed Reason Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                  Nội Dung Lý Do Cụ Thể (GVCN có thể tự gõ):
                </label>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={modalReasonText}
                    onChange={(e) => setModalReasonText(e.target.value)}
                    placeholder={
                      modalStatus === 'excused'
                        ? 'Nhập chi tiết lý do (VD: Em bị sốt siêu vi có giấy khám bệnh TTYT An Phú / Trạm y tế Quốc Thái, PH đã liên hệ...)'
                        : 'Ghi chú vắng không phép (VD: Gọi điện phụ huynh không bắt máy, trốn tiết...)'
                    }
                    className="w-full p-3 rounded-2xl border border-slate-300 text-slate-900 placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-slate-50 focus:bg-white resize-none"
                  />
                  {modalReasonText.trim() && (
                    <button
                      type="button"
                      onClick={() => setModalReasonText('')}
                      className="absolute top-2.5 right-2.5 text-xs text-slate-400 hover:text-slate-600 px-1 font-bold cursor-pointer"
                      title="Xóa nội dung"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReasonModalStudent(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Đóng / Để Sau
              </button>
              <button
                type="button"
                onClick={handleSaveModalReason}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Xác Nhận & Lưu Lý Do</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
