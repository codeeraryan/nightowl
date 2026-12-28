import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import axios from 'axios';
import { Chat, Message } from '../../types/chat';
import type { RootState } from '../store';

const MESSAGES_PAGE_SIZE = 25;

interface PaginatedMessagesResponse {
  messages: Message[];
  hasMore: boolean;
  nextCursor: string | null;
}

interface ChatState {
  chats: Chat[];
  selectedChat: Chat | null;
  messages: Message[];
  hasMoreMessages: boolean;
  nextMessageCursor: string | null;
  loadingOlderMessages: boolean;
  onlineUsers: string[];
  loadingChats: boolean;
  chatsError: string | null;
  loadingMessages: boolean;
  messagesError: string | null;
  sendingMessage: boolean;
  isConnected: boolean;
}

interface SendMessagePayload {
  content?: string;
  ciphertext?: string;
  iv?: string;
  isEncrypted?: boolean;
  mediaUrl?: string;
  mediaType?: 'image' | 'audio' | '';
  chatId: string;
  tempId?: string;
}

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    const msg = (error.response?.data as { message?: string } | undefined)?.message;
    if (msg) return msg;
  }
  return fallback;
};

export const fetchChats = createAsyncThunk<Chat[], void, { state: RootState; rejectValue: string }>(
  'chat/fetchChats',
  async (_, { getState, rejectWithValue }) => {
    try {
      const token = getState().auth.user?.token;
      const { data } = await axios.get<Chat[]>('/api/chat', {
        headers: { Authorization: `Bearer ${token}` },
      });
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Failed to load conversations'));
    }
  }
);

export const accessChat = createAsyncThunk<Chat, string, { state: RootState; rejectValue: string }>(
  'chat/accessChat',
  async (userId, { getState, rejectWithValue }) => {
    try {
      const token = getState().auth.user?.token;
      const { data } = await axios.post<Chat>(
        '/api/chat',
        { userId },
        {
          headers: {
            'Content-type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        }
      );
      return data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, 'Error accessing chat'));
    }
  }
);

export const accessRandomChat = createAsyncThunk<
  Chat,
  void,
  { state: RootState; rejectValue: string }
>('chat/accessRandomChat', async (_, { getState, rejectWithValue }) => {
  try {
    const token = getState().auth.user?.token;
    const { data } = await axios.post<Chat>(
      '/api/chat/random',
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data;
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, 'Sorry, no user is online right now'));
  }
});

export const fetchMessages = createAsyncThunk<
  PaginatedMessagesResponse,
  string,
  { state: RootState; rejectValue: string }
>('chat/fetchMessages', async (chatId, { getState, rejectWithValue }) => {
  try {
    const token = getState().auth.user?.token;
    const { data } = await axios.get<PaginatedMessagesResponse | Message[]>(
      `/api/message/${chatId}?limit=${MESSAGES_PAGE_SIZE}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (Array.isArray(data)) {
      return { messages: data, hasMore: false, nextCursor: null };
    }

    return {
      messages: Array.isArray(data?.messages) ? data.messages : [],
      hasMore: Boolean(data?.hasMore),
      nextCursor: data?.nextCursor || null,
    };
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, 'Could not load messages'));
  }
});

export const fetchOlderMessages = createAsyncThunk<
  PaginatedMessagesResponse,
  { chatId: string; before: string },
  { state: RootState; rejectValue: string }
>('chat/fetchOlderMessages', async ({ chatId, before }, { getState, rejectWithValue }) => {
  try {
    const token = getState().auth.user?.token;
    const { data } = await axios.get<PaginatedMessagesResponse>(
      `/api/message/${chatId}?limit=${MESSAGES_PAGE_SIZE}&before=${encodeURIComponent(before)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    return {
      messages: Array.isArray(data?.messages) ? data.messages : [],
      hasMore: Boolean(data?.hasMore),
      nextCursor: data?.nextCursor || null,
    };
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, 'Could not load older messages'));
  }
});

export const sendMessage = createAsyncThunk<
  Message,
  SendMessagePayload,
  { state: RootState; rejectValue: string }
>('chat/sendMessage', async ({ content, ciphertext, iv, isEncrypted, mediaUrl, mediaType, chatId }, { getState, rejectWithValue }) => {
  try {
    const token = getState().auth.user?.token;
    const { data } = await axios.post<Message>(
      '/api/message',
      { content, ciphertext, iv, isEncrypted, mediaUrl, mediaType, chatId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data;
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, 'Failed to send message'));
  }
});

const initialState: ChatState = {
  chats: [],
  selectedChat: null,
  messages: [],
  hasMoreMessages: false,
  nextMessageCursor: null,
  loadingOlderMessages: false,
  onlineUsers: [],
  loadingChats: false,
  chatsError: null,
  loadingMessages: false,
  messagesError: null,
  sendingMessage: false,
  isConnected: false,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setSelectedChat: (state, action: PayloadAction<Chat | null>) => {
      state.selectedChat = action.payload;
      state.messagesError = null;
      state.hasMoreMessages = false;
      state.nextMessageCursor = null;
      state.loadingOlderMessages = false;
      if (!action.payload) {
        state.messages = [];
      }
    },
    setChats: (state, action: PayloadAction<Chat[]>) => {
      state.chats = action.payload;
    },
    addChat: (state, action: PayloadAction<Chat>) => {
      const exists = state.chats.some((c) => c._id === action.payload._id);
      if (!exists) {
        state.chats.unshift(action.payload);
      }
    },
    updateChat: (state, action: PayloadAction<Chat>) => {
      const updated = action.payload;
      state.chats = state.chats.map((c) => (c._id === updated._id ? updated : c));
      if (state.selectedChat?._id === updated._id) {
        state.selectedChat = updated;
      }
    },
    removeChat: (state, action: PayloadAction<string>) => {
      const chatId = action.payload;
      state.chats = state.chats.filter((c) => c._id !== chatId);
      if (state.selectedChat?._id === chatId) {
        state.selectedChat = null;
        state.messages = [];
        state.hasMoreMessages = false;
        state.nextMessageCursor = null;
      }
    },
    addOptimisticMessage: (state, action: PayloadAction<Message>) => {
      const msg = action.payload;
      state.messages.push(msg);
      if (msg.chat?._id) {
        const exists = state.chats.some((c) => c._id === msg.chat._id);
        const updatedChat = { ...msg.chat, latestMessage: msg };
        if (exists) {
          state.chats = [
            updatedChat,
            ...state.chats.filter((c) => c._id !== msg.chat._id),
          ];
        } else {
          state.chats.unshift(updatedChat);
        }
      }
    },
    removeOptimisticMessage: (state, action: PayloadAction<string>) => {
      state.messages = state.messages.filter((m) => m._id !== action.payload);
    },
    receiveRealtimeMessage: (state, action: PayloadAction<Message>) => {
      const msg = action.payload;
      if (!msg) return;

      if (state.selectedChat?._id && msg.chat?._id === state.selectedChat._id) {
        const duplicate = msg._id && state.messages.some((m) => m._id === msg._id);
        if (!duplicate) {
          state.messages.push(msg);
        }
      }

      if (msg.chat?._id) {
        const exists = state.chats.some((c) => c._id === msg.chat._id);
        const updatedChat = { ...msg.chat, latestMessage: msg };
        if (exists) {
          state.chats = [
            updatedChat,
            ...state.chats.filter((c) => c._id !== msg.chat._id),
          ];
        } else {
          state.chats.unshift(updatedChat);
        }
      }
    },
    setSocketConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    setOnlineUsers: (state, action: PayloadAction<string[]>) => {
      state.onlineUsers = action.payload;
    },
    resetChatState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChats.pending, (state) => {
        state.loadingChats = true;
        state.chatsError = null;
      })
      .addCase(fetchChats.fulfilled, (state, action) => {
        state.loadingChats = false;
        state.chats = action.payload;
      })
      .addCase(fetchChats.rejected, (state, action) => {
        state.loadingChats = false;
        state.chatsError = action.payload || 'Failed to load conversations';
      })
      .addCase(accessChat.fulfilled, (state, action) => {
        const chat = action.payload;
        if (chat._id && !state.chats.some((c) => c._id === chat._id)) {
          state.chats.unshift(chat);
        }
        state.selectedChat = chat;
      })
      .addCase(accessRandomChat.fulfilled, (state, action) => {
        const chat = action.payload;
        if (chat._id && !state.chats.some((c) => c._id === chat._id)) {
          state.chats.unshift(chat);
        }
        state.selectedChat = chat;
      })
      .addCase(fetchMessages.pending, (state) => {
        state.loadingMessages = true;
        state.messagesError = null;
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        state.loadingMessages = false;
        state.messages = action.payload.messages;
        state.hasMoreMessages = action.payload.hasMore;
        state.nextMessageCursor = action.payload.nextCursor;
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        state.loadingMessages = false;
        state.messagesError = action.payload || 'Could not load messages';
      })
      .addCase(fetchOlderMessages.pending, (state) => {
        state.loadingOlderMessages = true;
      })
      .addCase(fetchOlderMessages.fulfilled, (state, action) => {
        state.loadingOlderMessages = false;
        const existingIds = new Set(state.messages.map((m) => m._id));
        const uniqueOlder = action.payload.messages.filter((m) => !existingIds.has(m._id));
        state.messages = [...uniqueOlder, ...state.messages];
        state.hasMoreMessages = action.payload.hasMore;
        state.nextMessageCursor = action.payload.nextCursor;
      })
      .addCase(fetchOlderMessages.rejected, (state) => {
        state.loadingOlderMessages = false;
      })
      .addCase(sendMessage.pending, (state) => {
        state.sendingMessage = true;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.sendingMessage = false;
        const msg = action.payload;
        const tempId = action.meta.arg?.tempId;
        const tempIdx = tempId ? state.messages.findIndex((m) => m._id === tempId) : -1;

        if (tempIdx !== -1) {
          state.messages[tempIdx] = msg;
        } else if (!state.messages.some((m) => m._id === msg._id)) {
          state.messages.push(msg);
        }

        if (msg.chat?._id) {
          state.chats = state.chats.map((c) =>
            c._id === msg.chat._id ? { ...c, latestMessage: msg } : c
          );
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.sendingMessage = false;
        const tempId = action.meta.arg?.tempId;
        if (tempId) {
          state.messages = state.messages.map((m) =>
            m._id === tempId ? { ...m, status: 'failed' } : m
          );
        }
      });
  },
});

export const {
  setSelectedChat,
  setChats,
  addChat,
  updateChat,
  removeChat,
  addOptimisticMessage,
  removeOptimisticMessage,
  receiveRealtimeMessage,
  setSocketConnected,
  setOnlineUsers,
  resetChatState,
} = chatSlice.actions;

export default chatSlice.reducer;
