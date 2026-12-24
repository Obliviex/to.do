import { Home, Timer, CheckCircle2, Menu, X, Sparkles, ShoppingCart, Flame, FileText, Calendar, Lock, Settings } from 'lucide-react';
import { useTodoStore } from '../store/store';
import { isDark, useSettings } from '../store/settings';
import { SettingsPanel } from './SettingsPanel';
import { useState } from 'react';

export function Sidebar() {
  const { 
    currentListId, 
    currentView, 
    setCurrentListId, 
    setCurrentView,
    streak
  } = useTodoStore();

  const { theme, toggleDark } = useSettings();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const navItems = [
    { id: 'timer', label: 'Timer', icon: Timer },
    { id: 'home', label: 'Tasks', icon: Home },
    { id: 'fun', label: 'Fun', icon: Sparkles },
    { id: 'wantToBuy', label: 'Want to Buy', icon: ShoppingCart },
    { id: 'completed', label: 'Completed', icon: CheckCircle2 },
    { id: 'writing', label: 'Writing', icon: FileText },
    { id: 'schedule', label: 'Schedule', icon: Calendar },
    { id: 'private', label: 'Private', icon: Lock },
  ];

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        aria-label="Menu"
        className="glass lg:hidden fixed top-4 left-4 z-40 p-2.5 rounded-lg"
      >
        {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Overlay for mobile */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/30 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar glass fixed inset-y-3 left-3 z-50 w-60 rounded-card overflow-y-auto p-4 flex flex-col transform transition-transform duration-300 ease-in-out ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-[110%] lg:translate-x-0'
      }`}>
      {/* Streak Widget */}
      <div className="px-3 pt-2 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center">
            <Flame size={20} className="text-accent" />
          </div>
          <div>
            <p className="text-text-muted text-xs uppercase tracking-wider">Streak</p>
            <p className="text-text text-2xl font-bold">{streak}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1">
        <div className="mb-6">
          <p className="text-text-muted text-xs uppercase tracking-wider mb-3 px-3">Navigation</p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id && currentListId === null;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentView(item.id as any);
                  setCurrentListId(null);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-colors ${
                  isActive 
                    ? 'bg-accent/15 text-accent' 
                    : 'text-text-muted hover:bg-text/5 hover:text-text'
                }`}
              >
                <Icon size={18} />
                <span className="text-sm font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Profile */}
      <div className="border-t border-border pt-4 mt-4">
        <button
          onClick={() => {
            setIsMobileMenuOpen(false);
            setIsSettingsOpen(true);
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg mb-1 transition-colors text-text-muted hover:bg-text/5 hover:text-text"
        >
          <Settings size={18} />
          <span className="text-sm font-medium">Settings</span>
        </button>
        <label className="flex items-center justify-between px-3 py-2.5 mb-4 cursor-pointer text-text-muted hover:text-text transition-colors">
          <span className="text-sm font-medium">Dark Mode</span>
          <input type="checkbox" role="switch" checked={isDark(theme)} onChange={toggleDark} className="switch" />
        </label>

        <div className="flex items-center justify-center px-3">
          <div className="bg-accent rounded-lg px-4 py-2">
            <p className="font-courier font-bold text-lg text-on-accent">
              to.do
            </p>
          </div>
        </div>
      </div>
    </aside>

      {isSettingsOpen && <SettingsPanel onClose={() => setIsSettingsOpen(false)} />}
    </>
  );
}
