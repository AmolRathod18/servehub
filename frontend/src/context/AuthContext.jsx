import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("servehub_user") || "null"); }
    catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("servehub_token")));

  const saveSession = useCallback((data) => {
    localStorage.setItem("servehub_token", data.token);
    localStorage.setItem("servehub_user", JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    saveSession(data);
    return data.user;
  }, [saveSession]);

  const loginWithGoogle = useCallback(async ({ credential, role }) => {
    const { data } = await api.post("/auth/google", { credential, role });
    saveSession(data);
    return data.user;
  }, [saveSession]);

  const register = useCallback(async (details) => {
    const { accountType = "provider", ...registration } = details;
    const endpoint = accountType === "customer" ? "/auth/register/customer" : "/auth/register";
    const { data } = await api.post(endpoint, registration);
    saveSession(data);
    return data.user;
  }, [saveSession]);

  const logout = useCallback(() => {
    localStorage.removeItem("servehub_token");
    localStorage.removeItem("servehub_user");
    setUser(null);
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("servehub_token")) {
      setLoading(false);
      return;
    }
    api.get("/auth/me")
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem("servehub_user", JSON.stringify(data.user));
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  const value = useMemo(() => ({ user, loading, login, loginWithGoogle, register, logout }), [user, loading, login, loginWithGoogle, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
