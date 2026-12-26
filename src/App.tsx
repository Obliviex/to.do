import { useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { TaskList } from './components/TaskList';
import { StatsCard } from './components/StatsCard';
import { PomodoroTimer } from './components/PomodoroTimer';
import { WritingMode } from './components/WritingMode';
import { PrivateView } from './components/PrivateView';
import { AlarmDialog } from './components/AlarmDialog';
import { UpdateDialog } from './components/UpdateDialog';
import { useTodoStore } from './store/store';
import { THEMES, useSettings } from './store/settings';

function App() {
  const { loadTasks, loadLists, currentView, timerMode } = useTodoStore();

  useEffect(() => {
    loadTasks();
    loadLists();
  }, [loadTasks, loadLists]);

  // Windows draws its window buttons over the page, so they have to stand out from it.
  const theme = useSettings(state => state.theme);
  const lightButtons = currentView === 'timer' || THEMES.some(({ id, dark }) => id === theme && dark);
  useEffect(() => window.desktop?.setWindowButtons(lightButtons), [lightButtons]);

  const getBackgroundColor = () => {
    switch (timerMode) {
      case 'pomodoro':
        return 'bg-accent-darker';
      case 'shortBreak':
        return 'bg-turquoise-darker';
      case 'longBreak':
        return 'bg-blue-darker';
      default:
        return 'bg-background';
    }
  };

  return (
    <div className={`flex min-h-screen transition-colors duration-500 ${currentView === 'timer' ? `on-color ${getBackgroundColor()}` : ''}`}>
      {currentView !== 'writing' && <Sidebar />}
      <main className="flex-1 flex min-w-0">
        <div className={`flex-1 min-w-0 ${currentView === 'writing' ? '' : 'lg:ml-64'} p-4 lg:p-6`}>
          {currentView === 'timer' ? (
            <div className="max-w-2xl mx-auto pt-8">
              <PomodoroTimer />
            </div>
          ) : currentView === 'writing' ? (
            <WritingMode />
          ) : currentView === 'private' ? (
            <PrivateView />
          ) : (
            <TaskList />
          )}
        </div>
        {currentView === 'home' && (
          <aside className="hidden xl:block w-80 p-3">
            <StatsCard />
          </aside>
        )}
      </main>
      <UpdateDialog />
      <AlarmDialog />
    </div>
  );
}

export default App;
