interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  backgroundColor?: string;
  showPercentage?: boolean;
  label?: string;
}

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 8,
  color = '#7C3AED',
  backgroundColor = '#E5E7EB',
  showPercentage = true,
  label,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  const center = size / 2;

  return (
    <div className="inline-flex flex-col items-center">
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={backgroundColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        {showPercentage && (
          <text
            x={center}
            y={center}
            textAnchor="middle"
            dy=".3em"
            className="transform rotate-90"
            style={{ transformOrigin: 'center' }}
            fontSize={size / 4}
            fontWeight="bold"
            fill={color}
          >
            {Math.round(progress)}%
          </text>
        )}
      </svg>
      {label && (
        <div className="text-sm text-gray-600 mt-2 font-medium text-center">
          {label}
        </div>
      )}
    </div>
  );
}
