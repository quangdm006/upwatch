import { App, Form, Input, InputNumber, Modal, Select, Switch } from 'antd';
import { useEffect } from 'react';
import { errorMessage } from '../api/client';
import type {
  Monitor,
  MonitorChanges,
  MonitorInput,
  MonitorType,
} from '../api/types';

interface FormValues {
  type: MonitorType;
  name: string;
  url?: string;
  expectedStatusCode?: number;
  keyword?: string;
  host?: string;
  port?: number;
  intervalSeconds: number;
  timeoutSeconds: number;
  enabled: boolean;
}

const INTERVALS = [30, 60, 120, 300, 600].map((s) => ({
  value: s,
  label:
    s < 60
      ? `Every ${s} seconds`
      : `Every ${s / 60} minute${s > 60 ? 's' : ''}`,
}));

const DEFAULTS: FormValues = {
  type: 'http',
  name: '',
  expectedStatusCode: 200,
  intervalSeconds: 60,
  timeoutSeconds: 10,
  enabled: true,
};

function toFormValues(monitor: Monitor): FormValues {
  return {
    type: monitor.type,
    name: monitor.name,
    url: monitor.url ?? undefined,
    expectedStatusCode: monitor.expectedStatusCode ?? 200,
    keyword: monitor.keyword ?? undefined,
    host: monitor.host ?? undefined,
    port: monitor.port ?? undefined,
    intervalSeconds: monitor.intervalSeconds,
    timeoutSeconds: monitor.timeoutMs / 1000,
    enabled: monitor.enabled,
  };
}

function commonFields(values: FormValues) {
  return {
    name: values.name,
    intervalSeconds: values.intervalSeconds,
    timeoutMs: Math.round(values.timeoutSeconds * 1000),
    enabled: values.enabled,
  };
}

function toInput(values: FormValues): MonitorInput {
  return values.type === 'http'
    ? {
        type: 'http',
        ...commonFields(values),
        url: values.url ?? '',
        expectedStatusCode: values.expectedStatusCode ?? 200,
        keyword: values.keyword?.trim() || undefined,
      }
    : {
        type: 'tcp',
        ...commonFields(values),
        host: values.host ?? '',
        port: values.port ?? 0,
      };
}

/** Same as toInput without the type; an emptied keyword is sent as null to remove it. */
function toChanges(values: FormValues): MonitorChanges {
  return values.type === 'http'
    ? {
        ...commonFields(values),
        url: values.url,
        expectedStatusCode: values.expectedStatusCode,
        keyword: values.keyword?.trim() || null,
      }
    : { ...commonFields(values), host: values.host, port: values.port };
}

interface Props {
  open: boolean;
  /** Edit this monitor; create a new one when undefined. */
  monitor?: Monitor;
  onClose: () => void;
  onCreate?: (input: MonitorInput) => Promise<unknown>;
  onUpdate?: (changes: MonitorChanges) => Promise<unknown>;
}

/** Create/edit form for HTTP(S) and TCP monitors. */
export function MonitorFormModal({
  open,
  monitor,
  onClose,
  onCreate,
  onUpdate,
}: Props) {
  const [form] = Form.useForm<FormValues>();
  const { message } = App.useApp();
  const type = Form.useWatch('type', form) ?? DEFAULTS.type;

  useEffect(() => {
    if (open) form.setFieldsValue(monitor ? toFormValues(monitor) : DEFAULTS);
    else form.resetFields();
  }, [open, monitor, form]);

  async function submit() {
    const values = await form.validateFields();
    try {
      if (monitor) await onUpdate?.(toChanges(values));
      else await onCreate?.(toInput(values));
      message.success(monitor ? 'Monitor saved' : 'Monitor created');
      onClose();
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  return (
    <Modal
      title={monitor ? 'Edit monitor' : 'Add monitor'}
      open={open}
      onOk={submit}
      onCancel={onClose}
      okText={monitor ? 'Save' : 'Create'}
      destroyOnHidden
    >
      <Form
        form={form}
        name="monitor"
        layout="vertical"
        initialValues={DEFAULTS}
      >
        <Form.Item name="type" label="Type">
          <Select
            disabled={Boolean(monitor)}
            options={[
              { value: 'http', label: 'HTTP(S) — website or API' },
              { value: 'tcp', label: 'TCP port — database, mail server, ...' },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="name"
          label="Name"
          rules={[{ required: true, message: 'Give the monitor a name' }]}
        >
          <Input placeholder="My website" maxLength={100} />
        </Form.Item>

        {type === 'http' ? (
          <>
            <Form.Item
              name="url"
              label="URL"
              rules={[
                { required: true, message: 'Enter the URL to check' },
                {
                  pattern: /^https?:\/\/.+/,
                  message: 'Must start with http:// or https://',
                },
              ]}
            >
              <Input placeholder="https://example.com" />
            </Form.Item>
            <Form.Item name="expectedStatusCode" label="Expected status code">
              <InputNumber min={100} max={599} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item
              name="keyword"
              label="Keyword (optional)"
              tooltip="The check fails if the page does not contain this text."
            >
              <Input placeholder="Welcome" maxLength={200} />
            </Form.Item>
          </>
        ) : (
          <>
            <Form.Item
              name="host"
              label="Host"
              rules={[{ required: true, message: 'Enter a hostname or IP' }]}
            >
              <Input placeholder="db.example.com" />
            </Form.Item>
            <Form.Item
              name="port"
              label="Port"
              rules={[{ required: true, message: 'Enter a port' }]}
            >
              <InputNumber
                min={1}
                max={65535}
                style={{ width: '100%' }}
                placeholder="5432"
              />
            </Form.Item>
          </>
        )}

        <Form.Item name="intervalSeconds" label="Check interval">
          <Select options={INTERVALS} />
        </Form.Item>
        <Form.Item name="timeoutSeconds" label="Timeout (seconds)">
          <InputNumber min={1} max={30} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="enabled" label="Active" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
