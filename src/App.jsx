import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { ROLES } from './utils/constants'

// Guards
import PrivateRoute from './guards/PrivateRoute'
import RoleRoute from './guards/RoleRoute'

// Layout
import DashboardLayout from './components/layout/DashboardLayout'
import Spinner from './components/common/Spinner'

// Public Pages
const LandingPage = lazy(() => import('./pages/public/LandingPage'))
const LoginPage = lazy(() => import('./pages/public/LoginPage'))
const RegisterPage = lazy(() => import('./pages/public/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/public/ForgotPasswordPage'))
const AdminSetupPage = lazy(() => import('./pages/public/AdminSetupPage'))
const AdminInvitePage = lazy(() => import('./pages/public/AdminInvitePage'))
const CoachApplyPage = lazy(() => import('./pages/public/CoachApplyPage'))

// Dashboard Pages
const DashboardHome = lazy(() => import('./pages/dashboard/DashboardHome'))
const BookingPage = lazy(() => import('./pages/dashboard/BookingPage'))
const MyBookingsPage = lazy(() => import('./pages/dashboard/MyBookingsPage'))
const MembersPage = lazy(() => import('./pages/dashboard/MembersPage'))
const CoachApplicationsPage = lazy(() => import('./pages/dashboard/CoachApplicationsPage'))
const DuesPage = lazy(() => import('./pages/dashboard/DuesPage'))
const MyDuesPage = lazy(() => import('./pages/dashboard/MyDuesPage'))
const CoachSchedulePage = lazy(() => import('./pages/dashboard/CoachSchedulePage'))
const CoachSessionsPage = lazy(() => import('./pages/dashboard/CoachSessionsPage'))
const ProfilePage = lazy(() => import('./pages/dashboard/ProfilePage'))
const CourtsPage = lazy(() => import('./pages/dashboard/CourtsPage'))
const CoachesPage = lazy(() => import('./pages/dashboard/CoachesPage'))
const MemberCoachesPage = lazy(() => import('./pages/dashboard/MemberCoachesPage'))
const AllBookingsPage = lazy(() => import('./pages/dashboard/AllBookingsPage'))
const InviteManagementPage = lazy(() => import('./pages/dashboard/InviteManagementPage'))
const PackagesPage = lazy(() => import('./pages/dashboard/PackagesPage'))
const LandingContentPage = lazy(() => import('./pages/dashboard/LandingContentPage'))
const RateCardPage = lazy(() => import('./pages/dashboard/RateCardPage'))

// 404
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

// Wrapper transisi halaman yang lembut tanpa mengubah isi file halaman
const SmoothPageTransition = ({ children }) => (
  <div className="page-smooth-enter w-full min-h-screen">
    {children}
  </div>
)

function App() {
  const location = useLocation()

  // Otomatis scroll ke atas saat berpindah halaman
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.pathname])

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <Routes>
      {/* ============================
          PUBLIC ROUTES
          ============================ */}
      <Route path="/" element={<SmoothPageTransition><LandingPage /></SmoothPageTransition>} />
      <Route path="/login" element={<SmoothPageTransition><LoginPage /></SmoothPageTransition>} />
      <Route path="/register" element={<SmoothPageTransition><RegisterPage /></SmoothPageTransition>} />
      <Route path="/forgot-password" element={<SmoothPageTransition><ForgotPasswordPage /></SmoothPageTransition>} />
      <Route path="/admin-setup" element={<SmoothPageTransition><AdminSetupPage /></SmoothPageTransition>} />

      {/* Admin & Pelatih Invite Privat: Mendukung query (?token=xyz) maupun path parameter */}
      <Route path="/admin/invite" element={<SmoothPageTransition><AdminInvitePage /></SmoothPageTransition>} />
      <Route path="/admin/invite/:token" element={<SmoothPageTransition><AdminInvitePage /></SmoothPageTransition>} />
      <Route path="/coach/invite" element={<SmoothPageTransition><AdminInvitePage /></SmoothPageTransition>} />
      <Route path="/coach/invite/:token" element={<SmoothPageTransition><AdminInvitePage /></SmoothPageTransition>} />

      {/* Rekrutmen Coach: Mendukung diakses lewat /careers maupun /coach/apply */}
      <Route path="/careers" element={<SmoothPageTransition><CoachApplyPage /></SmoothPageTransition>} />
      <Route path="/coach/apply" element={<SmoothPageTransition><CoachApplyPage /></SmoothPageTransition>} />

      {/* ============================
          PROTECTED DASHBOARD ROUTES
          ============================ */}
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <DashboardLayout />
          </PrivateRoute>
        }
      >
        {/* Semua role bisa akses */}
        <Route index element={<DashboardHome />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="coaches-list" element={<MemberCoachesPage />} />
        <Route path="our-coaches" element={<MemberCoachesPage />} />
        <Route path="rate-card" element={<RateCardPage />} />

        {/* Member & Coach bisa booking */}
        <Route path="booking" element={<BookingPage />} />
        <Route path="my-bookings" element={<MyBookingsPage />} />
        <Route path="my-dues" element={<MyDuesPage />} />
        <Route path="saldo" element={<Navigate to="/dashboard" replace />} />
        <Route path="chat" element={<Navigate to="/dashboard" replace />} />

        {/* ---- ADMIN ONLY ---- */}
        <Route path="admin-chats" element={<Navigate to="/dashboard" replace />} />
        <Route
          path="courts"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <CourtsPage />
            </RoleRoute>
          }
        />
        <Route
          path="members"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <MembersPage />
            </RoleRoute>
          }
        />
        <Route
          path="coaches"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <CoachesPage />
            </RoleRoute>
          }
        />
        <Route
          path="all-bookings"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <AllBookingsPage />
            </RoleRoute>
          }
        />
        <Route
          path="dues"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <DuesPage />
            </RoleRoute>
          }
        />
        <Route
          path="invites"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <InviteManagementPage />
            </RoleRoute>
          }
        />
        <Route
          path="landing-content"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <LandingContentPage />
            </RoleRoute>
          }
        />
        <Route
          path="coach-applications"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <CoachApplicationsPage />
            </RoleRoute>
          }
        />
        <Route
          path="packages"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN]}>
              <PackagesPage />
            </RoleRoute>
          }
        />

        {/* ---- ADMIN & COACH ---- */}
        <Route
          path="coach-sessions"
          element={
            <RoleRoute allowedRoles={[ROLES.ADMIN, ROLES.COACH]}>
              <CoachSessionsPage />
            </RoleRoute>
          }
        />
        <Route
          path="coach-schedule"
          element={
            <RoleRoute allowedRoles={[ROLES.COACH]}>
              <CoachSchedulePage />
            </RoleRoute>
          }
        />
      </Route>

      {/* 404 */}
      <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}

export default App