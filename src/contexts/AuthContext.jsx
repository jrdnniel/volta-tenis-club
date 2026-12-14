import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../config/api';
import { ROLES } from '../utils/constants';

const AuthContext = createContext(null);

// oxlint-disable-next-line react/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const applyAuthenticatedUser = useCallback((user, token = null) => {
    if (token) {
      setAuthToken(token);
    }
    if (user) {
      setCurrentUser(user);
      setUserProfile(user);
    } else {
      setCurrentUser(null);
      setUserProfile(null);
    }
    return user;
  }, []);

  const fetchUserProfile = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setAuthError('');
      applyAuthenticatedUser(null);
      return null;
    }
    try {
      setAuthError('');
      const data = await apiRequest('/api/auth/me');
      return applyAuthenticatedUser(data.user);
    } catch (error) {
      console.error('Error fetching user profile:', error);
      if (error.status === 401 || error.status === 403) {
        setAuthToken(null);
        applyAuthenticatedUser(null);
        setAuthError('');
      } else {
        setAuthError(error.message || 'Gagal terhubung ke server. Periksa koneksi Anda.');
      }
      return null;
    }
  }, [applyAuthenticatedUser]);

  // Register dengan email/password (mendukung argumen posisional maupun object payload)
  const register = async (emailOrData, passwordArg, displayNameArg, phoneArg) => {
    let payload;
    if (typeof emailOrData === 'object' && emailOrData !== null) {
      payload = {
        email: emailOrData.email,
        password: emailOrData.password,
        confirmPassword: emailOrData.confirmPassword,
        displayName: emailOrData.name || emailOrData.displayName || '',
        phone: emailOrData.phone || '',
        inviteToken: emailOrData.inviteToken || undefined,
        specialty: emailOrData.specialty || undefined,
        experienceYears: emailOrData.experienceYears || undefined,
      };
    } else {
      payload = {
        email: emailOrData,
        password: passwordArg,
        displayName: displayNameArg || '',
        phone: phoneArg || '',
      };
    }

    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    return applyAuthenticatedUser(data.user, data.token);
  };

  // Request OTP 6 digit sebelum registrasi akun member
  const requestRegisterOtp = async (payload) => {
    return await apiRequest('/api/auth/register/request-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  };

  // Verifikasi OTP 6 digit registrasi & aktifkan sesi login
  const verifyRegisterOtp = async ({ otpId, target, email, phone, channel, otpCode }) => {
    const data = await apiRequest('/api/auth/register/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ otpId, target, email, phone, channel, otpCode }),
    });
    return applyAuthenticatedUser(data.user, data.token);
  };

  // Request OTP Lupa Kata Sandi (Email / WhatsApp)
  const requestForgotPasswordOtp = async ({ identifier, channel }) => {
    return await apiRequest('/api/auth/forgot-password/request-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier, channel }),
    });
  };

  // Reset Kata Sandi dengan OTP 6 digit
  const resetForgotPassword = async ({ otpId, target, identifier, otpCode, newPassword, confirmPassword }) => {
    return await apiRequest('/api/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify({ otpId, target, identifier, otpCode, newPassword, confirmPassword }),
    });
  };

  // Setup Admin pertama kali
  const setupFirstAdmin = async (adminData) => {
    const data = await apiRequest('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(adminData),
    });
    return applyAuthenticatedUser(data.user, data.token);
  };

  // Login dengan email atau nomor HP + kata sandi
  const login = async (identifier, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, email: identifier, password }),
    });
    return applyAuthenticatedUser(data.user, data.token);
  };

  // Logout
  const logout = async () => {
    setAuthToken(null);
    applyAuthenticatedUser(null);
  };

  // Update foto profil
  const updateProfilePhoto = async (photoUrl) => {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({ photoURL: photoUrl || '' }),
    });
    return applyAuthenticatedUser(data.user);
  };

  // Update informasi teks profil pengguna
  const updateProfileDetails = async (details) => {
    const data = await apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(details),
    });
    return applyAuthenticatedUser(data.user);
  };

  // Cek sesi JWT saat aplikasi dimuat
  useEffect(() => {
    let mounted = true;
    const initAuth = async () => {
      await fetchUserProfile();
      if (mounted) setLoading(false);
    };
    initAuth();
    return () => {
      mounted = false;
    };
  }, [fetchUserProfile]);

  const value = {
    currentUser,
    userProfile,
    loading,
    authError,
    register,
    requestRegisterOtp,
    verifyRegisterOtp,
    requestForgotPasswordOtp,
    resetForgotPassword,
    setupFirstAdmin,
    login,
    logout,
    fetchUserProfile,
    updateProfilePhoto,
    updateProfileDetails,
    isAdmin: userProfile?.role === ROLES.ADMIN,
    isCoach: userProfile?.role === ROLES.COACH,
    isMember: userProfile?.role === ROLES.MEMBER,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
