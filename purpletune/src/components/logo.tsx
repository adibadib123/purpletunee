import { useId } from "react";

/** The PurpleTune mark: play triangle, beamed notes and orbit. */
export function LogoMark({ className, orbit = true }: { className?: string; orbit?: boolean }) {
  const id = useId();
  return (
    <svg viewBox={orbit ? "10 40 296 246" : "54 52 200 200"} className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0.1" y1="0.9" x2="0.9" y2="0.1">
          <stop offset="0" stopColor="#f0e6ff" /><stop offset="0.55" stopColor="#d3a8fd" /><stop offset="1" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#d8a6ff" /><stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c084fc" /><stop offset="0.5" stopColor="#7c3aed" /><stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <path d="M61 122c0-7 7-10 12-6l44 29c5 3 5 9 0 12l-44 29c-5 4-12 1-12-6z" fill={`url(#${id}b)`} />
      <path
        fill={`url(#${id}a)`}
        d="M145 92c0-7 4-11 10-13l78-21c8-2 14 3 14 11v111c0 20-16 34-36 34-18 0-32-11-32-27 0-17 16-31 36-31 6 0 12 1 17 3v-57l-74 19v90c0 20-17 35-38 35-19 0-33-11-33-28 0-18 16-32 36-32 8 0 15 2 22 5z"
      />
      {orbit && (
        <path
          fill={`url(#${id}c)`}
          d="M270 90c33 8 42 38 22 74-32 58-128 108-209 112C20 279 11 243 61 195c-28 38-16 60 28 57 71-5 155-49 188-99 20-31 17-53-7-63z"
        />
      )}
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className ?? ""}`}>
      Purple<span className="text-gradient">Tune</span>
    </span>
  );
}
