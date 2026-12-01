import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { UserAccount, UserRole } from '../../types';
import { ExportService } from '../../services/exportService';
import {
  KeyRound,
  ShieldCheck,
  Search,
  Filter,
  Copy,
  Check,
  UserCheck,
  Edit2,
  Lock,
  Unlock,
  Users,
  Building2,
  GraduationCap,
  Sparkles,
  Save,
  X,
  AlertCircle,
  Eye,
  EyeOff,
  UserPlus,
  Download,
  Sliders,
  CheckCircle2,
  Share2,
  Printer,
  Crown,
  School,
  FileSpreadsheet,
  CheckSquare,
  RefreshCw,
  Trash2,
  Pencil,
  UserCog,
  Shield,
} from 'lucide-react';

interface AccountPasswordManagerProps {
  onClose?: () => void;
  isModal?: boolean;
}

export const AccountPasswordManager: React.FC<AccountPasswordManagerProps> = ({
  onClose,
  isModal = false,
}) => {
  const {
    accounts,
    currentUser,
    allClasses,
    classInfo,
    teachers,
    students,
    allStudents,
    updateAccountPassword,
    bulkSetClassPassword,
    bulkSetStaffPassword,
    addAccount,
    updateAccount,
    deleteAccount,
    setIsShareModalOpen,
    setIsTeacherProfileModalOpen,
    setIsAdminPasswordModalOpen,
    officerAppointments,
    setIsOfficerAppointmentModalOpen,
    refreshAllData,
    syncCloudNow,
  } = useApp();

  const isAdmin = currentUser?.role === 'ADMIN';
  const isBGH = currentUser?.role === 'BGH';
  const isSchoolManager = isAdmin || isBGH;
  const isGVCN = currentUser?.role === 'GVCN' || (!isSchoolManager && currentUser?.role !== 'BCH');

  // Selected class for GVCN view (defaults to currentUser.classId or classInfo.id)
  const [selectedGvcnClassId, setSelectedGvcnClassId] = useState<string>(
    currentUser?.classId || classInfo.id || 'cls-11a2'
  );

  const activeGvcnClass = useMemo(() => {
    return (allClasses || []).find((c) => c.id === selectedGvcnClassId) || classInfo;
  }, [allClasses, selectedGvcnClassId, classInfo]);

  // Admin Active Tab: 'BGH' (Ban Giám Hiệu), 'GVCN' (Giáo viên chủ nhiệm), 'BCH' (BCH Đoàn Trường), 'ALL_STUDENTS' (Học sinh toàn trường), or 'ADMIN' (Quản trị viên)
  const [adminActiveTab, setAdminActiveTab] = useState<'BGH' | 'GVCN' | 'BCH' | 'ALL_STUDENTS' | 'ADMIN'>('GVCN');

  // Grade filter for GVCN in Admin/BGH mode
  const [adminGradeFilter, setAdminGradeFilter] = useState<string>('ALL');

  // School-wide students filter for Admin & BGH
  const [studentGradeFilter, setStudentGradeFilter] = useState<string>('ALL');
  const [studentClassFilter, setStudentClassFilter] = useState<string>('ALL');

  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  // Inline editing state
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingNewPassword, setEditingNewPassword] = useState<string>('');
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [showAllPasswords, setShowAllPasswords] = useState(false);

  // Feedback alerts
  const [toastMessage, setToastMessage] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Admin Bulk Staff Password Modal
  const [isBulkStaffModalOpen, setIsBulkStaffModalOpen] = useState(false);
  const [bulkStaffTarget, setBulkStaffTarget] = useState<'BGH' | 'GVCN' | 'BCH'>('GVCN');
  const [bulkStaffStrategy, setBulkStaffStrategy] = useState<'custom' | 'classCode' | 'phone' | 'random'>('custom');
  const [bulkStaffCustomPass, setBulkStaffCustomPass] = useState('gvcn@2026');

  // Admin Add Staff Member Modal
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [newStaffRole, setNewStaffRole] = useState<'BGH' | 'GVCN' | 'BCH'>('GVCN');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [newStaffClassId, setNewStaffClassId] = useState(allClasses[0]?.id || 'cls-10a1');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffTitle, setNewStaffTitle] = useState('');

  // Admin Edit Staff Member Modal (Thay đổi tên, chức vụ, thông tin BGH, GVCN, BCH)
  const [editingStaffAccount, setEditingStaffAccount] = useState<UserAccount | null>(null);
  const [staffFormFullName, setStaffFormFullName] = useState('');
  const [staffFormUsername, setStaffFormUsername] = useState('');
  const [staffFormPassword, setStaffFormPassword] = useState('');
  const [staffFormPhone, setStaffFormPhone] = useState('');
  const [staffFormEmail, setStaffFormEmail] = useState('');
  const [staffFormClassId, setStaffFormClassId] = useState('');

  // Admin Delete Staff Member Modal (Xóa bớt BGH, GVCN, BCH)
  const [deletingStaffAccount, setDeletingStaffAccount] = useState<UserAccount | null>(null);

  // GVCN Bulk Student Password Modal
  const [isBulkStudentModalOpen, setIsBulkStudentModalOpen] = useState(false);
  const [studentBulkStrategy, setStudentBulkStrategy] = useState<'custom' | 'studentCode' | 'dob' | 'random'>('studentCode');
  const [studentBulkCustomPass, setStudentBulkCustomPass] = useState(`${activeGvcnClass.name.toLowerCase()}@2026`);
  const [includeOfficers, setIncludeOfficers] = useState(true);

  // GVCN Print Account Slips Modal
  const [isPrintSlipsModalOpen, setIsPrintSlipsModalOpen] = useState(false);

  // List of BGH accounts
  const bghAccounts = useMemo(() => {
    return accounts.filter((a) => a.role === 'BGH');
  }, [accounts]);

  // List of GVCN accounts
  const gvcnAccounts = useMemo(() => {
    return accounts.filter((a) => a.role === 'GVCN');
  }, [accounts]);

  // List of BCH accounts (BCH Đoàn Trường & Ban Thi Đua Cờ Đỏ)
  const bchAccounts = useMemo(() => {
    const list = accounts.filter((a) => a.role === 'BCH');
    if (list.length === 0) {
      return [
        {
          id: 'acc-bch-doantruong',
          username: 'bch_doantruong',
          fullName: 'BCH Đoàn Trường - Ban Thi Đua Cờ Đỏ',
          role: 'BCH' as UserRole,
          password: 'bch123',
          updatedBy: 'Hệ thống THPT Quốc Thái',
        },
      ];
    }
    return list;
  }, [accounts]);

  // List of Admin accounts
  const adminAccounts = useMemo(() => {
    const list = accounts.filter((a) => a.role === 'ADMIN' || a.username === 'admin');
    if (list.length === 0) {
      return [
        {
          id: 'acc-admin',
          username: 'admin',
          fullName: 'Quản trị viên Hệ thống',
          role: 'ADMIN' as UserRole,
          password: 'admin123',
          phoneNumber: '0919566710',
          email: 'votrietqt@gmail.com',
          updatedBy: 'Hệ thống THPT Quốc Thái',
        },
      ];
    }
    return list;
  }, [accounts]);

  // List of students of current GVCN class with strictly synchronized officer appointments
  const classStudentAccounts = useMemo(() => {
    const targetClassId = activeGvcnClass.id;
    const classStList = (allStudents || []).filter(
      (s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')
    );
    const classAppts = (officerAppointments || []).filter(
      (a) => a.classId === targetClassId || (!a.classId && targetClassId === 'cls-11a2')
    );

    return classStList.map((st) => {
      const cleanStId = (st.id || '').toLowerCase().trim();
      const cleanStCode = (st.studentCode || '').toLowerCase().trim();

      // Find official GVCN appointment
      const appt = classAppts.find(
        (a) =>
          (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
          (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode)
      );
      const isOfficer = !!appt;
      const effectiveRole = appt?.role || st.officerRole;

      const acc = accounts.find(
        (a) =>
          (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
          (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
          (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
          (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`) ||
          (a.id && a.id.toLowerCase().trim() === cleanStId)
      );

      const resolvedAccount: UserAccount = acc
        ? {
            ...acc,
            role: (isOfficer ? 'CANBOLOP' : acc.role === 'CANBOLOP' && !isOfficer ? 'HOCSINH' : acc.role) as UserRole,
            officerRole: isOfficer ? effectiveRole : undefined,
          }
        : {
            id: `acc-hs-${st.id}`,
            username: st.studentCode,
            password: '123456',
            fullName: st.fullName,
            role: (isOfficer ? 'CANBOLOP' : 'HOCSINH') as UserRole,
            officerRole: isOfficer ? effectiveRole : undefined,
            studentId: st.id,
            studentCode: st.studentCode,
            classId: activeGvcnClass.id,
            className: activeGvcnClass.name,
            updatedBy: `GVCN ${activeGvcnClass.homeroomTeacher || currentUser?.fullName || 'Chủ nhiệm'}`,
          };

      return {
        student: {
          ...st,
          officerRole: isOfficer ? effectiveRole : undefined,
          officerAppointedBy: appt?.appointedBy || st.officerAppointedBy,
          officerAppointedAt: appt?.appointedAt || st.officerAppointedAt,
        },
        account: resolvedAccount,
        appointment: appt,
      };
    });
  }, [allStudents, activeGvcnClass, accounts, currentUser, officerAppointments]);

  // Current officially appointed officers of the active class
  const currentClassOfficers = useMemo(() => {
    return classStudentAccounts
      .filter((item) => !!item.appointment || !!item.student.officerRole)
      .map((item) => ({
        studentId: item.student.id,
        studentName: item.student.fullName,
        studentCode: item.student.studentCode,
        role: item.appointment?.role || item.student.officerRole || 'Cán bộ lớp',
        appointedBy: item.appointment?.appointedBy || `GVCN ${activeGvcnClass.homeroomTeacher || 'Chủ nhiệm'}`,
        account: item.account,
        appointment: item.appointment,
      }));
  }, [classStudentAccounts, activeGvcnClass.homeroomTeacher]);

  // School-wide students list for Admin & BGH
  const schoolStudentAccounts = useMemo(() => {
    const rawAppointments = officerAppointments || [];
    return (allStudents || [])
      .filter((st) => {
        const targetClass = allClasses.find((c) => c.id === st.classId || (!st.classId && c.id === 'cls-11a2')) || classInfo;
        if (studentGradeFilter !== 'ALL') {
          if (!targetClass || String(targetClass.grade) !== studentGradeFilter) return false;
        }
        if (studentClassFilter !== 'ALL') {
          if (!targetClass || targetClass.id !== studentClassFilter) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchName = st.fullName.toLowerCase().includes(q);
          const matchCode = (st.studentCode || '').toLowerCase().includes(q);
          const matchClass = (targetClass?.name || '').toLowerCase().includes(q);
          if (!matchName && !matchCode && !matchClass) return false;
        }
        return true;
      })
      .map((st) => {
        const cleanStId = (st.id || '').toLowerCase().trim();
        const cleanStCode = (st.studentCode || '').toLowerCase().trim();
        const targetClass = allClasses.find((c) => c.id === st.classId || (!st.classId && c.id === 'cls-11a2')) || classInfo;

        const appt = rawAppointments.find(
          (a) =>
            (a.classId === targetClass.id || (!a.classId && targetClass.id === 'cls-11a2')) &&
            ((a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
              (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode))
        );
        const isOfficer = !!appt;
        const effectiveRole = appt?.role || st.officerRole;

        const acc = accounts.find(
          (a) =>
            (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
            (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
            (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
            (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`) ||
            (a.id && a.id.toLowerCase().trim() === cleanStId)
        );

        return {
          student: {
            ...st,
            officerRole: isOfficer ? effectiveRole : undefined,
          },
          targetClass,
          account: acc
            ? {
                ...acc,
                role: (isOfficer ? 'CANBOLOP' : acc.role === 'CANBOLOP' && !isOfficer ? 'HOCSINH' : acc.role) as UserRole,
                officerRole: isOfficer ? effectiveRole : undefined,
              }
            : {
                id: `acc-hs-${st.id}`,
                username: st.studentCode,
                password: '123456',
                fullName: st.fullName,
                role: (isOfficer ? 'CANBOLOP' : 'HOCSINH') as UserRole,
                officerRole: isOfficer ? effectiveRole : undefined,
                studentId: st.id,
                studentCode: st.studentCode,
                classId: targetClass.id,
                className: targetClass.name,
                updatedBy: `GVCN ${targetClass.homeroomTeacher || 'Chủ nhiệm'}`,
              },
          appointment: appt,
        };
      });
  }, [allStudents, allClasses, studentGradeFilter, studentClassFilter, searchQuery, accounts, classInfo, officerAppointments]);

  // Filtered GVCN accounts for Admin
  const filteredGvcnAccounts = useMemo(() => {
    return gvcnAccounts.filter((acc) => {
      if (adminGradeFilter !== 'ALL') {
        const cls = allClasses.find((c) => c.id === acc.classId || c.name === acc.className);
        if (cls && String(cls.grade) !== adminGradeFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.username.toLowerCase().includes(q) ||
          (acc.className && acc.className.toLowerCase().includes(q)) ||
          (acc.phoneNumber && acc.phoneNumber.includes(q))
        );
      }
      return true;
    });
  }, [gvcnAccounts, adminGradeFilter, searchQuery, allClasses]);

  // Filtered BGH accounts for Admin
  const filteredBghAccounts = useMemo(() => {
    return bghAccounts.filter((acc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.username.toLowerCase().includes(q) ||
          (acc.phoneNumber && acc.phoneNumber.includes(q))
        );
      }
      return true;
    });
  }, [bghAccounts, searchQuery]);

  // Filtered BCH accounts for Admin
  const filteredBchAccounts = useMemo(() => {
    return bchAccounts.filter((acc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.username.toLowerCase().includes(q) ||
          (acc.phoneNumber && acc.phoneNumber.includes(q))
        );
      }
      return true;
    });
  }, [bchAccounts, searchQuery]);

  // Filtered Admin accounts for Admin
  const filteredAdminAccounts = useMemo(() => {
    return adminAccounts.filter((acc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.username.toLowerCase().includes(q) ||
          (acc.phoneNumber && acc.phoneNumber.includes(q)) ||
          (acc.email && acc.email.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [adminAccounts, searchQuery]);

  // Filtered students for GVCN
  const filteredClassStudents = useMemo(() => {
    return classStudentAccounts.filter(({ student, account }) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          student.fullName.toLowerCase().includes(q) ||
          student.studentCode.toLowerCase().includes(q) ||
          (student.officerRole && student.officerRole.toLowerCase().includes(q)) ||
          (account.username && account.username.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [classStudentAccounts, searchQuery]);

  // Save new password
  const handleSavePassword = async (account: UserAccount) => {
    if (!editingNewPassword.trim()) {
      setToastMessage('Vui lòng nhập mật khẩu mới hợp lệ!');
      return;
    }

    const operator = isAdmin
      ? 'Admin (Quản trị viên)'
      : isBGH
      ? `BGH (${currentUser?.fullName || 'Ban Giám Hiệu'})`
      : `GVCN ${activeGvcnClass.homeroomTeacher || currentUser?.fullName || 'Chủ nhiệm'}`;

    const targetKey = account.id || account.studentId || account.studentCode || account.username;
    const success = await updateAccountPassword(targetKey, editingNewPassword.trim(), operator);

    if (success) {
      setEditingAccountId(null);
      setEditingNewPassword('');
      setToastMessage(`Đã cấp mật khẩu mới cho tài khoản "${account.username}" (${account.fullName}) và đồng bộ máy chủ thành công!`);
      setTimeout(() => setToastMessage(''), 4000);
    }
  };

  // Quick reset password
  const handleQuickReset = async (account: UserAccount, generatedPass: string) => {
    const operator = isAdmin
      ? 'Admin (Quản trị viên)'
      : isBGH
      ? `BGH (${currentUser?.fullName || 'Ban Giám Hiệu'})`
      : `GVCN ${activeGvcnClass.homeroomTeacher || currentUser?.fullName || 'Chủ nhiệm'}`;

    const targetKey = account.id || account.studentId || account.studentCode || account.username;
    const success = await updateAccountPassword(targetKey, generatedPass, operator);
    if (success) {
      setToastMessage(`Đã đặt lại mật khẩu của "${account.fullName}" thành "${generatedPass}" và đồng bộ máy chủ thành công!`);
      setTimeout(() => setToastMessage(''), 4000);
    }
  };

  // Copy credentials
  const handleCopyCredentials = (account: UserAccount) => {
    const text = `Tài khoản: ${account.username} | Mật khẩu: ${account.password} (${account.fullName} - ${account.role === 'GVCN' ? `GVCN ${account.className}` : account.role === 'BGH' ? 'Ban Giám Hiệu' : account.role === 'BCH' ? 'BCH Đoàn Trường' : 'Học sinh'})`;
    navigator.clipboard.writeText(text);
    setCopiedId(account.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Toggle show password
  const toggleShowPassword = (accountId: string) => {
    setShowPasswordMap((prev) => ({
      ...prev,
      [accountId]: !prev[accountId],
    }));
  };

  // Admin Apply Bulk Staff Passwords
  const handleApplyBulkStaffPassword = () => {
    const operator = isBGH
      ? `BGH (${currentUser?.fullName || 'Ban Giám Hiệu'})`
      : 'Admin (Quản trị viên)';

    const count = bulkSetStaffPassword({
      targetRole: bulkStaffTarget,
      strategy: bulkStaffStrategy,
      customPassword: bulkStaffCustomPass,
      updatedBy: operator,
    });

    setIsBulkStaffModalOpen(false);
    setToastMessage(
      `Đã cấp mật khẩu đồng loạt thành công cho ${count} tài khoản ${
        bulkStaffTarget === 'BGH'
          ? 'Ban Giám Hiệu (Hiệu trưởng / Phó HT)'
          : bulkStaffTarget === 'BCH'
          ? 'BCH Đoàn Trường'
          : 'Giáo viên chủ nhiệm'
      }!`
    );
    setTimeout(() => setToastMessage(''), 4500);
  };

  // Admin Create New Staff Account
  const handleCreateStaffAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffUsername.trim() || !newStaffPassword.trim()) {
      setToastMessage('Vui lòng nhập đầy đủ họ tên, tên đăng nhập và mật khẩu!');
      return;
    }

    const selectedCls = allClasses.find((c) => c.id === newStaffClassId);
    const operator = isBGH
      ? `BGH (${currentUser?.fullName || 'Ban Giám Hiệu'})`
      : 'Admin (Quản trị viên)';

    addAccount({
      username: newStaffUsername.trim().toLowerCase(),
      password: newStaffPassword.trim(),
      fullName: newStaffName.trim(),
      role: newStaffRole,
      classId: newStaffRole === 'GVCN' ? newStaffClassId : undefined,
      className: newStaffRole === 'GVCN' ? selectedCls?.name : undefined,
      phoneNumber: newStaffPhone.trim() || undefined,
      email: newStaffEmail.trim() || undefined,
      updatedBy: operator,
    });

    setIsAddStaffModalOpen(false);
    setNewStaffName('');
    setNewStaffUsername('');
    setNewStaffPassword('');
    setNewStaffPhone('');
    setNewStaffEmail('');
    setToastMessage(`Đã tạo tài khoản và cấp mật khẩu cho "${newStaffName}" thành công!`);
    setTimeout(() => setToastMessage(''), 4500);
  };

  // Admin Open Edit Staff Modal
  const openEditStaffModal = (acc: UserAccount) => {
    const matchedClass = allClasses.find(
      (c) => c.id === acc.classId || c.name === acc.className || (acc.fullName && c.homeroomTeacher === acc.fullName)
    );
    const matchedTeacher = (teachers || []).find(
      (t) => t.id === acc.teacherId || (acc.fullName && t.fullName === acc.fullName) || (acc.classId && t.classId === acc.classId)
    );
    const resolvedPhone = acc.phoneNumber || matchedClass?.teacherPhone || matchedTeacher?.phoneNumber || '';
    const resolvedEmail = acc.email || matchedClass?.teacherEmail || matchedTeacher?.email || '';

    setEditingStaffAccount(acc);
    setStaffFormFullName(acc.fullName);
    setStaffFormUsername(acc.username);
    setStaffFormPassword(acc.password);
    setStaffFormPhone(resolvedPhone);
    setStaffFormEmail(resolvedEmail);
    setStaffFormClassId(acc.classId || matchedClass?.id || (allClasses[0]?.id ?? 'cls-10a1'));
  };

  // Admin Save Staff Edit
  const handleSaveStaffEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaffAccount) return;
    if (!staffFormFullName.trim() || !staffFormUsername.trim() || !staffFormPassword.trim()) {
      setToastMessage('Vui lòng điền đầy đủ họ tên, tên đăng nhập và mật khẩu!');
      return;
    }

    const selectedCls = allClasses.find((c) => c.id === staffFormClassId);
    const operator = isBGH
      ? `BGH (${currentUser?.fullName || 'Ban Giám Hiệu'})`
      : 'Admin (Quản trị viên)';

    const success = updateAccount(editingStaffAccount.id, {
      fullName: staffFormFullName.trim(),
      username: staffFormUsername.trim().toLowerCase(),
      password: staffFormPassword.trim(),
      phoneNumber: staffFormPhone.trim() || undefined,
      email: staffFormEmail.trim() || undefined,
      classId: editingStaffAccount.role === 'GVCN' ? staffFormClassId : undefined,
      className: editingStaffAccount.role === 'GVCN' ? selectedCls?.name : undefined,
      updatedBy: operator,
    });

    if (success) {
      setToastMessage(
        `Đã cập nhật thông tin tài khoản "${staffFormFullName.trim()}" (${
          editingStaffAccount.role === 'BGH' ? 'Ban Giám Hiệu' : 'Giáo viên chủ nhiệm'
        }) thành công!`
      );
      setTimeout(() => setToastMessage(''), 4500);
      setEditingStaffAccount(null);
      // Trigger cloud synchronization immediately
      syncCloudNow().catch((err) => console.warn('Sync error after staff edit:', err));
    }
  };

  // Admin Confirm Delete Staff Account
  const handleConfirmDeleteStaff = () => {
    if (!deletingStaffAccount) return;
    const targetName = deletingStaffAccount.fullName || deletingStaffAccount.username;
    const roleText = deletingStaffAccount.role === 'BGH' ? 'cán bộ Ban Giám Hiệu' : 'Giáo viên chủ nhiệm';
    
    deleteAccount(deletingStaffAccount.id);
    setToastMessage(`Đã xóa thành công ${roleText}: "${targetName}" khỏi hệ thống!`);
    setTimeout(() => setToastMessage(''), 4500);
    setDeletingStaffAccount(null);
  };

  // GVCN Apply Bulk Student Password
  const handleApplyStudentBulkPassword = () => {
    const teacherName = currentUser?.fullName || activeGvcnClass.homeroomTeacher || 'Chủ nhiệm';
    const count = bulkSetClassPassword({
      classId: activeGvcnClass.id,
      strategy: studentBulkStrategy,
      customPassword: studentBulkCustomPass,
      roles: includeOfficers ? ['HOCSINH', 'CANBOLOP'] : ['HOCSINH'],
      updatedBy: `GVCN ${teacherName}`,
    });

    refreshAllData();
    setIsBulkStudentModalOpen(false);
    setToastMessage(`Đã cấp mật khẩu mới thành công cho ${count} học sinh lớp ${activeGvcnClass.name}!`);
    setTimeout(() => setToastMessage(''), 4500);
  };

  // Export Excel Handover Book for Admin & BGH
  const handleExportAdminStaffExcel = () => {
    ExportService.exportStaffAccountsToExcel(bghAccounts, gvcnAccounts);
    setToastMessage('Đã xuất sổ bàn giao tài khoản & mật khẩu BGH và GVCN ra file Excel!');
    setTimeout(() => setToastMessage(''), 4500);
  };

  // Export Excel for GVCN Class
  const handleExportGvcnClassExcel = () => {
    const accountList = classStudentAccounts.map((item) => item.account);
    ExportService.exportAccountsToExcel(accountList, `Lop_${activeGvcnClass.name}`);
    setToastMessage(`Đã xuất danh sách mật khẩu học sinh lớp ${activeGvcnClass.name} ra file Excel!`);
    setTimeout(() => setToastMessage(''), 4500);
  };

  return (
    <div className={`space-y-5 text-slate-800 ${isModal ? 'p-2' : 'pb-12'}`}>
      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-md animate-fade-in">
          <span className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600" />
            {toastMessage}
          </span>
          <button onClick={() => setToastMessage('')} className="p-1 text-emerald-700 hover:text-emerald-950">
            ✕
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CASE 1: QUẢN LÝ TOÀN TRƯỜNG (BAN GIÁM HIỆU & ADMIN) */}
      {/* ========================================================================= */}
      {isSchoolManager && (
        <>
          {/* Header Banner for Admin / BGH */}
          <div className={`p-5 sm:p-6 rounded-3xl text-white shadow-xl relative overflow-hidden ${
            isBGH 
              ? 'bg-gradient-to-r from-rose-950 via-purple-950 to-slate-900' 
              : 'bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900'
          }`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-bold">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>{isBGH ? 'CỔNG BAN GIÁM HIỆU - QUẢN LÝ & CẤP MẬT KHẨU TOÀN TRƯỜNG' : 'TRUNG TÂM PHÂN QUYỀN & CẤP MẬT KHẨU TOÀN TRƯỜNG'}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  {isBGH ? 'Quản Lý & Cấp Mật Khẩu Ban Giám Hiệu & Hội Đồng GVCN' : 'Cấp Mật Khẩu Ban Giám Hiệu & Giáo Viên Chủ Nhiệm'}
                </h2>
                <p className="text-blue-200 text-xs font-medium max-w-2xl">
                  {isBGH ? (
                    <>
                      <strong>Thẩm quyền Ban Giám Hiệu ({currentUser?.fullName || 'BGH'}):</strong> Quản lý toàn trường, giám sát và trực tiếp cấp/đổi mật khẩu cho <strong>MỌI Giáo viên chủ nhiệm</strong> (các khối 10, 11, 12), BCH Đoàn Trường, cũng như tra cứu và hỗ trợ mật khẩu cho học sinh toàn trường. Các GVCN sẽ chịu trách nhiệm chính quản lý và cấp mật khẩu cho học sinh lớp mình.
                    </>
                  ) : (
                    <>
                      <strong>Thẩm quyền Quản trị viên (Admin):</strong> Cấp và quản lý mật khẩu bảo mật cho toàn thể Ban Giám Hiệu (Hiệu trưởng, Phó Hiệu trưởng) và Hội đồng Giáo viên chủ nhiệm các khối lớp. Sau đó GVCN sẽ chịu trách nhiệm cấp mật khẩu cho học sinh lớp mình.
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={() => {
                    setBulkStaffTarget(adminActiveTab === 'BGH' ? 'BGH' : 'GVCN');
                    setBulkStaffCustomPass(adminActiveTab === 'BGH' ? 'bgh@2026' : 'gvcn@2026');
                    setIsBulkStaffModalOpen(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Cấp MK Hàng Loạt</span>
                </button>
                <button
                  onClick={() => setIsAddStaffModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Thêm Cán Bộ / GVCN</span>
                </button>
                <button
                  onClick={handleExportAdminStaffExcel}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                  title="Xuất file Excel gồm 2 Sheet: Ban Giám Hiệu và Giáo Viên Chủ Nhiệm để bàn giao"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Xuất Bàn Giao (Excel)</span>
                </button>
                {onClose && (
                  <button
                    onClick={onClose}
                    className="p-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Admin / BGH Mode Switcher Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setAdminActiveTab('GVCN')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                  adminActiveTab === 'GVCN'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>1. Giáo Viên Chủ Nhiệm ({gvcnAccounts.length})</span>
              </button>

              <button
                onClick={() => setAdminActiveTab('BCH')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                  adminActiveTab === 'BCH'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>2. BCH Đoàn Trường & Cờ Đỏ ({bchAccounts.length})</span>
              </button>

              <button
                onClick={() => setAdminActiveTab('BGH')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                  adminActiveTab === 'BGH'
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <Crown className="w-4 h-4" />
                <span>3. Ban Giám Hiệu ({bghAccounts.length})</span>
              </button>

              <button
                onClick={() => setAdminActiveTab('ALL_STUDENTS')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                  adminActiveTab === 'ALL_STUDENTS'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>4. Học Sinh Toàn Trường ({allStudents.length})</span>
              </button>

              <button
                onClick={() => setAdminActiveTab('ADMIN')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                  adminActiveTab === 'ADMIN'
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <KeyRound className="w-4 h-4" />
                <span>5. Quản Trị Viên ({adminAccounts.length})</span>
              </button>
            </div>

            <button
              onClick={() => setShowAllPasswords(!showAllPasswords)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 cursor-pointer"
            >
              {showAllPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showAllPasswords ? 'Ẩn tất cả mật khẩu' : 'Hiện tất cả mật khẩu'}</span>
            </button>
          </div>

          {/* Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    adminActiveTab === 'BGH'
                      ? 'Tìm theo tên Hiệu trưởng, Phó Hiệu trưởng, tài khoản...'
                      : adminActiveTab === 'BCH'
                      ? 'Tìm theo tên cán bộ BCH Đoàn, Cờ đỏ, số điện thoại, tài khoản...'
                      : adminActiveTab === 'ALL_STUDENTS'
                      ? 'Tìm học sinh theo tên, mã học sinh, lớp...'
                      : adminActiveTab === 'ADMIN'
                      ? 'Tìm theo tên Quản trị viên, tài khoản, số điện thoại, email...'
                      : 'Tìm theo tên GVCN, lớp, số điện thoại, tài khoản...'
                  }
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>

              {adminActiveTab === 'GVCN' && (
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <span className="text-xs font-bold text-slate-600 whitespace-nowrap">Khối lớp:</span>
                  <select
                    value={adminGradeFilter}
                    onChange={(e) => setAdminGradeFilter(e.target.value)}
                    className="w-full md:w-auto px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold outline-none cursor-pointer"
                  >
                    <option value="ALL">Tất cả các khối</option>
                    <option value="10">Khối 10</option>
                    <option value="11">Khối 11</option>
                    <option value="12">Khối 12</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* TAB 1: BGH ACCOUNTS TABLE */}
          {adminActiveTab === 'BGH' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 bg-rose-50/70 border-b border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <Crown className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm">Danh Sách Thành Viên Ban Giám Hiệu</h3>
                    <p className="text-[11px] text-slate-500">
                      Admin có quyền thay đổi tên, chức danh, cấp mật khẩu và thêm/bớt cán bộ Ban Giám Hiệu
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-extrabold text-xs">
                    {filteredBghAccounts.length} Lãnh Đạo
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewStaffRole('BGH');
                      setNewStaffName('');
                      setNewStaffUsername('');
                      setNewStaffPassword('bgh@2026');
                      setNewStaffPhone('');
                      setNewStaffEmail('');
                      setIsAddStaffModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    title="Thêm cán bộ Ban Giám Hiệu mới"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Thêm Cán Bộ BGH</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3.5">Họ Và Tên / Chức Danh</th>
                      <th className="p-3.5">Tên Đăng Nhập</th>
                      <th className="p-3.5">Thẩm Quyền & Liên Hệ</th>
                      <th className="p-3.5 text-center">Mật Khẩu Hiện Tại</th>
                      <th className="p-3.5 text-center">Cấp / Đổi Mật Khẩu</th>
                      <th className="p-3.5 text-center">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBghAccounts.map((acc) => {
                      const isEditing = editingAccountId === acc.id;
                      const isPassVisible = showAllPasswords || showPasswordMap[acc.id] || false;
                      const isCopied = copiedId === acc.id;
                      const isPrincipal = acc.username === 'bgh_hieutruong' || (acc.fullName && acc.fullName.includes('Hiệu Trưởng'));

                      return (
                        <tr key={acc.id} className="hover:bg-rose-50/40 transition-colors">
                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 text-sm">{acc.fullName}</span>
                              {isPrincipal && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-extrabold text-[10px] border border-amber-300">
                                  HIỆU TRƯỞNG
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              Cập nhật cuối: {acc.lastUpdated || '2026-09-01'} • Cấp bởi: {acc.updatedBy || 'Admin'}
                            </div>
                          </td>

                          <td className="p-3.5 font-mono font-bold text-rose-700 text-sm">
                            {acc.username}
                          </td>

                          <td className="p-3.5">
                            <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 font-bold text-[10px] inline-block mb-1">
                              🏫 BAN GIÁM HIỆU
                            </span>
                            {acc.phoneNumber && (
                              <div className="text-[11px] text-slate-600 font-medium">{acc.phoneNumber}</div>
                            )}
                            {acc.email && (
                              <div className="text-[10px] text-slate-400">{acc.email}</div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200">
                              <span className="font-mono font-bold text-slate-900 tracking-wider">
                                {isPassVisible ? acc.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPassword(acc.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title={isPassVisible ? 'Ẩn' : 'Hiện'}
                              >
                                {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>

                          <td className="p-3.5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5 animate-fade-in">
                                <input
                                  type="text"
                                  value={editingNewPassword}
                                  onChange={(e) => setEditingNewPassword(e.target.value)}
                                  placeholder="Mật khẩu mới..."
                                  className="w-36 px-2.5 py-1.5 rounded-lg border border-rose-400 focus:border-rose-600 bg-white font-mono text-xs font-bold outline-none shadow-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSavePassword(acc)}
                                  className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                                  title="Lưu mật khẩu mới"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingAccountId(null);
                                    setEditingNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingAccountId(acc.id);
                                    setEditingNewPassword(acc.password || 'bgh123');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Cấp Mật Khẩu</span>
                                </button>
                                <button
                                  onClick={() => handleQuickReset(acc, 'bgh@2026')}
                                  className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Đặt lại về bgh@2026"
                                >
                                  Reset
                                </button>
                              </div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Sửa thông tin / Đổi tên BGH */}
                              <button
                                type="button"
                                onClick={() => openEditStaffModal(acc)}
                                className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                                title="Đổi tên / Chỉnh sửa thông tin cán bộ BGH"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {/* Xóa bớt BGH */}
                              <button
                                type="button"
                                onClick={() => setDeletingStaffAccount(acc)}
                                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                                title="Xóa cán bộ Ban Giám Hiệu này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Sao chép */}
                              <button
                                onClick={() => handleCopyCredentials(acc)}
                                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                                  isCopied
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title="Sao chép tài khoản và mật khẩu"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: GVCN ACCOUNTS TABLE */}
          {adminActiveTab === 'GVCN' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 bg-purple-50/70 border-b border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm">Danh Sách Giáo Viên Chủ Nhiệm Toàn Trường</h3>
                    <p className="text-[11px] text-slate-500">
                      Admin có quyền thay đổi tên GVCN, điều chuyển lớp, cấp mật khẩu hoặc thêm/bớt giáo viên chủ nhiệm
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 font-extrabold text-xs">
                    {filteredGvcnAccounts.length} Lớp Học
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewStaffRole('GVCN');
                      setNewStaffName('');
                      setNewStaffUsername('');
                      setNewStaffPassword('123456');
                      setNewStaffPhone('');
                      setNewStaffEmail('');
                      setNewStaffClassId(allClasses[0]?.id || 'cls-10a1');
                      setIsAddStaffModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    title="Thêm tài khoản Giáo viên chủ nhiệm mới"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Thêm GVCN Mới</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3.5">Lớp Phụ Trách</th>
                      <th className="p-3.5">Họ Và Tên GVCN</th>
                      <th className="p-3.5">Tên Đăng Nhập (Mã Lớp)</th>
                      <th className="p-3.5">Liên Hệ</th>
                      <th className="p-3.5 text-center">Mật Khẩu Hiện Tại</th>
                      <th className="p-3.5 text-center">Cấp / Đổi Mật Khẩu</th>
                      <th className="p-3.5 text-center">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredGvcnAccounts.map((acc) => {
                      const isEditing = editingAccountId === acc.id;
                      const isPassVisible = showAllPasswords || showPasswordMap[acc.id] || false;
                      const isCopied = copiedId === acc.id;

                      return (
                        <tr key={acc.id} className="hover:bg-purple-50/40 transition-colors">
                          <td className="p-3.5">
                            <span className="px-3 py-1 rounded-xl bg-blue-100 text-blue-900 font-black text-xs border border-blue-200">
                              Lớp {acc.className || '11A2'}
                            </span>
                          </td>

                          <td className="p-3.5">
                            <div className="font-extrabold text-slate-900 text-sm">{acc.fullName}</div>
                            <div className="text-[10px] text-slate-400">
                              Cập nhật bởi: {acc.updatedBy || 'Admin'} ({acc.lastUpdated || '2026-09-01'})
                            </div>
                          </td>

                          <td className="p-3.5 font-mono font-bold text-purple-700 text-sm">
                            {acc.username}
                          </td>

                          <td className="p-3.5 text-slate-600">
                            {(() => {
                              const matchedClass = allClasses.find(
                                (c) => c.id === acc.classId || c.name === acc.className || (acc.fullName && c.homeroomTeacher === acc.fullName)
                              );
                              const matchedTeacher = (teachers || []).find(
                                (t) => t.id === acc.teacherId || (acc.fullName && t.fullName === acc.fullName) || (acc.classId && t.classId === acc.classId)
                              );
                              const displayPhone = acc.phoneNumber || matchedClass?.teacherPhone || matchedTeacher?.phoneNumber || '';
                              const displayEmail = acc.email || matchedClass?.teacherEmail || matchedTeacher?.email || '';

                              return (
                                <>
                                  <div className="font-semibold text-slate-700">{displayPhone || 'Chưa cập nhật'}</div>
                                  {displayEmail && <div className="text-[10px] text-slate-400">{displayEmail}</div>}
                                </>
                              );
                            })()}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200">
                              <span className="font-mono font-bold text-slate-900 tracking-wider">
                                {isPassVisible ? acc.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPassword(acc.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title={isPassVisible ? 'Ẩn' : 'Hiện'}
                              >
                                {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>

                          <td className="p-3.5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5 animate-fade-in">
                                <input
                                  type="text"
                                  value={editingNewPassword}
                                  onChange={(e) => setEditingNewPassword(e.target.value)}
                                  placeholder="Mật khẩu mới..."
                                  className="w-36 px-2.5 py-1.5 rounded-lg border border-purple-400 focus:border-purple-600 bg-white font-mono text-xs font-bold outline-none shadow-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSavePassword(acc)}
                                  className="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer"
                                  title="Lưu mật khẩu mới"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingAccountId(null);
                                    setEditingNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingAccountId(acc.id);
                                    setEditingNewPassword(acc.password || '123456');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Cấp Mật Khẩu</span>
                                </button>
                                <button
                                  onClick={() => {
                                    const defaultPass = acc.username.toLowerCase();
                                    handleQuickReset(acc, defaultPass);
                                  }}
                                  className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Đặt lại mật khẩu theo mã lớp"
                                >
                                  Mã lớp
                                </button>
                              </div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Sửa họ tên GVCN, lớp phụ trách, thông tin */}
                              <button
                                type="button"
                                onClick={() => openEditStaffModal(acc)}
                                className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                                title="Đổi tên GVCN / Điều chuyển lớp / Sửa thông tin"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {/* Xóa bớt GVCN */}
                              <button
                                type="button"
                                onClick={() => setDeletingStaffAccount(acc)}
                                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                                title="Xóa tài khoản Giáo viên chủ nhiệm này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Sao chép */}
                              <button
                                onClick={() => handleCopyCredentials(acc)}
                                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                                  isCopied
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title="Sao chép tài khoản và mật khẩu"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: BCH ĐOÀN TRƯỜNG & BAN THI ĐUA CỜ ĐỎ TABLE */}
          {adminActiveTab === 'BCH' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 bg-blue-50/70 border-b border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm">BCH Đoàn Trường & Ban Thi Đua Cờ Đỏ</h3>
                    <p className="text-[11px] text-slate-500">
                      Admin quản lý, thay đổi mật khẩu và phân quyền chấm điểm thi đua, cờ đỏ cho cán bộ Đoàn trường
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-extrabold text-xs">
                    {filteredBchAccounts.length} Tài Khoản
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewStaffRole('BCH');
                      setNewStaffName('');
                      setNewStaffUsername('');
                      setNewStaffPassword('bch123');
                      setNewStaffPhone('');
                      setNewStaffEmail('');
                      setIsAddStaffModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    title="Thêm cán bộ BCH Đoàn trường mới"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Thêm Cán Bộ BCH</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3.5">Họ Và Tên / Bộ Phận</th>
                      <th className="p-3.5">Tên Đăng Nhập</th>
                      <th className="p-3.5">Nhiệm Vụ & Liên Hệ</th>
                      <th className="p-3.5 text-center">Mật Khẩu Hiện Tại</th>
                      <th className="p-3.5 text-center">Cấp / Đổi Mật Khẩu</th>
                      <th className="p-3.5 text-center">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredBchAccounts.map((acc) => {
                      const isEditing = editingAccountId === acc.id;
                      const isPassVisible = showAllPasswords || showPasswordMap[acc.id] || false;
                      const isCopied = copiedId === acc.id;

                      return (
                        <tr key={acc.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 text-sm">{acc.fullName}</span>
                              <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-extrabold text-[10px] border border-blue-300">
                                ĐOÀN TRƯỜNG
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              Cập nhật: {acc.lastUpdated || '2026-09-01'} • Cấp bởi: {acc.updatedBy || 'Admin'}
                            </div>
                          </td>

                          <td className="p-3.5 font-mono font-bold text-blue-700 text-sm">
                            {acc.username}
                          </td>

                          <td className="p-3.5">
                            <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[10px] inline-block mb-1">
                              🛡️ BAN THI ĐUA CỜ ĐỎ
                            </span>
                            {acc.phoneNumber && (
                              <div className="text-[11px] text-slate-600 font-medium">{acc.phoneNumber}</div>
                            )}
                            {acc.email && (
                              <div className="text-[10px] text-slate-400">{acc.email}</div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200">
                              <span className="font-mono font-bold text-slate-900 tracking-wider">
                                {isPassVisible ? acc.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPassword(acc.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title={isPassVisible ? 'Ẩn' : 'Hiện'}
                              >
                                {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>

                          <td className="p-3.5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5 animate-fade-in">
                                <input
                                  type="text"
                                  value={editingNewPassword}
                                  onChange={(e) => setEditingNewPassword(e.target.value)}
                                  placeholder="Mật khẩu mới..."
                                  className="w-36 px-2.5 py-1.5 rounded-lg border border-blue-400 focus:border-blue-600 bg-white font-mono text-xs font-bold outline-none shadow-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSavePassword(acc)}
                                  className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                                  title="Lưu mật khẩu mới và đồng bộ máy chủ"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingAccountId(null);
                                    setEditingNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingAccountId(acc.id);
                                    setEditingNewPassword(acc.password || 'bch123');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Cấp Mật Khẩu</span>
                                </button>
                                <button
                                  onClick={() => handleQuickReset(acc, 'bch123')}
                                  className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Đặt lại mật khẩu mặc định bch123"
                                >
                                  bch123
                                </button>
                              </div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Sửa thông tin */}
                              <button
                                type="button"
                                onClick={() => openEditStaffModal(acc)}
                                className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-colors cursor-pointer"
                                title="Sửa họ tên, thông tin cán bộ BCH"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {/* Xóa tài khoản */}
                              <button
                                type="button"
                                onClick={() => setDeletingStaffAccount(acc)}
                                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                                title="Xóa tài khoản này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>

                              {/* Sao chép */}
                              <button
                                onClick={() => handleCopyCredentials(acc)}
                                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                                  isCopied
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title="Sao chép tài khoản và mật khẩu"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {/* TAB 4: HỌC SINH TOÀN TRƯỜNG / CÁC LỚP TABLE (DÀNH CHO BGH & ADMIN) */}
          {adminActiveTab === 'ALL_STUDENTS' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 bg-emerald-50/70 border-b border-emerald-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm">
                      Giám Sát & Cấp Mật Khẩu Học Sinh Toàn Trường
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {isBGH ? 'Ban Giám Hiệu' : 'Admin'} có thể tra cứu tài khoản, mật khẩu và hỗ trợ cấp lại mật khẩu cho học sinh của bất kỳ lớp nào
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Grade Filter */}
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                    <span className="text-[11px] font-bold text-slate-500 px-2">Khối:</span>
                    {['ALL', '10', '11', '12'].map((gr) => (
                      <button
                        key={gr}
                        onClick={() => {
                          setStudentGradeFilter(gr);
                          setStudentClassFilter('ALL');
                        }}
                        className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                          studentGradeFilter === gr
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {gr === 'ALL' ? 'Tất cả' : `Khối ${gr}`}
                      </button>
                    ))}
                  </div>

                  {/* Class Filter */}
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 outline-none cursor-pointer"
                  >
                    <option value="ALL">-- Tất cả các lớp --</option>
                    {allClasses
                      .filter((c) => studentGradeFilter === 'ALL' || String(c.grade) === studentGradeFilter)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Lớp {c.name} (GVCN: {c.homeroomTeacher})
                        </option>
                      ))}
                  </select>

                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-xs">
                    {schoolStudentAccounts.length} Học Sinh
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      const list = schoolStudentAccounts.map((item) => item.account);
                      ExportService.exportAccountsToExcel(list, 'MatKhau_HocSinh_ToanTruong');
                      setToastMessage('Đã xuất danh sách mật khẩu học sinh ra file Excel!');
                      setTimeout(() => setToastMessage(''), 4000);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Xuất Excel</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="p-3.5">Họ Và Tên Học Sinh</th>
                      <th className="p-3.5">Lớp & GVCN</th>
                      <th className="p-3.5">Chức Vụ</th>
                      <th className="p-3.5">Tên Đăng Nhập</th>
                      <th className="p-3.5 text-center">Mật Khẩu Hiện Tại</th>
                      <th className="p-3.5 text-center">Cấp / Đổi Mật Khẩu</th>
                      <th className="p-3.5 text-center">Sao Chép</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schoolStudentAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-500">
                          Không tìm thấy học sinh nào phù hợp với bộ lọc.
                        </td>
                      </tr>
                    ) : (
                      schoolStudentAccounts.map(({ student, targetClass, account }) => {
                        const isEditing = editingAccountId === account.id;
                        const isPassVisible = showAllPasswords || showPasswordMap[account.id] || false;
                        const isCopied = copiedId === account.id;

                        return (
                          <tr key={account.id} className="hover:bg-emerald-50/40 transition-colors">
                            <td className="p-3.5">
                              <div className="font-extrabold text-slate-900 text-sm">{student.fullName}</div>
                              <div className="font-mono text-[11px] text-slate-500">Mã HS: {student.studentCode}</div>
                            </td>

                            <td className="p-3.5">
                              <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 font-black text-xs border border-blue-200">
                                Lớp {targetClass.name}
                              </span>
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                GVCN: {targetClass.homeroomTeacher}
                              </div>
                            </td>

                            <td className="p-3.5">
                              {student.officerRole ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-200">
                                  {student.officerRole}
                                </span>
                              ) : (
                                <span className="text-slate-400 text-xs">Học sinh</span>
                              )}
                            </td>

                            <td className="p-3.5 font-mono font-bold text-slate-700 text-xs">
                              {account.username}
                            </td>

                            <td className="p-3.5 text-center font-mono">
                              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200">
                                <span className="font-bold text-xs text-slate-900">
                                  {isPassVisible ? account.password : '••••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleShowPassword(account.id)}
                                  className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                                >
                                  {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </td>

                            <td className="p-3.5 text-center">
                              {isEditing ? (
                                <div className="flex items-center justify-center gap-1.5">
                                  <input
                                    type="text"
                                    value={editingNewPassword}
                                    onChange={(e) => setEditingNewPassword(e.target.value)}
                                    placeholder="Nhập MK mới..."
                                    className="px-2.5 py-1 rounded-lg border border-blue-400 text-xs font-mono font-bold w-28 outline-none"
                                    autoFocus
                                  />
                                  <button
                                    onClick={() => handleSavePassword(account)}
                                    className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs cursor-pointer"
                                    title="Lưu mật khẩu mới"
                                  >
                                    <Save className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingAccountId(null);
                                      setEditingNewPassword('');
                                    }}
                                    className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs cursor-pointer"
                                    title="Hủy"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      setEditingAccountId(account.id);
                                      setEditingNewPassword(account.password || '123456');
                                    }}
                                    className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                    <span>Đổi MK</span>
                                  </button>
                                  <button
                                    onClick={() => handleQuickReset(account, '123456')}
                                    className="px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                    title="Đặt lại về mặc định 123456"
                                  >
                                    123456
                                  </button>
                                </div>
                              )}
                            </td>

                            <td className="p-3.5 text-center">
                              <button
                                onClick={() => handleCopyCredentials(account)}
                                className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                                  isCopied
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title="Sao chép tài khoản và mật khẩu"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: ADMIN ACCOUNT & PASSWORD */}
          {adminActiveTab === 'ADMIN' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/30 border border-indigo-400/40 text-indigo-300 flex items-center justify-center font-bold shadow-xs">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-white text-sm">Tài Khoản Quản Trị Viên (Admin)</h3>
                    <p className="text-[11px] text-slate-300">
                      Tài khoản Root có toàn quyền quản trị, bảo mật và cấu hình toàn bộ hệ thống
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAdminPasswordModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Đổi Mật Khẩu Admin</span>
                </button>
              </div>

              <div className="p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredAdminAccounts.map((acc) => {
                    const isPassVisible = showAllPasswords || showPasswordMap[acc.id] || false;
                    const isCopied = copiedId === acc.id;
                    const isEditing = editingAccountId === acc.id;

                    return (
                      <div
                        key={acc.id}
                        className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-indigo-50/40 border border-slate-200 shadow-xs space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold shadow-xs">
                              <ShieldCheck className="w-5 h-5 text-indigo-400" />
                            </div>
                            <div>
                              <h4 className="font-extrabold text-slate-900 text-sm">{acc.fullName}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                                ROOT ADMIN
                              </span>
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {acc.username}
                          </span>
                        </div>

                        <div className="space-y-2 text-xs border-t border-slate-200/80 pt-3">
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-slate-500">Tên đăng nhập:</span>
                            <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                              {acc.username}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-slate-500">Mật khẩu:</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                                {isPassVisible ? acc.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPassword(acc.id)}
                                className="text-slate-400 hover:text-slate-700 p-0.5"
                                title={isPassVisible ? 'Ẩn' : 'Hiện'}
                              >
                                {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-slate-500">Số điện thoại:</span>
                            <span className="font-semibold text-slate-800">{acc.phoneNumber || '0919566710'}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span className="text-slate-500">Email:</span>
                            <span className="font-semibold text-slate-800">{acc.email || 'votrietqt@gmail.com'}</span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200/80">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5 animate-fade-in py-1">
                              <input
                                type="text"
                                value={editingNewPassword}
                                onChange={(e) => setEditingNewPassword(e.target.value)}
                                placeholder="Mật khẩu Admin mới (>= 6 ký tự)..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-indigo-500 focus:ring-2 focus:ring-indigo-200 bg-white font-mono text-xs font-bold outline-none shadow-xs"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSavePassword(acc)}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                                title="Lưu mật khẩu mới và đồng bộ vĩnh viễn"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Lưu</span>
                              </button>
                              <button
                                onClick={() => {
                                  setEditingAccountId(null);
                                  setEditingNewPassword('');
                                }}
                                className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                title="Hủy"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setIsAdminPasswordModalOpen(true)}
                                className="flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                                <span>Đổi Mật Khẩu & TT Admin</span>
                              </button>

                              <button
                                onClick={() => {
                                  setEditingAccountId(acc.id);
                                  setEditingNewPassword(acc.password || 'admin123');
                                }}
                                className="py-2 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                title="Đổi nhanh mật khẩu Admin ngay tại đây"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                                <span>Đổi nhanh</span>
                              </button>

                              <button
                                onClick={() => handleCopyCredentials(acc)}
                                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                                  isCopied
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                    : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                                title="Sao chép thông tin đăng nhập"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* CASE 2: GVCN (GIÁO VIÊN CHỦ NHIỆM) - CẤP MẬT KHẨU CHO HỌC SINH CỦA LỚP */}
      {/* ========================================================================= */}
      {isGVCN && (
        <>
          {/* Header Banner for GVCN */}
          <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white shadow-xl relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-bold">
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span>CỔNG CẤP MẬT KHẨU HỌC SINH LỚP {activeGvcnClass.name}</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  Cấp & Quản Lý Mật Khẩu Học Sinh Lớp {activeGvcnClass.name}
                </h2>
                <p className="text-blue-100 text-xs font-medium max-w-2xl">
                  <strong>Giáo viên chủ nhiệm: {activeGvcnClass.homeroomTeacher || currentUser?.fullName || 'Chủ nhiệm'}</strong> — Thầy/cô có toàn quyền cấp mật khẩu tùy ý cho từng em hoặc cấp hàng loạt cho cả lớp (theo Mã học sinh, Ngày sinh hoặc Mật khẩu chung của lớp) và in phiếu bàn giao cho học sinh.
                </p>

                {allClasses.length > 1 && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-blue-200 font-bold">Chọn lớp quản lý:</span>
                    <select
                      value={selectedGvcnClassId}
                      onChange={(e) => setSelectedGvcnClassId(e.target.value)}
                      className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 outline-none backdrop-blur-xs cursor-pointer"
                    >
                      {allClasses.map((c) => (
                        <option key={c.id} value={c.id} className="text-slate-900 font-bold">
                          Lớp {c.name} - GVCN: {c.homeroomTeacher}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={() => setIsTeacherProfileModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer border border-white/30"
                  title="Tự thay đổi thông tin cá nhân GVCN & lưu máy chủ"
                >
                  <UserCog className="w-4 h-4 text-amber-300" />
                  <span>Sửa Thông Tin GVCN</span>
                </button>
                <button
                  onClick={() => setIsShareModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Chia Sẻ & Đồng Bộ Link</span>
                </button>
                <button
                  onClick={() => setIsBulkStudentModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Cấp Mật Khẩu Cho Cả Lớp</span>
                </button>
                <button
                  onClick={() => setIsOfficerAppointmentModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                  title="GVCN bổ nhiệm hoặc điều chỉnh cán bộ lớp"
                >
                  <ShieldCheck className="w-4 h-4 text-purple-200" />
                  <span>Bổ Nhiệm Cán Bộ Lớp</span>
                </button>
                <button
                  onClick={() => setIsPrintSlipsModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Phiếu Cấp MK Cho Lớp</span>
                </button>
                <button
                  onClick={handleExportGvcnClassExcel}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất Excel Mật Khẩu</span>
                </button>
                {onClose && (
                  <button
                    onClick={onClose}
                    className="p-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Stats & Search Bar for GVCN */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm học sinh theo họ tên, mã HS, chức vụ cán bộ lớp..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 text-slate-900 text-xs font-medium outline-none transition-all"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowAllPasswords(!showAllPasswords)}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 cursor-pointer"
                >
                  {showAllPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showAllPasswords ? 'Ẩn tất cả mật khẩu' : 'Hiện tất cả mật khẩu'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  Sĩ số lớp: <strong className="text-slate-900 font-bold">{classStudentAccounts.length}</strong> học sinh | Hiển thị: <strong className="text-blue-600 font-bold">{filteredClassStudents.length}</strong> em
                </span>
                <span className="text-slate-300">|</span>
                <span>
                  Cán bộ lớp bổ nhiệm: <strong className="text-purple-700 font-bold">{currentClassOfficers.length}</strong> em
                </span>
                {currentClassOfficers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 ml-1">
                    {currentClassOfficers.map((o) => (
                      <span
                        key={o.studentId}
                        className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-900 border border-purple-200 text-[10px] font-bold flex items-center gap-1 shadow-2xs"
                      >
                        <ShieldCheck className="w-2.5 h-2.5 text-purple-600" />
                        <span>{o.studentName} ({o.role})</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-slate-600 font-medium">
                🛡️ Quyền hạn: GVCN {activeGvcnClass.homeroomTeacher || currentUser?.fullName || 'Chủ nhiệm'} trực tiếp phụ trách cấp mật khẩu cho lớp {activeGvcnClass.name}
              </div>
            </div>
          </div>

          {/* Student Password Table for GVCN */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="p-3.5 w-12 text-center">STT</th>
                    <th className="p-3.5">Học Sinh / Mã HS</th>
                    <th className="p-3.5">Chức Vụ</th>
                    <th className="p-3.5">Tên Đăng Nhập</th>
                    <th className="p-3.5 text-center">Mật Khẩu Hiện Tại</th>
                    <th className="p-3.5 text-center">Cấp / Đổi Mật Khẩu</th>
                    <th className="p-3.5 text-center">Sao Chép</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClassStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        <p className="font-bold text-sm">Không tìm thấy học sinh phù hợp</p>
                        <p className="text-xs mt-1">Hãy thử xóa từ khóa tìm kiếm để xem toàn bộ danh sách lớp.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredClassStudents.map(({ student, account, appointment }, index) => {
                      const isEditing = editingAccountId === account.id;
                      const isPassVisible = showAllPasswords || showPasswordMap[account.id] || false;
                      const isCopied = copiedId === account.id;
                      const effectiveOfficerRole = appointment?.role || student.officerRole;

                      return (
                        <tr key={student.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="p-3.5 text-center font-bold text-slate-500">
                            {index + 1}
                          </td>

                          <td className="p-3.5">
                            <div className="font-extrabold text-slate-900 text-sm">{student.fullName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">Mã HS: {student.studentCode}</div>
                            {account.updatedBy && (
                              <div className="text-[10px] text-slate-400">Cấp bởi: {account.updatedBy}</div>
                            )}
                          </td>

                          <td className="p-3.5">
                            {effectiveOfficerRole ? (
                              <div className="flex flex-col gap-0.5">
                                <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-purple-900 border border-purple-300 font-extrabold text-[10px] flex items-center gap-1.5 w-fit shadow-2xs">
                                  <ShieldCheck className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                                  <span>{effectiveOfficerRole}</span>
                                </span>
                                <span className="text-[9.5px] text-purple-700/80 font-medium">
                                  {appointment?.appointedBy ? `GVCN: ${appointment.appointedBy}` : 'Cán bộ lớp chính thức'}
                                </span>
                              </div>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 font-semibold text-[10px]">
                                Học sinh
                              </span>
                            )}
                          </td>

                          <td className="p-3.5 font-mono font-bold text-blue-700 text-sm">
                            {account.username}
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-200">
                              <span className="font-mono font-bold text-slate-900 tracking-wider">
                                {isPassVisible ? account.password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleShowPassword(account.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title={isPassVisible ? 'Ẩn' : 'Hiện'}
                              >
                                {isPassVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>

                          <td className="p-3.5 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5 animate-fade-in">
                                <input
                                  type="text"
                                  value={editingNewPassword}
                                  onChange={(e) => setEditingNewPassword(e.target.value)}
                                  placeholder="Mật khẩu mới..."
                                  className="w-32 px-2.5 py-1.5 rounded-lg border border-blue-400 focus:border-blue-600 bg-white font-mono text-xs font-bold outline-none shadow-xs"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleSavePassword(account)}
                                  className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                                  title="Lưu mật khẩu mới"
                                >
                                  <Save className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingAccountId(null);
                                    setEditingNewPassword('');
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingAccountId(account.id);
                                    setEditingNewPassword(account.password || student.studentCode.toLowerCase());
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Đổi Mật Khẩu</span>
                                </button>
                                <button
                                  onClick={() => {
                                    let dobPass = student.studentCode.toLowerCase();
                                    if (student.dob) {
                                      const parts = student.dob.split(/[-/.]/);
                                      if (parts.length === 3 && parts[0].length === 4) {
                                        dobPass = `${parts[2].padStart(2, '0')}${parts[1].padStart(2, '0')}${parts[0]}`;
                                      } else {
                                        dobPass = student.dob.replace(/\D/g, '');
                                      }
                                    }
                                    handleQuickReset(account, dobPass);
                                  }}
                                  className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                                  title="Đặt lại theo ngày sinh"
                                >
                                  Ngày sinh
                                </button>
                              </div>
                            )}
                          </td>

                          <td className="p-3.5 text-center">
                            <button
                              onClick={() => handleCopyCredentials(account)}
                              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                                isCopied
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                              title="Sao chép tài khoản và mật khẩu"
                            >
                              {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: ADMIN & BGH - CẤP MẬT KHẨU HÀNG LOẠT CHO BGH HOẶC GVCN */}
      {/* ========================================================================= */}
      {isBulkStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Admin Cấp Mật Khẩu Hàng Loạt</h3>
                  <p className="text-xs text-slate-500">Áp dụng quy tắc mật khẩu cho toàn bộ Ban Giám Hiệu hoặc GVCN</p>
                </div>
              </div>
              <button onClick={() => setIsBulkStaffModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Target Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">ĐỐI TƯỢNG ÁP DỤNG:</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBulkStaffTarget('GVCN');
                    setBulkStaffCustomPass('gvcn@2026');
                  }}
                  className={`p-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    bulkStaffTarget === 'GVCN'
                      ? 'bg-purple-50 border-purple-400 text-purple-800 ring-2 ring-purple-500/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 text-purple-600" />
                  <span>GVCN ({gvcnAccounts.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBulkStaffTarget('BCH');
                    setBulkStaffCustomPass('bch@2026');
                  }}
                  className={`p-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    bulkStaffTarget === 'BCH'
                      ? 'bg-blue-50 border-blue-400 text-blue-800 ring-2 ring-blue-500/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span>BCH Đoàn ({bchAccounts.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBulkStaffTarget('BGH');
                    setBulkStaffCustomPass('bgh@2026');
                  }}
                  className={`p-3 rounded-2xl border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    bulkStaffTarget === 'BGH'
                      ? 'bg-rose-50 border-rose-400 text-rose-800 ring-2 ring-rose-500/20'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <Crown className="w-4 h-4 text-rose-600" />
                  <span>BGH ({bghAccounts.length})</span>
                </button>
              </div>
            </div>

            {/* Strategy Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">QUY TẮC MẬT KHẨU:</label>
              <div className="space-y-2 text-xs">
                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    bulkStaffStrategy === 'custom'
                      ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="bulkStaffStrat"
                    checked={bulkStaffStrategy === 'custom'}
                    onChange={() => setBulkStaffStrategy('custom')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div className="flex-1 space-y-1.5">
                    <span className="font-bold text-slate-900 block">1. Mật khẩu tùy ý chung (Nhập bất kỳ)</span>
                    <p className="text-[11px] text-slate-500">Tất cả tài khoản được chọn sẽ đổi sang mật khẩu này.</p>
                    {bulkStaffStrategy === 'custom' && (
                      <input
                        type="text"
                        value={bulkStaffCustomPass}
                        onChange={(e) => setBulkStaffCustomPass(e.target.value)}
                        placeholder="Ví dụ: bgh@2026, gvcn@2026..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 font-mono text-xs font-bold text-amber-950 outline-none focus:ring-2 focus:ring-amber-500/30"
                      />
                    )}
                  </div>
                </label>

                {bulkStaffTarget === 'GVCN' && (
                  <label
                    className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                      bulkStaffStrategy === 'classCode'
                        ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="bulkStaffStrat"
                      checked={bulkStaffStrategy === 'classCode'}
                      onChange={() => setBulkStaffStrategy('classCode')}
                      className="mt-0.5 text-amber-600"
                    />
                    <div>
                      <span className="font-bold text-slate-900 block">2. Mật khẩu theo Mã lớp / Tên đăng nhập</span>
                      <p className="text-[11px] text-slate-500">Ví dụ: GVCN 11A2 có mật khẩu là 1211a2 hoặc 11a2.</p>
                    </div>
                  </label>
                )}

                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    bulkStaffStrategy === 'phone'
                      ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="bulkStaffStrat"
                    checked={bulkStaffStrategy === 'phone'}
                    onChange={() => setBulkStaffStrategy('phone')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">3. Mật khẩu theo Số điện thoại cán bộ / giáo viên</span>
                    <p className="text-[11px] text-slate-500">Mật khẩu chính là số điện thoại đã lưu trong hồ sơ nhân sự.</p>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    bulkStaffStrategy === 'random'
                      ? 'bg-amber-50 border-amber-400 text-amber-950 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="bulkStaffStrat"
                    checked={bulkStaffStrategy === 'random'}
                    onChange={() => setBulkStaffStrategy('random')}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">4. Tạo 6 số ngẫu nhiên an toàn</span>
                    <p className="text-[11px] text-slate-500">Hệ thống sinh 6 chữ số ngẫu nhiên riêng cho từng tài khoản.</p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsBulkStaffModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleApplyBulkStaffPassword}
                className="flex-1 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs shadow-md shadow-amber-500/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Xác Nhận Cấp Mật Khẩu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADMIN - THÊM CÁN BỘ BGH HOẶC GVCN MỚI */}
      {/* ========================================================================= */}
      {isAddStaffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-100 border border-blue-200 text-blue-700 flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Thêm Tài Khoản Nhân Sự Mới</h3>
                  <p className="text-xs text-slate-500">Cấp tài khoản và mật khẩu cho BGH hoặc GVCN</p>
                </div>
              </div>
              <button onClick={() => setIsAddStaffModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaffAccount} className="space-y-3 text-xs">
              {/* Role */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">VAI TRÒ NHÂN SỰ:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStaffRole('GVCN')}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs cursor-pointer ${
                      newStaffRole === 'GVCN'
                        ? 'bg-purple-50 border-purple-400 text-purple-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    GV Chủ Nhiệm
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStaffRole('BCH')}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs cursor-pointer ${
                      newStaffRole === 'BCH'
                        ? 'bg-blue-50 border-blue-400 text-blue-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    BCH Đoàn
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewStaffRole('BGH')}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs cursor-pointer ${
                      newStaffRole === 'BGH'
                        ? 'bg-rose-50 border-rose-400 text-rose-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    Ban Giám Hiệu
                  </button>
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">HỌ VÀ TÊN:</label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Ví dụ: Thầy Trần Văn Nam"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Class (if GVCN) */}
              {newStaffRole === 'GVCN' && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">LỚP CHỦ NHIỆM:</label>
                  <select
                    value={newStaffClassId}
                    onChange={(e) => setNewStaffClassId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none cursor-pointer"
                  >
                    {allClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.name} ({c.grade})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Username */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">TÊN ĐĂNG NHẬP:</label>
                <input
                  type="text"
                  required
                  value={newStaffUsername}
                  onChange={(e) => setNewStaffUsername(e.target.value)}
                  placeholder="Ví dụ: bgh_namtv, 1210a1..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-mono text-slate-900 font-bold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Password */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">MẬT KHẨU CẤP LẦN ĐẦU:</label>
                <input
                  type="text"
                  required
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  placeholder="Nhập mật khẩu cấp..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-mono text-slate-900 font-bold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Phone */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">SỐ ĐIỆN THOẠI (TÙY CHỌN):</label>
                <input
                  type="text"
                  value={newStaffPhone}
                  onChange={(e) => setNewStaffPhone(e.target.value)}
                  placeholder="Ví dụ: 0912.345.678"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddStaffModalOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md shadow-blue-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Tạo & Cấp Mật Khẩu</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2.1: ADMIN - CHỈNH SỬA THÔNG TIN / ĐỔI TÊN BGH & GVCN */}
      {/* ========================================================================= */}
      {editingStaffAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                    editingStaffAccount.role === 'BGH'
                      ? 'bg-rose-100 border border-rose-200 text-rose-700'
                      : editingStaffAccount.role === 'BCH'
                      ? 'bg-blue-100 border border-blue-200 text-blue-700'
                      : 'bg-purple-100 border border-purple-200 text-purple-700'
                  }`}
                >
                  {editingStaffAccount.role === 'BGH' ? (
                    <Crown className="w-5 h-5" />
                  ) : editingStaffAccount.role === 'BCH' ? (
                    <Shield className="w-5 h-5" />
                  ) : (
                    <GraduationCap className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {editingStaffAccount.role === 'BGH'
                      ? 'Chỉnh Sửa Cán Bộ Ban Giám Hiệu'
                      : editingStaffAccount.role === 'BCH'
                      ? 'Chỉnh Sửa Cán Bộ BCH Đoàn Trường'
                      : 'Chỉnh Sửa Giáo Viên Chủ Nhiệm'}
                  </h3>
                  <p className="text-xs text-slate-500">Thay đổi họ tên, chức danh, mật khẩu và thông tin liên hệ</p>
                </div>
              </div>
              <button
                onClick={() => setEditingStaffAccount(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStaffEdit} className="space-y-3.5 text-xs">
              {/* Họ và tên */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center justify-between">
                  <span>HỌ VÀ TÊN / DANH XƯNG:</span>
                  <span className="text-[10px] text-blue-600 font-medium">Bắt buộc</span>
                </label>
                <input
                  type="text"
                  required
                  value={staffFormFullName}
                  onChange={(e) => setStaffFormFullName(e.target.value)}
                  placeholder={
                    editingStaffAccount.role === 'BGH'
                      ? 'Ví dụ: Thầy Nguyễn Trọng Tín (Hiệu Trưởng)'
                      : 'Ví dụ: Thầy Võ Văn Triết'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Class Selection for GVCN */}
              {editingStaffAccount.role === 'GVCN' && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">LỚP PHỤ TRÁCH CHỦ NHIỆM:</label>
                  <select
                    value={staffFormClassId}
                    onChange={(e) => setStaffFormClassId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none cursor-pointer focus:bg-white focus:border-purple-500"
                  >
                    {allClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        Lớp {c.name} (Khối {c.grade})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Username */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">TÊN ĐĂNG NHẬP (USERNAME):</label>
                <input
                  type="text"
                  required
                  value={staffFormUsername}
                  onChange={(e) => setStaffFormUsername(e.target.value)}
                  placeholder="bgh_hieutruong, 1210a1..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-mono text-slate-900 font-bold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Password */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">MẬT KHẨU ĐĂNG NHẬP:</label>
                <input
                  type="text"
                  required
                  value={staffFormPassword}
                  onChange={(e) => setStaffFormPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 font-mono text-slate-900 font-bold outline-none focus:bg-white focus:border-blue-500"
                />
              </div>

              {/* Phone */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">SỐ ĐIỆN THOẠI:</label>
                <input
                  type="text"
                  value={staffFormPhone}
                  onChange={(e) => setStaffFormPhone(e.target.value)}
                  placeholder="Ví dụ: 0912.345.678"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:bg-white"
                />
              </div>

              {/* Email */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">EMAIL (TÙY CHỌN):</label>
                <input
                  type="email"
                  value={staffFormEmail}
                  onChange={(e) => setStaffFormEmail(e.target.value)}
                  placeholder="Ví dụ: bgh@thptquocthai.edu.vn"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaffAccount(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md shadow-blue-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Lưu Thay Đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2.2: ADMIN - XÁC NHẬN XÓA / BỚT CÁN BỘ BGH HOẶC GVCN */}
      {/* ========================================================================= */}
      {deletingStaffAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-rose-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-slate-900">
                  Xác Nhận Xóa Cán Bộ?
                </h3>
                <p className="text-xs text-slate-500">
                  Hành động này sẽ xóa tài khoản đăng nhập của cán bộ khỏi hệ thống.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Vai trò:</span>
                <span className="font-extrabold text-rose-800">
                  {deletingStaffAccount.role === 'BGH'
                    ? 'Ban Giám Hiệu'
                    : deletingStaffAccount.role === 'BCH'
                    ? 'BCH Đoàn Trường'
                    : 'Giáo viên chủ nhiệm'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Họ và tên:</span>
                <span className="font-extrabold text-slate-900">{deletingStaffAccount.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tên đăng nhập:</span>
                <span className="font-mono font-bold text-slate-800">{deletingStaffAccount.username}</span>
              </div>
              {deletingStaffAccount.className && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Lớp phụ trách:</span>
                  <span className="font-bold text-purple-700">Lớp {deletingStaffAccount.className}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingStaffAccount(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Không, Giữ Lại
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStaff}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Đồng Ý Xóa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: GVCN - CẤP MẬT KHẨU HÀNG LOẠT CHO HỌC SINH CỦA LỚP */}
      {/* ========================================================================= */}
      {isBulkStudentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 border border-purple-200 text-purple-700 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Cài Đặt Mật Khẩu Cho Lớp {classInfo.name}</h3>
                  <p className="text-xs text-slate-500">GVCN tùy chọn cách cấp mật khẩu cho toàn bộ học sinh</p>
                </div>
              </div>
              <button onClick={() => setIsBulkStudentModalOpen(false)} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Password Strategy Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">LỰA CHỌN QUY TẮC MẬT KHẨU:</label>
              <div className="grid grid-cols-1 gap-2 text-xs">
                {/* 1. Custom password */}
                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    studentBulkStrategy === 'custom'
                      ? 'bg-purple-50 border-purple-400 font-semibold text-purple-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="studentBulkStrat"
                    checked={studentBulkStrategy === 'custom'}
                    onChange={() => setStudentBulkStrategy('custom')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div className="flex-1 space-y-1.5">
                    <span className="font-bold text-slate-900 block">1. Mật khẩu tùy ý chung của lớp</span>
                    <p className="text-[11px] text-slate-500">Tất cả học sinh trong lớp sẽ có chung mật khẩu do thầy/cô đặt.</p>
                    {studentBulkStrategy === 'custom' && (
                      <input
                        type="text"
                        value={studentBulkCustomPass}
                        onChange={(e) => setStudentBulkCustomPass(e.target.value)}
                        placeholder="Ví dụ: 11a2@2026, lop11a2..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-purple-300 font-mono text-xs font-bold text-purple-950 outline-none focus:ring-2 focus:ring-purple-500/30"
                      />
                    )}
                  </div>
                </label>

                {/* 2. Student Code */}
                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    studentBulkStrategy === 'studentCode'
                      ? 'bg-purple-50 border-purple-400 font-semibold text-purple-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="studentBulkStrat"
                    checked={studentBulkStrategy === 'studentCode'}
                    onChange={() => setStudentBulkStrategy('studentCode')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">2. Mật khẩu theo Mã học sinh (Khuyên dùng)</span>
                    <p className="text-[11px] text-slate-500">Mỗi học sinh dùng chính Mã HS của mình làm mật khẩu (VD: 2611A201, 2611A202...).</p>
                  </div>
                </label>

                {/* 3. Date of Birth */}
                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    studentBulkStrategy === 'dob'
                      ? 'bg-purple-50 border-purple-400 font-semibold text-purple-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="studentBulkStrat"
                    checked={studentBulkStrategy === 'dob'}
                    onChange={() => setStudentBulkStrategy('dob')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">3. Mật khẩu theo Ngày sinh (DDMMYYYY)</span>
                    <p className="text-[11px] text-slate-500">Mật khẩu là chuỗi ngày tháng năm sinh của học sinh (VD: 15082009...).</p>
                  </div>
                </label>

                {/* 4. Random 6 numbers */}
                <label
                  className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition-all ${
                    studentBulkStrategy === 'random'
                      ? 'bg-purple-50 border-purple-400 font-semibold text-purple-950'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="studentBulkStrat"
                    checked={studentBulkStrategy === 'random'}
                    onChange={() => setStudentBulkStrategy('random')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">4. Mật khẩu 6 số ngẫu nhiên bảo mật</span>
                    <p className="text-[11px] text-slate-500">Hệ thống sinh 6 số ngẫu nhiên riêng cho từng em.</p>
                  </div>
                </label>
              </div>
            </div>

            {/* Officers sync banner in Bulk Password Modal */}
            <div className="p-3.5 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-2xl border border-purple-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-700" />
                  <span className="font-extrabold text-xs text-purple-900">
                    Cán bộ lớp ({currentClassOfficers.length} em được GVCN bổ nhiệm)
                  </span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-900">
                  <input
                    type="checkbox"
                    checked={includeOfficers}
                    onChange={(e) => setIncludeOfficers(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded cursor-pointer accent-purple-600"
                  />
                  <span>Đổi mật khẩu cả Cán bộ lớp</span>
                </label>
              </div>

              {currentClassOfficers.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-purple-200/60">
                  {currentClassOfficers.map((o) => (
                    <span
                      key={o.studentId}
                      className="px-2 py-0.5 rounded-md bg-white border border-purple-200 text-purple-900 text-[10px] font-bold shadow-2xs"
                    >
                      {o.studentName}: <span className="text-purple-700">{o.role}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-purple-700/80 italic">
                  Lớp chưa có cán bộ lớp nào được bổ nhiệm.
                </p>
              )}

              <p className="text-[11px] text-purple-900/80">
                {includeOfficers
                  ? `✔️ Đang chọn: Mật khẩu mới sẽ áp dụng cho toàn thể lớp (${classStudentAccounts.length} em bao gồm cả ${currentClassOfficers.length} cán bộ lớp).`
                  : `🔒 Đang chọn: Mật khẩu riêng của ${currentClassOfficers.length} cán bộ lớp được giữ nguyên an toàn. Chỉ đổi mật khẩu của ${classStudentAccounts.length - currentClassOfficers.length} học sinh còn lại.`}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsBulkStudentModalOpen(false);
                    setIsOfficerAppointmentModalOpen(true);
                  }}
                  className="text-[11px] text-purple-700 hover:text-purple-900 font-bold underline flex items-center gap-1 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Xem hoặc thay đổi danh sách bổ nhiệm cán bộ lớp của GVCN</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsBulkStudentModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleApplyStudentBulkPassword}
                className="flex-1 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-md shadow-purple-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Áp Dụng Cho Cả Lớp</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: GVCN - IN PHIẾU BÀN GIAO TÀI KHOẢN & MẬT KHẨU HỌC SINH */}
      {/* ========================================================================= */}
      {isPrintSlipsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Printer className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-extrabold text-sm text-white">Phiếu Bàn Giao Tài Khoản & Mật Khẩu Lớp {classInfo.name}</h3>
                  <p className="text-[11px] text-slate-300">Định dạng cắt rời từng phiếu phát cho học sinh</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Ra Giấy (Ctrl + P)</span>
                </button>
                <button
                  onClick={() => setIsPrintSlipsModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Slips Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50 space-y-4 print:p-0 print:bg-white">
              <div className="text-center pb-2 border-b border-slate-200 print:hidden">
                <p className="text-xs text-slate-500 font-medium">
                  Xem trước mẫu phiếu (gồm {classStudentAccounts.length} phiếu học sinh lớp {classInfo.name}). Bấm "In Ra Giấy" để in trực tiếp bằng máy in.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
                {classStudentAccounts.map(({ student, account }, idx) => (
                  <div
                    key={student.id}
                    className="p-4 bg-white rounded-2xl border-2 border-dashed border-slate-300 relative space-y-2 text-xs print:border-black print:rounded-none print:p-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <div>
                        <div className="font-black text-slate-900 text-[11px] uppercase">TRƯỜNG THPT QUỐC THÁI</div>
                        <div className="text-[10px] text-slate-500 font-medium">NĂM HỌC 2026 - 2027</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-black text-[10px]">
                        Lớp {classInfo.name}
                      </span>
                    </div>

                    <div className="text-center py-1">
                      <div className="font-black text-slate-900 text-sm tracking-wide">
                        PHIẾU CẤP MẬT KHẨU ĐĂNG NHẬP
                      </div>
                      <div className="text-[10px] text-slate-500">GVCN: Thầy {classInfo.homeroomTeacher}</div>
                    </div>

                    <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100 font-medium text-[11px] print:bg-white">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Họ và tên:</span>
                        <strong className="text-slate-900">{student.fullName}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Mã học sinh:</span>
                        <strong className="font-mono text-slate-900">{student.studentCode}</strong>
                      </div>
                      {(student.officerRole) && (
                        <div className="flex justify-between items-center bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          <span className="text-purple-800 font-bold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-purple-600" />
                            Chức vụ cán bộ lớp:
                          </span>
                          <strong className="font-extrabold text-purple-900">{student.officerRole}</strong>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-500">Tên đăng nhập:</span>
                        <strong className="font-mono text-blue-700">{account.username}</strong>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-slate-200">
                        <span className="text-slate-700 font-bold">Mật khẩu cấp:</span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 font-mono font-black text-amber-950 text-xs border border-amber-300">
                          {account.password}
                        </span>
                      </div>
                    </div>

                    <div className="text-[9px] text-slate-500 italic pt-1 border-t border-slate-100">
                      * Học sinh bảo quản mật khẩu cẩn thận để tra cứu điểm thi đua, nhận thông báo và tham gia xếp hạng nề nếp.
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
