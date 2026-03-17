
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900 overflow-x-hidden">
      <main className="w-full h-full min-h-screen animate-in fade-in duration-500">
        {children}
      </main>
    </div>
  );
};

export default Layout;
