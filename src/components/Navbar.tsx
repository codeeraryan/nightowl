import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, LogOut, Menu, Moon, Pencil, Search, Sun, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import axios from 'axios';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { logout } from '../store/slices/authSlice';
import { accessChat, resetChatState } from '../store/slices/chatSlice';
import { useTheme } from '../context/ThemeContext';
import { useDebounce } from '../hooks/useDebounce';
import { User } from '../types/chat';
import SearchedUser from './SearchedUser';
import { EditProfileModal } from './EditProfileModal';

const Navbar: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loadingChat, setLoadingChat] = useState(false);
  const [isModalActive, setIsModalActive] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [resultData, setResultData] = useState<User[]>([]);

  const debouncedSearch = useDebounce(search, 350);

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const runSearch = useCallback(
    async (query: string, signal?: AbortSignal) => {
      const trimmed = query.trim();
      if (!trimmed) {
        setResultData([]);
        setSearchError(null);
        return;
      }
      if (!user?.token) return;

      try {
        setLoading(true);
        setSearchError(null);
        const { data } = await axios.get<{ Data?: User[] }>(
          `/api/user/search?search=${encodeURIComponent(trimmed)}`,
          {
            headers: { Authorization: `Bearer ${user.token}` },
            signal,
          }
        );
        setResultData(Array.isArray(data?.Data) ? data.Data : []);
      } catch (error) {
        if (axios.isCancel(error)) return;
        setSearchError('Could not load users. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [user?.token]
  );

  useEffect(() => {
    if (!isModalActive) return;
    const controller = new AbortController();
    runSearch(debouncedSearch, controller.signal);
    return () => controller.abort();
  }, [debouncedSearch, isModalActive, runSearch]);

  const handleAccessChat = async (userId: string) => {
    if (!user?.token) return;
    setLoadingChat(true);
    const result = await dispatch(accessChat(userId));
    setLoadingChat(false);

    if (accessChat.fulfilled.match(result)) {
      setIsModalActive(false);
      setSearch('');
      setResultData([]);
    } else {
      toast.error(result.payload || 'Error accessing chat');
    }
  };

  const handleManualSearch = (e: FormEvent) => {
    e.preventDefault();
    if (!search.trim()) {
      toast.error('Please enter a name or email to search');
      return;
    }
    runSearch(search);
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    dispatch(logout());
    dispatch(resetChatState());
    toast.success('Logged out');
    navigate('/');
  };

  const openSearch = () => {
    setMobileMenuOpen(false);
    setIsModalActive(true);
  };

  const openEditProfile = () => {
    setMobileMenuOpen(false);
    setEditProfileOpen(true);
  };

  const handleNavigate = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-zinc-200 dark:border-white/10 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md">
        <div className="h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <Link
              to={user ? '/chats' : '/'}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 group flex-shrink-0"
            >
              <img
                src="/fav.png"
                alt="NightOwl"
                className="h-8 w-8 rounded-lg object-contain transition-transform group-hover:scale-105"
              />
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
                Night<span className="text-teal-500 dark:text-teal-400">Owl</span>
              </span>
            </Link>

            {user && (
              <button
                onClick={openSearch}
                className="hidden md:inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 hover:border-teal-400/40 px-3.5 py-1.5 text-sm text-zinc-600 dark:text-zinc-300 transition-all"
              >
                <Search size={15} className="text-teal-500 dark:text-teal-400 flex-shrink-0" />
                <span>Search users...</span>
              </button>
            )}
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2.5 lg:gap-3 flex-shrink-0">
            <button
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light mode' : 'Dark mode'}
              className="p-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-teal-400 transition-all"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {user ? (
              <>
                <button
                  onClick={openEditProfile}
                  title="Edit profile"
                  aria-label="Edit profile"
                  className="flex items-center gap-2 rounded-full border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900/80 hover:border-teal-400/50 pl-1.5 pr-3 py-1 transition-all"
                >
                  <img
                    src={user.Data?.pic || '/symbol.png'}
                    alt={user.Data?.name || 'User'}
                    className="h-6 w-6 rounded-full object-cover border border-teal-400/40"
                  />
                  <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[120px] truncate">
                    {user.Data?.name}
                  </span>
                  <Pencil size={12} className="text-zinc-400" />
                </button>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 hover:bg-red-500/10 hover:border-red-500/40 hover:text-red-500 dark:hover:text-red-300 px-3 py-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 transition-all"
                >
                  <LogOut size={14} />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => handleNavigate('/login')}
                  className="rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 px-3.5 py-1.5 text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-all"
                >
                  Login
                </button>
                <button
                  onClick={() => handleNavigate('/register')}
                  className="rounded-xl bg-teal-500 hover:bg-teal-400 px-3.5 py-1.5 text-sm font-semibold text-zinc-950 transition-all shadow-sm shadow-teal-500/20"
                >
                  Register
                </button>
              </>
            )}
          </div>

          {/* Mobile Quick Actions + Hamburger Button */}
          <div className="flex md:hidden items-center gap-1.5 flex-shrink-0">
            {user && (
              <button
                onClick={openSearch}
                aria-label="Search users"
                className="p-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 text-teal-600 dark:text-teal-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-all"
              >
                <Search size={18} />
              </button>
            )}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
              className="p-2 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-all"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-menu"
            aria-label="Mobile navigation"
            className="md:hidden absolute left-0 right-0 top-full z-40 border-b border-zinc-200 dark:border-white/10 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl shadow-2xl px-4 py-4 space-y-3"
          >
            {user && (
              <button
                onClick={openEditProfile}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100/80 dark:bg-zinc-900/80 hover:border-teal-400/50 transition-all text-left"
              >
                <img
                  src={user.Data?.pic || '/symbol.png'}
                  alt={user.Data?.name || 'User'}
                  className="h-10 w-10 rounded-full object-cover border border-teal-400/40 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
                    {user.Data?.name}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {user.Data?.email || 'Tap to edit profile'}
                  </p>
                </div>
                <Pencil size={15} className="text-zinc-400 flex-shrink-0" />
              </button>
            )}

            <div className="space-y-1.5">
              {user && (
                <button
                  onClick={openSearch}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  <Search size={17} className="text-teal-500 dark:text-teal-400 flex-shrink-0" />
                  <span>Search users</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  {isDark ? (
                    <Sun size={17} className="text-amber-400 flex-shrink-0" />
                  ) : (
                    <Moon size={17} className="text-teal-600 flex-shrink-0" />
                  )}
                  <span>{isDark ? 'Switch to light mode' : 'Switch to dark mode'}</span>
                </span>
              </button>
            </div>

            <div className="pt-2 border-t border-zinc-200 dark:border-white/10">
              {user ? (
                <button
                  onClick={handleLogout}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-300 transition-colors"
                >
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => handleNavigate('/login')}
                    className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 px-4 py-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => handleNavigate('/register')}
                    className="w-full rounded-xl bg-teal-500 hover:bg-teal-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors shadow-sm shadow-teal-500/20"
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Backdrop for Mobile Menu */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="md:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px]"
        />
      )}

      {/* Search Drawer */}
      {isModalActive && (
        <div className="fixed inset-0 z-50 flex">
          <div className="relative z-10 w-full sm:w-[400px] h-full bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-white/10 p-4 sm:p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 dark:border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                  Find People
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Live debounced search by name or email
                </p>
              </div>
              <button
                onClick={() => setIsModalActive(false)}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleManualSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or email..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/80 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-zinc-950 font-semibold px-4 text-sm transition-colors"
              >
                Go
              </button>
            </form>

            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800/50 animate-pulse"
                  >
                    <div className="h-10 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-28 rounded bg-zinc-300 dark:bg-zinc-700" />
                      <div className="h-2.5 w-40 rounded bg-zinc-200 dark:bg-zinc-700/60" />
                    </div>
                  </div>
                ))
              ) : searchError ? (
                <div className="flex flex-col items-center justify-center text-center py-10 px-4 gap-2">
                  <AlertCircle size={22} className="text-red-400" />
                  <p className="text-xs text-red-400">{searchError}</p>
                  <button
                    onClick={() => runSearch(search)}
                    className="text-xs font-semibold text-teal-500 hover:underline"
                  >
                    Retry
                  </button>
                </div>
              ) : resultData.length > 0 ? (
                resultData.map((u) => (
                  <SearchedUser
                    key={u._id}
                    handleFunction={() => handleAccessChat(u._id)}
                    user={u}
                  />
                ))
              ) : search.trim() ? (
                <div className="text-center py-10 text-xs text-zinc-500">
                  No users found matching "{search.trim()}".
                </div>
              ) : (
                <div className="text-center py-10 text-xs text-zinc-500">
                  Start typing a name or email to search.
                </div>
              )}
            </div>

            {loadingChat && (
              <div className="text-xs text-teal-500 dark:text-teal-400 text-center py-1">
                Opening conversation...
              </div>
            )}
          </div>

          <div
            onClick={() => setIsModalActive(false)}
            className="flex-1 h-full bg-black/60 backdrop-blur-sm"
          />
        </div>
      )}

      {editProfileOpen && <EditProfileModal setModalActive={setEditProfileOpen} />}
    </>
  );
};

export default Navbar;
