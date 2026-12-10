import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CalendarMonth } from '@/lib/business-calendar';
import { formatNumber } from '@/lib/format';

export interface MonthlyCount extends CalendarMonth {
  count: number;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: MonthlyCount }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-[13px] shadow-md">
      <p className="font-medium capitalize">{point.label}</p>
      <p className="tabular text-muted-foreground">
        {formatNumber(point.count)} dossier{point.count > 1 ? 's' : ''} créé{point.count > 1 ? 's' : ''}
      </p>
    </div>
  );
}

/** Dossiers créés par mois : une seule série, en vert institutionnel, valeurs au survol. */
export function MonthlyCreationsChart({ data }: { data: MonthlyCount[] }) {
  return (
    <div className="h-64 text-primary">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="shortLabel"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
            tickMargin={8}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--color-muted-foreground)', fontSize: 12 }}
            width={40}
          />
          <Tooltip cursor={{ fill: 'var(--color-brand-50)' }} content={<ChartTooltip />} />
          <Bar
            dataKey="count"
            name="Dossiers créés"
            fill="currentColor"
            radius={[4, 4, 0, 0]}
            maxBarSize={44}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
