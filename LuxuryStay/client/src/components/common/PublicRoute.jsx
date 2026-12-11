import React from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from './LuxuryLoader';
import { getDefaultRouteForRole } from './ProtectedRoute';

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LuxuryLoader message="Checking Session..." />;
  }

  if (user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return children;
};

export default PublicRoute;