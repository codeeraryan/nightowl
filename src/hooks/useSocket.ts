import { useCallback, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { receiveRealtimeMessage, setOnlineUsers, setSocketConnected } from '../store/slices/chatSlice';
import { Message } from '../types/chat';
import { API_BASE_URL } from '../config/api';

const socket = io(API_BASE_URL);

/**
 * Manages the Socket.IO connection lifecycle, personal user room, chat rooms, and incoming messages.
 * Uses a ref for selectedChatId so listeners are registered once per user instead of on every chat switch.
 */
export const useSocket = () => {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.Data?._id);
  const selectedChatId = useAppSelector((state) => state.chat.selectedChat?._id);
  const selectedChatIdRef = useRef<string | undefined>(selectedChatId);

  useEffect(() => {
    selectedChatIdRef.current = selectedChatId;
  }, [selectedChatId]);

  useEffect(() => {
    const onConnect = () => {
      dispatch(setSocketConnected(true));
      if (userId) {
        socket.emit('setup', userId);
      }
      if (selectedChatIdRef.current) {
        socket.emit('joinChat', selectedChatIdRef.current);
      }
    };
    const onDisconnect = () => dispatch(setSocketConnected(false));
    const onReceiveMessage = (msg: Message) => dispatch(receiveRealtimeMessage(msg));
    const onOnlineUsers = (users: string[]) => dispatch(setOnlineUsers(users));

    dispatch(setSocketConnected(socket.connected));
    if (socket.connected && userId) {
      socket.emit('setup', userId);
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('receiveMessage', onReceiveMessage);
    socket.on('onlineUsers', onOnlineUsers);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('receiveMessage', onReceiveMessage);
      socket.off('onlineUsers', onOnlineUsers);
    };
  }, [dispatch, userId]);

  useEffect(() => {
    if (!selectedChatId) return;
    socket.emit('joinChat', selectedChatId);

    return () => {
      socket.emit('leaveChat', selectedChatId);
    };
  }, [selectedChatId]);

  const emitMessage = useCallback((messageData: Message) => {
    socket.emit('sendMessage', messageData);
  }, []);

  return { emitMessage };
};
