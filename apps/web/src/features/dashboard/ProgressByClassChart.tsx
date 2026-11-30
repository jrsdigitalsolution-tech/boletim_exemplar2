import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { chart } from '@semear/tokens';
import type { Dashboard } from '../../lib/api';

/** Série única (sem legenda), barras finas com extremidade arredondada, rótulos diretos e tooltip. */
export default function ProgressByClassChart({ data }: { data: Dashboard['byClass'] }) {
  const reduced = useReducedMotion();
  return (
    <figure style={{ margin: 0 }}>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={Math.max(180, data.length * 40 + 24)}>
          <BarChart accessibilityLayer={false} data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 8 }} barCategoryGap={10}>
            <CartesianGrid horizontal={false} stroke={chart.grid} />
            <XAxis type="number" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={150} tick={{ fill: chart.axis, fontSize: 13 }} axisLine={false} tickLine={false} />
            <Tooltip
              cursor={{ fill: chart.track, opacity: 0.6 }}
              formatter={(v, _n, item) => [`${v}% preenchido · ${item.payload.published}/${item.payload.total} publicados`, item.payload.stageName]}
              contentStyle={{ borderRadius: 10, border: `1px solid ${chart.grid}`, fontSize: 13 }}
            />
            <Bar dataKey="filledPercent" fill={chart.series} radius={[0, 4, 4, 0]} barSize={14} background={{ fill: chart.track, radius: 4 }} isAnimationActive={!reduced} animationDuration={400}>
              <LabelList dataKey="filledPercent" position="right" formatter={(v) => `${v}%`} style={{ fill: chart.axis, fontSize: 12, fontWeight: 600 }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        Preenchimento por turma: {data.map((d) => `${d.name}, ${d.filledPercent}%`).join('; ')}. Use a opção Tabela para a versão tabular.
      </figcaption>
    </figure>
  );
}
