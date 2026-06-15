import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { useAuthStore } from '../../store/authStore';
import { useWorkshopStore } from '../../store/workshopStore';
import { socketManager } from '../../socket';

const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { isAuthenticated } = useAuthStore();
  const { loadAnnouncements, loadFestivalStatus, loadConfig } = useWorkshopStore();
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      socketManager.connect();
      loadConfig();
      loadAnnouncements();
      loadFestivalStatus();

      const interval = setInterval(() => {
        loadFestivalStatus();
      }, 60000);

      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} currentPath={location.pathname} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        <main className="flex-1 overflow-auto p-6 scrollbar-thin">
          <div className="max-w-[1800px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
