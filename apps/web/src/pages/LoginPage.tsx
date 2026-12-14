import { Alert, Button, Card, Form, Input, Tabs, Typography } from 'antd';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';

interface Credentials {
  email: string;
  password: string;
}

function CredentialsForm({
  name,
  submitLabel,
  onSubmit,
}: {
  name: string;
  submitLabel: string;
  onSubmit: (c: Credentials) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function finish(values: Credentials) {
    setError(null);
    setLoading(true);
    try {
      await onSubmit(values);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Form<Credentials>
      name={name}
      layout="vertical"
      onFinish={finish}
      requiredMark={false}
    >
      {error && (
        <Alert
          type="error"
          message={error}
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}
      <Form.Item
        name="email"
        label="Email"
        rules={[
          { required: true, type: 'email', message: 'Enter a valid email' },
        ]}
      >
        <Input autoComplete="email" />
      </Form.Item>
      <Form.Item
        name="password"
        label="Password"
        rules={[{ required: true, min: 8, message: 'At least 8 characters' }]}
      >
        <Input.Password
          autoComplete={name === 'signup' ? 'new-password' : 'current-password'}
        />
      </Form.Item>
      <Button type="primary" htmlType="submit" block loading={loading}>
        {submitLabel}
      </Button>
    </Form>
  );
}

export function LoginPage() {
  const { isAuthenticated, login, signup } = useAuth();
  if (isAuthenticated) return <Navigate to="/monitors" replace />;

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#f5f5f5',
      }}
    >
      <Card style={{ width: 380 }}>
        <Typography.Title level={3} style={{ textAlign: 'center' }}>
          UpWatch
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ textAlign: 'center' }}>
          Uptime monitoring for your websites and services
        </Typography.Paragraph>
        <Tabs
          centered
          items={[
            {
              key: 'login',
              label: 'Log in',
              children: (
                <CredentialsForm
                  name="login"
                  submitLabel="Log in"
                  onSubmit={(c) => login(c.email, c.password)}
                />
              ),
            },
            {
              key: 'signup',
              label: 'Sign up',
              children: (
                <CredentialsForm
                  name="signup"
                  submitLabel="Create account"
                  onSubmit={(c) => signup(c.email, c.password)}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
