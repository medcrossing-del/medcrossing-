"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Drives a spotlight onboarding tour.
 *
 * @param {Object} opts
 * @param {Array}  opts.steps        Step config, see patientDashboardTourSteps.js
 * @param {boolean} opts.active      Whether the tour should currently be running
 * @param {string}  opts.storageKey  localStorage key used to persist completion (should
 *                                   already be scoped to the current user by the caller)
 * @param {Function} opts.onClose    Called when the tour ends (finished or skipped)
 */
export default function useOnboardingTour({ steps, active, storageKey, onClose }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetEl, setTargetEl] = useState(null);
  const [targetRect, setTargetRect] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const clickHandlerRef = useRef(null);
  const searchTimeoutRef = useRef(null);

  const step = steps[stepIndex] || null;

  const cleanupClickListener = useCallback(() => {
    if (targetEl && clickHandlerRef.current) {
      targetEl.removeEventListener("click", clickHandlerRef.current);
    }
    clickHandlerRef.current = null;
  }, [targetEl]);

  const finish = useCallback(
    (completed) => {
      cleanupClickListener();
      if (storageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ completed, endedAt: Date.now() }),
          );
        } catch (e) {
          // localStorage can throw in private-browsing/quota edge cases —
          // never let onboarding break the app.
        }
      }
      setTargetEl(null);
      setTargetRect(null);
      onClose?.(completed);
    },
    [cleanupClickListener, storageKey, onClose],
  );

  const goToStep = useCallback(
    (index) => {
      cleanupClickListener();
      if (index < 0) return;
      if (index >= steps.length) {
        finish(true);
        return;
      }
      setStepIndex(index);
    },
    [cleanupClickListener, finish, steps.length],
  );

  const next = useCallback(() => goToStep(stepIndex + 1), [goToStep, stepIndex]);
  const back = useCallback(() => goToStep(stepIndex - 1), [goToStep, stepIndex]);
  const skip = useCallback(() => finish(false), [finish]);

  // Run any step-entry side effect (e.g. switching the dashboard's
  // activeSection) so the target this step needs actually gets mounted.
  useEffect(() => {
    if (!active || !step) return;
    step.onEnter?.();
  }, [active, step, stepIndex]);

  // Locate the target element for the current step, with a short
  // grace period for async renders (Firestore-backed lists, modals, etc).
  useEffect(() => {
    if (!active || !step) return;
    if (step.placement === "center") {
      setTargetEl(null);
      setTargetRect(null);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const tryFind = (attemptsLeft) => {
      if (cancelled) return;
      const el = document.querySelector(step.target);
      if (el) {
        setTargetEl(el);
        setIsSearching(false);
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Give the scroll a moment before measuring.
        searchTimeoutRef.current = setTimeout(() => {
          if (!cancelled) setTargetRect(el.getBoundingClientRect());
        }, 260);
        return;
      }
      if (attemptsLeft <= 0) {
        setIsSearching(false);
        // Target never showed up (guest without access, empty list, etc).
        // Skip gracefully instead of getting stuck.
        console.warn(
          `[OnboardingTour] target "${step.target}" not found for step ${stepIndex}, skipping.`,
        );
        goToStep(stepIndex + 1);
        return;
      }
      searchTimeoutRef.current = setTimeout(() => tryFind(attemptsLeft - 1), 200);
    };

    tryFind(20); // ~4s max wait

    return () => {
      cancelled = true;
      clearTimeout(searchTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stepIndex, step?.target]);

  // Keep the spotlight glued to the target on resize/scroll.
  useEffect(() => {
    if (!targetEl) return;
    const update = () => setTargetRect(targetEl.getBoundingClientRect());
    update();

    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(update);
      ro.observe(targetEl);
    }

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      ro?.disconnect();
    };
  }, [targetEl]);

  // Wire up click-to-advance for actionable steps. We never simulate the
  // click ourselves — we only listen for the user's real click and move on.
  useEffect(() => {
    if (!active || !step || !targetEl) return;
    if (step.advanceOn !== "click") return;

    const handler = () => {
      // Let the app's own onClick handler run first (state updates,
      // navigation, etc.) before we search for the next step's target.
      setTimeout(() => goToStep(stepIndex + 1), 50);
    };
    clickHandlerRef.current = handler;
    targetEl.addEventListener("click", handler);

    return () => targetEl.removeEventListener("click", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, step, targetEl, stepIndex]);

  // Keyboard support.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") skip();
      else if (e.key === "ArrowRight" && step?.advanceOn === "next") next();
      else if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, step, next, back, skip]);

  return {
    step,
    stepIndex,
    totalSteps: steps.length,
    targetRect,
    isSearching,
    next,
    back,
    skip,
    finish,
  };
}

/**
 * Reads the persisted completion state for a given storage key.
 * Returns true only if the tour was previously completed or explicitly skipped.
 */
export function hasSeenTour(storageKey) {
  if (typeof window === "undefined") return true; // avoid SSR flash
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.completed !== undefined);
  } catch (e) {
    return false;
  }
}

/**
 * Returns a stable anonymous id for this browser, creating one if needed.
 * Used so guests (who have no account/email) still get a "seen the tour
 * once" experience instead of it re-appearing on every visit.
 */
export function getOrCreateAnonId() {
  if (typeof window === "undefined") return null;
  const KEY = "medcrossing_anon_id";
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id) {
      id =
        window.crypto?.randomUUID?.() ||
        `anon_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(KEY, id);
    }
    return id;
  } catch (e) {
    return null;
  }
}

/**
 * Call right after a guest successfully signs up / logs in, so their
 * "already saw the onboarding tour" state carries over to the new account
 * instead of showing the tour again.
 */
export function migrateAnonTourState(anonStorageKey, accountStorageKey) {
  if (typeof window === "undefined" || !anonStorageKey || !accountStorageKey) return;
  try {
    const anonState = window.localStorage.getItem(anonStorageKey);
    const accountState = window.localStorage.getItem(accountStorageKey);
    if (anonState && !accountState) {
      window.localStorage.setItem(accountStorageKey, anonState);
    }
  } catch (e) {
    // non-fatal
  }
}