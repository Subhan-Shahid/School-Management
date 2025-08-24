import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

export type NotificationItem = {
  id: string;
  text: string;
  read?: boolean;
  timestamp?: number;
};

type NotificationsContextType = {
  notifications: NotificationItem[];
  unreadCount: number;
  addNotification: (text: string) => void;
  markAllRead: () => void;
  clearAll: () => void;
};

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined);

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem('notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('notifications', JSON.stringify(notifications));
    } catch {}
  }, [notifications]);

  const addNotification = (text: string) => {
    setNotifications(prev => [{ id: String(Date.now()), text, read: false, timestamp: Date.now() }, ...prev].slice(0, 100));
  };

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearAll = () => setNotifications([]);

  const unreadCount = useMemo(() => notifications.filter(n => !n.read).length, [notifications]);

  const value = { notifications, unreadCount, addNotification, markAllRead, clearAll };
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
};

export const useNotifications = () => {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
};
