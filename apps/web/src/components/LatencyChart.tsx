import { Empty } from 'antd';
import dayjs from 'dayjs';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LatencyPoint, LatencyRange } from '../api/types';

const TICK_FORMAT: Record<LatencyRange, string> = {
  '1h': 'HH:mm',
  '24h': 'HH:mm',
  '7d': 'DD/MM HH:mm',
  '30d': 'DD/MM',
};

/** Average response time over time; gaps are periods where every check failed. */
export function LatencyChart({
  points,
  range,
}: {
  points: LatencyPoint[];
  range: LatencyRange;
}) {
  if (points.length === 0) {
    return (
      <Empty
        description="No checks in this period yet"
        style={{ padding: 48 }}
      />
    );
  }
  const data = points.map((p) => ({ ...p, time: new Date(p.ts).getTime() }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(t: number) => dayjs(t).format(TICK_FORMAT[range])}
        />
        <YAxis unit=" ms" width={70} />
        <Tooltip
          labelFormatter={(t) => dayjs(Number(t)).format('YYYY-MM-DD HH:mm')}
          formatter={(value) => [
            value === null ? 'all checks failed' : `${value} ms`,
            'Avg latency',
          ]}
        />
        <Line
          type="monotone"
          dataKey="avgLatencyMs"
          stroke="#1677ff"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
