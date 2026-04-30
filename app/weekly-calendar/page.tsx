// app/weekly-calendar/page.tsx
'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../hooks/useEmployeeSession';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  MapPin,
  Building2,
  Calendar,
  CheckCircle2,
  Trash2
} from 'lucide-react';

type Task = {
  task_id: number;
  employee_id: number;
  customer_id?: number;
  task_date: string;
  task_title: string;
  task_description?: string;
  task_location?: string;
  task_customer_name?: string;
  task_status: 'scheduled' | 'visited' | 'not_visited' | 'rescheduled';
  task_rescheduled_to?: string;
  task_remarks?: string;
};

type Customer = {
  customer_id: number;
  customer_name: string;
  customer_short_name?: string;
};

const STATUS_COLORS = {
  scheduled: 'bg-blue-500',
  visited: 'bg-green-500',
  not_visited: 'bg-red-500',
  rescheduled: 'bg-orange-500'
};

const STATUS_LABELS = {
  scheduled: 'Scheduled',
  visited: 'Visited',
  not_visited: 'Not Visited',
  rescheduled: 'Rescheduled'
};

const STATUS_BG_LIGHT = {
  scheduled: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
  visited: 'bg-green-50 border-green-200 hover:bg-green-100',
  not_visited: 'bg-red-50 border-red-200 hover:bg-red-100',
  rescheduled: 'bg-orange-50 border-orange-200 hover:bg-orange-100'
};

export default function WeeklyCalendarPage() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const router = useRouter();
  
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Monday as start
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  const [tasks, setTasks] = useState<Task[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    task_title: '',
    task_description: '',
    task_location: '',
    customer_id: '',
    task_customer_name: '',
    task_date: '',
    task_status: 'scheduled' as Task['task_status'],
    task_rescheduled_to: '',
    task_remarks: ''
  });

  // Redirect if not logged in
  useEffect(() => {
    if (!sessionLoading && !employee) {
      router.push('/login');
    }
  }, [employee, sessionLoading, router]);

  // Fetch customers for dropdown
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await fetch('/api/customer/list');
        if (res.ok) {
          const data = await res.json();
          setCustomers(data.customers || []);
        }
      } catch (error) {
        console.error('Error fetching customers:', error);
      }
    };
    fetchCustomers();
  }, []);

  // Fetch tasks for current week
  const fetchTasks = useCallback(async () => {
    if (!employee) return;
    
    setLoading(true);
    try {
      const startDate = formatDateForAPI(currentWeekStart);
      const endDate = formatDateForAPI(getWeekEnd(currentWeekStart));
      
      const res = await fetch(`/api/weekly-tasks/list?startDate=${startDate}&endDate=${endDate}`);
      if (res.ok) {
        const data = await res.json();
        setTasks(data.tasks || []);
      }
    } catch (error) {
      console.error('Error fetching tasks:', error);
    } finally {
      setLoading(false);
    }
  }, [employee, currentWeekStart]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Helper functions
  const getWeekEnd = (start: Date): Date => {
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return end;
  };

  const formatDateForAPI = (date: Date): string => {
    // Use local date to avoid timezone issues
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateDisplay = (date: Date): string => {
    return date.toLocaleDateString('en-IN', { 
      weekday: 'short', 
      day: 'numeric',
      month: 'short'
    });
  };

  const getWeekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(currentWeekStart);
      day.setDate(currentWeekStart.getDate() + i);
      return day;
    });
  }, [currentWeekStart]);

  const navigateWeek = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentWeekStart);
    newDate.setDate(currentWeekStart.getDate() + (direction === 'next' ? 7 : -7));
    setCurrentWeekStart(newDate);
  };

  const goToToday = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    setCurrentWeekStart(monday);
  };

  const getTasksForDay = (date: Date): Task[] => {
    const dateStr = formatDateForAPI(date);
    return tasks.filter(task => {
      // Handle both string and Date object formats from API
      const taskDateStr = typeof task.task_date === 'string' 
        ? task.task_date.split('T')[0] 
        : formatDateForAPI(new Date(task.task_date));
      return taskDateStr === dateStr;
    });
  };

  const isToday = (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const isPastDate = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date < today;
  };

  // Modal handlers
  const openAddModal = (date: Date) => {
    setEditingTask(null);
    setSelectedDate(date);
    
    setFormData({
      task_title: '',
      task_description: '',
      task_location: '',
      customer_id: '',
      task_customer_name: '',
      task_date: formatDateForAPI(date),
      task_status: 'scheduled',
      task_rescheduled_to: '',
      task_remarks: ''
    });
    setShowModal(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setFormData({
      task_title: task.task_title,
      task_description: task.task_description || '',
      task_location: task.task_location || '',
      customer_id: task.customer_id?.toString() || '',
      task_customer_name: task.task_customer_name || '',
      task_date: task.task_date,
      task_status: task.task_status,
      task_rescheduled_to: task.task_rescheduled_to || '',
      task_remarks: task.task_remarks || ''
    });
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingTask(null);
    setSelectedDate(null);
  };

  const handleSave = async () => {
    if (!formData.task_title.trim() || !formData.task_date) {
      alert('Please enter task description and date');
      return;
    }

    try {
      const payload = {
        ...formData,
        customer_id: formData.customer_id ? parseInt(formData.customer_id) : null,
        task_id: editingTask?.task_id
      };

      const url = editingTask 
        ? '/api/weekly-tasks/edit'
        : '/api/weekly-tasks/add';
      
      const method = editingTask ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        await fetchTasks();
        closeModal();
        // Redirect to weekly calendar to refresh the view
        router.push('/weekly-calendar');
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to save task');
      }
    } catch (error) {
      console.error('Error saving task:', error);
      alert('Failed to save task');
    }
  };

  const handleDelete = async (taskId: number) => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      const res = await fetch(`/api/weekly-tasks/delete?taskId=${taskId}`, {
        method: 'DELETE'
      });

      if (res.ok) {
        await fetchTasks();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to delete task');
      }
    } catch (error) {
      console.error('Error deleting task:', error);
      alert('Failed to delete task');
    }
  };

  const handleCustomerChange = (customerId: string) => {
    setFormData(prev => ({
      ...prev,
      customer_id: customerId,
      task_customer_name: customerId 
        ? customers.find(c => c.customer_id.toString() === customerId)?.customer_name || ''
        : prev.task_customer_name
    }));
  };

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-full mx-auto mb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Weekly Calendar</h1>
          <p className="text-gray-600 text-sm mt-1">
            Plan and track your weekly visits and tasks
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={goToToday}
            className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
          >
            Today
          </button>
          <div className="flex items-center bg-white border rounded-lg shadow-sm">
            <button
              onClick={() => navigateWeek('prev')}
              className="p-2 hover:bg-gray-100 rounded-l-lg transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <span className="px-4 py-2 font-medium text-gray-700 min-w-[200px] text-center">
              {formatDateDisplay(currentWeekStart)} - {formatDateDisplay(getWeekEnd(currentWeekStart))}
            </span>
            <button
              onClick={() => navigateWeek('next')}
              className="p-2 hover:bg-gray-100 rounded-r-lg transition-colors"
            >
              <ChevronRight className="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        {/* Day Headers */}
        <div className="grid grid-cols-7 border-b border-gray-200 bg-gradient-to-r from-slate-50 to-blue-50">
          {getWeekDays.map((day, index) => (
            <div
              key={index}
              className={`p-4 text-center border-r border-gray-200 last:border-r-0 ${
                isToday(day) ? 'bg-blue-100' : ''
              }`}
            >
              <div className="text-xs font-semibold text-gray-500 uppercase">
                {day.toLocaleDateString('en-US', { weekday: 'short' })}
              </div>
              <div className={`text-2xl font-bold mt-1 ${
                isToday(day) ? 'text-blue-600' : 'text-gray-900'
              }`}>
                {day.getDate()}
              </div>
              <div className="text-xs text-gray-500">
                {day.toLocaleDateString('en-US', { month: 'short' })}
              </div>
            </div>
          ))}
        </div>

        {/* Day Cells with Tasks */}
        <div className="grid grid-cols-7 min-h-[400px]">
          {getWeekDays.map((day, dayIndex) => {
            const dayTasks = getTasksForDay(day);
            
            return (
              <div
                key={dayIndex}
                className={`p-2 border-r border-gray-100 last:border-r-0 relative group ${
                  isToday(day) ? 'bg-blue-50/30' : ''
                } ${isPastDate(day) ? 'bg-gray-50/50' : ''}`}
              >
                {/* Add button */}
                <button
                  onClick={() => openAddModal(day)}
                  className="w-full mb-2 p-2 border-2 border-dashed border-gray-200 rounded-lg text-gray-400 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-all flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span className="text-xs font-medium">Add Task</span>
                </button>

                {/* Tasks */}
                <div className="space-y-2">
                  {dayTasks.map(task => (
                    <div
                      key={task.task_id}
                      onClick={() => openEditModal(task)}
                      className={`p-3 rounded-lg border text-xs cursor-pointer transition-all shadow-sm hover:shadow-md ${STATUS_BG_LIGHT[task.task_status]}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 line-clamp-2">
                            {task.task_title}
                          </div>
                          {task.task_customer_name && (
                            <div className="flex items-center gap-1 text-gray-600 mt-1">
                              <Building2 className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{task.task_customer_name}</span>
                            </div>
                          )}
                          {task.task_location && (
                            <div className="flex items-center gap-1 text-gray-500 mt-1">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate">{task.task_location}</span>
                            </div>
                          )}
                        </div>
                        <div className={`w-3 h-3 rounded-full flex-shrink-0 ${STATUS_COLORS[task.task_status]}`} title={STATUS_LABELS[task.task_status]} />
                      </div>
                      {/* Status Badge */}
                      <div className="mt-2">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          task.task_status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                          task.task_status === 'visited' ? 'bg-green-100 text-green-700' :
                          task.task_status === 'not_visited' ? 'bg-red-100 text-red-700' :
                          'bg-orange-100 text-orange-700'
                        }`}>
                          {STATUS_LABELS[task.task_status]}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Status Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-600">
        <span className="font-medium">Status:</span>
        {Object.entries(STATUS_LABELS).map(([key, label]) => (
          <div key={key} className="flex items-center gap-1.5">
            <div className={`w-3 h-3 rounded-full ${STATUS_COLORS[key as keyof typeof STATUS_COLORS]}`} />
            <span>{label}</span>
          </div>
        ))}
      </div>

      {/* Task Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
              <h2 className="text-lg font-bold text-gray-900">
                {editingTask ? 'Edit Task' : 'New Task'}
              </h2>
              <button
                onClick={closeModal}
                className="p-1 hover:bg-gray-200 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 space-y-4">
              {/* Task Title / Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Task Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={formData.task_title}
                  onChange={(e) => setFormData(prev => ({ ...prev, task_title: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g., Customer Visit, Follow-up Meeting, Product Demo..."
                />
              </div>

              {/* Customer Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Customer
                </label>
                <select
                  value={formData.customer_id}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a customer or enter manually</option>
                  {customers.map(customer => (
                    <option key={customer.customer_id} value={customer.customer_id}>
                      {customer.customer_name} {customer.customer_short_name ? `(${customer.customer_short_name})` : ''}
                    </option>
                  ))}
                </select>
                {!formData.customer_id && (
                  <input
                    type="text"
                    value={formData.task_customer_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, task_customer_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mt-2"
                    placeholder="Or enter customer name manually"
                  />
                )}
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Visit Location
                </label>
                <input
                  type="text"
                  value={formData.task_location}
                  onChange={(e) => setFormData(prev => ({ ...prev, task_location: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g., Customer Office, Conference Room"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={formData.task_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, task_date: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              {/* Status (only for editing) */}
              {editingTask && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(STATUS_LABELS).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, task_status: key as Task['task_status'] }))}
                          className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                            formData.task_status === key
                              ? `${STATUS_COLORS[key as keyof typeof STATUS_COLORS]} text-white border-transparent`
                              : 'bg-gray-50 text-gray-700 border-gray-300 hover:bg-gray-100'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Rescheduled To Date */}
                  {formData.task_status === 'rescheduled' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Rescheduled To
                      </label>
                      <input
                        type="date"
                        value={formData.task_rescheduled_to}
                        onChange={(e) => setFormData(prev => ({ ...prev, task_rescheduled_to: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                    </div>
                  )}

                  {/* Remarks */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Remarks
                    </label>
                    <textarea
                      value={formData.task_remarks}
                      onChange={(e) => setFormData(prev => ({ ...prev, task_remarks: e.target.value }))}
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Notes about the visit outcome..."
                    />
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between p-4 border-t bg-gray-50 rounded-b-2xl">
              <div>
                {editingTask && (
                  <button
                    onClick={() => handleDelete(editingTask.task_id)}
                    className="px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {editingTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <div className="fixed inset-0 bg-white/50 flex items-center justify-center z-40">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      )}
    </div>
  );
}
