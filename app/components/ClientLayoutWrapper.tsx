'use client';

import { useEffect, useState } from 'react';
import LayoutWrapper from './LayoutWrapper';
import { useTheme } from '../hooks/useTheme';

export default function ClientLayoutWrapper({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const { theme, resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Always render LayoutWrapper, even during initial mount
  // The LayoutWrapper handles its own mounting checks
  return <LayoutWrapper>{children}</LayoutWrapper>;
}


