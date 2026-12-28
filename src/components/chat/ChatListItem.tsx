import React from 'react';
import { Users } from 'lucide-react';
import { getName, getProfileFull } from '../../config/chatLogics';
import { formatTime } from '../../utils/dateFormat';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { AuthUser, Chat } from '../../types/chat';

interface ChatListItemProps {
  chat: Chat;
  isSelected: boolean;
  currentUser: AuthUser | null;
  onSelect: (chat: Chat) => void;
}

const ChatListItemComponent: React.FC<ChatListItemProps> = ({
  chat,
  isSelected,
  currentUser,
  onSelect,
}) => {
  const userId = currentUser?.Data?._id;
  const title = chat.isGroupChat ? chat.chatName : getName(chat.users, currentUser);
  const otherProfile = !chat.isGroupChat ? getProfileFull(chat.users, currentUser) : null;

  const latestMsg = chat.latestMessage;
  const isMessageObj = latestMsg && typeof latestMsg === 'object';
  const messageContent = isMessageObj
    ? latestMsg.isEncrypted && !latestMsg.content && !latestMsg.mediaUrl
      ? '🔒 Encrypted message'
      : latestMsg.mediaType === 'image' && !latestMsg.content
      ? '📷 Photo'
      : latestMsg.mediaType === 'audio' && !latestMsg.content
      ? '🎤 Audio'
      : String(latestMsg.content || '')
    : typeof latestMsg === 'string'
    ? latestMsg
    : '';
  const senderName = isMessageObj
    ? latestMsg.sender?._id === userId
      ? 'You'
      : latestMsg.sender?.name
    : '';

  return (
    <button
      onClick={() => onSelect(chat)}
      className={`w-full text-left flex items-center gap-3 p-2.5 sm:p-3 rounded-xl border transition-all ${
        isSelected
          ? 'bg-teal-500/10 border-teal-500/40 shadow-sm'
          : 'bg-transparent border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:border-zinc-200 dark:hover:border-white/5'
      }`}
    >
      <div className="relative flex-shrink-0">
        {chat.isGroupChat ? (
          <div className="h-11 w-11 rounded-full bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-300">
            <Users size={18} />
          </div>
        ) : (
          <img
            src={getOptimizedImageUrl(otherProfile?.pic, { width: 96, height: 96, crop: 'fill' }) || '/symbol.png'}
            alt={title}
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-11 w-11 rounded-full object-cover border border-zinc-200 dark:border-white/15"
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <h3
            className={`text-sm font-semibold truncate ${
              isSelected
                ? 'text-teal-600 dark:text-teal-300'
                : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {title}
          </h3>
          {isMessageObj && latestMsg.createdAt && (
            <span className="text-[10px] text-zinc-400 dark:text-zinc-500 flex-shrink-0">
              {formatTime(latestMsg.createdAt)}
            </span>
          )}
        </div>
        {messageContent ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
            {senderName && (
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {senderName}:{' '}
              </span>
            )}
            {messageContent}
          </p>
        ) : (
          <p className="text-xs text-zinc-400 dark:text-zinc-500 italic">
            No messages yet
          </p>
        )}
      </div>
    </button>
  );
};

export const ChatListItem = React.memo(ChatListItemComponent);
