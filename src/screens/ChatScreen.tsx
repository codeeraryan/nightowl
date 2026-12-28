import React, { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchChats, fetchMessages } from '../store/slices/chatSlice';
import { getProfileFull } from '../config/chatLogics';
import { useSocket } from '../hooks/useSocket';
import { ensureUserKeyPair } from '../utils/crypto';
import { ChatSidebar } from '../components/chat/ChatSidebar';
import { ChatWindow } from '../components/chat/ChatWindow';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { ShowProfileModal } from '../components/ShowProfileModal';
import { ShowGroupProfileModal } from '../components/ShowGroupProfileModal';

const ChatScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const selectedChat = useAppSelector((state) => state.chat.selectedChat);
  const { emitMessage } = useSocket();

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const token = user?.token;
  const userId = user?.Data?._id;
  const serverPublicKey = user?.Data?.publicKey;

  useEffect(() => {
    if (token) {
      dispatch(fetchChats());
    }
  }, [token, dispatch]);

  useEffect(() => {
    if (userId && token) {
      ensureUserKeyPair(userId, token, serverPublicKey).catch((err) => {
        console.error('E2EE key setup failed:', err);
      });
    }
  }, [userId, token, serverPublicKey]);

  useEffect(() => {
    if (selectedChat?._id) {
      dispatch(fetchMessages(selectedChat._id));
    }
  }, [selectedChat?._id, dispatch]);

  const activeChatProfile =
    selectedChat && !selectedChat.isGroupChat
      ? getProfileFull(selectedChat.users, user)
      : null;

  return (
    <div className="h-full w-full bg-zinc-50 dark:bg-zinc-950 p-2 sm:p-3 md:p-4 flex gap-3 md:gap-4 min-h-0">
      <ChatSidebar onOpenNewGroup={() => setGroupModalOpen(true)} />

      <ChatWindow
        onOpenProfile={() => setProfileModalOpen(true)}
        onEmitMessage={emitMessage}
      />

      {groupModalOpen && <CreateGroupModal setModalActive={setGroupModalOpen} />}

      {profileModalOpen &&
        selectedChat &&
        (selectedChat.isGroupChat ? (
          <ShowGroupProfileModal setModalActive={setProfileModalOpen} />
        ) : (
          <ShowProfileModal
            profileData={activeChatProfile}
            setModalActive={setProfileModalOpen}
          />
        ))}
    </div>
  );
};

export default ChatScreen;
