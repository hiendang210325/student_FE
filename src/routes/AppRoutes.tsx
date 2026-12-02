import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ROUTES } from './paths';
import { MainLayout } from '@/layouts/MainLayout/MainLayout';
import { AuthLayout } from '@/layouts/AuthLayout/AuthLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { GuestRoute } from './GuestRoute';
import { useAuthStore } from '@/store/useAuthStore';

// Tải ngay trang Đăng nhập & Tổng quan để phản hồi tức thì ở lần mở đầu tiên
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage';

// Lazy-load các phân hệ theo từng trang để giảm mạnh dung lượng gói JS ban đầu
const AccountListPage = lazy(() =>
  import('@/features/accounts/pages/AccountListPage').then((m) => ({
    default: m.AccountListPage,
  }))
);
const StudentListPage = lazy(() =>
  import('@/features/students/pages/StudentListPage').then((m) => ({
    default: m.StudentListPage,
  }))
);
const StudentDetailPage = lazy(() =>
  import('@/features/students/pages/StudentDetailPage').then((m) => ({
    default: m.StudentDetailPage,
  }))
);
const ClassListPage = lazy(() =>
  import('@/features/classes/pages/ClassListPage').then((m) => ({
    default: m.ClassListPage,
  }))
);
const ClassDetailPage = lazy(() =>
  import('@/features/classes/pages/ClassDetailPage').then((m) => ({
    default: m.ClassDetailPage,
  }))
);
const SchedulePage = lazy(() =>
  import('@/features/schedule/pages/SchedulePage').then((m) => ({
    default: m.SchedulePage,
  }))
);
const HomeworkPage = lazy(() =>
  import('@/features/homework/pages/HomeworkPage').then((m) => ({
    default: m.HomeworkPage,
  }))
);
const MyAttendancePage = lazy(() =>
  import('@/features/attendance/pages/MyAttendancePage').then((m) => ({
    default: m.MyAttendancePage,
  }))
);
const LeaveRequestsPage = lazy(() =>
  import('@/features/leave-requests/pages/LeaveRequestsPage').then((m) => ({
    default: m.LeaveRequestsPage,
  }))
);
const TuitionPage = lazy(() =>
  import('@/features/tuition/pages/TuitionPage').then((m) => ({
    default: m.TuitionPage,
  }))
);
const TuitionClassDetailPage = lazy(() =>
  import('@/features/tuition/pages/TuitionClassDetailPage').then((m) => ({
    default: m.TuitionClassDetailPage,
  }))
);
const NotificationsPage = lazy(() =>
  import('@/features/notifications/pages/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const AdminProfilePage = lazy(() =>
  import('@/features/profile/pages/AdminProfilePage').then((m) => ({
    default: m.AdminProfilePage,
  }))
);
const StudentProfilePage = lazy(() =>
  import('@/features/profile/pages/StudentProfilePage').then((m) => ({
    default: m.StudentProfilePage,
  }))
);

const RoleBasedProfilePage: React.FC = () => {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const activeRole = useAuthStore((s) => s.activeRole);
  const isStudentView =
    user?.role === 'user' ||
    activeRole === 'student' ||
    location.search.includes('role=student');
  return isStudentView ? <StudentProfilePage /> : <AdminProfilePage />;
};

const PageLoader = () => (
  <div className="relative w-full min-h-[45vh] flex flex-col items-center justify-center gap-3 text-[#6B5560]">
    <div className="fixed top-0 left-0 right-0 h-1 bg-[#FFE0EB] overflow-hidden z-50">
      <div className="h-full w-1/3 bg-[#D6336C] rounded-full animate-pulse" />
    </div>
    <Loader2 className="w-7 h-7 animate-spin text-[#2F6FA8]" />
    <span className="text-[13px] font-bold">Đang mở trang...</span>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Tuyến đường công khai cho khách chưa đăng nhập */}
        <Route element={<AuthLayout />}>
          <Route
            path={ROUTES.LOGIN}
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
        </Route>

        {/* Các tuyến đường yêu cầu đăng nhập bên trong MainLayout */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          {/* Các trang dùng chung theo vai trò (Admin & Học sinh) */}
          <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          <Route path={ROUTES.SCHEDULE} element={<SchedulePage />} />
          <Route path={ROUTES.HOMEWORK} element={<HomeworkPage />} />
          <Route path={ROUTES.MY_ATTENDANCE} element={<MyAttendancePage />} />
          <Route path={ROUTES.LEAVE_REQUESTS} element={<LeaveRequestsPage />} />
          <Route path={ROUTES.TUITION} element={<TuitionPage />} />
          <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
          <Route path={ROUTES.PROFILE} element={<RoleBasedProfilePage />} />

          {/* Các trang quản trị chỉ dành riêng cho Giáo viên (Admin) */}
          <Route
            path={ROUTES.ACCOUNTS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AccountListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENTS}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <StudentListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.STUDENT_DETAIL}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <StudentDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.CLASSES}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ClassListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.CLASS_DETAIL}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ClassDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path={ROUTES.TUITION_CLASS_DETAIL}
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <TuitionClassDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={<Navigate to={ROUTES.PROFILE} replace />}
          />
        </Route>

        {/* Dự phòng 404 */}
        <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
      </Routes>
    </Suspense>
  );
};
