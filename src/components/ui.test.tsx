import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, Pagination, StatusBadge } from '@/components/ui';

describe('shared UI primitives', () => {
  it('disables a loading button and exposes its label', () => {
    render(
      <Button loading type="submit">
        ذخیره تغییرات
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'ذخیره تغییرات' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('type', 'submit');
  });

  it('renders status badges in Persian', () => {
    render(<StatusBadge status="confirmed" />);
    expect(screen.getByText('تأیید شده')).toBeInTheDocument();
  });

  it('paginates through results', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageSize={10} total={25} onPageChange={onPageChange} />);

    expect(screen.getByText(/نمایش ۱ تا ۱۰ از ۲۵ مورد/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'صفحه بعد' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('does not render pagination for empty results', () => {
    const { container } = render(
      <Pagination page={1} pageSize={10} total={0} onPageChange={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
