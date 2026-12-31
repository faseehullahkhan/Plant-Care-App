import React, { useEffect } from 'react';

interface ToastProps {
  icon: React.ReactNode;
  message: string;
  action: React.ReactNode;
  onAction: () => void;
  onClose?: () => void; // without it, the note stays until the action is tapped
}

/** A short note with one action, e.g. "Moni watered. Undo". Give it a new key for each new message. */
export const Toast: React.FC<ToastProps> = ({ icon, message, action, onAction, onClose }) => {
  useEffect(() => {
    if (!onClose) return;
    const timer = setTimeout(onClose, 7000);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div role="status" className="toast-in fixed z-40 left-1/2 bottom-24 sm:bottom-6 w-max max-w-[92vw] flex items-center gap-3 pl-4 pr-1.5 py-1.5 rounded-full bg-gray-900 text-white text-sm shadow-2xl dark:ring-1 dark:ring-slate-600">
      <span className="shrink-0 text-sky-300">{icon}</span>
      <span className="truncate">{message}</span>
      <button onClick={onAction} className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full font-bold text-lime-300 hover:bg-white/10">{action}</button>
    </div>
  );
};
