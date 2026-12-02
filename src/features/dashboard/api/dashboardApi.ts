import { apiClient } from '@/services/api/apiClient';
import { ApiResponse } from '@/types/common.types';
import {
  AdminDashboardOverview,
  SidebarBadgesData,
  StudentDashboardOverview,
} from '../types/dashboard.types';

export const dashboardApi = {
  /**
   * Lấy nhanh toàn bộ số lượng huy hiệu trên Sidebar trong 1 lần gọi nhẹ
   */
  getSidebarBadges: async (
    view?: 'admin' | 'student'
  ): Promise<ApiResponse<SidebarBadgesData>> => {
    return apiClient.get('/dashboard/badges', {
      params: view ? { view } : undefined,
    });
  },

  /**
   * Tổng quan quản lý trung tâm cho Giáo viên (Admin)
   */
  getAdminOverview: async (params?: {
    month?: string;
  }): Promise<ApiResponse<AdminDashboardOverview>> => {
    return apiClient.get('/dashboard/admin', { params });
  },

  /**
   * Tổng quan học tập cá nhân cho Học sinh
   */
  getStudentOverview: async (): Promise<ApiResponse<StudentDashboardOverview>> => {
    return apiClient.get('/dashboard/student');
  },
};
