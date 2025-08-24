import React, { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import Dashboard from '../components/Dashboard';
import MedicineManagement from '../components/MedicineManagement';
import POSSystem from '../components/POSSystem';
import SummaryReportClean from '@/components/SummaryReportClean';
import Settings from '../components/Settings';
import Login from '../components/Login';
import Footer from '../components/Footer';
import AuditLogs from '../components/AuditLogs';
import ExpenseTracker from '../components/ExpenseTracker';
import CustomerManagement from '../components/CustomerManagement';
import SupplierManagement from '../components/SupplierManagement';
import BranchManagement from '../components/BranchManagement';
import StaffAttendance from '../components/StaffAttendance';
import AddStaffPage from '@/pages/AddStaffPage';
import Students from '../components/Students';

 
import CompanyCreditOverview from '@/components/CompanyCreditOverview';
import MedicineDatabase from '../components/MedicineDatabase';
import EnhancedHeader from '../components/EnhancedHeader';
import GuidelinesPage from './GuidelinesPage';
import InventoryAndReturns from '../components/InventoryAndReturns';
import ReturnsContainer from '@/components/ReturnsContainer';
import UserManagement from '../components/UserManagement';
import { offlineManager } from '../utils/offlineManager';
import { useAuditLog } from '../contexts/AuditLogContext';
import { useAuth } from '@/hooks/useAuth';
import { NotificationsProvider } from '@/contexts/NotificationsContext';
import FineCollectionPage from '@/pages/FineCollectionPage';
import DailyDiaryPage from './DailyDiaryPage';
import MonthlyFeePage from './MonthlyFeePage';
import PaperFundPage from './PaperFundPage';
import NotesPage from './NotesPage';

const Index = () => {
  // Load user from localStorage on initial render
  const [currentUser, setCurrentUser] = useState(() => {
    const savedUser = localStorage.getItem('pharmacy_user');
    if (!savedUser) return null;
    try {
      const parsed = JSON.parse(savedUser);
      const role = (parsed?.role || '').toLowerCase() === 'admin' ? 'admin' : 'cashier';
      return { ...parsed, role };
    } catch {
      return null;
    }
  });
  
  const { logAction } = useAuditLog();
  const { logout } = useAuth();
  const [activeModule, setActiveModule] = useState(() => {
    return localStorage.getItem('activeModule') || 'dashboard';
  });

  // Role helpers
  const normalizedRole = ((currentUser?.role || '') as string).toLowerCase();
  const effectiveRole = normalizedRole === 'admin' ? 'admin' : 'cashier';
  const getAllowedIds = (role: string) => {
    if (role === 'admin') return [
      'dashboard','pos','inventory','students',
      'monthly-fee','paper-fund','notes',
      'fines','daily-diary','customers','suppliers','staff-attendance','add-staff','reports','credit-overview','returns','guidelines','audit-logs','expenses','backup-security','settings','user-management'
    ];
    // cashier: allow all regular modules (no admin-only user-management)
    return [
      'dashboard','pos','inventory','students',
      'monthly-fee','paper-fund','notes',
      'fines','daily-diary','customers','suppliers','staff-attendance','add-staff',
      'reports','credit-overview','returns','guidelines','audit-logs','expenses','backup-security','settings'
    ];
  };
  const allowedIds = getAllowedIds(effectiveRole);

  // Helper to change module and persist choice
  const changeModule = (module: string) => {
    const target = allowedIds.includes(module) ? module : allowedIds[0] || 'dashboard';
    setActiveModule(target);
    localStorage.setItem('activeModule', target);
  };

  // Clamp any previously-stored module after login/role change
  useEffect(() => {
    if (!allowedIds.includes(activeModule)) {
      const safe = allowedIds[0] || 'dashboard';
      setActiveModule(safe);
      localStorage.setItem('activeModule', safe);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRole]);

  // Keep localStorage in sync in case activeModule changes elsewhere
  useEffect(() => {
    localStorage.setItem('activeModule', activeModule);
  }, [activeModule]);
  const [isUrdu, setIsUrdu] = useState(false);
  // Initialise dark mode from saved preference
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : false;
  });

  // Sync dark mode with DOM & localStorage
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('darkMode', JSON.stringify(isDarkMode));
  }, [isDarkMode]);

  // Handle user login
  const handleLogin = (user: any) => {
    const role = (user?.role || '').toLowerCase() === 'admin' ? 'admin' : 'cashier';
    const normalized = { ...user, role };
    setCurrentUser(normalized);
    localStorage.setItem('pharmacy_user', JSON.stringify(normalized));
  };

  // Enhanced login component with offline support
  if (!currentUser) {
    return (
      <NotificationsProvider>
        <>
          <div className={`min-h-screen ${isUrdu ? 'rtl' : 'ltr'}`}>
            <EnhancedHeader 
              isUrdu={isUrdu} 
              setIsUrdu={setIsUrdu}
              isDarkMode={isDarkMode}
              setIsDarkMode={setIsDarkMode}
            />
            <Login onLogin={handleLogin} isUrdu={isUrdu} setIsUrdu={setIsUrdu} />
          </div>
          <Footer />
        </>
      </NotificationsProvider>
    );
  }

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <Dashboard isUrdu={isUrdu} />;
      case 'medicines':
        return <MedicineManagement isUrdu={isUrdu} />;
      case 'medicine-database':
        return <MedicineDatabase isUrdu={isUrdu} />;
      case 'pos':
        return <POSSystem isUrdu={isUrdu} />;
      case 'inventory':
        return <InventoryAndReturns isUrdu={isUrdu} />;
      case 'students':
        return <Students isUrdu={isUrdu} />;
      case 'monthly-fee':
        return <MonthlyFeePage />;
      case 'paper-fund':
        return <PaperFundPage />;
      case 'notes':
        return <NotesPage />;
      case 'fines':
        return <FineCollectionPage />;
      case 'daily-diary':
        return <DailyDiaryPage />;
      case 'customers':
        return <CustomerManagement isUrdu={isUrdu} />;
      case 'suppliers':
        return <SupplierManagement isUrdu={isUrdu} />;
      case 'branches':
        return <BranchManagement isUrdu={isUrdu} />;
      case 'staff-attendance':
        return <StaffAttendance isUrdu={isUrdu} />;
      case 'add-staff':
        return <AddStaffPage isUrdu={isUrdu} onAdded={() => setActiveModule('staff-attendance')} />;
      
      // prescriptions module removed
      
      case 'reports':
        return <SummaryReportClean isUrdu={isUrdu} />;
      case 'audit-logs':
        return <AuditLogs isUrdu={isUrdu} />;
      case 'expenses':
        return <ExpenseTracker isUrdu={isUrdu} />;
      // license-management removed
      case 'settings':
        return <Settings isUrdu={isUrdu} setIsUrdu={setIsUrdu} />;
      case 'credit-overview':
        return <CompanyCreditOverview />;
      case 'guidelines':
      return <GuidelinesPage isUrdu={isUrdu} />;
    case 'returns':
        return <ReturnsContainer isUrdu={isUrdu} />;
      case 'user-management':
        // Only admin can access
        if (currentUser?.role === 'admin') {
          return <UserManagement />;
        } else {
          return <div className="p-8 text-red-600 font-bold">Access Denied</div>;
        }
      default:
        return <Dashboard isUrdu={isUrdu} />;
    }
  };

  const handleProfileClick = () => {
    setActiveModule('settings');
  };

  const handleNotificationsClick = () => {
    // Show notifications modal or navigate to notifications
    console.log('Show notifications');
  };

  const handleSettingsClick = () => {
    setActiveModule('settings');
  };

  return (
    <NotificationsProvider>
      <div className={`min-h-screen flex bg-gray-50 dark:bg-gray-900 ${isUrdu ? 'rtl' : 'ltr'}`}>
        <Sidebar 
        activeModule={activeModule}
        setActiveModule={changeModule}
        currentUser={currentUser}
        onLogout={() => {
          const user = currentUser;
          if (user) {
            logAction('LOGOUT', 
              isUrdu ? `${user.name} نے لاگ آؤٹ کیا` : `${user.name} logged out`,
              'user',
              user.id?.toString?.() || user._id?.toString?.() || ''
            );
          }
          try { localStorage.removeItem('pharmacy_user'); } catch {}
          setCurrentUser(null);
          logout();
        }}
        isUrdu={isUrdu}
      />
      <div className="flex-1 overflow-hidden">
        <EnhancedHeader 
          isUrdu={isUrdu} 
          setIsUrdu={setIsUrdu}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          currentUser={currentUser}
          onProfileClick={handleProfileClick}
          onNotificationsClick={handleNotificationsClick}
          onSettingsClick={handleSettingsClick}
        />
        <div className="p-1">
          {renderActiveModule()}
        </div>
      </div>
      <Footer />
    </div>
    </NotificationsProvider>
  );
};

export default Index;
