// src/context/AlertsContext.js
import React, { createContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";

const ALERTS_STORAGE_KEY = "alerts_v1";

export const AlertsContext = createContext({
  alerts: [],
  setAlerts: () => {},
  unreadCount: 0,
  refresh: async () => {},
});

export function AlertsProvider({ children }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  // load local cache first
  const loadLocal = async () => {
    try {
      const raw = await AsyncStorage.getItem(ALERTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setAlerts(parsed);
      }
    } catch (e) {
      console.warn("AlertsProvider loadLocal error", e);
    }
  };

  // subscribe to Firestore alerts collection (newest first)
  useEffect(() => {
    let unsub;
    (async () => {
      await loadLocal();
      try {
        const coll = collection(db, "alerts");
        const q = query(coll, orderBy("createdAt", "desc"));
        unsub = onSnapshot(
          q,
          (snap) => {
            const list = [];
            snap.forEach((docSnap) => {
              const d = docSnap.data() || {};
              list.push({
                id: docSnap.id,
                title: d.title || "",
                summary: d.summary || "",
                explanation: d.explanation || "",
                imageUrl: d.imageUrl || null,
                source: d.source || {},
                category: d.category || "news",
                severity: d.severity || "info",
                region: d.region || "",
                time: d.time || d.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
                createdAt: d.createdAt || null,
                read: false,
              });
            });
            if (list.length) {
              setAlerts(list);
              // update local cache
              AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(list)).catch(() => {});
            }
            setLoading(false);
          },
          (err) => {
            console.warn("Alerts onSnapshot error", err);
            setLoading(false);
          }
        );
      } catch (e) {
        console.warn("Alerts subscription failed", e);
        setLoading(false);
      }
    })();

    return () => {
      if (unsub) unsub();
    };
  }, []);

  const refresh = async () => {
    await loadLocal();
  };

  const unreadCount = alerts.filter((a) => !a.read).length;

  return (
    <AlertsContext.Provider value={{ alerts, setAlerts, unreadCount, refresh }}>
      {children}
    </AlertsContext.Provider>
  );
}
