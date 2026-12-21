import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from "recharts";

export function Gauge({ value, max = 1, color, label, display }: { value: number; max?: number; color: string; label: string; display: string }) {
  return (
    <div className="relative h-28 w-40">
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart data={[{ v: value }]} startAngle={200} endAngle={-20} innerRadius="78%" outerRadius="100%" cy="62%">
          <PolarAngleAxis type="number" domain={[0, max]} tick={false} />
          <RadialBar dataKey="v" cornerRadius={8} fill={color} background={{ fill: "var(--muted)" }} animationDuration={700} />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-x-0 top-[42%] text-center">
        <div className="text-2xl font-bold tabular-nums" style={{ color }}>{display}</div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}
