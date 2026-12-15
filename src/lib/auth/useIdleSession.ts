import { useEffect, useRef, useState } from 'react';
import { startIdleSession } from './idleSession';

export function useIdleSession(
  seconds: number | null,
  sessionGeneration: number | undefined,
  sessionKey: string | undefined,
  onExpire: (sessionGeneration: number) => void
): number | undefined {
  const [deadline, setDeadline] = useState<number>();
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    setDeadline(undefined);
    if (sessionGeneration === undefined || seconds === null || seconds <= 0) return;
    return startIdleSession({
      seconds,
      sessionKey,
      onDeadline: setDeadline,
      onExpire: () => expire.current(sessionGeneration),
    });
  }, [seconds, sessionGeneration, sessionKey]);
  return deadline;
}
