import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Login from './components/auth/Login';
import SignUp from './components/auth/SignUp';
import ForgotPassword from './components/auth/ForgotPassword';
import MfaSetup from './components/auth/MfaSetup';
import MfaVerify from './components/auth/MfaVerify';
import HomePage from './components/HomePage';
import Layout from './components/layout/Layout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import UserDashboard from './components/user/UserDashboard';
import QuizPage from './components/user/QuizPage';
import AdminDashboard from './components/admin/AdminDashboard';
import CourseManagement from './components/admin/CourseManagement';
import QuestionManagement from './components/admin/QuestionManagement';
import CourseAccessManagement from './components/admin/CourseAccessManagement';
import QuizAttemptsViewer from './components/admin/QuizAttemptsViewer';
import UserManagement from './components/admin/UserManagement';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />

          {/* MFA routes */}
          <Route path="/mfa-setup" element={<MfaSetup />} />
          <Route path="/mfa-verify" element={<MfaVerify />} />

          {/* Protected routes with layout */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<UserDashboard />} />
            <Route path="quiz/:courseId" element={<QuizPage />} />

            {/* Admin routes */}
            <Route
              path="admin"
              element={
                <ProtectedRoute adminOnly>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/users"
              element={
                <ProtectedRoute adminOnly>
                  <UserManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/courses"
              element={
                <ProtectedRoute adminOnly>
                  <CourseManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/questions"
              element={
                <ProtectedRoute adminOnly>
                  <QuestionManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/access"
              element={
                <ProtectedRoute adminOnly>
                  <CourseAccessManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/attempts"
              element={
                <ProtectedRoute adminOnly>
                  <QuizAttemptsViewer />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
