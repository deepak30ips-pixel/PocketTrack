type BudgetRingProps = {
  percent: number;
  size?: number;
  strokeWidth?: number;
  gradientId?: string;
  from?: string;
  to?: string;
};

export default function BudgetRing({
  percent,
  size = 160,
  strokeWidth = 12,
  gradientId = "budget-ring-gradient",
  from = "#5eead4",
  to = "#0d9488",
}: BudgetRingProps) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg
      viewBox="0 0 140 140"
      width={size}
      height={size}
      className="-rotate-90"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  );
}
