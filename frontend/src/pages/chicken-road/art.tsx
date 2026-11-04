/** The chicken from DISENO-MINIJUEGOS §3 (64×64). Decorative. */
export function ChickenArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      stroke="#141414"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M33 14c-1-4 2-7 5-6 1-3 6-3 6 1 3 0 4 4 1 6" fill="#ff5a36" />
      <path
        d="M20 30c0-9 8-16 17-16 8 0 14 7 14 15v5c0 10-8 17-18 17-10 0-18-7-18-15 0-3 2-6 5-6z"
        fill="#ffffff"
      />
      <path d="M51 25l9 3-9 4z" fill="#ffc933" strokeWidth="2.5" />
      <circle cx="43" cy="23" r="2.4" fill="#141414" stroke="none" />
      <path d="M24 35c4 5 11 5 14 0" />
      <path d="M29 51v8M38 51v8M26 59h6M35 59h6" />
    </svg>
  );
}

/** A car seen from above (32×52), from DISENO-MINIJUEGOS §3; the color fills the body. */
export function CarArt({ color, className }: { color: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 52" aria-hidden="true">
      <rect x="1" y="10" width="5" height="10" rx="2" fill="#141414" />
      <rect x="26" y="10" width="5" height="10" rx="2" fill="#141414" />
      <rect x="1" y="34" width="5" height="10" rx="2" fill="#141414" />
      <rect x="26" y="34" width="5" height="10" rx="2" fill="#141414" />
      <rect
        x="4"
        y="3"
        width="24"
        height="46"
        rx="8"
        fill={color}
        stroke="#141414"
        strokeWidth="3"
      />
      <rect
        x="8"
        y="12"
        width="16"
        height="9"
        rx="2"
        fill="#fff"
        stroke="#141414"
        strokeWidth="2"
      />
      <rect
        x="8"
        y="33"
        width="16"
        height="7"
        rx="2"
        fill="#fff"
        stroke="#141414"
        strokeWidth="2"
      />
    </svg>
  );
}

export function CheckArt() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function ShieldArt() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

/** The goal flag on its pole (24×40); the cloth waves. */
export function FlagArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 40"
      fill="none"
      stroke="#141414"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 4v34" strokeWidth="3" />
      <path className="cr-flag-cloth" d="M5 5h15l-4 6 4 6H5z" fill="#ff5a36" />
    </svg>
  );
}

/** A feather (16×24), knocked loose on a hit. */
export function FeatherArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 24"
      fill="none"
      stroke="#141414"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2c5 4 6 12 0 20C2 14 3 6 8 2z" fill="#fff" />
      <path d="M8 6v16" />
    </svg>
  );
}

/** A four-pointed sun sparkle (24×24), for a win. */
export function SparkleArt({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="#ffc933"
      stroke="#141414"
      strokeWidth="2"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6-2.6 7.9-2.6-7.9-7.9-2.6 7.9-2.6z" />
    </svg>
  );
}

/** Corners of a twelve-spike star around (50, 50): outer radius 48, inner 32. */
const BURST_POINTS = Array.from({ length: 24 }, (_, index) => {
  const radius = index % 2 === 0 ? 48 : 32;
  const angle = (index * Math.PI) / 12;
  const x = 50 + radius * Math.sin(angle);
  const y = 50 - radius * Math.cos(angle);
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}).join(" ");

/** The sun starburst behind ¡PAF! (100×100). */
export function BurstArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <polygon
        points={BURST_POINTS}
        fill="#ffc933"
        stroke="#141414"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
