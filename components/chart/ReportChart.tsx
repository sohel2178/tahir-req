"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

type Props = {
  data: { hour: string; distance: number }[];
};

export const HourlyDistanceChart = ({ data }: Props) => {
  return (
    <div className="w-full h-full bg-card  p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barSize={18}>
          <defs>
            <linearGradient id="colorKm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--chart-1)", stopOpacity: 0.85 }} />
              <stop offset="100%" style={{ stopColor: "var(--chart-1)" }} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            label={{ value: "Hour", position: "insideBottom", offset: -5 }}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
            label={{
              value: "KM",
              angle: -90,
              position: "insideLeft",
            }}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              color: "var(--popover-foreground)",
              fontSize: 12,
            }}
            formatter={(value) => [`${value ?? 0} km`, "Distance"]}
          />
          <Bar dataKey="distance" radius={[4, 4, 0, 0]} fill="url(#colorKm)" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
