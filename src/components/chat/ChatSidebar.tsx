import React, { useCallback, useMemo, useState } from 'react';
import { AlertCircle, MessageSquare, Plus, RefreshCw, Search, Shuffle, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { accessRandomChat, fetchChats, setSelectedChat } from '../../store/slices/chatSlice';
import { getName } from '../../config/chatLogics';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { Chat } from '../../types/chat';
import { ChatListItem } from './ChatListItem';

interface ChatSidebarProps {
  onOpenNewGroup: () => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({ onOpenNewGroup }) => {
  const dispatch = useAppDispatch();
  const isOnline = useOnlineStatus();
  const user = useAppSelector((state) => state.auth.user);
  const { chats, selectedChat, isConnected, onlineUsers, loadingChats, chatsError } =
    useAppSelector((state) => state.chat);
  const [chatFilter, setChatFilter] = useState('');
  const [matchingRandom, setMatchingRandom] = useState(false);

  const otherOnlineCount = onlineUsers.filter((id) => id !== user?.Data?._id).length;

  const handleSelectChat = useCallback(
    (chat: Chat) => {
      dispatch(setSelectedChat(chat));
    },
    [dispatch]
  );

  const handleRandomChat = async () => {
    if (matchingRandom) return;
    setMatchingRandom(true);
    const result = await dispatch(accessRandomChat());
    setMatchingRandom(false);

    if (accessRandomChat.fulfilled.match(result)) {
      toast.success('Connected with an online user!');
    } else {
      toast.info(result.payload || 'Sorry, no user is online right now');
    }
  };

  const filteredChats = useMemo(() => {
    const query = chatFilter.trim().toLowerCase();
    if (!query) return chats;
    return chats.filter((chat) => {
      const title = chat.isGroupChat ? chat.chatName : getName(chat.users, user);
      return title.toLowerCase().includes(query);
    });
  }, [chats, chatFilter, user]);

  return (
    <aside
      className={`${
        selectedChat ? 'hidden' : 'flex'
      } md:flex flex-col w-full md:w-[320px] lg:w-[350px] flex-shrink-0 rounded-2xl border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md overflow-hidden min-h-0`}
    >
      {/* Header */}
      <div className="p-3.5 sm:p-4 border-b border-zinc-200 dark:border-white/10 space-y-3 flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
              Messages
            </h2>
            <span className="rounded-full bg-teal-500/15 border border-teal-500/30 px-2 py-0.5 text-[11px] font-semibold text-teal-600 dark:text-teal-300">
              {chats.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleRandomChat}
              disabled={matchingRandom}
              title="Connect 1-on-1 with an online user"
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800/80 hover:border-teal-400/50 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 disabled:opacity-60 transition-colors"
            >
              <Shuffle size={14} className={matchingRandom ? 'animate-spin text-teal-400' : 'text-teal-500 dark:text-teal-400'} />
              <span className="hidden sm:inline">Random</span>
            </button>

            <button
              onClick={onOpenNewGroup}
              className="inline-flex items-center gap-1 rounded-xl border border-teal-500/30 bg-teal-500/15 hover:bg-teal-500/25 px-2.5 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 transition-colors"
            >
              <Plus size={15} />
              <span>Group</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            value={chatFilter}
            onChange={(e) => setChatFilter(e.target.value)}
            placeholder="Filter conversations..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-950/70 border border-zinc-200 dark:border-white/10 focus:border-teal-400/60 focus:outline-none text-xs sm:text-sm text-zinc-900 dark:text-zinc-200 placeholder-zinc-400 dark:placeholder-zinc-500"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1.5">
        {loadingChats ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 p-3 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/40 animate-pulse"
            >
              <div className="h-11 w-11 rounded-full bg-zinc-300 dark:bg-zinc-700 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-28 rounded bg-zinc-300 dark:bg-zinc-700" />
                <div className="h-2.5 w-44 rounded bg-zinc-200 dark:bg-zinc-700/60" />
              </div>
            </div>
          ))
        ) : chatsError ? (
          <div className="flex flex-col items-center justify-center text-center py-12 px-4 gap-2.5">
            <div className="h-11 w-11 rounded-full bg-red-500/10 flex items-center justify-center text-red-400">
              <AlertCircle size={20} />
            </div>
            <p className="text-xs sm:text-sm text-red-400">{chatsError}</p>
            <button
              onClick={() => dispatch(fetchChats())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
            >
              <RefreshCw size={13} />
              Retry
            </button>
          </div>
        ) : filteredChats.length > 0 ? (
          filteredChats.map((chat) => (
            <ChatListItem
              key={chat._id}
              chat={chat}
              isSelected={selectedChat?._id === chat._id}
              currentUser={user}
              onSelect={handleSelectChat}
            />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center text-center py-14 px-4">
            <div className="h-11 w-11 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400 mb-3">
              <MessageSquare size={20} />
            </div>
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No conversations found
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Use Search in the top bar to find a user and start chatting.
            </p>
          </div>
        )}
      </div>

      {/* Socket status */}
      <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-white/10 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 flex-shrink-0">
        {!isOnline ? (
          <span className="inline-flex items-center gap-1.5 text-amber-500 dark:text-amber-400 font-medium">
            <WifiOff size={12} />
            You are offline
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
              }`}
            />
            {isConnected ? 'Real-time connected' : 'Connecting...'}
          </span>
        )}
        <span>{isOnline ? `${otherOnlineCount} online` : 'Paused'}</span>
      </div>
    </aside>
  );
};
