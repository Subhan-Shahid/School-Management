import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShieldCheck, Book } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { loginUser } from '@/services/userService';
import { useAuditLog } from '@/contexts/AuditLogContext';
import { useSettings } from '@/contexts/SettingsContext';

interface LoginFormProps {
  onLogin: (user: any) => void;
  isUrdu: boolean;
  setIsUrdu: (value: boolean) => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ onLogin, isUrdu, setIsUrdu }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { logAction } = useAuditLog();
  const { toast } = useToast();
  const { settings } = useSettings();

  const t = {
    en: {
      title: 'Inventry Management System',
      subtitle: 'Sign in to your account',
      username: 'Username',
      password: 'Password',
      login: 'Sign In',
      success: 'Login successful',
      redirecting: 'Redirecting to dashboard...',
      invalid: 'Invalid username or password',
    },
    ur: {
      title: 'انوینٹری منیجمنٹ سسٹم',
      subtitle: 'اپنے اکاؤنٹ میں لاگ ان کریں',
      username: 'صارف نام',
      password: 'پاس ورڈ',
      login: 'لاگ ان',
      success: 'کامیابی سے لاگ ان ہوگیا',
      redirecting: 'ڈیش بورڈ پر منتقل کیا جا رہا ہے...',
      invalid: 'غلط صارف نام یا پاس ورڈ',
    },
  }[isUrdu ? 'ur' : 'en'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const user = await loginUser(username, password);
      onLogin(user);
      toast({
        title: t.success,
        description: t.redirecting,
      });
      logAction('LOGIN', isUrdu ? `${user.username} نے لاگ ان کیا` : `${user.username} logged in`, 'user', user._id || user.id);
    } catch (err: any) {
      toast({
        title: err.message || t.invalid,
        variant: 'destructive',
      });
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-purple-100 via-fuchsia-200 to-indigo-200 animate-gradient-slow p-4">
        {/* Decorative floating circles */}
        <div className="absolute -top-10 -left-10 w-72 h-72 bg-purple-300 opacity-30 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-pink-300 opacity-20 rounded-full blur-3xl animate-pulse"></div>
        {/* 3D book elements */}
        <div className="book-3d" style={{ top: '20%', left: '65%' }}></div>
        <div className="book-3d" style={{ top: '70%', left: '15%', transform: 'rotateX(20deg) rotateY(40deg) rotateZ(20deg)' }}></div>
      <Card className="w-full max-w-md hover:shadow-2xl hover:scale-105 transition duration-300 ease-in-out">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            {settings?.logo ? (
              <img
                src={settings.logo}
                alt="School Logo"
                className="h-14 w-14 object-contain rounded-full shadow"
              />
            ) : (
              <div className="bg-blue-600 p-3 rounded-full">
                <Book className="h-8 w-8 text-white" />
              </div>
            )}
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">{settings?.companyName?.trim() || 'Inventory care'}</CardTitle>
          <p className="text-gray-600">{t.subtitle}</p>
          <div className="flex justify-center mt-4">
            <Button
              variant={isUrdu ? 'default' : 'outline'}
              size="sm"
              onClick={() => setIsUrdu(true)}
              className="mr-2"
            >
              اردو
            </Button>
            <Button
              variant={!isUrdu ? 'default' : 'outline'}
              size="sm"
              onClick={() => setIsUrdu(false)}
            >
              English
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">{t.username}</Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t.password}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              {loading ? (isUrdu ? 'لاج ان ہو رہا ہے…' : 'Signing in…') : t.login}
            </Button>
          </form>
        </CardContent>
        
      </Card>
      <footer className="w-full absolute bottom-4 left-0 flex justify-center pointer-events-none">
        <span className="text-xs font-semibold text-gray-700 bg-white/70 dark:bg-black/70 backdrop-blur rounded-md px-3 py-1 shadow">Powered by Mindspire</span>
      </footer>
    </div>
  );
};

export default LoginForm;
