import React, { useEffect, useState } from 'react';
import { AlertCircle, Clock, Lock } from 'lucide-react';
import { formatTime } from '../../utils/dateFormat';
import { decryptMessage, getStoredKeyPair } from '../../utils/crypto';
import { getOptimizedImageUrl } from '../../utils/cloudinary';
import { Message } from '../../types/chat';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  isGroupChat: boolean;
  currentUserId?: string;
  peerPublicKey?: string;
  onRetry?: (message: Message) => void;
}

const MessageBubbleComponent: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  isGroupChat,
  currentUserId,
  peerPublicKey,
  onRetry,
}) => {
  const isSending = message.status === 'sending';
  const isFailed = message.status === 'failed';

  const [decryptedText, setDecryptedText] = useState<string>(message.content || '');

  useEffect(() => {
    if (!message.isEncrypted || !message.ciphertext || !message.iv) {
      setDecryptedText(message.content || '');
      return;
    }

    if (message.content) {
      setDecryptedText(message.content);
      return;
    }

    let cancelled = false;
    const runDecrypt = async () => {
      if (!currentUserId || !peerPublicKey) {
        if (!cancelled) setDecryptedText('🔒 Encrypted message');
        return;
      }

      try {
        const keyPair = await getStoredKeyPair(currentUserId);
        if (!keyPair) {
          if (!cancelled) setDecryptedText('🔒 Missing private key on this device');
          return;
        }
        const plaintext = await decryptMessage(
          message.ciphertext!,
          message.iv!,
          keyPair.privateKey,
          peerPublicKey
        );
        if (!cancelled) setDecryptedText(plaintext);
      } catch {
        if (!cancelled) setDecryptedText('🔒 Unable to decrypt (key changed)');
      }
    };

    runDecrypt();
    return () => {
      cancelled = true;
    };
  }, [
    message.content,
    message.isEncrypted,
    message.ciphertext,
    message.iv,
    currentUserId,
    peerPublicKey,
  ]);

  return (
    <div className={`w-full flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm shadow-sm break-words transition-opacity ${
          isSending ? 'opacity-75' : 'opacity-100'
        } ${
          isFailed
            ? 'bg-red-500/20 border border-red-500/40 text-red-100 rounded-br-sm'
            : isOwn
            ? 'bg-teal-600 text-white rounded-br-sm'
            : 'bg-white dark:bg-zinc-800/90 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
        }`}
      >
        {!isOwn && isGroupChat && (
          <p className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 mb-0.5">
            {message.sender?.name}
          </p>
        )}

        {message.mediaType === 'image' && message.mediaUrl && (
          <a
            href={message.mediaUrl}
            target="_blank"
            rel="noreferrer"
            className="block mb-1.5 overflow-hidden rounded-xl border border-black/10 dark:border-white/10"
          >
            <img
              src={getOptimizedImageUrl(message.mediaUrl, { width: 480, crop: 'limit' })}
              alt="Shared attachment"
              loading="lazy"
              decoding="async"
              className="max-h-64 w-auto max-w-full object-cover hover:opacity-95 transition-opacity"
            />
          </a>
        )}

        {message.mediaType === 'audio' && message.mediaUrl && (
          <div className="mb-1.5">
            <audio
              controls
              src={message.mediaUrl}
              className="max-w-[240px] sm:max-w-[280px] h-9"
            />
          </div>
        )}

        {decryptedText && (
          <p className="leading-relaxed whitespace-pre-wrap">{decryptedText}</p>
        )}

        <div
          className={`flex items-center justify-end gap-1 text-[10px] mt-1 ${
            isFailed
              ? 'text-red-300'
              : isOwn
              ? 'text-teal-100/80'
              : 'text-zinc-400'
          }`}
        >
          {message.isEncrypted && <Lock size={9} className="opacity-80" />}
          {isSending && <Clock size={10} className="animate-pulse" />}
          {message.createdAt && <span>{formatTime(message.createdAt)}</span>}
        </div>
      </div>

      {isFailed && onRetry && (
        <button
          onClick={() => onRetry(message)}
          className="mt-1 inline-flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300"
        >
          <AlertCircle size={11} />
          Failed to send — tap to retry
        </button>
      )}
    </div>
  );
};

export const MessageBubble = React.memo(MessageBubbleComponent);
