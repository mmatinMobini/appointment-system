import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <span className="inline-flex size-16 items-center justify-center rounded-3xl bg-brand-50 text-brand-700">
        <Compass className="size-8" />
      </span>
      <p className="mt-6 text-6xl font-black text-stone-200">۴۰۴</p>
      <h1 className="mt-2 text-xl font-bold text-ink">این صفحه پیدا نشد</h1>
      <p className="mt-2 max-w-sm text-xs leading-6 text-muted">
        ممکن است آدرس اشتباه باشد یا صفحه جابه‌جا شده باشد. از صفحه اصلی ادامه دهید.
      </p>
      <Link to="/" className="mt-5">
        <Button>بازگشت به خانه</Button>
      </Link>
    </div>
  );
}
