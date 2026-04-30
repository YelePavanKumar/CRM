'use client';

import { useEffect, useState, useCallback } from 'react';
import { useEmployeeSession } from './useEmployeeSession';

type Theme = 'light' | 'dark' | 'system';

export function useTheme() {
  const { employee } = useEmployeeSession();
  const [theme, setTheme] = useState<Theme>('light');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  // Fetch user's theme preference
  const fetchUserTheme = useCallback(async () => {
    if (!employee?.employee_id || typeof window === 'undefined') {
      return;
    }
    
    try {
      const res = await fetch(`/api/settings?context=settings&employee_id=${employee.employee_id}`, {
        cache: 'no-store',
      }).catch(() => null);
      
      if (res?.ok) {
        try {
          const data = await res.json();
          if (data.settings_theme) {
            setTheme(data.settings_theme);
          } else {
            setTheme('light');
          }
        } catch {
          // If JSON parsing fails, use default theme
          setTheme('light');
        }
      } else {
        // If API returns error, use default theme
        setTheme('light');
      }
    } catch (error) {
      // Silently handle fetch errors (network issues, etc.)
      // Only log in development mode
      if (process.env.NODE_ENV === 'development' && error instanceof Error) {
        console.error('Failed to fetch theme:', error);
      }
      // Use default theme on error
      setTheme('light');
    }
  }, [employee?.employee_id]);

  useEffect(() => {
    if (employee?.employee_id) {
      fetchUserTheme();
    }
  }, [employee?.employee_id, fetchUserTheme]);

  // Apply theme to document
  useEffect(() => {
    const root = document.documentElement;
    
    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setResolvedTheme(systemTheme);
      root.classList.remove('light', 'dark');
      root.classList.add(systemTheme);
    } else {
      setResolvedTheme(theme);
      root.classList.remove('light', 'dark');
      root.classList.add(theme);
    }
  }, [theme]);

  // Listen for system theme changes
  useEffect(() => {
    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => {
        const systemTheme = mediaQuery.matches ? 'dark' : 'light';
        setResolvedTheme(systemTheme);
        document.documentElement.classList.remove('light', 'dark');
        document.documentElement.classList.add(systemTheme);
      };

      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  const updateTheme = async (newTheme: Theme) => {
    setTheme(newTheme);
    
    // Save to database
    if (employee?.employee_id) {
      try {
        await fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            context: 'settings',
            employee_id: employee.employee_id,
            settings_theme: newTheme,
          }),
        });
      } catch (error) {
        console.error('Failed to save theme:', error);
      }
    }
  };

  return {
    theme,
    resolvedTheme,
    setTheme: updateTheme,
  };
}
