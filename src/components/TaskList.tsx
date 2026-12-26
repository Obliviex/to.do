import { useState } from 'react';
import type React from 'react';
import { AlarmClock, Plus, Search, SortAsc, Check, X, Pencil, Trash2, Minus } from 'lucide-react';
import { useTodoStore } from '../store/store';
import { useSettings } from '../store/settings';
import { DailyQuote } from './DailyQuote';
import { ReminderPicker } from './ReminderPicker';
import { describeTime } from '../lib/reminders';

export function TaskList() {
  const showQuote = useSettings(state => state.quote);
  const { 
    tasks, 
    lists, 
    currentView, 
    searchQuery, 
    sortBy,
    addTask, 
    updateTask, 
    deleteTask, 
    toggleTaskComplete,
    setSearchQuery,
    setSortBy
  } = useTodoStore();

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isFunTask, setIsFunTask] = useState(false);
  const [isWantToBuyTask, setIsWantToBuyTask] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [subcategoryTitle, setSubcategoryTitle] = useState('');
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<number>>(new Set());
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskTime, setTaskTime] = useState('');
  const [remindAt, setRemindAt] = useState<number>();

  const filteredTasks = tasks
    .filter(task => {
      if (currentView === 'completed') return task.completed;
      if (currentView === 'fun') return task.isFun && !task.completed;
      if (currentView === 'wantToBuy') return task.isWantToBuy && !task.completed;
      if (currentView === 'schedule') return task.isScheduled && !task.completed;
      return !task.isFun && !task.isWantToBuy && !task.completed && !task.parentTaskId;
    })
    .filter(task => 
      task.title.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      // For schedule view, sort by creation order only
      if (currentView === 'schedule') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      
      // For tasks view, sort by priority first (high > medium > low) for all tasks
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      const aPriority = priorityOrder[a.priority || 'medium'];
      const bPriority = priorityOrder[b.priority || 'medium'];
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      
      // Then sort by date or name
      if (sortBy === 'date') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return a.title.localeCompare(b.title);
    });

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    
    const listId = lists[0]?.id || 1;
    await addTask(
      newTaskTitle, 
      listId, 
      currentView === 'fun' ? true : isFunTask,
      currentView === 'wantToBuy' ? true : isWantToBuyTask,
      undefined,
      taskPriority,
      currentView === 'schedule' ? true : false,
      taskTime || undefined,
      remindAt
    );
    setNewTaskTitle('');
    setIsFunTask(false);
    setIsWantToBuyTask(false);
    setTaskPriority('medium');
    setTaskTime('');
    setRemindAt(undefined);
  };

  const handleAddSubcategory = async (e: React.FormEvent<HTMLFormElement>, taskId: number) => {
    e.preventDefault();
    // Back to the empty box, ready for the next one.
    e.currentTarget.querySelector('input')?.focus();
    if (!subcategoryTitle.trim() || selectedTaskId !== taskId) return;
    // Emptied before saving, so typing on right away isn't lost.
    setSubcategoryTitle('');
    await addTask(subcategoryTitle, lists[0]?.id || 1, false, false, taskId);
  };

  const handleEditStart = (task: any) => {
    setEditingId(task.id!);
    setEditTitle(task.title);
    setEditPriority(task.priority || 'medium');
  };

  const handleEditSave = async (id: number) => {
    await updateTask(id, { title: editTitle, priority: editPriority });
    setEditingId(null);
  };

  const handleEditCancel = () => {
    setEditingId(null);
    setEditTitle('');
    setEditPriority('medium');
  };

  return (
    <div className="w-full max-w-4xl mx-auto pt-14 lg:pt-4">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-text mb-2">
          {currentView === 'home' && 'Tasks'}
          {currentView === 'fun' && 'Fun Tasks'}
          {currentView === 'wantToBuy' && 'Want to Buy'}
          {currentView === 'completed' && 'Completed'}
          {currentView === 'schedule' && 'Schedule'}
        </h1>
        <div className="flex items-center justify-between">
          <p className="text-text-muted text-sm">
            {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'}
          </p>
          {currentView === 'schedule' && filteredTasks.length > 0 && (
            <button
              onClick={async () => {
                const scheduledTasks = tasks.filter(t => t.isScheduled);
                for (const task of scheduledTasks) {
                  await deleteTask(task.id!);
                }
              }}
              className="text-sm text-red-500 hover:text-red-600 transition-colors"
            >
              Clear Schedule
            </button>
          )}
        </div>
      </div>

      {currentView === 'home' && showQuote && <DailyQuote />}

      {/* Search and Sort */}
      <div className="flex gap-3 mb-6 flex-col sm:flex-row">
        <div className="flex-1 relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 field"
          />
        </div>
        <button
          onClick={() => setSortBy(sortBy === 'date' ? 'name' : 'date')}
          className="px-4 py-2.5 pane text-text-muted hover:text-text rounded-lg transition-colors flex items-center gap-2 justify-center sm:justify-start"
        >
          <SortAsc size={18} />
          <span className="text-sm">{sortBy === 'date' ? 'Date' : 'Name'}</span>
        </button>
      </div>

      {/* Add Task Form */}
      {currentView !== 'completed' && (
        <form onSubmit={handleAddTask} className="mb-6">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder={currentView === 'fun' ? "Add a fun activity..." : currentView === 'wantToBuy' ? "Add something to buy..." : "Add a new task..."}
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className="flex-1 min-w-0 px-4 py-3 field"
            />
            <button
              type="submit"
              className="px-5 py-3 bg-accent text-on-accent rounded-lg hover:bg-accent-hover transition-colors flex items-center gap-2 font-medium justify-center"
            >
              <Plus size={18} />
              <span>Add</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {currentView === 'home' && (
              <label className="flex items-center gap-2 px-3 py-2 pane rounded-lg cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={isFunTask}
                  onChange={(e) => setIsFunTask(e.target.checked)}
                  className="w-4 h-4 accent-accent"
                />
                <span className="text-sm text-text">Fun</span>
              </label>
            )}
            {currentView === 'home' && (
              <label className="flex items-center gap-2 px-3 py-2 pane rounded-lg cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={isWantToBuyTask}
                  onChange={(e) => setIsWantToBuyTask(e.target.checked)}
                  className="w-4 h-4 accent-accent"
                />
                <span className="text-sm text-text">Want to Buy</span>
              </label>
            )}
            {(currentView === 'home' || currentView === 'fun' || currentView === 'wantToBuy' || currentView === 'schedule') && (
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="px-3 py-2 field cursor-pointer"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            )}
            {currentView === 'schedule' && (
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                className="px-3 py-2 field"
              />
            )}
            <ReminderPicker value={remindAt} onChange={setRemindAt} startsAt={taskTime} />
          </div>
        </form>
      )}

      {/* Task List */}
      <div className="space-y-2">
        {filteredTasks.length === 0 ? (
          <div className="pane rounded-card p-8 text-center">
            <p className="text-text-muted text-sm">
              {currentView === 'completed' ? 'No completed tasks yet' : currentView === 'fun' ? 'No fun activities yet. Add one above!' : currentView === 'wantToBuy' ? 'No items to buy yet. Add one above!' : currentView === 'schedule' ? 'No scheduled tasks yet. Add one above!' : 'No tasks yet. Add one above!'}
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const subcategories = tasks.filter(t => t.parentTaskId === task.id);
            return (
            <div
              key={task.id}
              className={`pane rounded-card p-4 flex items-start gap-4 transition-all relative ${
                task.completed ? 'opacity-60' : ''
              }`}
            >
              {/* Priority indicator */}
              {task.priority && !task.completed && (
                <div className={`w-2 h-2 rounded-full mt-2 ${
                  task.priority === 'high' ? 'bg-red-500' : 
                  task.priority === 'medium' ? 'bg-yellow-500' : 
                  'bg-green-500'
                }`} />
              )}
              <button
                onClick={() => toggleTaskComplete(task.id!)}
                className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors mt-0.5 ${
                  task.completed 
                    ? 'bg-accent border-accent text-on-accent' 
                    : 'border-text-muted/40 hover:border-accent'
                }`}
              >
                {task.completed && <Check size={14} />}
              </button>


              {editingId === task.id ? (
                <div className="flex-1 flex gap-2 items-center">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="flex-1 px-3 py-2 field"
                    autoFocus
                  />
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as 'low' | 'medium' | 'high')}
                    className="px-2 py-2 field cursor-pointer"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                  <button
                    onClick={() => handleEditSave(task.id!)}
                    className="p-2 text-accent hover:bg-accent/10 rounded transition-colors"
                  >
                    <Check size={18} />
                  </button>
                  <button
                    onClick={handleEditCancel}
                    className="p-2 text-text-muted hover:text-text hover:bg-text/5 rounded transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              ) : (
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`text-sm block min-w-0 break-words ${task.completed ? 'line-through text-text-muted' : 'text-text'}`}>
                      {task.title}
                    </span>
                    {task.scheduledTime && (
                      <span className="text-xs text-text-muted font-mono">
                        {task.scheduledTime}
                      </span>
                    )}
                    {task.remindAt && (
                      <span className="shrink-0 flex items-center gap-1 text-xs text-accent">
                        <AlarmClock size={12} /> {describeTime(task.remindAt)}
                      </span>
                    )}
                  </div>
                  

                  {/* Expand/Collapse button */}
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => {
                        const taskId = task.id!;
                        setExpandedTaskIds(prev => {
                          const newSet = new Set(prev);
                          if (newSet.has(taskId)) {
                            newSet.delete(taskId);
                          } else {
                            newSet.add(taskId);
                          }
                          return newSet;
                        });
                      }}
                      className="w-6 h-6 bg-accent/20 text-accent rounded-full hover:bg-accent/30 transition-all flex items-center justify-center"
                    >
                      {expandedTaskIds.has(task.id!) ? <Minus size={12} /> : <Plus size={12} />}
                    </button>
                    <span className="text-text-muted text-xs">
                      {expandedTaskIds.has(task.id!) ? 'Collapse' : subcategories.length ? `${subcategories.length} ${subcategories.length === 1 ? 'subcategory' : 'subcategories'}` : 'Add subcategories'}
                    </span>
                  </div>

                  {/* Subcategories - show when expanded */}
                  {expandedTaskIds.has(task.id!) && (
                    <div className="mt-3 space-y-2">
                      {subcategories.map((subcategory) => (
                        <div key={subcategory.id} className="ml-4 flex items-center gap-2">
                          <span className="text-text-muted text-sm">-</span>
                          {editingId === subcategory.id ? (
                            <div className="flex-1 flex gap-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="flex-1 px-2 py-1 field"
                                autoFocus
                              />
                              <button
                                onClick={() => handleEditSave(subcategory.id!)}
                                className="p-1 text-accent hover:bg-accent/10 rounded transition-colors"
                              >
                                <Check size={14} />
                              </button>
                              <button
                                onClick={handleEditCancel}
                                className="p-1 text-text-muted hover:text-text hover:bg-text/5 rounded transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <span className={`text-sm ${subcategory.completed ? 'line-through text-text-muted' : 'text-text'}`}>
                                {subcategory.title}
                              </span>
                              <button
                                onClick={() => toggleTaskComplete(subcategory.id!)}
                                className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                                  subcategory.completed 
                                    ? 'bg-accent border-accent text-on-accent' 
                                    : 'border-text-muted/40 hover:border-accent'
                                }`}
                              >
                                {subcategory.completed && <Check size={10} />}
                              </button>
                              <button
                                onClick={() => handleEditStart(subcategory)}
                                className="p-1 text-text-muted hover:text-text hover:bg-text/5 rounded transition-colors"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                onClick={() => deleteTask(subcategory.id!)}
                                className="p-1 text-text-muted hover:text-red-500 hover:bg-text/5 rounded transition-colors"
                              >
                                <Trash2 size={12} />
                              </button>
                            </>
                          )}
                        </div>
                      ))}
                      {/* Inline add subcategory input */}
                      <form onSubmit={e => handleAddSubcategory(e, task.id!)} className="ml-4 flex items-center gap-2">
                        <input
                          type="text"
                          aria-label="New subcategory"
                          placeholder={subcategories.length ? 'Add another...' : 'Add a subcategory...'}
                          value={selectedTaskId === task.id ? subcategoryTitle : ''}
                          onChange={(e) => {
                            setSubcategoryTitle(e.target.value);
                            setSelectedTaskId(task.id!);
                          }}
                          className="flex-1 min-w-0 px-3 py-1.5 text-sm field"
                          autoFocus
                        />
                        <button type="submit" className="shrink-0 px-3 py-1.5 bg-accent text-on-accent rounded-lg hover:bg-accent-hover transition-colors flex items-center gap-1 text-sm font-medium">
                          <Plus size={14} /> Add
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {editingId !== task.id && (
                <div className="flex gap-2">
                  {!task.completed && (
                    <ReminderPicker compact value={task.remindAt} onChange={time => updateTask(task.id!, { remindAt: time })} startsAt={task.scheduledTime} />
                  )}
                  <button
                    onClick={() => handleEditStart(task)}
                    className="p-2 text-text-muted hover:text-text hover:bg-text/5 rounded transition-colors"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => deleteTask(task.id!)}
                    className="p-2 text-text-muted hover:text-red-500 hover:bg-text/5 rounded transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
            );
          })
        )}
      </div>
    </div>
  );
}
