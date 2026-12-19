import { useContext } from 'react';
import { CoachingDataContext } from '../context/contextInstances';

export function useCoachingData() {
  const ctx = useContext(CoachingDataContext);
  if (!ctx) throw new Error('useCoachingData must be used within CoachingDataProvider');
  return ctx;
}
