"use client";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import useOnboardingTour from "../../hooks/useOnboardingTour";
import styles from "./OnboardingTour.module.css";

const PADDING = 8; // spotlight padding around the target's bounding box
const GAP = 14; // gap between spotlight and tooltip

function getPlacement(rect, preferred) {
  if (!rect) return "center";
  if (preferred && preferred !== "auto") return preferred;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const spaceBelow = vh - rect.bottom;
  const spaceAbove = rect.top;
  const spaceRight = vw - rect.right;

  if (spaceBelow > 220) return "bottom";
  if (spaceAbove > 220) return "top";
  if (spaceRight > 340) return "right";
  return "left";
}

function useTooltipPosition(rect, preferredPlacement, tooltipRef) {
  const [pos, setPos] = useState(null);

  useEffect(() => {
    if (!rect) {
      setPos({ top: "50%", left: "50%", transform: "translate(-50%, -50%)" });
      return;
    }

    const placement = getPlacement(rect, preferredPlacement);
    const tooltipEl = tooltipRef.current;
    const tw = tooltipEl?.offsetWidth || 340;
    const th = tooltipEl?.offsetHeight || 160;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let top;
    let left;

    switch (placement) {
      case "top":
        top = rect.top - th - GAP;
        left = rect.left + rect.width / 2 - tw / 2;
        break;
      case "left":
        top = rect.top + rect.height / 2 - th / 2;
        left = rect.left - tw - GAP;
        break;
      case "right":
        top = rect.top + rect.height / 2 - th / 2;
        left = rect.right + GAP;
        break;
      case "bottom":
      default:
        top = rect.bottom + GAP;
        left = rect.left + rect.width / 2 - tw / 2;
        break;
    }

    // Clamp inside the viewport with a small margin.
    left = Math.max(12, Math.min(left, vw - tw - 12));
    top = Math.max(12, Math.min(top, vh - th - 12));

    setPos({ top, left });
  }, [rect, preferredPlacement, tooltipRef]);

  return pos;
}

/**
 * Renders the spotlight + tooltip for an active onboarding tour.
 * Mount once near the top of the page/section you want the tour to run on.
 */
export default function OnboardingTour({ steps, active, storageKey, onClose }) {
  const tooltipRef = useRef(null);
  const {
    step,
    stepIndex,
    totalSteps,
    targetRect,
    next,
    back,
    skip,
  } = useOnboardingTour({ steps, active, storageKey, onClose });

  const pos = useTooltipPosition(targetRect, step?.placement, tooltipRef);

  useEffect(() => {
    if (active && tooltipRef.current) {
      tooltipRef.current.focus();
    }
  }, [active, stepIndex]);

  if (!active || !step || typeof document === "undefined") return null;

  const spotlightRect = targetRect
    ? {
        top: targetRect.top - PADDING,
        left: targetRect.left - PADDING,
        width: targetRect.width + PADDING * 2,
        height: targetRect.height + PADDING * 2,
      }
    : null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  return createPortal(
    <AnimatePresence>
      <div className={styles.overlayRoot} aria-hidden={false}>
        {/* Dimmed backdrop with a transparent cutout over the target */}
        <div
          className={styles.backdrop}
          style={
            spotlightRect
              ? {
                  clipPath: `polygon(
                    0% 0%, 0% 100%, ${spotlightRect.left}px 100%,
                    ${spotlightRect.left}px ${spotlightRect.top}px,
                    ${spotlightRect.left + spotlightRect.width}px ${spotlightRect.top}px,
                    ${spotlightRect.left + spotlightRect.width}px ${spotlightRect.top + spotlightRect.height}px,
                    ${spotlightRect.left}px ${spotlightRect.top + spotlightRect.height}px,
                    ${spotlightRect.left}px 100%, 100% 100%, 100% 0%
                  )`,
                }
              : undefined
          }
        />

        {spotlightRect && (
          <motion.div
            className={styles.spotlightRing}
            initial={false}
            animate={{
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
            }}
            transition={{ type: "tween", duration: 0.25 }}
          />
        )}

        <motion.div
          key={stepIndex}
          ref={tooltipRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-tour-title"
          aria-describedby="onboarding-tour-content"
          tabIndex={-1}
          className={styles.tooltip}
          style={pos || { opacity: 0 }}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className={styles.tooltipHeader}>
            <span className={styles.stepCounter}>
              Step {stepIndex + 1} of {totalSteps}
            </span>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={skip}
              aria-label="Skip tour"
            >
              ×
            </button>
          </div>

          <h4 id="onboarding-tour-title" className={styles.title}>
            {step.title}
          </h4>
          <p id="onboarding-tour-content" className={styles.content}>
            {step.content}
          </p>

          {step.advanceOn === "click" && (
            <p className={styles.hint}>👆 Go ahead and click the highlighted element to continue.</p>
          )}

          <div className={styles.footer}>
            <button type="button" className={styles.skipBtn} onClick={skip}>
              Skip tour
            </button>
            <div className={styles.navBtns}>
              {!isFirst && (
                <button type="button" className={styles.backBtn} onClick={back}>
                  Back
                </button>
              )}
              {step.advanceOn === "next" && (
                <button type="button" className={styles.nextBtn} onClick={next}>
                  {isLast ? "Got it" : "Next"}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}