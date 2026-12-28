import React, { useEffect, useState } from 'react';
import { Users, X } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { removeChat, updateChat } from '../store/slices/chatSlice';
import { useDebounce } from '../hooks/useDebounce';
import { Chat, User } from '../types/chat';
import SearchedUser from './SearchedUser';

interface ShowGroupProfileModalProps {
  setModalActive: (open: boolean) => void;
}

export const ShowGroupProfileModal: React.FC<ShowGroupProfileModalProps> = ({
  setModalActive,
}) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const selectedChat = useAppSelector((state) => state.chat.selectedChat);

  const [groupName, setGroupName] = useState('');
  const [renameLoading, setRenameLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [searchResult, setSearchResult] = useState<User[]>([]);
  const debouncedSearch = useDebounce(search, 350);

  const currentUserId = user?.Data?._id;

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (!trimmed || !user?.token) {
      setSearchResult([]);
      return;
    }

    const controller = new AbortController();
    const fetchUsers = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get<{ Data?: User[] }>(
          `/api/user/search?search=${encodeURIComponent(trimmed)}`,
          {
            headers: { Authorization: `Bearer ${user.token}` },
            signal: controller.signal,
          }
        );
        const results = Array.isArray(data?.Data) ? data.Data : [];
        setSearchResult(results.filter((item) => item && item._id && item.name));
      } catch (error) {
        if (!axios.isCancel(error)) {
          toast.error('Error searching users');
          setSearchResult([]);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
    return () => controller.abort();
  }, [debouncedSearch, user?.token]);

  if (!selectedChat || !user) return null;

  const handleRemoveMembers = async (userToRemove: User) => {
    if (
      selectedChat.groupAdmin?._id !== currentUserId &&
      userToRemove._id !== currentUserId
    ) {
      toast.error('Only admins can remove members');
      return;
    }

    try {
      setLoading(true);
      const { data } = await axios.put<Chat>(
        '/api/chat/groupremove',
        {
          chatId: selectedChat._id,
          userId: userToRemove._id,
        },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );

      if (userToRemove._id === currentUserId) {
        dispatch(removeChat(selectedChat._id));
        setModalActive(false);
        toast.success('Left group');
      } else {
        dispatch(updateChat(data));
        toast.success(`Removed ${userToRemove.name}`);
      }
    } catch {
      toast.error('Error removing member');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateGroupName = async () => {
    if (!groupName.trim()) {
      toast.error('Please enter a new group name');
      return;
    }
    try {
      setRenameLoading(true);
      const { data } = await axios.put<Chat>(
        '/api/chat/rename',
        {
          chatId: selectedChat._id,
          chatName: groupName.trim(),
        },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      dispatch(updateChat(data));
      setGroupName('');
      toast.success('Group renamed');
    } catch {
      toast.error('Error updating group name');
    } finally {
      setRenameLoading(false);
    }
  };

  const handleAddUser = async (userToAdd: User) => {
    if (selectedChat.users.some((u) => u._id === userToAdd._id)) {
      toast.info('User is already in the group');
      return;
    }

    if (selectedChat.groupAdmin?._id !== currentUserId) {
      toast.error('Only admins can add members');
      return;
    }

    try {
      setLoading(true);
      const { data } = await axios.put<Chat>(
        '/api/chat/groupadd',
        {
          chatId: selectedChat._id,
          userId: userToAdd._id,
        },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );

      dispatch(updateChat(data));
      toast.success(`Added ${userToAdd.name}`);
    } catch {
      toast.error('Error adding user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={() => setModalActive(false)}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-center z-50 p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-900 border border-white/10 relative p-5 sm:p-6 rounded-2xl max-h-[90vh] w-full max-w-md flex flex-col gap-4 shadow-2xl overflow-y-auto custom-scrollbar"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 flex-shrink-0">
              <Users size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-white truncate">
                {selectedChat.chatName}
              </h2>
              <p className="text-xs text-zinc-400">
                {selectedChat.users.length} members
              </p>
            </div>
          </div>
          <button
            onClick={() => setModalActive(false)}
            aria-label="Close group settings"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Members */}
        <div>
          <p className="text-xs font-medium text-zinc-400 mb-2">Members</p>
          <div className="flex flex-wrap gap-2">
            {selectedChat.users.map((member) => {
              const isSelf = member._id === currentUserId;
              return (
                <span
                  key={member._id}
                  className="inline-flex items-center gap-1.5 bg-teal-500/15 border border-teal-500/30 text-teal-200 px-2.5 py-1 rounded-full text-xs font-medium"
                >
                  {isSelf ? 'You' : member.name}
                  {!isSelf && (
                    <button
                      onClick={() => handleRemoveMembers(member)}
                      aria-label={`Remove ${member.name}`}
                      className="hover:text-red-300 transition-colors"
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        {/* Rename */}
        <div className="flex gap-2">
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-xl text-white bg-zinc-950/70 border border-white/10 focus:border-teal-400 focus:outline-none text-sm placeholder-zinc-500"
            placeholder="Rename group..."
          />
          <button
            onClick={handleUpdateGroupName}
            disabled={renameLoading}
            className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-zinc-950 font-semibold text-sm transition-colors"
          >
            {renameLoading ? '...' : 'Update'}
          </button>
        </div>

        {/* Add user */}
        <div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl text-white bg-zinc-950/70 border border-white/10 focus:border-teal-400 focus:outline-none text-sm placeholder-zinc-500"
            placeholder="Add user to group..."
          />
          {loading ? (
            <div className="text-xs text-zinc-400 py-3 text-center">Searching...</div>
          ) : (
            searchResult.length > 0 && (
              <div className="flex flex-col max-h-44 overflow-y-auto custom-scrollbar mt-2 pr-1">
                {searchResult.map((u) => (
                  <SearchedUser
                    key={u._id}
                    handleFunction={() => handleAddUser(u)}
                    user={u}
                  />
                ))}
              </div>
            )
          )}
        </div>

        <button
          onClick={() => handleRemoveMembers(user.Data)}
          className="w-full py-2.5 bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 font-semibold rounded-xl text-sm transition-colors"
        >
          Leave Group
        </button>
      </div>
    </div>
  );
};
