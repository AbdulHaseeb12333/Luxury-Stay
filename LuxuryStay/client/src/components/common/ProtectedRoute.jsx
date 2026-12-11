import React from 'react';
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from './LuxuryLoader';

export const getDefaultRouteForRole = (role) => {
  const r = String(role || '').toLowerCase();
  if (r === 'admin' || r === 'manager') return '/admin/dashboard';
  if (r === 'receptionist') return '/admin/reservations';
  if (r === 'housekeeping') return '/admin/housekeeping';
  if (r === 'maintenance') return '/admin/maintenance';
  return '/guest-portal';
};

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LuxuryLoader message="Verifying Session..." />;
  }

  // Agar user login nahi hai toh Login page par bhej do
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Agar user ka role allowedRoles mein shamil nahi hai toh uske apne default page par bhej do
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  // Layout-route mode (no children passed) => render nested routes via <Outlet />
  return children ?? <Outlet />;
};

export default ProtectedRoute;