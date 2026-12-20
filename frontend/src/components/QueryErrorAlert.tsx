import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface QueryErrorAlertProps {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  className?: string;
}

const resolveErrorMessage = (error: unknown): string => {
  if (!error) return 'Permintaan gagal diproses oleh server.';
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const errObj = error as { response?: { data?: { message?: string | string[] } }; message?: string | string[] };
    const msg = errObj.response?.data?.message ?? errObj.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return 'Terjadi kendala saat mengambil data dari server.';
};

export const QueryErrorAlert: React.FC<QueryErrorAlertProps> = ({
  title = 'Gagal memuat data',
  error,
  onRetry,
  className = '',
}) => {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertCircle aria-hidden="true" className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-xs font-bold text-rose-900">{title}</p>
          <p className="text-xs text-rose-700 break-words mt-0.5">{resolveErrorMessage(error)}</p>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-100 text-rose-800 text-xs font-semibold shrink-0 cursor-pointer self-start sm:self-center"
        >
          <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Muat Ulang</span>
        </button>
      )}
    </div>
  );
};
