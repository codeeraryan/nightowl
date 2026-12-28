import { ChangeEvent, FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import axios from 'axios';
import { ArrowRight, Camera, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAppDispatch } from '../store/hooks';
import { setUser } from '../store/slices/authSlice';
import { uploadProfileImage } from '../utils/cloudinary';
import { generateEcdhKeyPair, saveKeyPair } from '../utils/crypto';
import { AuthUser } from '../types/chat';

interface RegisterFormState {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export default function RegisterScreen() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [form, setForm] = useState<RegisterFormState>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [pic, setPic] = useState('');
  const [picLoading, setPicLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const uploadImage = async (file: File) => {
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

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value, files } = e.target;

    if (name === 'profilePic' && files?.[0]) {
      uploadImage(files[0]);
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!form.name.trim() || !form.email.trim() || !form.password || !form.confirmPassword) {
      toast.error('Please fill all details');
      return;
    }

    if (!pic) {
      toast.error('Please upload a profile image');
      return;
    }

    if (form.password !== form.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      const { publicKeyJwk, privateKey } = await generateEcdhKeyPair();

      const { data } = await axios.post<AuthUser>(
        '/api/user/register',
        {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          pic,
          publicKey: publicKeyJwk,
        },
        { headers: { 'Content-type': 'application/json' } }
      );

      if (data.Data?._id) {
        await saveKeyPair({
          userId: data.Data._id,
          publicKeyJwk,
          privateKey,
        });
      }

      toast.success('Account created! Welcome to NightOwl');
      dispatch(setUser(data));
      navigate('/chats');
    } catch (error) {
      const msg = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string } | undefined)?.message
        : undefined;
      toast.error(msg || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-full bg-zinc-950 bg-grid-subtle flex justify-center items-center p-4 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-teal-500/15 blur-[110px]"
      />

      <div className="relative z-10 bg-zinc-900/80 backdrop-blur-xl border border-white/10 p-6 sm:p-8 rounded-2xl shadow-2xl shadow-black/50 w-full max-w-md text-white">
        <div className="text-center mb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Create your account
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Join NightOwl for instant, private messaging
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex items-center gap-4 p-3 rounded-xl bg-zinc-950/60 border border-white/10">
            <div className="relative h-14 w-14 rounded-full bg-zinc-800 border border-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
              {pic ? (
                <img src={pic} alt="Profile preview" className="h-full w-full object-cover" />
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
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Profile Picture
              </label>
              <input
                type="file"
                name="profilePic"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleChange}
                className="block w-full text-xs text-zinc-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-500/15 file:text-teal-300 hover:file:bg-teal-500/25 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Aryan Sharma"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-950/70 text-white placeholder-zinc-500 border border-white/10 focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:outline-none text-sm transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-950/70 text-white placeholder-zinc-500 border border-white/10 focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:outline-none text-sm transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-zinc-950/70 text-white placeholder-zinc-500 border border-white/10 focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:outline-none text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Toggle password visibility"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Confirm
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950/70 text-white placeholder-zinc-500 border border-white/10 focus:border-teal-400 focus:ring-2 focus:ring-teal-500/20 focus:outline-none text-sm transition-all"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || picLoading}
            className="w-full inline-flex items-center justify-center gap-2 bg-teal-500 hover:bg-teal-400 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-semibold py-2.5 rounded-xl transition-all text-sm shadow-lg shadow-teal-500/20 mt-2"
          >
            {isLoading ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-zinc-950 border-t-transparent animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Create Account
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs sm:text-sm text-zinc-400 mt-5">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-teal-400 hover:text-teal-300 font-medium transition-colors"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
