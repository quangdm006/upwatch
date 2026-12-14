import { Tag } from 'antd';
import type { MonitorStatus } from '../api/types';

const LOOK: Record<MonitorStatus | 'paused', { color: string; label: string }> =
  {
    up: { color: 'success', label: 'UP' },
    down: { color: 'error', label: 'DOWN' },
    pending: { color: 'default', label: 'PENDING' },
    paused: { color: 'warning', label: 'PAUSED' },
  };

/** Coloured badge for a monitor state. Paused monitors show PAUSED whatever their last state. */
export function StatusTag({
  status,
  enabled = true,
}: {
  status: MonitorStatus;
  enabled?: boolean;
}) {
  const look = LOOK[enabled ? status : 'paused'];
  return <Tag color={look.color}>{look.label}</Tag>;
}
