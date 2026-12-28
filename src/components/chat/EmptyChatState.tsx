import React from 'react';

export const EmptyChatState: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
      <img
        src="/logo.png"
        alt="NightOwl"
        className="w-36 h-auto opacity-85 mb-4 drop-shadow-[0_0_20px_rgba(45,212,191,0.18)]"
      />
      <h3 className="font-display text-xl font-semibold text-zinc-900 dark:text-white">
        Select a conversation
      </h3>
      <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mt-1.5">
        Choose an existing chat from the sidebar or search for a user to start a new private or group room.
      </p>
    </div>
  );
};
