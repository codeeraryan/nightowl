export type ThemeMode = 'dark' | 'light';

export interface User {
  _id: string;
  name: string;
  email: string;
  pic?: string;
  phoneNumber?: string;
  publicKey?: string;
}

export interface AuthUser {
  token: string;
  Data: User;
}

export interface Message {
  _id: string;
  sender: User;
  content: string;
  ciphertext?: string;
  iv?: string;
  isEncrypted?: boolean;
  mediaUrl?: string;
  mediaType?: 'image' | 'audio' | '';
  chat: Chat;
  createdAt?: string;
  status?: 'sending' | 'failed' | 'sent';
}

export interface Chat {
  _id: string;
  chatName: string;
  isGroupChat: boolean;
  users: User[];
  groupAdmin?: User;
  latestMessage?: Message | string;
}
