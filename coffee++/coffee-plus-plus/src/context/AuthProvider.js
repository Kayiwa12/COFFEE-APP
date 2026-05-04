// src/context/AuthProvider.js
import React, { createContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { db } from "../firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";

export const AuthContext = createContext({
  user: null,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  onSignIn: async () => {},
  loading: true,
});

const STORAGE_KEY = "coffee_app_user_v1";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setUser(JSON.parse(raw));
      } catch (e) {
        console.warn("Auth restore failed", e);
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  const persistUser = async (u) => {
    try {
      if (u) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      else await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn("Persist user failed", e);
    }
  };

  const onSignIn = async (authUser) => {
    if (!authUser || !authUser.id) {
      console.warn("onSignIn called with invalid user", authUser);
      return;
    }

    const normalized = {
      id: String(authUser.id),
      email: authUser.email || null,
      firstName: authUser.firstName || authUser.displayName || authUser.username || null,
      role: authUser.role || "farmer",
    };

    try {
      setUser(normalized);
      await persistUser(normalized);

      // Fire-and-forget Firestore write so UI doesn't block
      try {
        const userDocRef = doc(db, "users", normalized.id);
        setDoc(
          userDocRef,
          {
            displayName: normalized.firstName || normalized.id,
            email: normalized.email || null,
            role: normalized.role,
            lastLogin: serverTimestamp(),
            createdAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((err) => {
          console.warn("Background Firestore write failed", err);
        });
      } catch (err) {
        console.warn("Failed to start background Firestore write", err);
      }
    } catch (err) {
      console.warn("onSignIn error", err);
    }
  };

  const signUp = async ({ firstName, lastName, username, email, password, role = "farmer" }) => {
    if (!firstName || !username || !password) {
      throw new Error("Please provide first name, username and password.");
    }

    const newUser = {
      id: Date.now().toString(),
      firstName,
      lastName: lastName || "",
      username,
      email: email || null,
      role,
      createdAt: new Date().toISOString(),
    };

    await onSignIn(newUser);
    return newUser;
  };

  const signIn = async ({ identifier, password }) => {
    if (!identifier || !password) throw new Error("Please enter username/email and password.");

    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        if (stored.username === identifier || stored.email === identifier) {
          await onSignIn(stored);
          return stored;
        }
      }

      const fallback = {
        id: Date.now().toString(),
        firstName: identifier.split(/[.@]/)[0] || "User",
        lastName: "",
        username: identifier,
        email: identifier.includes("@") ? identifier : null,
        role: "farmer",
        createdAt: new Date().toISOString(),
      };

      await onSignIn(fallback);
      return fallback;
    } catch (e) {
      console.warn("signIn error", e);
      throw new Error("Sign-in failed.");
    }
  };

  const signOut = async () => {
    try {
      setUser(null);
      await persistUser(null);
    } catch (e) {
      console.warn("signOut error", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, signIn, signUp, signOut, onSignIn, loading: initializing }}>
      {children}
    </AuthContext.Provider>
  );
}
