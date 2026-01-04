'use client';

import { useState, useRef, useCallback, ReactNode } from 'react';

interface SwipeAction {
  label: string;
  icon?: ReactNode;
  color: string;
  onAction: () => void;
}

interface SwipeableCardProps {
  children: ReactNode;
  leftActions?: SwipeAction[];
  rightActions?: SwipeAction[];
  threshold?: number;
  className?: string;
}

export function SwipeableCard({
  children,
  leftActions = [],
  rightActions = [],
  threshold = 80,
  className = '',
}: SwipeableCardProps) {
  const [translateX, setTranslateX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const currentX = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    setIsDragging(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;

    currentX.current = e.touches[0].clientX;
    const diff = currentX.current - startX.current;

    // Limit swipe distance
    const maxSwipe = 150;
    const limitedDiff = Math.max(-maxSwipe, Math.min(maxSwipe, diff));

    // Only allow swipe if there are actions in that direction
    if (diff > 0 && leftActions.length === 0) return;
    if (diff < 0 && rightActions.length === 0) return;

    setTranslateX(limitedDiff);
  }, [isDragging, leftActions.length, rightActions.length]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);

    // Check if swipe threshold was met
    if (translateX > threshold && leftActions.length > 0) {
      // Trigger first left action
      leftActions[0].onAction();
    } else if (translateX < -threshold && rightActions.length > 0) {
      // Trigger first right action
      rightActions[0].onAction();
    }

    // Reset position
    setTranslateX(0);
  }, [translateX, threshold, leftActions, rightActions]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    startX.current = e.clientX;
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;

    currentX.current = e.clientX;
    const diff = currentX.current - startX.current;

    const maxSwipe = 150;
    const limitedDiff = Math.max(-maxSwipe, Math.min(maxSwipe, diff));

    if (diff > 0 && leftActions.length === 0) return;
    if (diff < 0 && rightActions.length === 0) return;

    setTranslateX(limitedDiff);
  }, [isDragging, leftActions.length, rightActions.length]);

  const handleMouseUp = useCallback(() => {
    handleTouchEnd();
  }, [handleTouchEnd]);

  const handleMouseLeave = useCallback(() => {
    if (isDragging) {
      setIsDragging(false);
      setTranslateX(0);
    }
  }, [isDragging]);

  // Calculate action visibility based on swipe amount
  const leftOpacity = Math.min(1, translateX / threshold);
  const rightOpacity = Math.min(1, -translateX / threshold);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      {/* Left actions background */}
      {leftActions.length > 0 && (
        <div
          className="absolute inset-y-0 left-0 flex items-center px-4"
          style={{
            backgroundColor: leftActions[0].color,
            opacity: leftOpacity,
            width: Math.abs(translateX),
          }}
        >
          {leftActions[0].icon && (
            <span className="text-white">{leftActions[0].icon}</span>
          )}
          <span className="text-white text-sm font-medium ml-2">
            {leftActions[0].label}
          </span>
        </div>
      )}

      {/* Right actions background */}
      {rightActions.length > 0 && (
        <div
          className="absolute inset-y-0 right-0 flex items-center justify-end px-4"
          style={{
            backgroundColor: rightActions[0].color,
            opacity: rightOpacity,
            width: Math.abs(translateX),
          }}
        >
          <span className="text-white text-sm font-medium mr-2">
            {rightActions[0].label}
          </span>
          {rightActions[0].icon && (
            <span className="text-white">{rightActions[0].icon}</span>
          )}
        </div>
      )}

      {/* Main content */}
      <div
        className={`relative bg-white transition-transform ${isDragging ? '' : 'duration-200'}`}
        style={{ transform: `translateX(${translateX}px)` }}
      >
        {children}
      </div>
    </div>
  );
}
