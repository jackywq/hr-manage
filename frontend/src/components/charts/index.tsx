import styles from './charts.less';

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutDatum[];
  size?: number;
  thickness?: number;
  centerValue: string;
  centerLabel: string;
  ariaLabel: string;
}

export function DonutChart({
  data,
  size = 184,
  thickness = 22,
  centerValue,
  centerLabel,
  ariaLabel,
}: DonutChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  let accumulated = 0;

  return (
    <div className={styles.donut} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={ariaLabel}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#EFEBE2"
          strokeWidth={thickness}
        />
        {total > 0 &&
          data
            .filter((item) => item.value > 0)
            .map((item) => {
              const length = (item.value / total) * circumference;
              const gap = data.filter((entry) => entry.value > 0).length > 1 ? 3 : 0;
              const dash = `${Math.max(length - gap, 0.5)} ${circumference}`;
              const offset = -accumulated;
              accumulated += length;
              return (
                <circle
                  key={item.label}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={thickness}
                  strokeLinecap="round"
                  strokeDasharray={dash}
                  strokeDashoffset={offset}
                  transform={`rotate(-90 ${center} ${center})`}
                  className={styles.donutSegment}
                >
                  <title>
                    {item.label}：{item.value} 人
                  </title>
                </circle>
              );
            })}
      </svg>
      <div className={styles.donutCenter}>
        <strong>{centerValue}</strong>
        <span>{centerLabel}</span>
      </div>
    </div>
  );
}

export interface BarListItem {
  label: string;
  value: number;
  color?: string;
  meta?: string;
}

interface BarListProps {
  items: BarListItem[];
  maxValue?: number;
  unit?: string;
  ariaLabel?: string;
}

export function BarList({ items, maxValue, unit = '人', ariaLabel }: BarListProps) {
  const max = maxValue ?? Math.max(...items.map((item) => item.value), 1);

  return (
    <div className={styles.barList} aria-label={ariaLabel}>
      {items.map((item, index) => {
        const width = max > 0 ? Math.max((item.value / max) * 100, item.value > 0 ? 3 : 0) : 0;
        const color = item.color || ['#1F5C47', '#E0784B', '#D5A640', '#4C6FA8', '#8A5A83', '#2F8580'][index % 6];
        return (
          <div className={styles.barRow} key={item.label}>
            <div className={styles.barHead}>
              <span className={styles.barLabel}>
                <i className={styles.barDot} style={{ background: color }} aria-hidden="true" />
                {item.label}
              </span>
              <span className={styles.barValue}>
                {item.meta && <em>{item.meta}</em>}
                <strong>{item.value}</strong>
                {unit}
              </span>
            </div>
            <div
              className={styles.barTrack}
              role="progressbar"
              aria-label={`${item.label} ${item.value}${unit}`}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={item.value}
            >
              <span className={styles.barFill} style={{ width: `${width}%`, background: color }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface ColumnDatum {
  label: string;
  value: number;
  color?: string;
  hint?: string;
}

interface ColumnChartProps {
  items: ColumnDatum[];
  height?: number;
  ariaLabel: string;
  palette?: string[];
}

export function ColumnChart({
  items,
  height = 216,
  ariaLabel,
  palette = ['#1F5C47'],
}: ColumnChartProps) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className={styles.columnChart} role="img" aria-label={ariaLabel}>
      <div className={styles.columnPlot} style={{ height }}>
        {items.map((item, index) => {
          const percent = item.value > 0 ? Math.max((item.value / max) * 100, 3) : 0;
          const color = item.color || palette[index % palette.length];
          return (
            <div className={styles.columnItem} key={item.label}>
              <div
                className={styles.columnBarInner}
                style={{ height: `${percent}%` }}
                title={`${item.label}：${item.value} 人${item.hint ? ` · ${item.hint}` : ''}`}
              >
                <span className={styles.columnValue}>{item.value}</span>
                <span className={styles.columnBar} style={{ background: color }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className={styles.columnLabels}>
        {items.map((item) => (
          <span key={item.label} title={item.label}>
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
