import 'react-datepicker/dist/react-datepicker.css';
import axios from 'axios';
import { createRoot } from 'react-dom/client';
import './index.css';
import { RouterProvider } from 'react-router-dom';
import { router } from './routes';
import ErrorBoundary from './ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { SettingsProvider } from './contexts/SettingsContext';
import { InventoryProvider } from './contexts/InventoryContext';
import { AuditLogProvider } from './contexts/AuditLogContext';
import { DataProvider } from './contexts/DataContext';
import { AuthProvider } from './contexts/AuthContext';

const queryClient = new QueryClient();

// Route all relative API calls to local backend in production (Electron)
const API_BASE = import.meta.env.PROD ? 'http://127.0.0.1:5000' : '';
if (API_BASE) {
  try {
    axios.defaults.baseURL = API_BASE;
  } catch (_) {}
  const originalFetch = window.fetch.bind(window);
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    try {
      const urlStr = typeof input === 'string' || input instanceof URL
        ? String(input)
        : (input as any)?.url ?? '';
      if (typeof urlStr === 'string' && urlStr.startsWith('/api/')) {
        return originalFetch(`${API_BASE}${urlStr}`, init);
      }
    } catch (_) {}
    return originalFetch(input as any, init);
  }) as typeof window.fetch;
}


// App install prompt has been removed as per user request

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <SettingsProvider>
            <InventoryProvider>
              <AuditLogProvider>
                <DataProvider>
                  <RouterProvider router={router} />
                </DataProvider>
              </AuditLogProvider>
            </InventoryProvider>
          </SettingsProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

