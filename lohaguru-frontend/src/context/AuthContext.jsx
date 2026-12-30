import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  apiJson,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
} from "../api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    const storedToken = getStoredToken();
    if (!storedToken) {
      setLoading(false);
      return;
    }

    apiJson("/api/auth/me/")
      .then((me) => {
        if (!active) return;
        setUser(me);
        setStoredAuth(storedToken, me);
      })
      .catch(() => {
        if (!active) return;
        clearStoredAuth();
        setToken("");
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const applyAuth = useCallback((data) => {
    setStoredAuth(data.access, data.user);
    setToken(data.access);
    setUser(data.user);
    return data;
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await apiJson("/api/auth/login/", {
        method: "POST",
        body: { email, password },
      });
      applyAuth(data);
      navigate("/dashboard");
      return data;
    },
    [applyAuth, navigate]
  );

  const register = useCallback(
    async ({ email, password, factory_name, name }) => {
      const data = await apiJson("/api/auth/register/", {
        method: "POST",
        body: { email, password, factory_name, name },
      });
      applyAuth(data);
      navigate("/dashboard");
      return data;
    },
    [applyAuth, navigate]
  );

  const startDemo = useCallback(async () => {
    const data = await apiJson("/api/auth/demo/", {
      method: "POST",
      body: {},
    });
    applyAuth(data);
    navigate("/dashboard");
    return data;
  }, [applyAuth, navigate]);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken("");
    setUser(null);
    navigate("/login");
  }, [navigate]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        startDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
