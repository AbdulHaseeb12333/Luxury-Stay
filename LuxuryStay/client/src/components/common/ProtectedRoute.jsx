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


  if (!user) {
    return <Navigate to="/login" replace />;
  }


  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  
  return children ?? <Outlet />;
};

export default ProtectedRoute;