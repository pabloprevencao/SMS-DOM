import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { PendingConfirmation } from '../types/sst';

interface ConfirmMutationModalProps {
  confirmation: PendingConfirmation | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmMutationModal({
  confirmation,
  busy,
  onCancel,
  onConfirm,
}: ConfirmMutationModalProps) {
  if (!confirmation) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-mutation-title"
    >
      <div className="bg-[#111827] border border-slate-700 rounded-lg max-w-lg w-full shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {confirmation.destructive ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
            )}
            <h2
              id="confirm-mutation-title"
              className="text-base font-semibold text-white truncate"
            >
              {confirmation.title}
            </h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Fechar confirmação"
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">{confirmation.description}</p>

          <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-md space-y-1.5 text-xs">
            <div className="text-slate-400">
              Destino:{' '}
              <span className="font-mono font-medium text-teal-300">
                {confirmation.targetSheet}
              </span>
            </div>
            {confirmation.details.map((line, i) => (
              <div key={i} className="text-slate-300">
                {line}
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer disabled:opacity-60 ${
                confirmation.destructive
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-teal-500 hover:bg-teal-400 text-slate-950'
              }`}
            >
              {busy
                ? 'Gravando...'
                : confirmation.confirmLabel ||
                  (confirmation.destructive ? 'Confirmar Exclusão' : 'Confirmar Alteração')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
