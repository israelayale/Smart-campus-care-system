import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './components/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginRegisterPage } from './pages/LoginRegisterPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { ReportProblemPage } from './pages/ReportProblemPage';
import { SubmitComplaintPage } from './pages/SubmitComplaintPage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { ClearanceRequestPage } from './pages/ClearanceRequestPage';
import { ClearanceProgressPage } from './pages/ClearanceProgressPage';
import { ClearanceAppointmentsPage } from './pages/ClearanceAppointmentsPage';
import { DocumentRequestPage } from './pages/DocumentRequestPage';
import { LostFoundPage } from './pages/LostFoundPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { DepartmentDashboardPage } from './pages/DepartmentDashboardPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* 1. Landing Page */}
            <Route path="/" element={<LandingPage />} />

            {/* 2. Student Login & Registration */}
            <Route path="/login" element={<LoginRegisterPage />} />
            <Route path="/admin/login" element={<LoginRegisterPage initialPortal="admin" />} />

            {/* 3. Student Dashboard */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* 4. Report Campus Problem */}
            <Route
              path="/report-problem"
              element={
                <ProtectedRoute>
                  <ReportProblemPage />
                </ProtectedRoute>
              }
            />

            {/* 5. Submit Complaint */}
            <Route
              path="/submit-complaint"
              element={
                <ProtectedRoute>
                  <SubmitComplaintPage />
                </ProtectedRoute>
              }
            />

            {/* 6. My Complaints & Tracking */}
            <Route
              path="/complaints"
              element={
                <ProtectedRoute>
                  <MyComplaintsPage />
                </ProtectedRoute>
              }
            />

            {/* 7. Clearance Request */}
            <Route
              path="/clearance/request"
              element={
                <ProtectedRoute>
                  <ClearanceRequestPage />
                </ProtectedRoute>
              }
            />

            {/* 8. Clearance Progress */}
            <Route
              path="/clearance/progress"
              element={
                <ProtectedRoute>
                  <ClearanceProgressPage />
                </ProtectedRoute>
              }
            />

            {/* 8b. Clearance Appointments */}
            <Route
              path="/clearance/appointments"
              element={
                <ProtectedRoute>
                  <ClearanceAppointmentsPage />
                </ProtectedRoute>
              }
            />

            {/* 9. Document Request */}
            <Route
              path="/documents"
              element={
                <ProtectedRoute>
                  <DocumentRequestPage />
                </ProtectedRoute>
              }
            />

            {/* 10. Lost & Found */}
            <Route
              path="/lost-found"
              element={
                <ProtectedRoute>
                  <LostFoundPage />
                </ProtectedRoute>
              }
            />

            {/* 11. Announcements */}
            <Route path="/announcements" element={<AnnouncementsPage />} />

            {/* 12. Admin Dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* 13. Staff Dashboard */}
            <Route
              path="/staff"
              element={
                <ProtectedRoute requiredRole="staff">
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* 14. Department Dashboard */}
            <Route
              path="/department"
              element={
                <ProtectedRoute requiredRole="department">
                  <DepartmentDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* 15. Profile & Settings */}
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <ProfileSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
