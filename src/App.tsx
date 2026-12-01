import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { BottomNav } from './components/common/BottomNav';
import { LoginPortal } from './components/auth/LoginPortal';
import { GVCNDashboard } from './components/gvcn/GVCNDashboard';
import { StudentManager } from './components/students/StudentManager';
import { AttendanceManager } from './components/attendance/AttendanceManager';
import { CompetitionManager } from './components/competition/CompetitionManager';
import { NotificationAssignmentManager } from './components/notifications/NotificationAssignmentManager';
import { ReportExporter } from './components/reports/ReportExporter';
import { StudentPortal } from './components/portals/StudentPortal';
import { ParentPortal } from './components/portals/ParentPortal';
import { BGHPortal } from './components/portals/BGHPortal';
import { BCHPortal } from './components/portals/BCHPortal';
import { AddScoreModal } from './components/competition/AddScoreModal';
import { ViolationModal } from './components/competition/ViolationModal';
import { AchievementModal } from './components/competition/AchievementModal';
import { TeacherGuide } from './components/guide/TeacherGuide';
import { ClassOfficerPortal } from './components/officer/ClassOfficerPortal';
import { ClassOfficerModal } from './components/officer/ClassOfficerModal';
import { OfficerAppointmentModal } from './components/officer/OfficerAppointmentModal';
import { OfficerAccessRestricted } from './components/officer/OfficerAccessRestricted';
import { AccountPasswordManager } from './components/settings/AccountPasswordManager';
import { ShareClassModal } from './components/common/ShareClassModal';
import { TeacherProfileModal } from './components/profile/TeacherProfileModal';
import { AdminPasswordModal } from './components/profile/AdminPasswordModal';
import { GradebookManager } from './components/gradebook/GradebookManager';
import { OfficerReportToast } from './components/common/OfficerReportToast';
import { FirebaseErrorBoundary } from './components/common/FirebaseErrorBoundary';
import { FooterAdBanner } from './components/common/FooterAdBanner';
import { ResourceShowcase } from './components/ResourceShowcase';

const MainAppLayout: React.FC = () => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    isClassOfficerModalOpen,
    setIsClassOfficerModalOpen,
    isOfficerAppointmentModalOpen,
    setIsOfficerAppointmentModalOpen,
    isShareModalOpen,
    setIsShareModalOpen,
    isTeacherProfileModalOpen,
    setIsTeacherProfileModalOpen,
    isAdminPasswordModalOpen,
    setIsAdminPasswordModalOpen,
    canAccessOfficerReport,
    loginAs,
    isAddScoreOpen,
    setIsAddScoreOpen,
    isViolationOpen,
    setIsViolationOpen,
    isAchievementOpen,
    setIsAchievementOpen,
  } = useApp();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // If no user is logged in, show Login Portal
  if (!currentUser) {
    return (
      <>
        <LoginPortal />
        <ShareClassModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} />
      </>
    );
  }

  // Render view based on user role and active tab
  const renderContent = () => {
    // 1. Role: Cán bộ lớp
    if (currentUser.role === 'CANBOLOP') {
      if (activeTab === 'attendance') return <AttendanceManager />;
      if (activeTab === 'competition') return <CompetitionManager />;
      if (activeTab === 'students') return <StudentManager />;
      if (activeTab === 'notifications') return <NotificationAssignmentManager />;
      if (activeTab === 'guide') {
        return (
          <TeacherGuide
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAddScore={() => setIsClassOfficerModalOpen(true)}
            onOpenAddViolation={() => setIsClassOfficerModalOpen(true)}
            onOpenAddAchievement={() => setIsClassOfficerModalOpen(true)}
          />
        );
      }

      // Check officer appointment access guard
      if (!canAccessOfficerReport) {
        return (
          <OfficerAccessRestricted
            onBackToStudentPortal={() => loginAs('HOCSINH', currentUser.studentId)}
          />
        );
      }
      return <ClassOfficerPortal />;
    }

    // 2. Role: Học sinh
    if (currentUser.role === 'HOCSINH') {
      if (activeTab === 'attendance') {
        return <AttendanceManager />;
      }
      if (activeTab === 'officer_portal') {
        // Enforce RBAC: Only students appointed as officers by GVCN can enter the report section
        if (canAccessOfficerReport) {
          return <ClassOfficerPortal />;
        }
        return (
          <OfficerAccessRestricted
            onBackToStudentPortal={() => setActiveTab('student_portal')}
          />
        );
      }
      if (activeTab === 'competition') return <CompetitionManager />;
      if (activeTab === 'assignments' || activeTab === 'notifications') {
        return <NotificationAssignmentManager />;
      }
      return <StudentPortal />;
    }

    // 3. Role: Phụ huynh
    if (currentUser.role === 'PHUHUYNH') {
      return <ParentPortal />;
    }

    // 4. Role: Ban Chấp Hành Đoàn Trường (BCH)
    if (currentUser.role === 'BCH') {
      if (activeTab === 'attendance') return <AttendanceManager />;
      if (activeTab === 'reports') return <ReportExporter />;
      if (activeTab === 'notifications') return <NotificationAssignmentManager />;
      return <BCHPortal />;
    }

    // 5. Role: Ban Giám Hiệu
    if (currentUser.role === 'BGH') {
      if (activeTab === 'attendance') return <AttendanceManager />;
      if (activeTab === 'reports') {
        return <ReportExporter />;
      }
      if (activeTab === 'gradebook' || activeTab === 'scores') {
        return <GradebookManager />;
      }
      if (activeTab === 'passwords') {
        return <AccountPasswordManager />;
      }
      return <BGHPortal />;
    }

    // 5. Role: Quản trị hệ thống (Admin)
    if (currentUser.role === 'ADMIN') {
      if (activeTab === 'attendance') return <AttendanceManager />;
      if (activeTab === 'passwords') return <AccountPasswordManager />;
      if (activeTab === 'students') return <StudentManager />;
      if (activeTab === 'reports') return <ReportExporter />;
      if (activeTab === 'gradebook' || activeTab === 'scores') return <GradebookManager />;
      return <BGHPortal />;
    }

    // 6. Role: Giáo viên chủ nhiệm (GVCN)
    switch (activeTab) {
      case 'dashboard':
        return (
          <GVCNDashboard
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAddScore={() => setIsAddScoreOpen(true)}
            onOpenAddViolation={() => setIsViolationOpen(true)}
            onOpenAddAchievement={() => setIsAchievementOpen(true)}
          />
        );
      case 'gradebook':
      case 'scores':
        return <GradebookManager />;
      case 'officer_portal':
        return <ClassOfficerPortal />;
      case 'students':
        return <StudentManager />;
      case 'passwords':
      case 'settings':
      case 'account':
        return <AccountPasswordManager />;
      case 'attendance':
        return <AttendanceManager />;
      case 'competition':
      case 'violations':
      case 'achievements':
        return <CompetitionManager />;
      case 'notifications':
      case 'assignments':
        return <NotificationAssignmentManager />;
      case 'reports':
        return <ReportExporter />;
      case 'guide':
        return (
          <TeacherGuide
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAddScore={() => setIsAddScoreOpen(true)}
            onOpenAddViolation={() => setIsViolationOpen(true)}
            onOpenAddAchievement={() => setIsAchievementOpen(true)}
          />
        );
      default:
        return (
          <GVCNDashboard
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAddScore={() => setIsAddScoreOpen(true)}
            onOpenAddViolation={() => setIsViolationOpen(true)}
            onOpenAddAchievement={() => setIsAchievementOpen(true)}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 flex antialiased selection:bg-[#0B5ED7] selection:text-white">
      {/* Vertical Column Sidebar (Sticky on Desktop, Slide-Over Drawer on Mobile) */}
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        onTabChange={(tab) => setActiveTab(tab)}
      />

      {/* Right Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Clean Single-Row VNEDU Top Bar */}
        <Header
          onOpenLogin={() => {}}
          onOpenNotifications={() => setActiveTab('notifications')}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
        />

        {/* Main Workspace Content */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0">
          {renderContent()}
        </main>

        {/* Resources & Learning Tools Showcase */}
        <ResourceShowcase />

        {/* Pedagogical Footer */}
        <footer className="w-full border-t border-slate-200/90 bg-white py-4 px-4 sm:px-6 text-center text-xs text-slate-500 space-y-1">
          <p className="font-semibold text-slate-800">
            © {new Date().getFullYear()} Quản Lý Lớp Học Số · Trường THPT Quốc Thái (Sở GD&ĐT An Giang)
          </p>
          <p className="text-xs text-slate-600">
            Giáo viên chủ nhiệm & Phát triển: <strong className="text-[#0B5ED7] font-semibold">Võ Văn Triết</strong> · SĐT:{' '}
            <a href="tel:0919566710" className="text-[#0B5ED7] font-semibold tabular-nums hover:underline">
              0919566710
            </a>
          </p>
        </footer>

        {/* Compact Responsive Commercial Ad Area (Below Footer, Print-Hidden) */}
        <FooterAdBanner />
      </div>

      {/* Mobile Responsive Bottom Navigation */}
      <BottomNav
        onOpenAddScore={() => setIsAddScoreOpen(true)}
        onOpenAddViolation={() => setIsViolationOpen(true)}
        onOpenAddAchievement={() => setIsAchievementOpen(true)}
      />

      {/* Real-time Corner Notification Toast for Class Officer Reports */}
      <OfficerReportToast />

      {/* Global Quick Action Modals */}
      {isAddScoreOpen && <AddScoreModal isOpen={isAddScoreOpen} onClose={() => setIsAddScoreOpen(false)} />}
      {isViolationOpen && (
        <ViolationModal
          isOpen={isViolationOpen}
          onClose={() => setIsViolationOpen(false)}
          onSwitchToAchievement={() => {
            setIsViolationOpen(false);
            setIsAchievementOpen(true);
          }}
        />
      )}
      {isAchievementOpen && (
        <AchievementModal
          isOpen={isAchievementOpen}
          onClose={() => setIsAchievementOpen(false)}
          onSwitchToViolation={() => {
            setIsAchievementOpen(false);
            setIsViolationOpen(true);
          }}
        />
      )}
      {isClassOfficerModalOpen && <ClassOfficerModal isOpen={isClassOfficerModalOpen} onClose={() => setIsClassOfficerModalOpen(false)} />}
      {isOfficerAppointmentModalOpen && (
        <OfficerAppointmentModal
          isOpen={isOfficerAppointmentModalOpen}
          onClose={() => setIsOfficerAppointmentModalOpen(false)}
        />
      )}
      {isShareModalOpen && <ShareClassModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} />}
      {isTeacherProfileModalOpen && (
        <TeacherProfileModal
          isOpen={isTeacherProfileModalOpen}
          onClose={() => setIsTeacherProfileModalOpen(false)}
        />
      )}
      {isAdminPasswordModalOpen && (
        <AdminPasswordModal
          isOpen={isAdminPasswordModalOpen}
          onClose={() => setIsAdminPasswordModalOpen(false)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <AppProvider>
        <MainAppLayout />
      </AppProvider>
    </FirebaseErrorBoundary>
  );
}
