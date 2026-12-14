import { render, screen } from '@testing-library/react';
import { StatusTag } from './StatusTag';

describe('StatusTag', () => {
  it('shows the monitor state', () => {
    render(<StatusTag status="down" />);
    expect(screen.getByText('DOWN')).toBeTruthy();
  });

  it('shows PAUSED for disabled monitors', () => {
    render(<StatusTag status="up" enabled={false} />);
    expect(screen.getByText('PAUSED')).toBeTruthy();
  });
});
