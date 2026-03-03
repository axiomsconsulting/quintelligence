import { useState, useEffect } from 'react';

interface DemoCursorProps {
  targetPosition: { x: number; y: number };
  isClicking: boolean;
  visible: boolean;
}

export function DemoCursor({ targetPosition, isClicking, visible }: DemoCursorProps) {
  const [ripple, setRipple] = useState(false);

  useEffect(() => {
    if (isClicking) {
      setRipple(true);
      const t = setTimeout(() => setRipple(false), 600);
      return () => clearTimeout(t);
    }
  }, [isClicking]);

  if (!visible) return null;

  return (
    <div
      className="fixed z-[200] pointer-events-none"
      style={{
        left: targetPosition.x,
        top: targetPosition.y,
        transition: targetPosition.x <= 0 && targetPosition.y <= 0
          ? 'none'
          : 'left 500ms ease-in-out, top 500ms ease-in-out',
      }}
    >
      {/* SVG cursor arrow */}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-lg"
      >
        <path
          d="M5 3L19 12L12 13L9 20L5 3Z"
          fill="hsl(var(--primary))"
          stroke="hsl(var(--primary-foreground))"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>

      {/* Click ripple */}
      {ripple && (
        <div
          className="absolute -top-3 -left-3 w-10 h-10 rounded-full border-2 animate-ping"
          style={{
            borderColor: 'hsl(var(--primary))',
            opacity: 0.6,
          }}
        />
      )}
    </div>
  );
}
