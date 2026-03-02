import { useEffect, useState } from 'react';

interface RippleState {
  x: number;
  y: number;
  id: number;
}

let rippleId = 0;

/** Shows a touch ripple animation at the given position */
export function DemoTouchRipple({ position, trigger }: { position: { x: number; y: number }; trigger: number }) {
  const [ripples, setRipples] = useState<RippleState[]>([]);

  useEffect(() => {
    if (trigger <= 0 || position.x < 0) return;
    const id = ++rippleId;
    setRipples(prev => [...prev, { x: position.x, y: position.y, id }]);
    const timer = setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 800);
    return () => clearTimeout(timer);
  }, [trigger, position.x, position.y]);

  return (
    <>
      {ripples.map(r => (
        <div
          key={r.id}
          className="fixed pointer-events-none z-[9998]"
          style={{ left: r.x, top: r.y, transform: 'translate(-50%, -50%)' }}
        >
          {/* Outer expanding ring */}
          <div
            className="absolute rounded-full border-2 border-primary/60"
            style={{
              width: 0,
              height: 0,
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              animation: 'demo-ripple-expand 0.7s ease-out forwards',
            }}
          />
          {/* Inner dot */}
          <div
            className="absolute rounded-full bg-primary/40"
            style={{
              width: 12,
              height: 12,
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              animation: 'demo-ripple-dot 0.5s ease-out forwards',
            }}
          />
        </div>
      ))}
      <style>{`
        @keyframes demo-ripple-expand {
          0% { width: 0; height: 0; opacity: 0.8; }
          100% { width: 60px; height: 60px; opacity: 0; }
        }
        @keyframes demo-ripple-dot {
          0% { transform: translate(-50%, -50%) scale(1); opacity: 0.8; }
          50% { transform: translate(-50%, -50%) scale(1.5); opacity: 0.4; }
          100% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
        }
      `}</style>
    </>
  );
}
