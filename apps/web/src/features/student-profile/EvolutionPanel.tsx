import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { chart } from '@semear/tokens';
import { Card, DataTable, SegmentedControl, Skeleton } from '@semear/ui';
import { api, qk } from '../../lib/api';
import { formatDecimal } from '../../lib/format';
import { QueryError } from '../../components/Page';
import { useIsMobile } from '../../lib/hooks';
import s from './StudentProfile.module.css';

/**
 * Evolução individual. Fundamental: pequenos múltiplos (uma série por componente, eixo único 0–10).
 * Infantil: trajetória qualitativa por campo de experiências, sem gráficos numéricos.
 * Nenhuma comparação com outros alunos é exibida.
 */
export default function EvolutionPanel({ studentId }: { studentId: string }) {
  const q = useQuery({ queryKey: qk.evolution(studentId), queryFn: () => api.getEvolution(studentId) });
  const reduced = useReducedMotion();
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const isMobile = useIsMobile();
  if (q.isPending) return <Skeleton height={240} radius={8} />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} />;
  const e = q.data;

  if (e.kind === 'INFANTIL') {
    return (
      <div className={s.stack}>
        <p className={s.muted}>Trajetória individual nos campos de experiências. Sem notas, classificação ou comparação entre crianças.</p>
        <Card padded={false}>
          <DataTable
            caption="Indicadores de desenvolvimento por período"
            rows={e.fields}
            rowKey={(f) => f.id}
            columns={[
              { key: 'field', header: 'Campo de experiências', render: (f) => <strong>{f.name}</strong> },
              ...e.periods.map((p, i) => ({
                key: p.id,
                header: p.name,
                render: (f: (typeof e.fields)[number]) => (f.indicators[i] ? <span className={s.indicator}>{f.indicators[i]}</span> : <span className={s.muted}>—</span>),
              })),
            ]}
          />
        </Card>
      </div>
    );
  }

  const table = (
    <Card padded={false}>
      <DataTable
        caption="Resultados por componente e período"
        hideCaption={false}
        rows={e.components}
        rowKey={(c) => c.id}
        columns={[
          { key: 'c', header: 'Componente', render: (c) => <strong>{c.name}</strong> },
          ...e.periods.map((p, i) => ({ key: p.id, header: p.name, align: 'end' as const, render: (c: (typeof e.components)[number]) => formatDecimal(c.values[i]) })),
        ]}
      />
    </Card>
  );

  return (
    <div className={s.stack}>
      {/* Celular: só os gráficos; a tabela fica para leitores de tela (os gráficos são decorativos para eles). */}
      {isMobile ? (
        <div className="sr-only">{table}</div>
      ) : (
        <div className={s.row}>
        <p className={s.muted}>Resultado por período em cada componente (escala 0–10). Períodos sem resultado completo aparecem vazios.</p>
        <SegmentedControl
          label="Formato da evolução"
          value={view}
          onChange={setView}
          options={[
            { id: 'chart', label: 'Gráficos' },
            { id: 'table', label: 'Tabela' },
          ]}
        />
        </div>
      )}
      {view === 'table' && !isMobile ? (
        table
      ) : (
        <ul className={s.multiples}>
          {e.components.map((c) => {
            const data = e.periods.map((p, i) => ({ period: p.name.replace(' trimestre', ' tri'), value: c.values[i] === null ? null : Number(c.values[i]) }));
            const last = [...c.values].reverse().find((v) => v !== null) ?? null;
            return (
              <li key={c.id}>
                <Card className={s.multiple}>
                  <div className={s.multipleHead}>
                    <h3>{c.name}</h3>
                    <span className={s.multipleValue} aria-label={`Último resultado: ${formatDecimal(last)}`}>
                      {formatDecimal(last)}
                    </span>
                  </div>
                  <div className={s.chartBox} aria-hidden>
                    <ResponsiveContainer width="100%" height={120}>
                      <LineChart accessibilityLayer={false} data={data} margin={isMobile ? { top: 8, right: 4, bottom: 0, left: -8 } : { top: 8, right: 12, bottom: 0, left: -24 }}>
                        <CartesianGrid stroke={chart.grid} vertical={false} />
                        <XAxis
                          dataKey="period"
                          tick={{ fill: chart.axis, fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                          // Celular: rótulos dos trimestres afastados do "0" e das bordas, sem sobrepor.
                          {...(isMobile && { padding: { left: 18, right: 18 }, tickMargin: 8, interval: 0 })}
                        />
                        <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tick={{ fill: chart.axis, fontSize: 12 }} axisLine={false} tickLine={false} {...(isMobile && { width: 32 })} />
                        <ChartTooltip
                          cursor={{ stroke: chart.grid }}
                          formatter={(v) => [formatDecimal(String(v)), c.name]}
                          contentStyle={{ borderRadius: 6, border: `1px solid ${chart.grid}`, fontSize: 13 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke={chart.series}
                          strokeWidth={2}
                          dot={{ r: 4, fill: chart.series, stroke: '#fff', strokeWidth: 2 }}
                          activeDot={{ r: 6 }}
                          connectNulls={false}
                          isAnimationActive={!reduced}
                          animationDuration={400}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="sr-only">
                    {data.map((d) => `${d.period}: ${d.value === null ? 'sem resultado' : formatDecimal(String(d.value))}`).join('; ')}
                  </p>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
