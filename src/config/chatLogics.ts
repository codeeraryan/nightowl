import { AuthUser, User } from '../types/chat';

export const getName = (allUsers: User[] | undefined, currentUser: AuthUser | null): string => {
  if (!allUsers || !Array.isArray(allUsers) || allUsers.length === 0) {
    return '';
  }

  const currentUserId = currentUser?.Data?._id;
  if (!currentUserId) {
    return allUsers[0]?.name || '';
  }

  const otherUser = allUsers.filter((value) => value._id !== currentUserId);
  return otherUser[0]?.name || allUsers[0]?.name || '';
};

export const getProfileFull = (
  allUsers: User[] | undefined,
  currentUser: AuthUser | null
): User | null => {
  if (!allUsers || !Array.isArray(allUsers) || allUsers.length === 0) {
    return null;
  }

  const currentUserId = currentUser?.Data?._id;
  if (!currentUserId) {
    return allUsers[0] || null;
  }

  const otherUser = allUsers.filter((value) => value._id !== currentUserId);
  return otherUser[0] || allUsers[0] || null;
};
