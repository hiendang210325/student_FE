export interface SidebarBadgesData {
  mode: 'admin' | 'student';
  adminPendingLeave: number;
  studentPendingHomework: number;
  studentPendingLeave: number;
  studentUnpaidTuition: number;
  studentUnreadNotif: number;
}

export interface AdminDashboardSessionItem {
  id: string;
  classId: string;
  className: string;
  roomNumber: string;
  teacherName: string;
  date: string; // YYYY-MM-DD
  weekdayLabel: string;
  startTime: string;
  endTime: string;
  totalStudents: number;
  presentCount: number;
  isMarked: boolean;
  isCancelled: boolean;
}

export interface AdminDashboardLeaveItem {
  id: string;
  studentName: string;
  studentCode: string;
  className: string;
  leaveDate: string; // YYYY-MM-DD
  reason: string;
  createdAt: string;
}

export interface AdminDashboardCalendarSession {
  id: string;
  classId: string;
  className: string;
  startTime: string;
  endTime: string;
  roomNumber: string;
  teacherName: string;
  totalStudents: number;
  presentCount: number;
  isMarked: boolean;
  isCancelled: boolean;
}

export interface AdminDashboardOverview {
  todayStr: string;
  month: string; // YYYY-MM
  stats: {
    studyingCount: number;
    totalStudentCount: number;
    totalClassCount: number;
    todaySessionsCount: number;
    todayMarkedCount: number;
    pendingLeaveCount: number;
    pendingGradingCount: number;
    tuitionCollectionRate: number | null;
    unpaidRecordsCount: number;
  };
  todaySessions: AdminDashboardSessionItem[];
  upcomingSessions: AdminDashboardSessionItem[];
  pendingLeaves: AdminDashboardLeaveItem[];
  tuitionSummary: {
    month: string;
    totalAmount: number;
    paidAmount: number;
    unpaidAmount: number;
    collectionRate: number | null;
    paidCount: number;
    unpaidCount: number;
    unpaidList: Array<{
      id: string;
      classId: string;
      className: string;
      studentName: string;
      studentCode: string;
      amount: number;
    }>;
  };
  calendarDays: Record<string, AdminDashboardCalendarSession[]>;
  recentNotifications: Array<{
    id: string;
    title: string;
    category: 'SCHEDULE' | 'TUITION' | 'DOCUMENT' | 'GENERAL';
    typeChipLabel: string;
    source: 'AUTO' | 'MANUAL';
    recipientsSummary: string;
    recipientCount: number;
    readCount: number;
    createdAt: string;
  }>;
}

export interface StudentDashboardOverview {
  student: {
    id: string;
    studentCode: string;
    fullName: string;
    classes: string[];
  } | null;
  todayStr: string;
  month: string;
  stats: {
    upcomingSessionsCount: number;
    unsubmittedHomeworkCount: number;
    overdueHomeworkCount: number;
    attendanceRate: number | null;
    recordedSessionsCount: number;
    presentSessionsCount: number;
    gpa: number | null;
    unpaidTuitionAmount: number;
    unpaidTuitionCount: number;
    unreadNotificationCount: number;
  };
  upcomingSessions: Array<{
    id: string;
    className: string;
    roomNumber: string;
    teacherName: string;
    date: string;
    weekdayLabel: string;
    timeRange: string;
    isToday: boolean;
    isCancelled: boolean;
    leaveStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
  }>;
  todoHomeworks: Array<{
    id: string;
    title: string;
    className: string;
    dueDate: string;
    dueTime: string;
    isOverdue: boolean;
  }>;
  recentGradedHomeworks: Array<{
    id: string;
    homeworkId: string;
    title: string;
    className: string;
    score: number;
    comment: string;
    gradedAt: string;
  }>;
  tuitionSlips: Array<{
    id: string;
    className: string;
    month: number;
    year: number;
    amount: number;
    status: 'UNPAID' | 'PAID';
    teacherComment: string;
  }>;
  recentNotifications: Array<{
    id: string;
    title: string;
    preview: string;
    category: 'SCHEDULE' | 'TUITION' | 'DOCUMENT' | 'GENERAL';
    typeChipLabel: string;
    isRead: boolean;
    targetPath: string;
    createdAt: string;
  }>;
}
