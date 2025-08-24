
import React, { useEffect } from 'react';

import { useSettings } from '@/contexts/SettingsContext';
import { Button } from '@/components/ui/button';
import { 
  LayoutDashboard,
  Package,
  ShoppingCart,
  Warehouse,
  Users,
  Building,
  ShieldCheck,
  Settings,
  LogOut,
  Clock,
  Calculator,
  UserCheck,
  Building2,
  Receipt,
  FileText,
  BarChart3,
  Database,
  ArrowLeftRight,
  LineChart,
  CreditCard,
  HelpCircle,
  GraduationCap,
  UserPlus
} from 'lucide-react';


interface SidebarProps {
  activeModule: string;
  setActiveModule: (module: string) => void;
  currentUser: any;
  onLogout: () => void;
  isUrdu: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  activeModule, 
  setActiveModule, 
  currentUser, 
  onLogout, 
  isUrdu 
}) => {

  const { settings } = useSettings();
  const text = {
    en: {
      dashboard: 'Dashboard',
      medicines: 'Medicines',
      medicineDatabase: '50K Database',
      pos: 'Point of Sale',
      inventory: 'Inventory',
      students: 'Students',
      monthlyFee: 'Monthly Fee',
      paperFund: 'Paper Fund',
      notes: 'Notes',
      fines: 'Fines',
      customers: 'Credit Students',
      suppliers: 'Suppliers',
      addStaff: 'Add Staff',
      
      staffAttendance: 'Staff Attendance',
      taxModule: 'Tax Module',
      reports: 'Reports',
      dailyDiary: 'Daily Diary',
      auditLogs: 'Audit Logs',
      expenses: 'Expenses',
      licenseManagement: 'Licenses',
      settings: 'Settings',
      backupSecurity: 'Backup & Security',
      logout: 'Logout',
      welcome: 'Welcome',
      
      
      creditOverview: 'Credit Overview',
      returns: 'Returns',
      guidelines: 'Guidelines'
    },
    ur: {
      dashboard: 'ڈیش بورڈ',
      medicines: 'ادویات',
      medicineDatabase: '50 ہزار ڈیٹابیس',
      pos: 'پوائنٹ آف سیل',
      inventory: 'انوینٹری',
      students: 'طلبہ',
      monthlyFee: 'ماہانہ فیس',
      paperFund: 'پیپر فنڈ',
      notes: 'نوٹس',
      fines: 'جرمانے',
      customers: 'کریڈٹ طلبہ',
      suppliers: 'سپلائرز',
      addStaff: 'عملہ شامل کریں',
      
      staffAttendance: 'عملے کی حاضری',
      taxModule: 'ٹیکس ماڈیول',
      reports: 'رپورٹس',
      dailyDiary: 'ڈیلی ڈائری',
      auditLogs: 'آڈٹ لاگز',
      expenses: 'اخراجات',
      licenseManagement: 'لائسنس',
      settings: 'سیٹنگز',
      backupSecurity: 'بیک اپ اور سیکیورٹی',
      logout: 'لاگ آؤٹ',
      welcome: 'خوش آمدید',
      
      
      creditOverview: 'کریڈٹ اوورویو',
      returns: 'واپسی',
      guidelines: 'رہنمائی'
    }
  };

  const t = isUrdu ? text.ur : text.en;

  // Define all possible menu items
  const allMenuItems = [
    { id: 'dashboard', label: t.dashboard, icon: LayoutDashboard },
    { id: 'pos', label: t.pos, icon: ShoppingCart },
    { id: 'inventory', label: t.inventory, icon: Warehouse },
    { id: 'students', label: t.students, icon: GraduationCap },
    { id: 'monthly-fee', label: t.monthlyFee, icon: CreditCard },
    { id: 'paper-fund', label: t.paperFund, icon: FileText },
    { id: 'notes', label: t.notes, icon: Database },
    { id: 'fines', label: t.fines, icon: Receipt },
    { id: 'daily-diary', label: t.dailyDiary, icon: BarChart3 },
    { id: 'add-staff', label: t.addStaff, icon: UserPlus },
    
    { id: 'customers', label: t.customers, icon: Users },
    { id: 'suppliers', label: t.suppliers, icon: Building },
   
    { id: 'staff-attendance', label: t.staffAttendance, icon: UserCheck },
    { id: 'reports', label: t.reports, icon: LineChart },
    { id: 'credit-overview', label: t.creditOverview, icon: CreditCard },
    { id: 'returns', label: t.returns, icon: ArrowLeftRight },
    { id: 'guidelines', label: t.guidelines, icon: HelpCircle },
    { id: 'audit-logs', label: t.auditLogs, icon: Clock },
    { id: 'expenses', label: t.expenses, icon: Calculator },
    { id: 'backup-security', label: t.backupSecurity, icon: ShieldCheck },
    { id: 'settings', label: t.settings, icon: Settings }
  ];

  // Role-based menu filtering
  let allowedIds: string[] = [];
  let showLogoutAfterId: string | null = null;
  const normalizedRole = ((currentUser?.role || '') as string).toLowerCase();
  const effectiveRole = normalizedRole === 'admin' ? 'admin' : 'cashier';
  switch (effectiveRole) {
    case 'cashier':
      // Show all modules for cashier as well to unhide buttons
      allowedIds = allMenuItems.map(item => item.id);
      showLogoutAfterId = null;
      break;
    case 'admin':
      // Admin: everything
      allowedIds = allMenuItems.map(item => item.id);
      break;
    default:
      allowedIds = ['dashboard']; // minimal fallback
  }

  let menu = allMenuItems.filter(item => allowedIds.includes(item.id));
  // Add User Management for admin
  if (effectiveRole === 'admin') {
    menu = [
      ...menu,
      { id: 'user-management', label: isUrdu ? 'یوزر مینجمنٹ' : 'User Management', icon: Users }
    ];
  }
  const menuItems = menu;
  try { console.debug('[Sidebar] role=', normalizedRole, 'effectiveRole=', effectiveRole, 'allowedIds=', allowedIds); } catch {}

  // Helper to handle logout and redirect
  const handleLogoutClick = () => {
    onLogout();
    window.location.hash = '#/login';
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const canAccess = (id: string) => allowedIds.includes(id);
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts when not in input fields
      const activeTag = (document.activeElement as HTMLElement)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || (document.activeElement as HTMLElement)?.isContentEditable) return;

      // Ctrl + N - New Sale
      if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'n') {
        if (canAccess('pos')) {
          e.preventDefault();
          setActiveModule('pos');
        }
      }
      // Ctrl + I - Inventory
      else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'i') {
        if (canAccess('inventory')) {
          e.preventDefault();
          setActiveModule('inventory');
        }
      }
      // Ctrl + S - Add Stock (Inventory)
      else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 's') {
        if (canAccess('inventory')) {
          e.preventDefault();
          setActiveModule('inventory');
        }
      }
      // Ctrl + Shift + C - Customers
      else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'c') {
        if (canAccess('customers')) {
          e.preventDefault();
          setActiveModule('customers');
        }
      }
      // Ctrl + Shift + S - Suppliers
      else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 's') {
        if (canAccess('suppliers')) {
          e.preventDefault();
          setActiveModule('suppliers');
        }
      }
      // Ctrl + P - Reports (admins only via access list)
      else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'p') {
        if (canAccess('reports')) {
          e.preventDefault();
          setActiveModule('reports');
        }
      }
      // Ctrl + F - Apply Filter
      else if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        const filterInput = document.querySelector('input[placeholder*="Filter"], input[placeholder*="Search"]') as HTMLInputElement;
        filterInput?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveModule, allowedIds.join(',')]);

  return (
    <div className="w-64 bg-white dark:bg-gray-800 shadow-lg border-r border-gray-200 dark:border-gray-700 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-medium text-gray-900 dark:text-white truncate">
          {settings.companyName?.trim() || 'Inventory care'}
        </h2>
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {currentUser?.name || 'Admin'}
          </p>
          <p className="text-xs text-gray-400">
            {currentUser?.role || 'User'}
          </p>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {menuItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <React.Fragment key={item.id}>
              <Button
                variant={activeModule === item.id ? "default" : "ghost"}
                className={`w-full justify-start ${isUrdu ? 'flex-row-reverse' : ''} dark:text-gray-200`}
                onClick={() => {
                  // Keep navigation within Index layout so sidebar stays visible
                  if (item.id === 'backup-security') {
                    try { localStorage.setItem('settings_default_tab', 'backup'); } catch {}
                    setActiveModule('settings');
                  } else {
                    setActiveModule(item.id);
                  }
                }}
              >
                <Icon className={`h-4 w-4 ${isUrdu ? 'ml-2' : 'mr-2'}`} />
                {item.label}
              </Button>
              {/* Insert logout button after the specified menu item for cashier/pharmacist */}
              {showLogoutAfterId === item.id && (
                <Button
                  variant="outline"
                  className={`w-full mt-2 ${isUrdu ? 'flex-row-reverse' : ''} dark:text-gray-200`}
                  onClick={handleLogoutClick}
                >
                  <LogOut className={`h-4 w-4 ${isUrdu ? 'ml-2' : 'mr-2'}`} />
                  {t.logout}
                </Button>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      
      {/* Logout Button at the bottom for all users */}
      <div className="p-4 border-t border-gray-200">
        <Button 
          variant="outline" 
          className={`w-full ${isUrdu ? 'flex-row-reverse' : ''} dark:text-gray-200`}
          onClick={handleLogoutClick}
        >
          <LogOut className={`h-4 w-4 ${isUrdu ? 'ml-2' : 'mr-2'}`} />
          {t.logout}
        </Button>
      </div>
    </div>
  );
};

export default Sidebar;