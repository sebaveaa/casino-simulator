import { useEffect, useRef, useState } from "react";

/** Whole seconds left until `deadlineMs` (server clock), refreshed four times a second. */
export function Countdown({
  deadlineMs,
  now,
  onExpire,
}: {
  deadlineMs: number;
  now: () => number;
  onExpire?: () => void;
}) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((deadlineMs - now()) / 1000)));
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    const update = () => {
      const left = Math.max(0, Math.ceil((deadlineMs - now()) / 1000));
      setSeconds(left);
      if (left === 0 && !fired.current) {
        fired.current = true;
        onExpire?.();
      }
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [deadlineMs, now, onExpire]);
  return <span className="crash-countdown">{seconds}</span>;
}
