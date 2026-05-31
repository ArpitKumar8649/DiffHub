import { createContext, useContext, useEffect, useState } from "react";
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously as firebaseSignInAnonymously,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

// Extend the user type to support our custom server users alongside Firebase users
export type AuthUser =
  | {
      uid: string;
      email: string | null;
      isAnonymous?: boolean;
    }
  | FirebaseUser;

type AuthContextType = {
  user: AuthUser | null;
  loading: boolean;
  logout: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInAnonymously: () => Promise<void>;
  loginWithToken: (token: string, userData: { uid: string; email: string }) => void;
  getToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for custom server token first
    let hasCustomSession = false;
    const storedToken = localStorage.getItem("auth_token");
    const storedUser = localStorage.getItem("auth_user");

    if (storedToken && storedUser) {
      try {
        setUser(JSON.parse(storedUser));
        setLoading(false);
        hasCustomSession = true;
      } catch (e) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
      }
    }

    // Always listen to Firebase Auth changes in case user switches auth methods
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      // If we don't have a custom session, or if Firebase tells us we just logged in via Google/Anon
      if (!hasCustomSession || currentUser) {
        setUser(currentUser);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const logout = async () => {
    // Clear custom token
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");

    // Clear Firebase auth
    await signOut(auth);
    setUser(null);
  };

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const signInAnonymously = async () => {
    await firebaseSignInAnonymously(auth);
  };

  const loginWithToken = (token: string, userData: { uid: string; email: string }) => {
    localStorage.setItem("auth_token", token);
    localStorage.setItem("auth_user", JSON.stringify(userData));
    setUser(userData);
  };

  const getToken = async (): Promise<string | null> => {
    // Try custom token first
    const storedToken = localStorage.getItem("auth_token");
    if (storedToken) return storedToken;

    // Fall back to Firebase token
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }

    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        logout,
        signInWithGoogle,
        signInAnonymously,
        loginWithToken,
        getToken,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
