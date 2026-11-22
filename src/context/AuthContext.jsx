import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, setAuthToken, setRefreshToken, setTokensHandler, setUnauthorizedHandler } from '../services/api';
import { useToast } from '../components/ui';

const KEY = '@school/session';
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null); // { token, profiles, activeId }
  const [ready, setReady] = useState(false);
  const toast = useToast();
  const sessionRef = useRef(null); // the latest session, for callbacks that must not go stale

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const s = JSON.parse(raw);
          setAuthToken(s.token);
          setRefreshToken(s.refreshToken || null);
          sessionRef.current = s;
          setSession(s);
        }
      } catch (e) { /* start logged out */ }
      setReady(true);
    })();
  }, []);

  const persist = useCallback(async (s) => {
    sessionRef.current = s;
    setSession(s);
    setAuthToken(s ? s.token : null);
    setRefreshToken(s ? s.refreshToken || null : null);
    try {
      if (s) await AsyncStorage.setItem(KEY, JSON.stringify(s));
      else await AsyncStorage.removeItem(KEY);
    } catch (e) { /* ignore storage errors */ }
  }, []);

  // Everything below ends in a saved session; the navigator then moves to Home by itself.
  const startSession = useCallback((res, fallbackLoginId) => persist({ token: res.token, refreshToken: res.refreshToken, profiles: res.profiles, activeId: res.profiles[0].id, loginId: res.loginId || fallbackLoginId }), [persist]);

  const login = useCallback(async ({ account, identifier, password }) => startSession(await api.auth.login({ account, identifier: identifier.trim(), password }), identifier.trim()), [startSession]);
  const requestOtp = useCallback((identifier) => api.auth.sendOtp({ identifier }), []);
  const verifyOtp = useCallback(async (identifier, otp) => startSession(await api.auth.verifyOtp({ identifier, otp }), identifier), [startSession]);

  // When the app quietly gets a fresh pair of tokens, keep them (so the next app start still works)
  useEffect(() => {
    setTokensHandler(({ token, refreshToken }) => { if (sessionRef.current) persist({ ...sessionRef.current, token, refreshToken }); });
    return () => setTokensHandler(null);
  }, [persist]);

  // If the server rejects our token AND refreshing failed, go back to the login screen.
  useEffect(() => {
    setUnauthorizedHandler(() => { persist(null); toast.error('Your session expired. Please log in again.'); });
    return () => setUnauthorizedHandler(null);
  }, [persist, toast]);

  const switchProfile = useCallback((id) => persist({ ...session, activeId: id }), [persist, session]);
  // Leave straight away, then tell the server so the refresh token stops working everywhere
  const logout = useCallback(async () => {
    const token = sessionRef.current && sessionRef.current.refreshToken;
    await persist(null);
    if (token) {
      try { await api.auth.logout({ refreshToken: token }); } catch (e) { /* the server expires it anyway */ }
    }
  }, [persist]);

  const value = useMemo(() => {
    const profiles = session ? session.profiles : [];
    return {
      ready,
      isLoggedIn: !!session,
      loginId: session ? session.loginId : null,
      profiles,
      activeProfile: profiles.find((p) => p.id === (session && session.activeId)) || null,
      login, requestOtp, verifyOtp, switchProfile, logout,
    };
  }, [ready, session, login, requestOtp, verifyOtp, switchProfile, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
