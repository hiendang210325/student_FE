import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { ROUTES } from './paths';
import { AppRole } from '@/config/constants';

interface ProtectedRouteProps {
  children: React.ReactElement;
  allowedRoles?: AppRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { isAuthenticated, isLoading, user } = useAuthStore();
  const location = useLocation();

  // Giữ giao diện mượt khi đang khôi phục phiên lúc F5 mà chưa có user cache
  if (isLoading && !user) {
    return (
      <div className="min-h-[60vh] w-full flex flex-col items-center justify-center gap-3 text-[#6B5560]">
        <Loader2 className="w-7 h-7 animate-spin text-[#2F6FA8]" />
        <span className="text-xs font-bold">Đang khôi phục phiên đăng nhập...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (allowedRoles && user) {
    const normalizedUserRole = String(user.role || '').toLowerCase();
    const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());
    if (!normalizedAllowed.includes(normalizedUserRole)) {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
  }

  return children;
};
