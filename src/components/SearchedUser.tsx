import React from 'react';
import { User } from '../types/chat';

interface SearchedUserProps {
  handleFunction: () => void;
  user: User;
}

const SearchedUser: React.FC<SearchedUserProps> = ({ handleFunction, user }) => {
  return (
    <button
      type="button"
      onClick={handleFunction}
      className="my-1 bg-zinc-950/70 hover:bg-zinc-800 border border-white/5 hover:border-teal-400/30 flex items-center gap-3 p-2.5 sm:p-3 rounded-xl w-full text-left transition-all"
    >
      <img
        className="h-10 w-10 rounded-full object-cover border border-teal-400/40 flex-shrink-0"
        src={user.pic || '/symbol.png'}
        alt={user.name || 'User'}
      />
      <div className="flex-1 min-w-0">
        <h3 className="text-sm sm:text-base text-white font-semibold truncate">
          {user.name}
        </h3>
        <p className="text-xs text-zinc-400 truncate">{user.email}</p>
      </div>
    </button>
  );
};

export default SearchedUser;
