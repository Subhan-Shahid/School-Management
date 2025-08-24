import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  TrendingUp, 
  Package, 
  AlertTriangle, 
  ShoppingCart,
  Users,
  Clock,
  RefreshCw,
  DollarSign
} from 'lucide-react';
import { 
  TrendingUp as TrendingUpIcon, 
  Package as PackageIcon, 
  AlertTriangle as AlertTriangleIcon, 
  ShoppingCart as ShoppingCartIcon,
  Users as UsersIcon,
  Calendar as CalendarIcon2,
  Clock as ClockIcon,
  RefreshCw as RefreshCwIcon,
  DollarSign as DollarSignIcon
} from 'lucide-react';
import { getRecentSales } from '@/utils/salesService';
import { getInventory } from '@/utils/inventoryService';
import { getTotalInventory, getLowStockItems, getOutOfStockItems } from '@/utils/dashboardService';
import api from '@/services/api';

interface DashboardProps {
  isUrdu: boolean;
}

interface DashboardStats {
  todaySales: number;
  monthlySales: number;
  cashSales: number;
  creditSales: number;
  totalPurchases: number;
  totalInventory: number;
  lowStockItems: number;
  outOfStockItems: number;
  totalStockValue: number;
  isLoading: boolean;
}

interface SaleItem {
  id: string;
  medicine: string;
  customer: string;
  amount: number;
  time: string;
  date: string;
}

interface FormData {
  customerName: string;
  productName: string;
  price: string;
  tax: string;
  discount: string;
  date: Date | undefined;
  time: string;
}

// StatCard component for better code organization
const StatCard = ({ stat }: { stat: { title: string; value: string; icon: any; color: string; bgColor: string } }) => {
  const Icon = stat.icon;
  return (
    <Card className="transition-all hover:shadow-lg h-full">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 truncate">{stat.title}</p>
            <p className="text-lg font-bold text-gray-900 dark:text-gray-100 truncate">{stat.value}</p>
          </div>
          <div className={`p-2 rounded-full ${stat.bgColor} ml-2 flex-shrink-0`}>
            <Icon className={`h-5 w-5 ${stat.color}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const Dashboard: React.FC<DashboardProps> = ({ isUrdu }) => {
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0,
    monthlySales: 0,
    cashSales: 0,
    creditSales: 0,
    totalPurchases: 0,
    totalInventory: 0,
    lowStockItems: 0,
    outOfStockItems: 0,
    totalStockValue: 0,
    isLoading: true
  });
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [recentSales, setRecentSales] = useState<SaleItem[]>(() => getRecentSales());

  const fetchDashboardData = async () => {
    try {
      setStats(prev => ({...prev, isLoading: true}));
      
      const [summaryResponse, inventory, lowStock, outOfStock, inventoryItems, purchasesSummaryResponse] = await Promise.all([
        api.get('/sales/summary'),
        getTotalInventory(),
        getLowStockItems(),
        getOutOfStockItems(),
        getInventory(),
        api.get('/add-stock/summary', { params: { status: 'approved' } })
      ]);

      if (summaryResponse.status !== 200) {
        throw new Error('Failed to fetch sales summary');
      }

      if (purchasesSummaryResponse.status !== 200) {
        throw new Error('Failed to fetch purchases summary');
      }

      const summaryData = summaryResponse.data;
      const purchasesSummary = purchasesSummaryResponse.data;
      const totalPurchasesAmount = purchasesSummary.totalPurchases || 0;
      const totalStockValue = inventoryItems.reduce((sum: number, item: any) => {
        const units = item.stock ?? item.totalItems ?? 0;
        const unitValue = item.salePrice ?? item.price ?? item.unitSalePrice ?? item.unitPrice ?? item.purchasePrice ?? 0;
        return sum + (units * unitValue);
      }, 0);

      setStats({
        todaySales: summaryData.today.totalAmount,
        monthlySales: summaryData.month.totalAmount,
        cashSales: summaryData.cashToday ?? 0,
        creditSales: summaryData.creditToday ?? 0,
        totalPurchases: totalPurchasesAmount,
        totalInventory: inventory,
        lowStockItems: lowStock,
        outOfStockItems: outOfStock,
        totalStockValue,
        isLoading: false
      });
      
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      setStats(prev => ({...prev, isLoading: false}));
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // --- event handlers ---
    const handleRefresh = () => {
      fetchDashboardData();
      loadRecentSales();
    };
    const handleSaleCompleted = () => {
      fetchDashboardData();
      loadRecentSales();
    };

    // Listen to various events that should trigger a dashboard refresh
    window.addEventListener('saleCompleted', handleSaleCompleted);
    window.addEventListener('returnProcessed', handleRefresh);
    window.addEventListener('inventoryUpdated', handleRefresh);

    // Auto-refresh every 30 seconds as a fallback
    const interval = setInterval(() => {
      fetchDashboardData();
      loadRecentSales();
    }, 30000);

    return () => {
      clearInterval(interval);
      window.removeEventListener('saleCompleted', handleSaleCompleted);
      window.removeEventListener('returnProcessed', handleRefresh);
      window.removeEventListener('inventoryUpdated', handleRefresh);
    };
  }, []);

  const text = {
    en: {
      title: 'Dashboard',
      todaysSales: "Today's Sales",
      monthlySales: "This Month's Sales",
      cashSales: "Cash Sales",
      creditSales: "Credit Sales",
      totalInventory: "Total Inventory",
      lowStock: "Low Stock Items",
      recentSales: "Recent Sales",
      expiringMedicines: "Expiring Soon",
      topSelling: "Top Selling",
      quickActions: "Quick Actions"
    },
    ur: {
      title: 'ڈیش بورڈ',
      todaysSales: "آج کی سیلز",
      monthlySales: "اس مہینے کی سیلز",
      cashSales: "نقد سیلز",
      creditSales: "کریڈٹ سیلز",
      totalInventory: "کل انوینٹری",
      lowStock: "کم اسٹاک",
      recentSales: "حالیہ سیلز",
      expiringMedicines: "ختم ہونے والی",
      topSelling: "زیادہ فروخت",
      quickActions: "فوری اعمال"
    }
  };

  const t = isUrdu ? text.ur : text.en;

  const statsData = [
    {
      title: t.todaysSales,
      value: `Rs. ${stats.todaySales.toLocaleString()}`,
      icon: ShoppingCartIcon,
      color: "text-green-600",
      bgColor: "bg-green-50"
    },
    {
      title: t.monthlySales,
      value: `Rs. ${stats.monthlySales.toLocaleString()}`,
      icon: TrendingUpIcon,
      color: "text-purple-600",
      bgColor: "bg-purple-50"
    },
    {
      title: t.cashSales,
      value: `Rs. ${stats.cashSales.toLocaleString()}`,
      icon: DollarSignIcon,
      color: "text-green-700",
      bgColor: "bg-green-100"
    },
    {
      title: t.creditSales,
      value: `Rs. ${stats.creditSales.toLocaleString()}`,
      icon: DollarSignIcon,
      color: "text-orange-700",
      bgColor: "bg-orange-100"
    },
    {
      title: 'Total Purchases',
      value: `Rs. ${stats.totalPurchases.toLocaleString()}`,
      icon: PackageIcon,
      color: "text-blue-700",
      bgColor: "bg-blue-100"
    },
    {
      title: t.totalInventory,
      value: stats.totalInventory.toLocaleString(),
      icon: PackageIcon,
      color: "text-blue-600",
      bgColor: "bg-blue-50"
    },
    {
      title: t.lowStock,
      value: stats.lowStockItems.toLocaleString(),
      icon: AlertTriangleIcon,
      color: "text-amber-600",
      bgColor: "bg-amber-50"
    },
    {
      title: isUrdu ? "ختم ہو چکا" : "Out of Stock",
      value: stats.outOfStockItems.toLocaleString(),
      icon: AlertTriangleIcon,
      color: "text-red-600",
      bgColor: "bg-red-50"
    },
    {
      title: "Total Stock Value",
      value: `Rs. ${stats.totalStockValue.toLocaleString()}`,
      icon: DollarSignIcon,
      color: "text-blue-600",
      bgColor: "bg-blue-50"
    }
  ];

  // Load recent sales on component mount and set up refresh functionality
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  const loadRecentSales = async () => {
    setIsRefreshing(true);
    try {
      try {
        const res = await api.get('/sales/recent');
        if (res.status === 200) {
          setRecentSales(res.data);
        } else {
          const savedSales = getRecentSales();
          setRecentSales(savedSales);
        }
      } catch (err) {
        console.error('Error fetching recent sales:', err);
        const savedSales = getRecentSales();
        setRecentSales(savedSales);
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  // Load recent sales on component mount
  React.useEffect(() => {
    loadRecentSales();
  }, []);

  // Real-time expiring medicines state
  const [expiringMedicines, setExpiringMedicines] = useState<{
    id: number;
    medicine: string;
    expiry: string;
    stock: number;
  }[]>([]);

  // Helper: isExpiringSoon (default 30 days, uses current time)
  const isExpiringSoon = (expiryDate?: string, thresholdDays: number = 30) => {
    if (!expiryDate) return false;
    const expiry = new Date(expiryDate);
    if (isNaN(expiry.getTime())) return false;
    const now = new Date();
    const threshold = new Date(now.getTime() + thresholdDays * 24 * 60 * 60 * 1000);
    return expiry <= threshold;
  };

  // Load expiring medicines from inventory
  React.useEffect(() => {
    const updateExpiring = async () => {
      try {
        const inventory = await getInventory();
        const expiring = inventory
          .filter((item: any) => isExpiringSoon(item.expiryDate))
          .map((item: any) => ({
            id: item.id,
            medicine: item.name,
            expiry: item.expiryDate,
            stock: item.quantity ?? item.stock
          }))
          .sort((a: any, b: any) => new Date(a.expiry).getTime() - new Date(b.expiry).getTime());
        setExpiringMedicines(expiring);
      } catch (e) {
        setExpiringMedicines([]);
      }
    };
    updateExpiring();
    // Listen for storage changes to update in real-time
    window.addEventListener('storage', updateExpiring);
    return () => window.removeEventListener('storage', updateExpiring);
  }, []);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">{t.title}</h1>
        <div className="flex items-center space-x-4 text-sm text-gray-600">
          <div className="flex items-center space-x-2">
            <CalendarIcon2 className="h-4 w-4" />
            <span>{new Date().toLocaleDateString()}</span>
          </div>
          <div className="flex items-center space-x-2">
            <ClockIcon className="h-4 w-4" />
            <span>{new Date().toLocaleTimeString()}</span>
          </div>
        </div>
      </div>

      {/* Stats Cards - Two rows of three cards each */}
      <div className="space-y-4">
        {/* First row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {statsData.slice(0, 3).map((stat, index) => (
            <StatCard key={index} stat={stat} />
          ))}
        </div>
        
        {/* Second row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {statsData.slice(3).map((stat, index) => (
            <StatCard key={index + 3} stat={stat} />
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sales */}
        <Card className="bg-white dark:bg-gray-900 border dark:border-gray-700">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center space-x-2">
                <ShoppingCartIcon className="h-5 w-5" />
                <span>{t.recentSales}</span>
              </CardTitle>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={loadRecentSales}
                disabled={isRefreshing}
              >
                <RefreshCwIcon className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentSales.length > 0 ? (
                recentSales.map((sale) => (
                  <div key={sale.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">{sale.medicine}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        {isUrdu ? 'گاہک:' : 'Customer:'} {sale.customer}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-green-600">
                        {isUrdu ? 'روپے ' : 'PKR '}
                        {sale.amount.toFixed(2)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {sale.date} • {sale.time}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                  {isUrdu ? 'کوئی حالیہ فروخت نہیں ملی' : 'No recent sales found'}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Expiring Medicines */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertTriangleIcon className="h-5 w-5 text-yellow-600" />
              <span>{t.expiringMedicines}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {expiringMedicines.length > 0 ? (
                expiringMedicines.map((medicine) => (
                  <div key={medicine.id} className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                    <div>
                      <p className="font-medium text-gray-900">{medicine.medicine}</p>
                      <p className="text-sm text-gray-600">Stock: {medicine.stock}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-yellow-600">
                        {(() => {
                          const d = new Date(medicine.expiry);
                          const ds = isNaN(d.getTime()) ? String(medicine.expiry) : d.toISOString().split('T')[0];
                          return `Exp: ${ds}`;
                        })()}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-4 text-gray-500">
                  {isUrdu ? 'کوئی ختم ہونے والی دوا نہیں' : 'No expiring medicines found'}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Last Updated and Refresh Button */}
      <div className="text-right text-sm text-muted-foreground">
        Last updated: {lastUpdated || 'Never'}
        <Button 
          variant="ghost" 
          size="sm" 
          className="ml-2"
          onClick={fetchDashboardData}
          disabled={stats.isLoading}
        >
          <RefreshCwIcon className={`h-4 w-4 mr-2 ${stats.isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>
    </div>
  );
};

export default Dashboard;
