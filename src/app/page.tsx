'use client';

import { useEffect, useState } from 'react';
import { useGameStore } from '../../lib/gameState';
import PlayScreen from '../components/PlayScreen';
import SetupScreen from '../components/SetupScreen';

export default function Home() {
  const phase = useGameStore((s) => s.phase);
  const [loaded, setLoaded] = useState(false);

  // The server can't see the saved game, so load it only after the first render has matched.
  // `persist` is missing when the browser blocks localStorage; the game then runs unsaved.
  useEffect(() => {
    Promise.resolve(useGameStore.persist?.rehydrate()).finally(() => setLoaded(true));
  }, []);

  if (!loaded) return <main className="p-4 text-center">Loading…</main>;
  return phase === 'SETUP' ? <SetupScreen /> : <PlayScreen />;
}
