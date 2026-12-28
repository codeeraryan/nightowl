import React, { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronUp,
  Eye,
  FileAudio,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Mic,
  RefreshCw,
  Send,
  Square,
  Users,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { getName, getProfileFull } from '../../config/chatLogics';
import {
  addOptimisticMessage,
  fetchMessages,
  fetchOlderMessages,
  removeOptimisticMessage,
  sendMessage,
  setSelectedChat,
} from '../../store/slices/chatSlice';
import { encryptMessage, getStoredKeyPair } from '../../utils/crypto';
import { getOptimizedImageUrl, uploadChatMedia } from '../../utils/cloudinary';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { Message } from '../../types/chat';
import { MessageBubble } from './MessageBubble';
import { EmptyChatState } from './EmptyChatState';

interface ChatWindowProps {
  onOpenProfile: () => void;
  onEmitMessage: (message: Message) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  onOpenProfile,
  onEmitMessage,
}) => {
  const dispatch = useAppDispatch();
  const isOnline = useOnlineStatus();
  const user = useAppSelector((state) => state.auth.user);
  const {
    selectedChat,
    messages,
    hasMoreMessages,
    nextMessageCursor,
    loadingOlderMessages,
    loadingMessages,
    messagesError,
  } = useAppSelector((state) => state.chat);

  const [messageText, setMessageText] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldScrollToBottomRef = useRef(true);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const userId = user?.Data?._id;
  const lastMessageId = messages[messages.length - 1]?._id;

  useEffect(() => {
    shouldScrollToBottomRef.current = true;
  }, [selectedChat?._id]);

  useEffect(() => {
    if (shouldScrollToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [lastMessageId, selectedChat?._id]);

  const activeChatProfile = useMemo(
    () =>
      selectedChat && !selectedChat.isGroupChat
        ? getProfileFull(selectedChat.users, user)
        : null,
    [selectedChat, user]
  );

  const isE2eeAvailable = Boolean(
    selectedChat && !selectedChat.isGroupChat && activeChatProfile?.publicKey
  );

  const handleLoadOlder = useCallback(async () => {
    if (!selectedChat?._id || !nextMessageCursor || loadingOlderMessages) return;
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;
    const prevScrollTop = container?.scrollTop ?? 0;
    shouldScrollToBottomRef.current = false;

    await dispatch(
      fetchOlderMessages({ chatId: selectedChat._id, before: nextMessageCursor })
    );

    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop = container.scrollHeight - prevScrollHeight + prevScrollTop;
      }
      shouldScrollToBottomRef.current = true;
    });
  }, [dispatch, loadingOlderMessages, nextMessageCursor, selectedChat?._id]);

  const dispatchMessage = useCallback(
    async (
      content: string,
      existingTempId: string | null = null,
      media?: { mediaUrl: string; mediaType: 'image' | 'audio' }
    ) => {
      if (!selectedChat?._id || !user?.Data) return;
      shouldScrollToBottomRef.current = true;

      const tempId =
        existingTempId || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (existingTempId) {
        dispatch(removeOptimisticMessage(existingTempId));
      }

      let ciphertext: string | undefined;
      let iv: string | undefined;
      let isEncrypted = false;

      if (
        content &&
        !selectedChat.isGroupChat &&
        activeChatProfile?.publicKey &&
        userId
      ) {
        try {
          const keyPair = await getStoredKeyPair(userId);
          if (keyPair) {
            const encrypted = await encryptMessage(
              content,
              keyPair.privateKey,
              activeChatProfile.publicKey
            );
            ciphertext = encrypted.ciphertext;
            iv = encrypted.iv;
            isEncrypted = true;
          }
        } catch (err) {
          console.error('Encryption error:', err);
        }
      }

      dispatch(
        addOptimisticMessage({
          _id: tempId,
          content,
          ciphertext,
          iv,
          isEncrypted,
          mediaUrl: media?.mediaUrl,
          mediaType: media?.mediaType || '',
          sender: user.Data,
          chat: selectedChat,
          createdAt: new Date().toISOString(),
          status: 'sending',
        })
      );

      if (!navigator.onLine) {
        toast.error('You are offline. Message saved as failed — tap to retry when online.');
        dispatch(
          sendMessage.rejected(
            new Error('Offline'),
            '',
            {
              ...(isEncrypted ? { ciphertext, iv, isEncrypted: true } : { content }),
              ...(media ? { mediaUrl: media.mediaUrl, mediaType: media.mediaType } : {}),
              chatId: selectedChat._id,
              tempId,
            },
            'You appear to be offline'
          )
        );
        return;
      }

      const payload = {
        ...(isEncrypted ? { ciphertext, iv, isEncrypted: true } : { content }),
        ...(media ? { mediaUrl: media.mediaUrl, mediaType: media.mediaType } : {}),
        chatId: selectedChat._id,
        tempId,
      };

      const result = await dispatch(sendMessage(payload));

      if (sendMessage.fulfilled.match(result)) {
        onEmitMessage(result.payload);
      } else {
        toast.error(result.payload || 'Failed to send message');
      }
    },
    [activeChatProfile?.publicKey, dispatch, onEmitMessage, selectedChat, user, userId]
  );

  const handleRetry = useCallback(
    (failedMsg: Message) => {
      dispatchMessage(
        failedMsg.content,
        failedMsg._id,
        failedMsg.mediaUrl && failedMsg.mediaType
          ? { mediaUrl: failedMsg.mediaUrl, mediaType: failedMsg.mediaType }
          : undefined
      );
    },
    [dispatchMessage]
  );

  const handleSend = () => {
    const trimmed = messageText.trim();
    if (!trimmed || !selectedChat?._id) return;
    setMessageText('');
    dispatchMessage(trimmed);
  };

  const handleMediaFile = async (
    e: ChangeEvent<HTMLInputElement>,
    mediaType: 'image' | 'audio'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedChat?._id) return;

    try {
      setUploadingMedia(true);
      const url = await uploadChatMedia(file, mediaType);
      await dispatchMessage('', null, { mediaUrl: url, mediaType });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Upload failed';
      toast.error(msg);
    } finally {
      setUploadingMedia(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error('Microphone recording is not supported in this browser');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (audioBlob.size === 0) return;

        try {
          setUploadingMedia(true);
          const url = await uploadChatMedia(audioBlob, 'audio');
          await dispatchMessage('', null, { mediaUrl: url, mediaType: 'audio' });
        } catch (error) {
          const msg = error instanceof Error ? error.message : 'Voice upload failed';
          toast.error(msg);
        } finally {
          setUploadingMedia(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      toast.error('Microphone permission denied');
    }
  };

  return (
    <section
      className={`${
        selectedChat ? 'flex' : 'hidden'
      } md:flex flex-1 flex-col rounded-2xl border border-zinc-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md overflow-hidden min-h-0`}
    >
      {selectedChat ? (
        <>
          {/* Header */}
          <div className="px-3 sm:px-5 py-3 border-b border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-900/90 flex items-center justify-between gap-3 flex-shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                onClick={() => dispatch(setSelectedChat(null))}
                aria-label="Back to chats"
                className="md:hidden p-2 -ml-1 rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <ArrowLeft size={18} />
              </button>

              {selectedChat.isGroupChat ? (
                <div className="h-10 w-10 rounded-full bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-600 dark:text-teal-300 flex-shrink-0">
                  <Users size={18} />
                </div>
              ) : (
                <img
                  src={
                    getOptimizedImageUrl(activeChatProfile?.pic, {
                      width: 80,
                      height: 80,
                      crop: 'fill',
                    }) || '/symbol.png'
                  }
                  alt={getName(selectedChat.users, user)}
                  width={40}
                  height={40}
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-10 rounded-full object-cover border border-zinc-200 dark:border-white/15 flex-shrink-0"
                />
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-zinc-900 dark:text-white truncate">
                    {selectedChat.isGroupChat
                      ? selectedChat.chatName
                      : getName(selectedChat.users, user)}
                  </h2>
                  {isE2eeAvailable && (
                    <span
                      title="End-to-End Encrypted (ECDH P-256 + AES-GCM)"
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300 flex-shrink-0"
                    >
                      <Lock size={9} />
                      E2EE
                    </span>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {selectedChat.isGroupChat
                    ? `${selectedChat.users.length} members`
                    : activeChatProfile?.email || 'Private chat'}
                </p>
              </div>
            </div>

            <button
              onClick={onOpenProfile}
              aria-label="View chat details"
              className="p-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-800/70 hover:bg-zinc-200 dark:hover:bg-zinc-800 hover:border-teal-400/40 text-zinc-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-300 transition-all flex-shrink-0"
            >
              <Eye size={18} />
            </button>
          </div>

          {/* Offline Banner */}
          {!isOnline && (
            <div className="px-3.5 py-2 bg-amber-500/15 border-b border-amber-500/30 flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 flex-shrink-0">
              <WifiOff size={14} className="flex-shrink-0" />
              <span>You are offline. New messages will fail until your connection returns.</span>
            </div>
          )}

          {/* Messages */}
          <div
            ref={scrollContainerRef}
            className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-5 space-y-2.5 bg-zinc-50/70 dark:bg-zinc-950/50"
          >
            {loadingMessages ? (
              <div className="space-y-3 py-2">
                {[false, true, false, true].map((own, idx) => (
                  <div
                    key={idx}
                    className={`flex ${own ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`h-11 rounded-2xl animate-pulse ${
                        own
                          ? 'w-44 bg-teal-500/20'
                          : 'w-56 bg-zinc-200 dark:bg-zinc-800/80'
                      }`}
                    />
                  </div>
                ))}
              </div>
            ) : messagesError ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-2.5">
                <div className="h-11 w-11 rounded-full bg-red-500/10 flex items-center justify-center text-red-400">
                  <AlertCircle size={22} />
                </div>
                <p className="text-sm font-medium text-red-400">{messagesError}</p>
                <button
                  onClick={() => dispatch(fetchMessages(selectedChat._id))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                >
                  <RefreshCw size={13} />
                  Retry
                </button>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div className="h-12 w-12 rounded-2xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-500 dark:text-teal-400 mb-3">
                  <MessageSquare size={22} />
                </div>
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  No messages yet
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Send a message, image, or voice note below.
                </p>
              </div>
            ) : (
              <>
                {hasMoreMessages && (
                  <div className="flex justify-center pb-2">
                    <button
                      onClick={handleLoadOlder}
                      disabled={loadingOlderMessages}
                      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900 hover:border-teal-400/50 px-3.5 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 disabled:opacity-60 transition-colors"
                    >
                      {loadingOlderMessages ? (
                        <>
                          <RefreshCw size={12} className="animate-spin" />
                          Loading...
                        </>
                      ) : (
                        <>
                          <ChevronUp size={13} />
                          Load older messages
                        </>
                      )}
                    </button>
                  </div>
                )}
                {messages.map((msg, i) => {
                  const isOwn = msg.sender?._id === userId;
                  const peerKey = isOwn
                    ? activeChatProfile?.publicKey
                    : msg.sender?.publicKey || activeChatProfile?.publicKey;

                  return (
                    <MessageBubble
                      key={msg._id || i}
                      message={msg}
                      isOwn={isOwn}
                      isGroupChat={selectedChat.isGroupChat}
                      currentUserId={userId}
                      peerPublicKey={peerKey}
                      onRetry={handleRetry}
                    />
                  );
                })}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer */}
          <div className="p-2.5 sm:p-3.5 border-t border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-900/90 flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleMediaFile(e, 'image')}
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => handleMediaFile(e, 'audio')}
            />

            <button
              type="button"
              disabled={uploadingMedia}
              onClick={() => imageInputRef.current?.click()}
              title="Share image"
              aria-label="Share image"
              className="min-h-[44px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 hover:border-teal-400/50 text-zinc-600 dark:text-zinc-300 hover:text-teal-500 inline-flex items-center justify-center transition-colors disabled:opacity-50"
            >
              <ImageIcon size={18} />
            </button>

            <button
              type="button"
              disabled={uploadingMedia}
              onClick={() => audioInputRef.current?.click()}
              title="Share audio file"
              aria-label="Share audio file"
              className="hidden sm:inline-flex min-h-[44px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 hover:border-teal-400/50 text-zinc-600 dark:text-zinc-300 hover:text-teal-500 items-center justify-center transition-colors disabled:opacity-50"
            >
              <FileAudio size={18} />
            </button>

            <button
              type="button"
              disabled={uploadingMedia}
              onClick={toggleVoiceRecording}
              title={isRecording ? 'Stop & send voice note' : 'Record voice note'}
              aria-label={isRecording ? 'Stop & send voice note' : 'Record voice note'}
              className={`min-h-[44px] min-w-[40px] rounded-xl border inline-flex items-center justify-center transition-colors disabled:opacity-50 ${
                isRecording
                  ? 'border-red-500/60 bg-red-500/20 text-red-400 animate-pulse'
                  : 'border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-950/70 hover:border-teal-400/50 text-zinc-600 dark:text-zinc-300 hover:text-teal-500'
              }`}
            >
              {isRecording ? <Square size={16} /> : <Mic size={18} />}
            </button>

            <input
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                uploadingMedia
                  ? 'Uploading media...'
                  : isRecording
                  ? 'Recording voice note...'
                  : isE2eeAvailable
                  ? 'Write an encrypted message...'
                  : 'Write a message...'
              }
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500"
            />
            <button
              onClick={handleSend}
              disabled={!messageText.trim() || uploadingMedia}
              aria-label="Send message"
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 disabled:hover:bg-teal-500 text-zinc-950 font-semibold inline-flex items-center justify-center transition-all flex-shrink-0"
            >
              <Send size={18} />
            </button>
          </div>
        </>
      ) : (
        <EmptyChatState />
      )}
    </section>
  );
};
