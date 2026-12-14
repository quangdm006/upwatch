import { Alert, Card, List, Result, Space, Spin, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../api/client';
import { useStatusPage } from '../api/hooks';
import type { OverallStatus } from '../api/types';
import { StatusTag } from '../components/StatusTag';
import { formatUptime, fromNow } from '../utils/format';

const OVERALL: Record<
  OverallStatus,
  { type: 'success' | 'warning' | 'error' | 'info'; text: string }
> = {
  operational: { type: 'success', text: 'All systems operational' },
  partial_outage: { type: 'warning', text: 'Some systems are down' },
  major_outage: { type: 'error', text: 'All systems are down' },
  unknown: { type: 'info', text: 'Waiting for the first checks' },
};

/** Public page: /status/<slug>. No login required. */
export function StatusPage() {
  const { slug = '' } = useParams();
  const page = useStatusPage(slug);

  if (page.isLoading)
    return <Spin size="large" style={{ display: 'block', marginTop: 80 }} />;
  if (page.error || !page.data) {
    const notFound =
      page.error instanceof ApiError && page.error.status === 404;
    return (
      <Result
        status={notFound ? '404' : 'error'}
        title={notFound ? 'Status page not found' : errorMessage(page.error)}
      />
    );
  }

  const overall = OVERALL[page.data.overall];
  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '48px 16px' }}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Typography.Title level={2} style={{ margin: 0 }}>
          Service status
        </Typography.Title>
        <Alert type={overall.type} message={overall.text} showIcon />
        <Card>
          <List
            dataSource={page.data.monitors}
            locale={{ emptyText: 'No services are monitored yet' }}
            renderItem={(m) => (
              <List.Item
                extra={
                  <Typography.Text type="secondary">
                    {formatUptime(m.uptime.d30)} uptime (30 days)
                  </Typography.Text>
                }
              >
                <List.Item.Meta
                  avatar={
                    <div style={{ width: 80 }}>
                      <StatusTag status={m.status} />
                    </div>
                  }
                  title={m.name}
                  description={`24h: ${formatUptime(m.uptime.h24)} · 7 days: ${formatUptime(m.uptime.d7)} · checked ${fromNow(m.lastCheckedAt)}`}
                />
              </List.Item>
            )}
          />
        </Card>
        <Typography.Text type="secondary">
          Powered by UpWatch · refreshes every 10 seconds
        </Typography.Text>
      </Space>
    </div>
  );
}
