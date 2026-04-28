"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface PricePoint {
  recorded_at: string;
  price_sol: number;
}

export default function PriceChart({
  data,
  color = "#9945FF",
}: {
  data: PricePoint[];
  color?: string;
}) {
  if (!data || data.length < 2) {
    return (
      <div className="h-64 flex items-center justify-center text-text2 text-sm">
        Not enough price data yet.
      </div>
    );
  }

  const chartData = data.map((p) => ({
    t: new Date(p.recorded_at).getTime(),
    price: p.price_sol,
  }));

  return (
    <div className="h-64 -mx-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="t"
            tickFormatter={(t) =>
              new Date(t).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })
            }
            stroke="rgba(255,255,255,0.30)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="rgba(255,255,255,0.30)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => v.toFixed(4)}
            width={56}
          />
          <Tooltip
            contentStyle={{
              background: "#1A1A1A",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(t) => new Date(t).toLocaleString()}
            formatter={(v: number) => [`${v.toFixed(6)} SOL`, "Price"]}
          />
          <Area
            type="monotone"
            dataKey="price"
            stroke={color}
            strokeWidth={1.5}
            fill="url(#priceFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
