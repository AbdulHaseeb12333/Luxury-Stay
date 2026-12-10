import React from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from './LuxuryLoader';

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LuxuryLoader message="Checking Session..." />;
  }

  if (user) {
  
    const userRole = user.role ? user.role.toLowerCase() : 'guest';
    
  
    const redirectPath = userRole === 'guest' ? '/guest/portal' : '/admin/dashboard';

    return <Navigate to={redirectPath} replace />;
  }

  return children;
};

export default PublicRoute;