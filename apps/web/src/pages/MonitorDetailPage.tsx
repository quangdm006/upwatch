import {
  ArrowLeftOutlined,
  DeleteOutlined,
  EditOutlined,
  PauseOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Popconfirm,
  Row,
  Segmented,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, errorMessage } from '../api/client';
import {
  useDeleteMonitor,
  useIncidents,
  useLatency,
  useMonitor,
  useUpdateMonitor,
} from '../api/hooks';
import type { Incident, LatencyRange } from '../api/types';
import { LatencyChart } from '../components/LatencyChart';
import { MonitorFormModal } from '../components/MonitorFormModal';
import { StatusTag } from '../components/StatusTag';
import {
  formatDateTime,
  formatDuration,
  formatInterval,
  formatUptime,
  fromNow,
  monitorTarget,
} from '../utils/format';

export function MonitorDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [range, setRange] = useState<LatencyRange>('24h');
  const [editing, setEditing] = useState(false);

  const monitor = useMonitor(id);
  const latency = useLatency(id, range);
  const incidents = useIncidents(id);
  const updateMonitor = useUpdateMonitor(id);
  const deleteMonitor = useDeleteMonitor();

  if (monitor.isLoading)
    return <Spin size="large" style={{ display: 'block', marginTop: 80 }} />;
  if (monitor.error || !monitor.data) {
    const notFound =
      monitor.error instanceof ApiError && monitor.error.status === 404;
    return (
      <Alert
        type="error"
        showIcon
        message={notFound ? 'Monitor not found' : errorMessage(monitor.error)}
        action={<Link to="/monitors">Back to monitors</Link>}
      />
    );
  }
  const m = monitor.data;

  async function togglePaused() {
    try {
      await updateMonitor.mutateAsync({ enabled: !m.enabled });
      message.success(m.enabled ? 'Monitor paused' : 'Monitor resumed');
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  async function remove() {
    try {
      await deleteMonitor.mutateAsync(m.id);
      message.success('Monitor deleted');
      navigate('/monitors');
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Link to="/monitors">
        <ArrowLeftOutlined /> All monitors
      </Link>

      <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
        <Space align="center">
          <StatusTag status={m.status} enabled={m.enabled} />
          <Typography.Title level={3} style={{ margin: 0 }}>
            {m.name}
          </Typography.Title>
        </Space>
        <Space wrap>
          <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
            Edit
          </Button>
          <Button
            icon={m.enabled ? <PauseOutlined /> : <PlayCircleOutlined />}
            onClick={togglePaused}
          >
            {m.enabled ? 'Pause' : 'Resume'}
          </Button>
          <Popconfirm
            title="Delete this monitor?"
            description="Its check history and incidents are deleted too."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={remove}
          >
            <Button danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      </Space>

      <Row gutter={[16, 16]}>
        {(
          [
            ['Uptime 24h', m.uptime.h24],
            ['Uptime 7 days', m.uptime.d7],
            ['Uptime 30 days', m.uptime.d30],
          ] as const
        ).map(([title, value]) => (
          <Col xs={24} sm={12} md={6} key={title}>
            <Card>
              <Statistic title={title} value={formatUptime(value)} />
            </Card>
          </Col>
        ))}
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Last response"
              value={m.lastLatencyMs === null ? '—' : `${m.lastLatencyMs} ms`}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="Response time"
        extra={
          <Segmented<LatencyRange>
            value={range}
            onChange={setRange}
            options={[
              { value: '1h', label: '1 hour' },
              { value: '24h', label: '24 hours' },
              { value: '7d', label: '7 days' },
              { value: '30d', label: '30 days' },
            ]}
          />
        }
      >
        {latency.isLoading ? (
          <Spin />
        ) : (
          <LatencyChart points={latency.data ?? []} range={range} />
        )}
      </Card>

      <Card title="Incidents">
        <Table<Incident>
          rowKey="id"
          loading={incidents.isLoading}
          dataSource={incidents.data ?? []}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          locale={{ emptyText: 'No incidents. All good!' }}
          columns={[
            {
              title: 'State',
              key: 'state',
              render: (_, i) =>
                i.resolvedAt ? (
                  <Tag color="success">Resolved</Tag>
                ) : (
                  <Tag color="error">Ongoing</Tag>
                ),
            },
            {
              title: 'Started',
              key: 'started',
              render: (_, i) => formatDateTime(i.startedAt),
            },
            {
              title: 'Duration',
              key: 'duration',
              render: (_, i) => formatDuration(i.durationSeconds),
            },
            { title: 'Reason', dataIndex: 'cause' },
          ]}
        />
      </Card>

      <Card title="Settings">
        <Descriptions column={{ xs: 1, sm: 2 }}>
          <Descriptions.Item label="Type">
            {m.type.toUpperCase()}
          </Descriptions.Item>
          <Descriptions.Item label="Target">
            {monitorTarget(m)}
          </Descriptions.Item>
          {m.type === 'http' && (
            <>
              <Descriptions.Item label="Expected status">
                {m.expectedStatusCode}
              </Descriptions.Item>
              <Descriptions.Item label="Keyword">
                {m.keyword ?? '—'}
              </Descriptions.Item>
            </>
          )}
          <Descriptions.Item label="Interval">
            {formatInterval(m.intervalSeconds)}
          </Descriptions.Item>
          <Descriptions.Item label="Timeout">
            {m.timeoutMs / 1000} s
          </Descriptions.Item>
          <Descriptions.Item label="Last check">
            {fromNow(m.lastCheckedAt)}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <MonitorFormModal
        open={editing}
        monitor={m}
        onClose={() => setEditing(false)}
        onUpdate={(changes) => updateMonitor.mutateAsync(changes)}
      />
    </Space>
  );
}
