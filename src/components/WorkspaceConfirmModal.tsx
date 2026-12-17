import React, { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { PendingWorkspaceAction } from '../types/desktop';

interface WorkspaceConfirmModalProps {
  action: PendingWorkspaceAction | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  action,
  onCancel,
  onConfirm,
}) => {
  const [executing, setExecuting] = useState(false);

  if (!action) return null;

  const handleConfirm = async () => {
    setExecuting(true);
    try {
      await onConfirm();
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f131f] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`h-5 w-5 shrink-0 ${
                action.destructive ? 'text-red-400' : 'text-amber-400'
              }`}
            />
            <div>
              <div className="text-xs font-mono uppercase text-slate-400">
                {action.service} Confirmation
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                {action.actionLabel}
              </h3>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={executing}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Cancel action"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-200">{action.summary}</p>

        {action.details.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-[#090c14] p-3 font-mono text-[11px] text-slate-300">
            {action.details.map((line, idx) => (
              <div key={idx} className="break-words">
                {line}
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={executing}
            className="rounded-lg border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={executing}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
              action.destructive
                ? 'bg-red-600 hover:bg-red-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>{executing ? 'Executing...' : 'Confirm'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
