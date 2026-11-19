import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_INACTIVITY_MS = 5 * 60 * 1000;
const DEFAULT_WARNING_MS = 20 * 1000;
const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
];

export const useInactivityLogout = ({
  enabled = true,
  inactivityMs = DEFAULT_INACTIVITY_MS,
  warningMs = DEFAULT_WARNING_MS,
  onAutoLogout,
}) => {
  const [showWarning, setShowWarning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(warningMs / 1000));

  const warningTimeoutRef = useRef(null);
  const logoutTimeoutRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const lastResetAtRef = useRef(0);
  const onAutoLogoutRef = useRef(onAutoLogout);

  useEffect(() => {
    onAutoLogoutRef.current = onAutoLogout;
  }, [onAutoLogout]);

  const clearAllTimers = useCallback(() => {
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
      warningTimeoutRef.current = null;
    }

    if (logoutTimeoutRef.current) {
      clearTimeout(logoutTimeoutRef.current);
      logoutTimeoutRef.current = null;
    }

    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const startTimers = useCallback(() => {
    if (!enabled) {
      return;
    }

    clearAllTimers();

    const initialSeconds = Math.ceil(warningMs / 1000);
    setShowWarning(false);
    setSecondsLeft(initialSeconds);
    lastResetAtRef.current = Date.now();

    const warningStartAfter = Math.max(inactivityMs - warningMs, 0);

    warningTimeoutRef.current = setTimeout(() => {
      setShowWarning(true);
      setSecondsLeft(initialSeconds);

      countdownIntervalRef.current = setInterval(() => {
        setSecondsLeft((currentValue) => (currentValue > 0 ? currentValue - 1 : 0));
      }, 1000);

      logoutTimeoutRef.current = setTimeout(() => {
        clearAllTimers();
        setShowWarning(false);
        onAutoLogoutRef.current?.();
      }, warningMs);
    }, warningStartAfter);
  }, [enabled, inactivityMs, warningMs, clearAllTimers]);

  const handleActivity = useCallback(() => {
    if (!enabled) {
      return;
    }

    const now = Date.now();
    if (now - lastResetAtRef.current < 1000) {
      return;
    }

    startTimers();
  }, [enabled, startTimers]);

  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setShowWarning(false);
      return;
    }

    startTimers();

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });

    return () => {
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
      clearAllTimers();
    };
  }, [enabled, handleActivity, startTimers, clearAllTimers]);

  const stayLoggedIn = useCallback(() => {
    startTimers();
  }, [startTimers]);

  const logoutNow = useCallback(() => {
    clearAllTimers();
    setShowWarning(false);
    onAutoLogoutRef.current?.();
  }, [clearAllTimers]);

  return {
    showWarning,
    secondsLeft,
    stayLoggedIn,
    logoutNow,
  };
};

export default useInactivityLogout;