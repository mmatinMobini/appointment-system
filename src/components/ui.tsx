import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Brush,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Eye,
  Flower2,
  Hand,
  Heart,
  Info,
  Loader2,
  Scissors,
  Search,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import type { AppointmentStatus } from '@/types';
import { STATUS_META } from '@/constants';
import { useAppStore } from '@/store/useAppStore';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const buttonVariants: Record<Variant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-300',
  secondary:
    'bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-200 disabled:text-brand-300',
  outline:
    'border border-line bg-surface text-ink hover:bg-stone-50 active:bg-stone-100 disabled:text-stone-300',
  ghost: 'text-muted hover:bg-stone-100 hover:text-ink disabled:text-stone-300',
  danger:
    'bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-800 disabled:bg-rose-300',
};

const buttonSizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-xs gap-1.5',
  md: 'h-11 px-4 text-sm gap-2',
  lg: 'h-12 px-5 text-base gap-2',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-xl font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-600/20 disabled:cursor-not-allowed',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: Variant;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, className, variant = 'ghost', children, ...props }, ref) => (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-600/20 disabled:cursor-not-allowed disabled:opacity-40',
        buttonVariants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  ),
);
IconButton.displayName = 'IconButton';

const controlClass =
  'w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-stone-400 transition-colors focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-600/15 disabled:bg-stone-50 disabled:text-stone-400';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(controlClass, 'h-11', className)} {...props} />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(controlClass, 'min-h-24 py-2.5', className)} {...props} />
  ),
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(controlClass, 'h-11 appearance-none', className)} {...props}>
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

interface FieldProps {
  label: string;
  error?: string;
  help?: string;
  required?: boolean;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}

export function Field({ label, error, help, required, children, htmlFor, className }: FieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink">
        {label}
        {required ? <span className="text-rose-500"> *</span> : null}
      </label>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs text-rose-600">
          <AlertCircle className="size-3.5" aria-hidden />
          {error}
        </p>
      ) : help ? (
        <p className="text-xs text-muted">{help}</p>
      ) : null}
    </div>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(31,27,24,0.03)]', className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  className,
  tone = 'neutral',
}: {
  children: ReactNode;
  className?: string;
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const tones = {
    neutral: 'bg-stone-100 text-stone-700 border-stone-200',
    brand: 'bg-brand-50 text-brand-800 border-brand-100',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
    info: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        meta.className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', meta.dot)} aria-hidden />
      {meta.label}
    </span>
  );
}

const avatarSizes = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
  xl: 'size-20 text-2xl',
};

export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: keyof typeof avatarSizes;
  className?: string;
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800',
        avatarSizes[size],
        className,
      )}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  icon: Icon = Info,
  action,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-stone-50/60 px-6 py-12 text-center">
      <span className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-surface text-muted shadow-sm">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-xs leading-6 text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="mb-1 text-xs font-medium text-brand-700">{eyebrow}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'brand',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: 'brand' | 'amber' | 'cyan' | 'emerald' | 'rose';
}) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    cyan: 'bg-cyan-50 text-cyan-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p>
          {hint ? <p className="mt-1 truncate text-[11px] text-muted">{hint}</p> : null}
        </div>
        <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
    </Card>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'جستجو…',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="pr-9"
        aria-label={placeholder}
      />
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-1 pt-4 text-xs text-muted sm:flex-row">
      <p>
        نمایش {Math.min((page - 1) * pageSize + 1, total).toLocaleString('fa-IR')} تا{' '}
        {Math.min(page * pageSize, total).toLocaleString('fa-IR')} از {total.toLocaleString('fa-IR')} مورد
      </p>
      <div className="flex items-center gap-1">
        <IconButton
          label="صفحه قبل"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="size-9"
        >
          <ChevronRight className="size-4" />
        </IconButton>
        {Array.from({ length: pages }, (_, index) => index + 1)
          .filter((item) => item === 1 || item === pages || Math.abs(item - page) <= 1)
          .map((item, index, array) => (
            <span key={item} className="flex items-center gap-1">
              {index > 0 && item - array[index - 1] > 1 ? <span className="px-1">…</span> : null}
              <button
                type="button"
                onClick={() => onPageChange(item)}
                className={cn(
                  'size-9 rounded-lg text-xs font-medium transition-colors',
                  item === page ? 'bg-brand-600 text-white' : 'text-muted hover:bg-stone-100',
                )}
                aria-current={item === page ? 'page' : undefined}
              >
                {item.toLocaleString('fa-IR')}
              </button>
            </span>
          ))}
        <IconButton
          label="صفحه بعد"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className="size-9"
        >
          <ChevronLeft className="size-4" />
        </IconButton>
      </div>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex rounded-xl border border-line bg-stone-50 p-1', className)} role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
            value === option.value
              ? 'bg-surface text-ink shadow-sm'
              : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-1 overflow-x-auto pb-1" aria-label="مراحل رزرو">
      {steps.map((step, index) => {
        const number = index + 1;
        const state = number < current ? 'done' : number === current ? 'active' : 'upcoming';
        return (
          <li key={step} className="flex min-w-0 flex-1 items-center gap-1">
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                state === 'done' && 'bg-brand-600 text-white',
                state === 'active' && 'bg-brand-600 text-white ring-4 ring-brand-100',
                state === 'upcoming' && 'bg-stone-100 text-stone-500',
              )}
            >
              {state === 'done' ? <CheckCircle2 className="size-3.5" /> : number.toLocaleString('fa-IR')}
            </span>
            <span
              className={cn(
                'hidden truncate text-[11px] sm:block',
                state === 'active' ? 'font-semibold text-ink' : 'text-muted',
              )}
            >
              {step}
            </span>
            {index < steps.length - 1 ? <span className="mx-1 h-px flex-1 bg-line" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

const modalSizes = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof modalSizes;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      window.clearTimeout(timer);
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 shadow-2xl sm:rounded-2xl sm:p-6',
          modalSizes[size],
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-ink">
              {title}
            </h2>
            {description ? <p className="mt-1 text-xs leading-6 text-muted">{description}</p> : null}
          </div>
          <IconButton label="بستن" onClick={onClose} className="-me-2 -mt-2 size-9">
            <X className="size-4" />
          </IconButton>
        </div>
        <div>{children}</div>
        {footer ? <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  tone = 'danger',
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="rounded-xl bg-stone-50 p-3 text-xs leading-6 text-muted">
        این عملیات قابل بازگشت نیست. در صورت نیاز، قبل از ادامه از داده‌ها خروجی بگیرید.
      </div>
    </Modal>
  );
}

export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const dismiss = useAppStore((state) => state.dismissToast);
  const icons = {
    success: CheckCircle2,
    error: AlertCircle,
    info: Info,
  };
  const styles = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    error: 'border-rose-200 bg-rose-50 text-rose-900',
    info: 'border-cyan-200 bg-cyan-50 text-cyan-900',
  };
  return createPortal(
    <div className="fixed bottom-4 left-4 right-4 z-[70] flex flex-col gap-2 sm:right-auto sm:w-96" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = icons[toast.type];
        return (
          <div
            key={toast.id}
            className={cn(
              'flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs leading-6 shadow-lg',
              styles[toast.type],
            )}
            role="status"
          >
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p className="flex-1">{toast.message}</p>
            <button type="button" onClick={() => dismiss(toast.id)} aria-label="بستن پیام">
              <X className="size-3.5 opacity-60" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

const serviceIconMap: Record<string, LucideIcon> = {
  scissors: Scissors,
  sparkles: Sparkles,
  hand: Hand,
  droplets: Droplets,
  brush: Brush,
  eye: Eye,
  flower: Flower2,
  heart: Heart,
};

const serviceColorMap: Record<string, string> = {
  teal: 'bg-teal-50 text-teal-700',
  rose: 'bg-rose-50 text-rose-700',
  amber: 'bg-amber-50 text-amber-700',
  violet: 'bg-violet-50 text-violet-700',
  sky: 'bg-sky-50 text-sky-700',
  emerald: 'bg-emerald-50 text-emerald-700',
};

export function ServiceIcon({
  icon,
  color = 'teal',
  className,
}: {
  icon: string;
  color?: string;
  className?: string;
}) {
  const Icon = serviceIconMap[icon] ?? Sparkles;
  return (
    <span
      className={cn(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-xl',
        serviceColorMap[color] ?? serviceColorMap.teal,
        className,
      )}
      aria-hidden
    >
      <Icon className="size-5" />
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
        <Sparkles className="size-4" aria-hidden />
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block text-base font-extrabold tracking-tight text-ink">نوبت</span>
          <span className="block text-[10px] text-muted">رزرو آنلاین</span>
        </span>
      ) : null}
    </span>
  );
}

