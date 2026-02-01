interface BarData {
  label: string;
  value: number;
  color?: string;
}

interface BarChartProps {
  data: BarData[];
  height?: number;
  showValues?: boolean;
}

export function BarChart({ data, height = 300, showValues = true }: BarChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        No data available
      </div>
    );
  }

  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="w-full" style={{ height: `${height}px` }}>
      <div className="flex items-end justify-around h-full gap-2 pb-8">
        {data.map((bar, index) => {
          const barHeight = (bar.value / maxValue) * 100;
          const barColor = bar.color || '#7C3AED';

          return (
            <div key={index} className="flex-1 flex flex-col items-center justify-end group">
              <div className="relative w-full flex flex-col items-center justify-end" style={{ height: '100%' }}>
                {showValues && bar.value > 0 && (
                  <div className="mb-2 text-sm font-semibold text-gray-700 opacity-0 group-hover:opacity-100 transition-opacity">
                    {bar.value}
                  </div>
                )}
                <div
                  className="w-full rounded-t-lg transition-all duration-500 hover:opacity-80 relative"
                  style={{
                    height: `${barHeight}%`,
                    backgroundColor: barColor,
                    minHeight: bar.value > 0 ? '4px' : '0',
                  }}
                >
                  <div
                    className="absolute inset-0 rounded-t-lg"
                    style={{
                      background: `linear-gradient(to top, ${barColor}, ${barColor}dd)`,
                    }}
                  />
                </div>
              </div>
              <div className="text-xs text-gray-600 mt-2 text-center max-w-full truncate px-1">
                {bar.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
