// src/utils/ChatStore.js
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_PREFIX = "chat_conv_";
const subscribers = {}; // convId -> Set(callback)
const cache = {}; // convId -> messages[]

function convIdFor(listingId, a, b) {
  if (!listingId || !a || !b) return null;
  const usersKey = [a, b].sort().join("|");
  return `${listingId}::${usersKey}`;
}

async function loadConversation(convId) {
  if (cache[convId]) return cache[convId];
  try {
    const raw = await AsyncStorage.getItem(STORAGE_PREFIX + convId);
    const msgs = raw ? JSON.parse(raw) : [];
    cache[convId] = msgs;
    return msgs;
  } catch (e) {
    cache[convId] = [];
    return [];
  }
}

async function persistConversation(convId) {
  try {
    await AsyncStorage.setItem(STORAGE_PREFIX + convId, JSON.stringify(cache[convId] || []));
  } catch (e) {
    // ignore persistence errors for now
  }
}

function notify(convId) {
  const set = subscribers[convId];
  if (!set) return;
  const snapshot = (cache[convId] || []).slice();
  set.forEach((cb) => {
    try { cb(snapshot); } catch (e) { /* ignore subscriber errors */ }
  });
}

export async function getConversation(listingId, userA, userB) {
  const convId = convIdFor(listingId, userA, userB);
  if (!convId) return [];
  return await loadConversation(convId);
}

export async function sendMessage({ listingId, from, to, text }) {
  if (!listingId || !from || !to || !text) return null;
  const convId = convIdFor(listingId, from, to);
  if (!convId) return null;

  await loadConversation(convId);

  const msg = {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 8),
    listingId,
    from,
    to,
    text,
    time: new Date().toISOString(),
    delivered: false,
  };

  cache[convId].push(msg);
  await persistConversation(convId);
  notify(convId);

  // Simulate delivery ack (replace with server ack in production)
  setTimeout(async () => {
    const conv = cache[convId] || [];
    const idx = conv.findIndex((m) => m.id === msg.id);
    if (idx !== -1) {
      conv[idx] = { ...conv[idx], delivered: true };
      await persistConversation(convId);
      notify(convId);
    }
  }, 300);

  return msg;
}

export function subscribeConversation(listingId, userA, userB, callback) {
  const convId = convIdFor(listingId, userA, userB);
  if (!convId) return () => {};
  if (!subscribers[convId]) subscribers[convId] = new Set();
  subscribers[convId].add(callback);

  loadConversation(convId).then((msgs) => callback((msgs || []).slice()));

  return () => {
    subscribers[convId].delete(callback);
    if (subscribers[convId] && subscribers[convId].size === 0) {
      delete subscribers[convId];
    }
  };
}

export async function clearConversation(listingId, userA, userB) {
  const convId = convIdFor(listingId, userA, userB);
  if (!convId) return;
  cache[convId] = [];
  await persistConversation(convId);
  notify(convId);
}
