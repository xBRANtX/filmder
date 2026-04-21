/* eslint-disable react-refresh/only-export-components */
import { createContext, startTransition, useContext, useEffect, useState } from "react";

import { authAPI } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshCurrentUser = async (showLoader = true) => {
    if (showLoader) {
      setIsLoading(true);
    }

    try {
      const user = await authAPI.getCurrentUser();
      startTransition(() => {
        setCurrentUser(user);
      });
      return user;
    } catch {
      startTransition(() => {
        setCurrentUser(null);
      });
      return null;
    } finally {
      if (showLoader) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    refreshCurrentUser();
  }, []);

  const login = async () => {
    const user = await refreshCurrentUser(false);
    setIsLoading(false);
    return Boolean(user);
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      startTransition(() => {
        setCurrentUser(null);
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="panel w-full max-w-md px-8 py-10 text-center">
          <p className="display-title text-2xl font-semibold">FILMDER</p>
          <p className="mt-3 text-sm text-soft">Загружаем ваш кинопрофиль…</p>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: Boolean(currentUser),
        isLoading,
        login,
        logout,
        refreshCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
