/**
 * Minimal inline SVG sparkline (no Recharts overhead for tiny line charts).
 */
export default function Sparkline({
  values,
  width = 80,
  height = 24,
  color = "#9945FF",
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}) {
  if (!values || values.length < 2) {
    return <svg width={width} height={height} />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const path = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / range) * height;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const last = values[values.length - 1];
  const trendColor = last >= values[0] ? "#14F195" : "#FF4444";
  return (
    <svg width={width} height={height} className="block">
      <path d={path} fill="none" stroke={trendColor} strokeWidth="1.5" />
    </svg>
  );
}
