import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  Space,
  Spin,
  Typography,
} from 'antd';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useMe, useUpdateMe } from '../api/hooks';

export function SettingsPage() {
  const me = useMe();
  const updateMe = useUpdateMe();
  const { message } = App.useApp();
  const [form] = Form.useForm<{ telegramChatId: string }>();

  useEffect(() => {
    if (me.data)
      form.setFieldsValue({ telegramChatId: me.data.telegramChatId ?? '' });
  }, [me.data, form]);

  if (me.isLoading)
    return <Spin size="large" style={{ display: 'block', marginTop: 80 }} />;
  if (!me.data)
    return <Alert type="error" showIcon message={errorMessage(me.error)} />;

  const statusPath = `/status/${me.data.statusSlug}`;

  async function save({ telegramChatId }: { telegramChatId: string }) {
    try {
      await updateMe.mutateAsync({
        telegramChatId: telegramChatId.trim() || null,
      });
      message.success('Settings saved');
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Typography.Title level={3} style={{ margin: 0 }}>
        Settings
      </Typography.Title>

      <Card title="Account">
        <Typography.Text>Signed in as {me.data.email}</Typography.Text>
      </Card>

      <Card title="Public status page">
        <Typography.Paragraph>
          Anyone with this link can see the name, state and uptime of your
          active monitors (never their URLs or hosts):
        </Typography.Paragraph>
        <Link to={statusPath} target="_blank">
          {window.location.origin}
          {statusPath}
        </Link>
      </Card>

      <Card title="Telegram notifications">
        <Typography.Paragraph>
          Get a message when a monitor goes down and when it comes back up.
        </Typography.Paragraph>
        <ol>
          <li>
            In Telegram, open the bot of this UpWatch server and press{' '}
            <b>Start</b>.
          </li>
          <li>
            Find your chat id: send any message to <b>@userinfobot</b>, it
            replies with your id (a number).
          </li>
          <li>
            Paste the number below and save. Leave it empty to turn
            notifications off.
          </li>
        </ol>
        <Form form={form} layout="inline" onFinish={save}>
          <Form.Item
            name="telegramChatId"
            rules={[
              {
                pattern: /^-?\d{1,20}$/,
                message: 'A chat id is a number, e.g. 123456789',
              },
            ]}
          >
            <Input placeholder="123456789" style={{ width: 220 }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={updateMe.isPending}>
            Save
          </Button>
        </Form>
      </Card>
    </Space>
  );
}
