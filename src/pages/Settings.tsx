import React from 'react';
export default function Settings({ initialTab }: { initialTab?: string }) {
  return (
    <div className="page">
      <div className="page-head"><h1>Settings</h1></div>
      <div className="panel"><p className="muted">Settings coming soon. Tab: {initialTab || 'general'}</p></div>
    </div>
  );
}
