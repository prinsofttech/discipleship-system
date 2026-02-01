interface DataPoint {
  label: string;
  value: number;
}

interface LineChartProps {
  data: DataPoint[];
  color?: string;
  height?: number;
  showGrid?: boolean;
}

export function LineChart({ data, color = '#7C3AED', height = 200, showGrid = true }: LineChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        No data available
      </div>
    );
  }

  const maxValue = Math.max(...data.map(d => d.value), 1);
  const minValue = Math.min(...data.map(d => d.value), 0);
  const range = maxValue - minValue || 1;
  const padding = 40;
  const chartWidth = 100;
  const chartHeight = height - padding * 2;

  const points = data.map((point, index) => {
    const x = (index / (data.length - 1 || 1)) * chartWidth;
    const y = chartHeight - ((point.value - minValue) / range) * chartHeight;
    return { x, y, value: point.value };
  });

  const pathD = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x + padding} ${point.y + padding}`)
    .join(' ');

  const areaD = `${pathD} L ${points[points.length - 1].x + padding} ${height - padding} L ${padding} ${height - padding} Z`;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${chartWidth + padding * 2} ${height}`} className="w-full" style={{ height: `${height}px` }}>
        <defs>
          <linearGradient id="lineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.2 }} />
            <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
          </linearGradient>
        </defs>

        {showGrid && (
          <g className="grid-lines">
            {[0, 0.25, 0.5, 0.75, 1].map((percent) => {
              const y = height - padding - chartHeight * percent;
              return (
                <g key={percent}>
                  <line
                    x1={padding}
                    y1={y}
                    x2={chartWidth + padding}
                    y2={y}
                    stroke="#E5E7EB"
                    strokeWidth="1"
                    strokeDasharray="4,4"
                  />
                  <text
                    x={padding - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#9CA3AF"
                  >
                    {Math.round(minValue + range * percent)}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        <path d={areaD} fill="url(#lineGradient)" />

        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point, index) => (
          <g key={index}>
            <circle
              cx={point.x + padding}
              cy={point.y + padding}
              r="4"
              fill="white"
              stroke={color}
              strokeWidth="2"
            />
            <title>{`${data[index].label}: ${point.value}`}</title>
          </g>
        ))}
      </svg>

      <div className="flex justify-between mt-2 px-10">
        {data.map((point, index) => (
          <div key={index} className="text-xs text-gray-600 text-center">
            {point.label}
          </div>
        ))}
      </div>
    </div>
  );
}
