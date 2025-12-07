import React, { useState } from 'react';
import { GraduationCap, ArrowRight, Globe, Lock, User, Phone, Loader2, Sun, Moon, Info, ChevronLeft, MapPin } from 'lucide-react';
import { COUNTRIES } from '../data/countries';
import { loginUser, registerUser } from '../services/authService';
import { UserProfile, UserRole } from '../types';
import { useTheme } from '../contexts/ThemeContext';

interface AuthProps {
  onLoginSuccess: (user: UserProfile) => void;
  onBack?: () => void;
}

export const Auth: React.FC<AuthProps> = ({ onLoginSuccess, onBack }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('United States');
  const [role, setRole] = useState<UserRole>('student');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 800));

      if (mode === 'login') {
        const result = await loginUser(username, password);
        if (result.success && result.user) {
          onLoginSuccess(result.user);
        } else {
          setError(result.message || 'Login failed');
        }
      } else {
        if (!displayName || !username || !password || !phone) {
          setError("All fields are required.");
          setLoading(false);
          return;
        }

        const result = await registerUser({
          username,
          password,
          displayName,
          phone,
          country,
          role
        });

        if (result.success && result.user) {
          onLoginSuccess(result.user);
        } else {
          setError(result.message || 'Registration failed');
        }
      }
    } catch (err) {
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 flex flex-col md:flex-row font-sans text-slate-900 dark:text-white transition-colors duration-300">
      {onBack && (
        <button
          onClick={onBack}
          className="absolute top-4 left-4 z-50 p-2 bg-white/20 backdrop-blur-sm dark:bg-slate-800/50 rounded-full text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-slate-700/50 transition-all duration-300 flex items-center gap-2 pr-4 text-sm font-medium shadow-lg"
        >
          <ChevronLeft size={20} /> Back
        </button>
      )}

      <button
        onClick={toggleTheme}
        className="absolute top-4 right-4 z-50 p-2 bg-white/20 backdrop-blur-sm dark:bg-slate-800/50 rounded-full text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-slate-700/50 transition-all duration-300 shadow-lg"
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <div className="hidden md:flex flex-col justify-between w-1/2 bg-gradient-to-br from-indigo-900 via-purple-900 to-indigo-800 text-white p-12 fixed h-full top-0 left-0 overflow-hidden z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.3)_0%,transparent_50%)] opacity-60"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full blur-[120px] opacity-30 translate-x-1/2 translate-y-1/2"></div>
        <div className="absolute top-0 left-0 w-64 h-64 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full blur-[100px] opacity-20 -translate-x-1/2 -translate-y-1/2"></div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-gradient-to-br from-white/20 to-white/10 p-3 rounded-xl backdrop-blur-sm border border-white/20 shadow-xl">
              <GraduationCap size={36} className="text-white" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">Zenix AI</h1>
          </div>
          <h2 className="text-4xl lg:text-5xl font-bold leading-tight mb-6 bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">Your Global Zenix AI <br /> Study Companion.</h2>
          <p className="text-indigo-100 text-lg max-w-md leading-relaxed">Join thousands of students connecting, learning, and collaborating in real-time with advanced AI tools.</p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-6 mt-12">
          <div className="bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/20 shadow-lg transform transition-transform duration-300 hover:scale-105">
            <div className="text-3xl font-bold mb-1 bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">20+</div>
            <div className="text-sm text-indigo-200">Supported Countries</div>
          </div>
          <div className="bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/20 shadow-lg transform transition-transform duration-300 hover:scale-105">
            <div className="text-3xl font-bold mb-1 bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">Live</div>
            <div className="text-sm text-indigo-200">Zenix Tutor</div>
          </div>
          <div className="bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/20 shadow-lg transform transition-transform duration-300 hover:scale-105">
            <div className="text-3xl font-bold mb-1 bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">5+</div>
            <div className="text-sm text-indigo-200">AI Tools Supported</div>
          </div>
        </div>
      </div>

      <div className="w-full md:w-1/2 md:ml-auto min-h-screen flex flex-col justify-center items-center p-4 sm:p-8 md:p-12 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 transition-colors duration-300">
        <div className="md:hidden mb-8 text-center pt-8">
          <div className="inline-flex bg-gradient-to-br from-indigo-600 to-purple-600 p-4 rounded-2xl text-white mb-4 shadow-xl shadow-indigo-500/30">
            <GraduationCap size={36} />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">Zenix AI</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Student Ecosystem</p>
        </div>

        <div className="w-full max-w-md bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg p-8 sm:p-10 rounded-3xl shadow-2xl border border-slate-200/50 dark:border-slate-800/50 relative z-10 mb-8 md:mb-0 transition-all duration-300 hover:shadow-indigo-500/10">
          <div className="text-center mb-10">
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
              {mode === 'login' ? 'Welcome Back!' : 'Create Account'}
            </h3>
            <p className="text-slate-500 dark:text-slate-400 text-base mt-2">
              {mode === 'login' ? 'Enter your credentials to access your workspace.' : 'Sign up to start your learning journey.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'register' && (
              <>
                <div className="group">
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                    Full Name
                  </label>
                  <div className="relative">
                    <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors duration-300" />
                    <input 
                      type="text" 
                      className="w-full pl-10 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white shadow-sm focus:shadow-md" 
                      placeholder="e.g. John Doe" 
                      value={displayName} 
                      onChange={e => setDisplayName(e.target.value)} 
                    />
                  </div>
                </div>
                
                <div className="group">
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                    Role
                  </label>
                  <select 
                    className="w-full pl-3 pr-10 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white cursor-pointer shadow-sm focus:shadow-md appearance-none" 
                    value={role} 
                    onChange={e => setRole(e.target.value as UserRole)}
                  >
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="professional">Professional</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="group">
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                      Phone
                    </label>
                    <div className="relative">
                      <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors duration-300" />
                      <input 
                        type="tel" 
                        className="w-full pl-10 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white shadow-sm focus:shadow-md" 
                        placeholder="Mobile" 
                        value={phone} 
                        onChange={e => setPhone(e.target.value)} 
                      />
                    </div>
                  </div>
                  
                  <div className="group">
                    <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                      Country
                    </label>
                    <div className="relative">
                      <MapPin size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors duration-300 z-10" />
                      <select 
                        className="w-full pl-10 pr-10 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white appearance-none shadow-sm focus:shadow-md" 
                        value={country} 
                        onChange={e => setCountry(e.target.value)}
                      >
                        {COUNTRIES.map(c => (
                          <option key={c.code} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        <Globe size={14} />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="group">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                Username
              </label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors duration-300" />
                <input 
                  type="text" 
                  className="w-full pl-10 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white shadow-sm focus:shadow-md" 
                  placeholder="Choose a username" 
                  value={username} 
                  onChange={e => setUsername(e.target.value)} 
                />
              </div>
            </div>

            <div className="group">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1 transition-colors duration-300 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400">
                Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-600 dark:group-focus-within:text-indigo-400 transition-colors duration-300" />
                <input 
                  type="password" 
                  className="w-full pl-10 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-900 outline-none transition-all duration-300 text-sm text-slate-900 dark:text-white shadow-sm focus:shadow-md" 
                  placeholder="••••••••" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs rounded-lg flex items-center gap-2 animate-pulse">
                <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                {error}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading} 
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-indigo-200/50 dark:shadow-indigo-900/50 hover:shadow-xl hover:shadow-indigo-300/70 dark:hover:shadow-indigo-900/70 hover:bg-gradient-to-r hover:from-indigo-700 hover:to-purple-700 transition-all duration-300 flex items-center justify-center gap-2 transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {loading && <Loader2 size={18} className="animate-spin" />}
              {mode === 'login' ? 'Sign In' : 'Create Account'} 
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {mode === 'login' ? "Don't have an account?" : "Already have an account?"} 
              <button 
                onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} 
                className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline ml-1 transition-colors duration-300"
              >
                {mode === 'login' ? 'Register Now' : 'Sign In'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};