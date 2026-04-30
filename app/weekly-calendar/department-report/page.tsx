// app/weekly-calendar/department-report/page.tsx
'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useEmployeeSession } from '../../hooks/useEmployeeSession';
import {
  ChevronLeft,
  ChevronRight,
  Users,
  MapPin,
  Building2,
  Calendar,
  Download,
  Filter
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

type Task = {
  task_id: number;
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

type Employee = {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
  employee_short_name?: string;
  employee_designation?: string;
  department_id: number;
  department_name: string;
  tasks: Task[];
};

type Department = {
  department_id: number;
  department_name: string;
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

const STATUS_TEXT_COLORS = {
  scheduled: 'text-blue-700 bg-blue-50 border-blue-200',
  visited: 'text-green-700 bg-green-50 border-green-200',
  not_visited: 'text-red-700 bg-red-50 border-red-200',
  rescheduled: 'text-orange-700 bg-orange-50 border-orange-200'
};

export default function DepartmentReportPage() {
  const { employee, loading: sessionLoading } = useEmployeeSession();
  const router = useRouter();
  
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [allEmployees, setAllEmployees] = useState<{
    employee_id: number;
    employee_first_name: string;
    employee_last_name: string;
    employee_short_name?: string;
    employee_designation?: string;
    department_id: number;
    department_name: string;
  }[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isTopManagement, setIsTopManagement] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [currentDepartment, setCurrentDepartment] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  // Filter employees based on selection - show nothing until employee is selected
  const filteredEmployees = useMemo(() => {
    if (!selectedEmployeeId) return []; // Don't show anything until employee is selected
    return employees.filter(emp => emp.employee_id.toString() === selectedEmployeeId);
  }, [employees, selectedEmployeeId]);

  // Redirect if not logged in
  useEffect(() => {
    if (!sessionLoading && !employee) {
      router.push('/login');
    }
  }, [employee, sessionLoading, router]);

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

  const isToday = (date: Date): boolean => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  // Fetch department report
  const fetchReport = useCallback(async () => {
    if (!employee) return;
    
    setLoading(true);
    setError(null);
    try {
      const startDate = formatDateForAPI(currentWeekStart);
      const endDate = formatDateForAPI(getWeekEnd(currentWeekStart));
      
      let url = `/api/weekly-tasks/department-report?startDate=${startDate}&endDate=${endDate}`;
      if (selectedDepartmentId) {
        url += `&departmentId=${selectedDepartmentId}`;
      }
      
      const res = await fetch(url);
      
      if (res.status === 403) {
        const data = await res.json();
        setError(data.error || 'Access denied');
        return;
      }
      
      if (res.ok) {
        const data = await res.json();
        setEmployees(data.employees || []);
        setAllEmployees(data.allEmployees || []);
        setDepartments(data.departments || []);
        setIsTopManagement(data.isTopManagement || false);
        setCurrentDepartment(data.currentDepartment || null);
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to fetch report');
      }
    } catch (error) {
      console.error('Error fetching report:', error);
      setError('Failed to fetch report');
    } finally {
      setLoading(false);
    }
  }, [employee, currentWeekStart, selectedDepartmentId]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const getTasksForEmployeeDay = (emp: Employee, date: Date): Task[] => {
    const dateStr = formatDateForAPI(date);
    return emp.tasks.filter(task => {
      // Handle both string and Date object formats from API
      const taskDateStr = typeof task.task_date === 'string' 
        ? task.task_date.split('T')[0] 
        : formatDateForAPI(new Date(task.task_date));
      return taskDateStr === dateStr;
    });
  };

  // Export to PDF
  const handleExportPDF = () => {
    const doc = new jsPDF('l', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    
    // Title
    doc.setFontSize(16);
    doc.text('Weekly Tasks Department Report', pageWidth / 2, 15, { align: 'center' });
    
    // Subtitle
    doc.setFontSize(10);
    doc.text(
      `Week: ${formatDateDisplay(currentWeekStart)} - ${formatDateDisplay(getWeekEnd(currentWeekStart))}`,
      pageWidth / 2,
      22,
      { align: 'center' }
    );

    if (currentDepartment) {
      doc.text(`Department: ${currentDepartment.department_name}`, pageWidth / 2, 28, { align: 'center' });
    }

    // Table data
    const columns = ['Employee', ...getWeekDays.map(d => formatDateDisplay(d))];
    
    const rows = filteredEmployees.map(emp => {
      const row = [`${emp.employee_first_name} ${emp.employee_last_name}`];
      
      getWeekDays.forEach(day => {
        const tasks = getTasksForEmployeeDay(emp, day);
        if (tasks.length === 0) {
          row.push('-');
        } else {
          const taskSummary = tasks.map(t => {
            const status = STATUS_LABELS[t.task_status];
            return `${t.task_title} (${status})${t.task_customer_name ? ` - ${t.task_customer_name}` : ''}`;
          }).join('\n');
          row.push(taskSummary);
        }
      });
      
      return row;
    });

    autoTable(doc, {
      startY: 35,
      head: [columns],
      body: rows,
      styles: { 
        fontSize: 7,
        cellPadding: 2
      },
      headStyles: { 
        fillColor: [59, 130, 246],
        textColor: 255,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 30 }
      },
      alternateRowStyles: {
        fillColor: [249, 250, 251]
      },
      margin: { top: 35, left: 5, right: 5 },
    });

    doc.save(`weekly-tasks-report-${formatDateForAPI(currentWeekStart)}.pdf`);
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

  if (error) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-50 border-2 border-red-200 rounded-lg p-8">
            <div className="mb-4">
              <Users className="h-16 w-16 text-red-600 mx-auto" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Access Denied</h2>
            <p className="text-red-600 mb-6">{error}</p>
            <button
              onClick={() => router.push('/')}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 transition-colors"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-full mx-auto mb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Department Weekly Report
          </h1>
          <p className="text-gray-600 text-sm mt-1">
            {currentDepartment ? `${currentDepartment.department_name} Department` : 'All Departments'} - View Only
          </p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          {/* Department Filter (for Top Management) */}
          {isTopManagement && departments.length > 0 && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={selectedDepartmentId}
                onChange={(e) => {
                  setSelectedDepartmentId(e.target.value);
                  setSelectedEmployeeId(''); // Reset employee filter when department changes
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              >
                <option value="">All Departments</option>
                {departments.map(dept => (
                  <option key={dept.department_id} value={dept.department_id}>
                    {dept.department_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Employee Filter */}
          {allEmployees.length > 0 && (
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-gray-500" />
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm min-w-[180px]"
              >
                <option value="">All Employees</option>
                {allEmployees.map(emp => (
                  <option key={emp.employee_id} value={emp.employee_id}>
                    {emp.employee_first_name} {emp.employee_last_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={handleExportPDF}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export PDF
          </button>
          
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

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <div className="text-2xl font-bold text-gray-900">{filteredEmployees.length}</div>
          <div className="text-xs text-gray-500 uppercase tracking-wide">Employees</div>
        </div>
        <div className="bg-blue-50 rounded-xl shadow-sm border border-blue-200 p-4">
          <div className="text-2xl font-bold text-blue-700">
            {filteredEmployees.reduce((sum, emp) => sum + emp.tasks.filter(t => t.task_status === 'scheduled').length, 0)}
          </div>
          <div className="text-xs text-blue-600 uppercase tracking-wide">Scheduled</div>
        </div>
        <div className="bg-green-50 rounded-xl shadow-sm border border-green-200 p-4">
          <div className="text-2xl font-bold text-green-700">
            {filteredEmployees.reduce((sum, emp) => sum + emp.tasks.filter(t => t.task_status === 'visited').length, 0)}
          </div>
          <div className="text-xs text-green-600 uppercase tracking-wide">Visited</div>
        </div>
        <div className="bg-red-50 rounded-xl shadow-sm border border-red-200 p-4">
          <div className="text-2xl font-bold text-red-700">
            {filteredEmployees.reduce((sum, emp) => sum + emp.tasks.filter(t => t.task_status === 'not_visited').length, 0)}
          </div>
          <div className="text-xs text-red-600 uppercase tracking-wide">Not Visited</div>
        </div>
        <div className="bg-orange-50 rounded-xl shadow-sm border border-orange-200 p-4">
          <div className="text-2xl font-bold text-orange-700">
            {filteredEmployees.reduce((sum, emp) => sum + emp.tasks.filter(t => t.task_status === 'rescheduled').length, 0)}
          </div>
          <div className="text-xs text-orange-600 uppercase tracking-wide">Rescheduled</div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        {/* Day Headers */}
        <div className="grid grid-cols-8 border-b border-gray-200 bg-gradient-to-r from-slate-50 to-blue-50">
          <div className="p-3 text-center text-xs font-semibold text-gray-500 uppercase border-r border-gray-200">
            Employee
          </div>
          {getWeekDays.map((day, index) => (
            <div
              key={index}
              className={`p-3 text-center border-r border-gray-200 last:border-r-0 ${
                isToday(day) ? 'bg-blue-100' : ''
              }`}
            >
              <div className="text-xs font-semibold text-gray-500 uppercase">
                {day.toLocaleDateString('en-US', { weekday: 'short' })}
              </div>
              <div className={`text-lg font-bold mt-1 ${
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

        {/* Employee Rows */}
        <div className="max-h-[600px] overflow-y-auto">
          {filteredEmployees.length === 0 ? (
            <div className="p-12 text-center text-gray-500">
              <Users className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium text-gray-600 mb-2">
                {selectedEmployeeId ? 'No tasks found for selected employee' : 'Select an Employee'}
              </p>
              <p className="text-sm text-gray-400">
                {selectedEmployeeId ? 'This employee has no scheduled tasks for this week' : 'Choose an employee from the dropdown above to view their weekly report'}
              </p>
            </div>
          ) : (
            filteredEmployees.map((emp, empIndex) => (
              <div 
                key={emp.employee_id} 
                className={`grid grid-cols-8 border-b border-gray-100 last:border-b-0 min-h-[80px] ${
                  empIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'
                }`}
              >
                {/* Employee Info */}
                <div className="p-3 border-r border-gray-200 bg-gray-50">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold">
                      {emp.employee_first_name.charAt(0)}{emp.employee_last_name?.charAt(0) || ''}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-gray-900 text-sm truncate">
                        {emp.employee_first_name} {emp.employee_last_name}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {emp.employee_designation || 'Employee'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Day Cells */}
                {getWeekDays.map((day, dayIndex) => {
                  const dayTasks = getTasksForEmployeeDay(emp, day);
                  
                  return (
                    <div
                      key={dayIndex}
                      className={`p-1 border-r border-gray-100 last:border-r-0 ${
                        isToday(day) ? 'bg-blue-50/30' : ''
                      }`}
                    >
                      {dayTasks.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-gray-300 text-xs">
                          —
                        </div>
                      ) : (
                        dayTasks.map(task => (
                          <div
                            key={task.task_id}
                            onClick={() => setSelectedEmployee({ ...emp, tasks: [task] })}
                            className={`p-2 rounded-lg border text-xs mb-1 cursor-pointer transition-all ${STATUS_TEXT_COLORS[task.task_status]}`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold truncate">
                                  {task.task_title}
                                </div>
                                {task.task_customer_name && (
                                  <div className="flex items-center gap-1 mt-0.5 opacity-80">
                                    <Building2 className="w-3 h-3 flex-shrink-0" />
                                    <span className="truncate">{task.task_customer_name}</span>
                                  </div>
                                )}
                                {task.task_location && (
                                  <div className="flex items-center gap-1 mt-0.5 opacity-70">
                                    <MapPin className="w-3 h-3 flex-shrink-0" />
                                    <span className="truncate">{task.task_location}</span>
                                  </div>
                                )}
                              </div>
                              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_COLORS[task.task_status]}`} />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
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

      {/* Task Details Modal */}
      {selectedEmployee && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedEmployee(null)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold">
                  {selectedEmployee.employee_first_name.charAt(0)}{selectedEmployee.employee_last_name?.charAt(0) || ''}
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">
                    {selectedEmployee.employee_first_name} {selectedEmployee.employee_last_name}
                  </h3>
                  <p className="text-sm text-gray-600">{selectedEmployee.employee_designation}</p>
                </div>
              </div>
            </div>
            
            <div className="p-4">
              {selectedEmployee.tasks.map(task => (
                <div key={task.task_id} className="space-y-3">
                  <div>
                    <div className="text-xs text-gray-500 uppercase tracking-wide">Task</div>
                    <div className="font-semibold text-gray-900">{task.task_title}</div>
                  </div>
                  
                  {task.task_customer_name && (
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-700">{task.task_customer_name}</span>
                    </div>
                  )}
                  
                  {task.task_location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-700">{task.task_location}</span>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-700">
                      {new Date(task.task_date).toLocaleDateString('en-IN', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_TEXT_COLORS[task.task_status]}`}>
                      {STATUS_LABELS[task.task_status]}
                    </span>
                  </div>
                  
                  {task.task_rescheduled_to && (
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                      <div className="text-xs text-orange-600 uppercase tracking-wide">Rescheduled To</div>
                      <div className="text-orange-700 font-medium">
                        {new Date(task.task_rescheduled_to).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  )}
                  
                  {task.task_remarks && (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="text-xs text-gray-500 uppercase tracking-wide">Remarks</div>
                      <div className="text-gray-700">{task.task_remarks}</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            <div className="p-4 border-t bg-gray-50 rounded-b-2xl">
              <button
                onClick={() => setSelectedEmployee(null)}
                className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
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
