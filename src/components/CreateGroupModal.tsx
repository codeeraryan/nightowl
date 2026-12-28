import React, { FormEvent, useEffect, useState } from 'react';
import { Users, X } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { addChat, setSelectedChat } from '../store/slices/chatSlice';
import { useDebounce } from '../hooks/useDebounce';
import { Chat, User } from '../types/chat';
import SearchedUser from './SearchedUser';

interface CreateGroupModalProps {
  setModalActive: (open: boolean) => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({ setModalActive }) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [search, setSearch] = useState('');
  const [groupName, setGroupName] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [resultData, setResultData] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User[]>([]);
  const debouncedSearch = useDebounce(search, 350);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (!trimmed || !user?.token) {
      setResultData([]);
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
        setResultData(Array.isArray(data?.Data) ? data.Data : []);
      } catch (error) {
        if (!axios.isCancel(error)) {
          toast.error('Failed to load search results');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
    return () => controller.abort();
  }, [debouncedSearch, user?.token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || selectedUser.length < 2) {
      toast.error('Enter a group name and select at least 2 members');
      return;
    }
    if (!user?.token) return;

    try {
      setIsLoading(true);
      const { data } = await axios.post<Chat>(
        '/api/chat/group',
        {
          name: groupName.trim(),
          users: JSON.stringify(selectedUser.map((u) => u._id)),
        },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      dispatch(addChat(data));
      dispatch(setSelectedChat(data));
      toast.success('Group chat created');
      setModalActive(false);
    } catch (error) {
      const msg = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      toast.error(msg || 'Failed to create group chat');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddUser = (userToAdd: User) => {
    if (selectedUser.some((value) => userToAdd._id === value._id)) {
      toast.info('User already added');
      return;
    }
    setSelectedUser((prev) => [...prev, userToAdd]);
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
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Users size={18} />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Create Group Chat
              </h2>
              <p className="text-xs text-zinc-400">Add at least 2 members</p>
            </div>
          </div>
          <button
            onClick={() => setModalActive(false)}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Group Name
            </label>
            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-white bg-zinc-950/70 border border-white/10 focus:border-teal-400 focus:outline-none text-sm placeholder-zinc-500"
              placeholder="e.g. Night Owls Dev Team"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Add Members
            </label>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-white bg-zinc-950/70 border border-white/10 focus:border-teal-400 focus:outline-none text-sm placeholder-zinc-500"
              placeholder="Search users by name or email..."
            />
          </div>

          {selectedUser.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedUser.map((u) => (
                <span
                  key={u._id}
                  className="inline-flex items-center gap-1.5 bg-teal-500/15 border border-teal-500/30 text-teal-200 px-2.5 py-1 rounded-full text-xs font-medium"
                >
                  {u.name}
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedUser((prev) => prev.filter((item) => item._id !== u._id))
                    }
                    className="hover:text-red-300 transition-colors"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {loading ? (
            <div className="text-xs text-zinc-400 py-3 text-center">Searching...</div>
          ) : (
            resultData.length > 0 && (
              <div className="flex flex-col max-h-48 overflow-y-auto custom-scrollbar pr-1">
                {resultData.slice(0, 4).map((u) => (
                  <SearchedUser
                    key={u._id}
                    handleFunction={() => handleAddUser(u)}
                    user={u}
                  />
                ))}
              </div>
            )
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-zinc-950 font-semibold text-sm transition-colors shadow-lg shadow-teal-500/20"
          >
            {isLoading ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      </div>
    </div>
  );
};
