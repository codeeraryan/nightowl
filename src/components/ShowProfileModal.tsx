import React from 'react';
import { Mail, Phone, X } from 'lucide-react';
import { User } from '../types/chat';

interface ShowProfileModalProps {
  profileData: User | null;
  setModalActive: (open: boolean) => void;
}

export const ShowProfileModal: React.FC<ShowProfileModalProps> = ({
  profileData,
  setModalActive,
}) => {
  if (!profileData) return null;

  return (
    <div
      onClick={() => setModalActive(false)}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-center z-50 p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-900 border border-white/10 text-center relative p-6 rounded-2xl w-full max-w-sm flex flex-col items-center gap-4 shadow-2xl"
      >
        <button
          onClick={() => setModalActive(false)}
          aria-label="Close profile"
          className="absolute top-3 right-3 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
        >
          <X size={18} />
        </button>

        <img
          className="h-28 w-28 sm:h-32 sm:w-32 rounded-full object-cover border-2 border-teal-400/50 shadow-lg shadow-teal-500/10"
          src={profileData.pic || '/symbol.png'}
          alt={profileData.name}
        />

        <div className="space-y-1">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white break-words">
            {profileData.name}
          </h2>
          {profileData.email && (
            <p className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm text-zinc-400 break-all">
              <Mail size={14} className="text-teal-400 flex-shrink-0" />
              {profileData.email}
            </p>
          )}
          {profileData.phoneNumber && (
            <p className="flex items-center justify-center gap-1.5 text-xs sm:text-sm text-zinc-400">
              <Phone size={14} className="text-teal-400 flex-shrink-0" />
              {profileData.phoneNumber}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
