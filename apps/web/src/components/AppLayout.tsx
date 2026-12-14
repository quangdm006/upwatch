import { LogoutOutlined } from '@ant-design/icons';
import { Button, Layout, Menu, Typography } from 'antd';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

/** Header with navigation for signed-in pages. */
export function AppLayout() {
  const { logout } = useAuth();
  const { pathname } = useLocation();
  const selected = pathname.startsWith('/settings') ? 'settings' : 'monitors';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Header style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        <Typography.Title
          level={4}
          style={{ color: '#fff', margin: 0, whiteSpace: 'nowrap' }}
        >
          UpWatch
        </Typography.Title>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[selected]}
          style={{ flex: 1, minWidth: 0 }}
          items={[
            { key: 'monitors', label: <Link to="/monitors">Monitors</Link> },
            { key: 'settings', label: <Link to="/settings">Settings</Link> },
          ]}
        />
        <Button icon={<LogoutOutlined />} onClick={logout}>
          Log out
        </Button>
      </Layout.Header>
      <Layout.Content
        style={{ padding: 24, maxWidth: 1200, width: '100%', margin: '0 auto' }}
      >
        <Outlet />
      </Layout.Content>
    </Layout>
  );
}
