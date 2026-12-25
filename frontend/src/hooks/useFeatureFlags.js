import { useEffect, useState } from 'react';
import {
  FLAGS_CHANGE_EVENT,
  readFeatureFlags,
  resetFeatureFlags,
  updateFeatureFlags,
} from '../config/featureFlags';

export function useFeatureFlags() {
  const [flags, setFlags] = useState(readFeatureFlags);

  useEffect(() => {
    const sync = () => setFlags(readFeatureFlags());
    window.addEventListener(FLAGS_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FLAGS_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setFlag = (key, enabled) => {
    setFlags(updateFeatureFlags({ [key]: Boolean(enabled) }));
  };

  const resetAll = () => {
    setFlags(resetFeatureFlags());
  };

  return { flags, setFlag, resetAll };
}
