import React from 'react';
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from './LuxuryLoader';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LuxuryLoader message="Verifying Session..." />;
  }

  // Agar user login nahi hai toh Login page par bhej do
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Agar user ka role allowedRoles mein shamil nahi hai toh Home par bhej do
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  // Layout-route mode (no children passed) => render nested routes via <Outlet />
  return children ?? <Outlet />;
};

export default ProtectedRoute;