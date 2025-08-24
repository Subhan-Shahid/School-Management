import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getSettings as fetchSettings, updateSettingsApi } from '@/services/settingsService';

interface Settings {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  taxRate: string;
  taxEnabled?: boolean;
  taxInclusive?: boolean;
  currency: string;
  dateFormat: string;
  notifications: boolean;
  autoBackup: boolean;
  printReceipts: boolean;
  barcodeScanning: boolean;
  language: string;
  // Billing slip fields
  template?: string;
  slipName?: string;
  footerText?: string;
  logo?: string;
}

interface SettingsContextType {
  settings: Settings;
  updateSettings: (newSettings: Partial<Settings>) => Promise<void>;
  isUrdu: boolean;
}

const defaultSettings: Settings = {
  companyName: '',
  companyAddress: '',
  companyPhone: '',
  companyEmail: '',
  taxRate: '',
  taxEnabled: true,
  taxInclusive: false,
  currency: 'PKR',
  dateFormat: 'dd/mm/yyyy',
  notifications: true,
  autoBackup: true,
  printReceipts: true,
  barcodeScanning: true,
  language: 'en',
  template: 'default',
  slipName: '',
  footerText: '',
  logo: '',
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings);

  // Replace legacy demo values with empty strings
  const sanitize = (s: Settings): Settings => {
    const demoName = 'PharmaCare';
    const demoAddress = 'Main Boulevard, Gulshan-e-Iqbal, Karachi';
    const demoPhone = '+92-21-1234567';
    const demoEmail = 'info@pharmacare.com';
    const demoTax = '17';
    return {
      ...s,
      companyName: s.companyName === demoName ? '' : (s.companyName || ''),
      companyAddress: s.companyAddress === demoAddress ? '' : (s.companyAddress || ''),
      companyPhone: s.companyPhone === demoPhone ? '' : (s.companyPhone || ''),
      companyEmail: s.companyEmail === demoEmail ? '' : (s.companyEmail || ''),
      taxRate: s.taxRate === demoTax ? '' : (s.taxRate || ''),
    };
  };

  // Initial load from backend, then fallback to localStorage if server not reachable
  useEffect(() => {
    (async () => {
      try {
        const remote = await fetchSettings();
        const cleaned = sanitize(remote as Settings);
        setSettings(cleaned);
        localStorage.setItem('pharmacy_settings', JSON.stringify(cleaned));
      } catch (err) {
        console.error('Failed to fetch settings from server, falling back to localStorage:', err);
        try {
          const saved = localStorage.getItem('pharmacy_settings');
          if (saved) {
            const parsed = JSON.parse(saved) as Settings;
            setSettings(sanitize(parsed));
          }
        } catch (e) {
          console.error('Failed to parse settings from localStorage:', e);
        }
      }
    })();
  }, []);

  const updateSettings = async (newSettings: Partial<Settings>) => {
    const payload = { ...settings, ...newSettings };
    try {
      const updatedFromServer = await updateSettingsApi(payload);
      setSettings(updatedFromServer);
      localStorage.setItem('pharmacy_settings', JSON.stringify(updatedFromServer));
    } catch (err) {
      console.error('Failed to update settings on server, saving locally instead:', err);
      setSettings(payload);
      localStorage.setItem('pharmacy_settings', JSON.stringify(payload));
    }
  };

  const isUrdu = settings.language === 'ur';

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, isUrdu }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
