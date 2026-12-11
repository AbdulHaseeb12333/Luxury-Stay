import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import PublicRoute from './components/common/PublicRoute';
import LandingPage from './pages/public/LandingPage';
import BookRooms from './pages/public/BookRooms';
import Register from './pages/public/Register';
import VerifyOtp from './pages/public/VerifyOtp';
import ForgotPassword from './pages/public/ForgotPassword';
import Login from './pages/public/Login';
import DashboardLayout from './layouts/DashboardLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import GuestProfiles from './pages/admin/GuestProfiles';
import GuestInquiries from './pages/admin/GuestInquiries';
import RoomInventory from './pages/admin/RoomInventory';
import Reservations from './pages/admin/Reservations';
import PaymentVerification from './pages/admin/PaymentVerification';
import ConciergeServices from './pages/admin/ConciergeServices';
import SystemSettings from './pages/admin/SystemSettings';
import Housekeeping from './pages/admin/Housekeeping';
import MaintenanceRequests from './pages/admin/MaintenanceRequests';
import ReportsAnalytics from './pages/admin/ReportsAnalytics';
import AllRoomsPage from './pages/public/AllRoomsPage';
import GuestPortal from './pages/public/GuestPortal';
import PublicStayReview from './pages/public/PublicStayReview';

const PageTitle = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const brand = 'LuxuryStay';

    const routeTitles = {
      '/': 'LuxuryStay Hospitality',
      '/rooms': `Book Rooms | ${brand}`,
      '/all-rooms': `All Rooms & Suites | ${brand}`,
      '/guest-portal': `Guest Portal | ${brand}`,
      '/register': `Register | ${brand}`,
      '/verify-otp': `Verify OTP | ${brand}`,
      '/forgot-password': `Forgot Password | ${brand}`,
      '/login': `Login | ${brand}`,
      '/admin/dashboard': `Admin Dashboard | ${brand}`,
      '/admin/rooms': `Room Inventory | ${brand}`,
      '/admin/housekeeping': `Housekeeping | ${brand}`,
      '/admin/maintenance': `Maintenance | ${brand}`,
      '/admin/guests': `Guest Profiles | ${brand}`,
      '/admin/inquiries': `Guest Inquiries | ${brand}`,
      '/admin/reservations': `Reservations | ${brand}`,
      '/admin/payment-verification': `Payment Verification | ${brand}`,
      '/admin/concierge': `Concierge Services | ${brand}`,
      '/admin/reports': `Reports & Analytics | ${brand}`,
      '/admin/settings': `System Settings | ${brand}`,
    };

    if (routeTitles[pathname]) {
      document.title = routeTitles[pathname];
    } else if (pathname.startsWith('/rate-stay/')) {
      document.title = `Rate Your Stay | ${brand}`;
    } else {
      document.title = 'LuxuryStay Hospitality';
    }
  }, [pathname]);

  return null;
};

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PageTitle />
        <Routes>
          {/* Public Website & Online Guest Booking */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/rooms" element={<BookRooms />} />
          <Route path="/all-rooms" element={<AllRoomsPage />} />
          <Route path="/guest-portal" element={<GuestPortal />} />
          <Route path="/rate-stay/:bookingId" element={<PublicStayReview />} />

          {/* Auth Routes */}
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />

          <Route
            path="/verify-otp"
            element={
              <PublicRoute>
                <VerifyOtp />
              </PublicRoute>
            }
          />

          <Route
            path="/forgot-password"
            element={
              <PublicRoute>
                <ForgotPassword />
              </PublicRoute>
            }
          />

          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />

          {/* Protected Staff & Admin Routes with Strict Role-Based Access */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={['admin', 'manager', 'receptionist', 'housekeeping', 'maintenance']}
              />
            }
          >
            <Route element={<DashboardLayout />}>
              {/* Shared Operations: All Operational Staff */}
              <Route path="/admin/rooms" element={<RoomInventory />} />

              {/* Housekeeping Operations (Maintenance Staff Blocked) */}
              <Route
                element={
                  <ProtectedRoute
                    allowedRoles={['admin', 'manager', 'receptionist', 'housekeeping']}
                  />
                }
              >
                <Route path="/admin/housekeeping" element={<Housekeeping />} />
              </Route>

              {/* Maintenance Operations (Housekeeping Staff Blocked) */}
              <Route
                element={
                  <ProtectedRoute
                    allowedRoles={['admin', 'manager', 'receptionist', 'maintenance']}
                  />
                }
              >
                <Route path="/admin/maintenance" element={<MaintenanceRequests />} />
              </Route>

              {/* Front-Desk & Management Operations */}
              <Route
                element={
                  <ProtectedRoute allowedRoles={['admin', 'manager', 'receptionist']} />
                }
              >
                <Route path="/admin/guests" element={<GuestProfiles />} />
                <Route path="/admin/inquiries" element={<GuestInquiries />} />
                <Route path="/admin/reservations" element={<Reservations />} />
                <Route path="/admin/payment-verification" element={<PaymentVerification />} />
                <Route path="/admin/concierge" element={<ConciergeServices />} />
              </Route>

              {/* Executive Governance: Admin & Manager */}
              <Route element={<ProtectedRoute allowedRoles={['admin', 'manager']} />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/reports" element={<ReportsAnalytics />} />
              </Route>

              {/* System Admin Only */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin/settings" element={<SystemSettings />} />
              </Route>
            </Route>
          </Route>

          {/* Fallback Route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;