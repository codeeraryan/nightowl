import React, { ChangeEvent, FormEvent, useState } from 'react';
import { Camera, Lock, Mail, Phone, User as UserIcon, X } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setUser } from '../store/slices/authSlice';
import { uploadProfileImage } from '../utils/cloudinary';
import { AuthUser } from '../types/chat';

interface EditProfileModalProps {
  setModalActive: (open: boolean) => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ setModalActive }) => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);

  const [name, setName] = useState(user?.Data?.name || '');
  const [email, setEmail] = useState(user?.Data?.email || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.Data?.phoneNumber || '');
  const [pic, setPic] = useState(user?.Data?.pic || '');
  const [password, setPassword] = useState('');
  const [picLoading, setPicLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!user) return null;

  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPicLoading(true);
    try {
      const secureUrl = await uploadProfileImage(file);
      setPic(secureUrl);
      toast.success('Profile picture uploaded');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Image upload failed';
      toast.error(msg);
    } finally {
      setPicLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      toast.error('Name and email are required');
      return;
    }

    try {
      setIsSaving(true);
      const { data } = await axios.put<AuthUser>(
        '/api/user/profile',
        {
          name: name.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim(),
          pic,
          ...(password.trim() ? { password: password.trim() } : {}),
        },
        {
          headers: {
            'Content-type': 'application/json',
            Authorization: `Bearer ${user.token}`,
          },
        }
      );

      dispatch(setUser(data));
      toast.success('Profile updated');
      setModalActive(false);
    } catch (error) {
      const msg = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      toast.error(msg || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      onClick={() => setModalActive(false)}
      className="fixed inset-0 bg-black/70 backdrop-blur-sm flex justify-center items-center z-50 p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 relative p-5 sm:p-6 rounded-2xl max-h-[90vh] w-full max-w-md flex flex-col gap-4 shadow-2xl overflow-y-auto custom-scrollbar"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-white/10 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
              Edit Profile
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Update your account details & avatar
            </p>
          </div>
          <button
            onClick={() => setModalActive(false)}
            aria-label="Close edit profile"
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Avatar upload */}
          <div className="flex items-center gap-4 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-950/60 border border-zinc-200 dark:border-white/10">
            <div className="relative h-14 w-14 rounded-full bg-zinc-200 dark:bg-zinc-800 border border-teal-400/40 flex items-center justify-center overflow-hidden flex-shrink-0">
              {pic ? (
                <img src={pic} alt={name || 'Avatar'} className="h-full w-full object-cover" />
              ) : (
                <Camera size={20} className="text-zinc-400" />
              )}
              {picLoading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <span className="h-4 w-4 rounded-full border-2 border-teal-400 border-t-transparent animate-spin" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Change Profile Picture
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageChange}
                className="block w-full text-xs text-zinc-500 dark:text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-500/15 file:text-teal-600 dark:file:text-teal-300 hover:file:bg-teal-500/25 cursor-pointer"
              />
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <UserIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/70 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/70 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Phone Number (optional)
            </label>
            <div className="relative">
              <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/70 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Optional New Password */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              New Password (leave blank to keep current)
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-950/70 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 border border-zinc-200 dark:border-white/10 focus:border-teal-400 focus:outline-none text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving || picLoading}
            className="w-full py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-zinc-950 font-semibold text-sm transition-colors shadow-lg shadow-teal-500/20"
          >
            {isSaving ? 'Saving changes...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
};
