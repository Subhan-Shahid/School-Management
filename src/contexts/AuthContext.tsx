import { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

type AuthContextType = {
  /** Current authenticated user; `null` if not logged in */
  user: {
    id: string;
    name: string;
    role: string;
  } | null;
  /** Logs the user in */
  login: (credentials: { username: string; password: string }) => Promise<void>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextType | null>(null);

// 15 minutes expressed in milliseconds
const INACTIVITY_LIMIT = 15 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
      // Always start with unauthenticated state so that a refresh shows the login page
  const [user, setUser] = useState<AuthContextType['user']>(null);

    const login = async (credentials: { username: string; password: string }) => {
    // TODO: Implement actual authentication logic
    setUser({
      id: '1',
      name: 'Admin User',
      role: 'admin'
    });
  };

  const logout = () => {
    setUser(null);
    // localStorage will be cleared by the effect below, but we clear here as well for immediacy
    localStorage.removeItem('user');
  };

  /**
   * Inactivity tracker – logs out the user and shows a timeout dialog
   * after 15 minutes without any user events.
   */
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!user) return; // do nothing when not logged in

    let timeoutId: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setTimedOut(true);
        logout();
      }, INACTIVITY_LIMIT);
    };

    // List of events that indicate user activity
    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keypress',
      'scroll',
      'touchstart',
    ];

    events.forEach((event) => window.addEventListener(event, resetTimer));
    resetTimer(); // initialise

    return () => {
      events.forEach((event) => window.removeEventListener(event, resetTimer));
      clearTimeout(timeoutId);
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
      {timedOut && (
        <Dialog open>
          <DialogContent className="text-center space-y-4">
            <DialogHeader>
              <DialogTitle>Session Timed Out</DialogTitle>
              <DialogDescription>
                You have been logged out due to 15 minutes of inactivity. Please log in again to continue.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="justify-center">
              <Button onClick={() => setTimedOut(false)}>OK</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </AuthContext.Provider>
  );
}
