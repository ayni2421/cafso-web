import React from 'react';
import { useAuth } from '../lib/auth';
export default function Profile() {
  const { user } = useAuth();
  return (
    <div className="page">
      <div className="page-head"><h1>My Profile</h1></div>
      <div className="panel"><p>{user?.fullName} — {user?.email}</p></div>
    </div>
  );
}
