import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Space, Table, Typography } from 'antd';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useCreateMonitor, useMonitors } from '../api/hooks';
import type { Monitor } from '../api/types';
import { MonitorFormModal } from '../components/MonitorFormModal';
import { StatusTag } from '../components/StatusTag';
import {
  formatInterval,
  formatUptime,
  fromNow,
  monitorTarget,
} from '../utils/format';

export function MonitorsPage() {
  const monitors = useMonitors();
  const createMonitor = useCreateMonitor();
  const [adding, setAdding] = useState(false);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space style={{ width: '100%', justifyContent: 'space-between' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Monitors
        </Typography.Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setAdding(true)}
        >
          Add monitor
        </Button>
      </Space>

      {monitors.error && (
        <Alert type="error" showIcon message={errorMessage(monitors.error)} />
      )}

      <Card>
        <Table<Monitor>
          rowKey="id"
          loading={monitors.isLoading}
          dataSource={monitors.data ?? []}
          pagination={false}
          scroll={{ x: true }}
          locale={{
            emptyText:
              'No monitors yet. Click "Add monitor" to create your first one.',
          }}
          columns={[
            {
              title: 'Status',
              key: 'status',
              width: 100,
              render: (_, m) => (
                <StatusTag status={m.status} enabled={m.enabled} />
              ),
            },
            {
              title: 'Name',
              key: 'name',
              render: (_, m) => (
                <Space direction="vertical" size={0}>
                  <Link to={`/monitors/${m.id}`}>{m.name}</Link>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {m.type.toUpperCase()} · {monitorTarget(m)}
                  </Typography.Text>
                </Space>
              ),
            },
            {
              title: 'Every',
              key: 'interval',
              render: (_, m) => formatInterval(m.intervalSeconds),
            },
            {
              title: 'Uptime 24h',
              key: 'h24',
              render: (_, m) => formatUptime(m.uptime.h24),
            },
            {
              title: '7 days',
              key: 'd7',
              render: (_, m) => formatUptime(m.uptime.d7),
            },
            {
              title: '30 days',
              key: 'd30',
              render: (_, m) => formatUptime(m.uptime.d30),
            },
            {
              title: 'Response',
              key: 'latency',
              render: (_, m) =>
                m.lastLatencyMs === null ? '—' : `${m.lastLatencyMs} ms`,
            },
            {
              title: 'Last check',
              key: 'last',
              render: (_, m) => fromNow(m.lastCheckedAt),
            },
          ]}
        />
      </Card>

      <MonitorFormModal
        open={adding}
        onClose={() => setAdding(false)}
        onCreate={(input) => createMonitor.mutateAsync(input)}
      />
    </Space>
  );
}
