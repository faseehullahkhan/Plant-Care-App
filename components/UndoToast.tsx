import React, { useEffect } from 'react';
import { UndoIcon, WaterDropIcon } from './Icons';

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onClose: () => void;
}

/** "Moni watered. Undo", shown for a few seconds. Give it a new key for each new message. */
export const UndoToast: React.FC<UndoToastProps> = ({ message, onUndo, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div role="status" className="toast-in fixed z-40 left-1/2 bottom-24 sm:bottom-6 w-max max-w-[92vw] flex items-center gap-3 pl-4 pr-1.5 py-1.5 rounded-full bg-gray-900 text-white text-sm shadow-2xl dark:ring-1 dark:ring-slate-600">
      <WaterDropIcon className="w-5 h-5 shrink-0 text-sky-300" />
      <span className="truncate">{message}</span>
      <button onClick={onUndo} className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full font-bold text-lime-300 hover:bg-white/10">
        <UndoIcon className="w-4 h-4" /> Undo
      </button>
    </div>
  );
};
