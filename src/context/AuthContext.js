import React, { createContext, useState, useEffect, useContext } from 'react';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../api/apiClient';
import { registerForPushNotificationsAsync } from '../utils/notifications';
import { Platform } from 'react-native';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);

  useEffect(() => {
    loadStoredData();
  }, []);

  const loadStoredData = async () => {
    try {
      const storedToken = await SecureStore.getItemAsync('userToken');
      const storedUser = await SecureStore.getItemAsync('userData');
      
      if (storedToken) {
        setToken(storedToken);
        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          // Normalize ID just in case
          parsedUser.id = parsedUser.id || parsedUser.userId;
          setUser(parsedUser);
        }
        // Setup default auth header
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
      }
    } catch (e) {
      console.error('Failed to load auth data', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (userToken, userData) => {
    console.log('Attempting login with:', { hasToken: !!userToken, hasUser: !!userData });
    setLoading(true);
    try {
      if (!userToken) throw new Error('Token is missing');
      
      const tokenStr = String(userToken);
      const normalizedUser = userData ? { ...userData, id: userData.userId || userData.id } : {};
      
      await SecureStore.setItemAsync('userToken', tokenStr);
      await SecureStore.setItemAsync('userData', JSON.stringify(normalizedUser));
      await SecureStore.setItemAsync('fcmToken', ''); // Reset on new login
      
      setToken(tokenStr);
      setUser(normalizedUser);
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${tokenStr}`;

      // Register FCM Token for notifications
      try {
        const fcmToken = await registerForPushNotificationsAsync();
        if (fcmToken) {
          console.log('Registering FCM token with backend...');
          await apiClient.post('/api/notifications/register-token', {
            fcmToken,
            deviceType: Platform.OS.toUpperCase()
          }, {
            headers: { 'X-User-Id': normalizedUser.id }
          });
          await SecureStore.setItemAsync('fcmToken', fcmToken);
        }
      } catch (notiError) {
        console.error('Failed to register notifications:', notiError.message);
      }

    } catch (e) {
      console.error('Failed to save auth data', e);
      throw e;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      // Remove FCM token from backend before logging out
      const fcmToken = await SecureStore.getItemAsync('fcmToken');
      if (fcmToken) {
        try {
          await apiClient.delete(`/api/notifications/remove-token?fcmToken=${fcmToken}`);
        } catch (e) {
          console.error('Failed to remove FCM token from backend', e.message);
        }
      }

      await SecureStore.deleteItemAsync('userToken');
      await SecureStore.deleteItemAsync('userData');
      await SecureStore.deleteItemAsync('fcmToken');
      
      setToken(null);
      setUser(null);
      delete apiClient.defaults.headers.common['Authorization'];
    } catch (e) {
      console.error('Failed to clear auth data', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
