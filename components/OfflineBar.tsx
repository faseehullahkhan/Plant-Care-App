import React from 'react';

interface OfflineBarProps {
  offline: boolean;      // no internet, or Peave's server can't be reached
  pendingCount: number;  // plants with changes waiting to be saved online
}

/** A quiet note at the top while Peave shows saved plants or still has changes to send. */
export const OfflineBar: React.FC<OfflineBarProps> = ({ offline, pendingCount }) => {
  if (!offline && pendingCount === 0) return null;
  const waiting = `Changes to ${pendingCount} ${pendingCount === 1 ? 'plant' : 'plants'} will be saved online when you're connected.`;
  return (
    <div role="status" className="mb-6 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-sm">
      {offline && <span className="font-semibold">You're offline. Showing your saved plants. </span>}
      {pendingCount > 0 ? waiting : 'You can still mark plants as watered and edit notes.'}
    </div>
  );
};
