// src/screens/BotanistInboxScreen.js
import React, { useEffect, useState } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { CONV_KEY, LOCAL_ID_KEY } from "../constants/storage";
import { AppEvents } from "../utils/events";
import { db } from "../firebase";
import { collection, onSnapshot, doc, getDoc } from "firebase/firestore";

export default function BotanistInboxScreen({ navigation }) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingFor, setDownloadingFor] = useState(null);

  useEffect(() => {
    // subscribe to the conversations collection in Firestore
    setLoading(true);
    const collRef = collection(db, "conversations");
    const unsub = onSnapshot(collRef, (snapshot) => {
      const list = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        const conv = data.messages || [];
        const last = conv[conv.length - 1] || {};
        list.push({
          userId: docSnap.id,
          lastText: last.text || (last.media ? "[media]" : "No messages"),
          lastTime: last.time || "",
          count: conv.length,
        });
      });
      list.sort((a, b) => (a.lastTime < b.lastTime ? 1 : -1));
      setConversations(list);
      setLoading(false);
    }, (err) => {
      console.warn("onSnapshot error", err);
      setLoading(false);
    });

    // also load local copy initially
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(CONV_KEY);
        const all = raw ? JSON.parse(raw) : {};
        const localList = Object.keys(all).map((uid) => {
          const conv = all[uid] || [];
          const last = conv[conv.length - 1] || {};
          return { userId: uid, lastText: last.text || (last.media ? "[media]" : "No messages"), lastTime: last.time || "", count: conv.length };
        });
        setConversations((prev) => {
          // merge local and remote (remote will replace when snapshot arrives)
          const merged = [...localList, ...prev];
          const map = new Map();
          merged.forEach((i) => map.set(i.userId, i));
          return Array.from(map.values());
        });
      } catch (e) {
        console.warn("local load error", e);
      }
    })();

    return () => unsub();
  }, []);

  const openChat = (userId) => navigation.navigate("BotanistChat", { userId });

  const buildHtmlForPdf = (conv, title = "Conversation") => {
    const rows = conv.map((m) => {
      const who = (m.sender || "User");
      const text = m.text ? `<div style="margin:6px 0;line-height:1.3">${m.text}</div>` : "";
      const media = m.media ? `<div style="margin:6px 0;"><a href="${m.media}">[media]</a></div>` : "";
      return `<div style="margin-bottom:10px;"><strong>${who}</strong> <span style="color:#666;font-size:12px"> ${m.time || ""}</span>${text}${media}</div>`;
    }).join("");
    return `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head><body style="font-family: Arial, Helvetica, sans-serif; padding:18px;"><h2 style="color:#1B4332">${title}</h2><div>${rows}</div></body></html>`;
  };

  const downloadConversationPdf = async (userId) => {
    try {
      setDownloadingFor(userId);
      const docRef = doc(db, "conversations", userId);
      const snap = await getDoc(docRef);
      const data = snap.exists() ? snap.data() : {};
      const conv = data.messages || [];
      if (!conv.length) { Alert.alert("No messages", "This conversation has no messages to download."); setDownloadingFor(null); return; }
      const html = buildHtmlForPdf(conv, `Conversation - ${userId}`);
      const { uri } = await Print.printToFileAsync({ html });
      if (Platform.OS === "web") { Alert.alert("Download ready", "Open the printed file in the browser to save as PDF."); }
      else { await Sharing.shareAsync(uri, { mimeType: "application/pdf" }); }
    } catch (err) {
      console.warn("downloadConversationPdf error", err);
      Alert.alert("Error", "Could not create PDF. Try again.");
    } finally { setDownloadingFor(null); }
  };

  const renderItem = ({ item }) => (
    <View style={styles.rowWrap}>
      <TouchableOpacity style={styles.row} onPress={() => openChat(item.userId)}>
        <View style={styles.avatar}><Ionicons name="person" size={22} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.userId}</Text>
          <Text style={styles.preview} numberOfLines={1}>{item.lastText}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.time}>{item.lastTime}</Text>
          <View style={{ height: 6 }} />
          <Text style={styles.count}>{item.count} msgs</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.rowActions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => downloadConversationPdf(item.userId)}>
          {downloadingFor === item.userId ? <ActivityIndicator color="#fff" /> : <Ionicons name="download" size={18} color="#fff" />}
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Botanist Inbox</Text>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={() => { /* manual refresh triggers snapshot anyway */ }} style={{ marginRight: 12 }}>
            <Ionicons name="refresh" size={20} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity onPress={async () => {
            try { await AsyncStorage.removeItem(CONV_KEY); await AsyncStorage.removeItem(LOCAL_ID_KEY); Alert.alert("Cleared", "Local storage cleared."); }
            catch (e) { console.warn("clear error", e); Alert.alert("Error", "Could not clear storage."); }
          }} style={{ marginRight: 12 }}>
            <Ionicons name="trash" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}><ActivityIndicator size="large" color="#1B4332" /></View> :
        <FlatList data={conversations} keyExtractor={(i) => i.userId} renderItem={renderItem} contentContainerStyle={{ padding: 12 }} />
      }

      <TouchableOpacity style={styles.helpBtn} onPress={() => Alert.alert("Info", "Tap a row to reply or use the download icon to export a conversation as PDF.")}>
        <Ionicons name="help-circle" size={18} color="#fff" /><Text style={{ color: "#fff", marginLeft: 8 }}>Help</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: { backgroundColor: "#1B4332", padding: 14, paddingTop: 40, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  rowWrap: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderColor: "#f0f0f0" },
  row: { flex: 1, flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#1B4332", alignItems: "center", justifyContent: "center", marginRight: 12 },
  name: { fontWeight: "700", fontSize: 15 },
  preview: { color: "#666", marginTop: 4 },
  time: { color: "#999", fontSize: 12 },
  count: { color: "#1B4332", fontSize: 12, fontWeight: "700" },
  rowActions: { paddingRight: 12 },
  actionBtn: { backgroundColor: "#1B4332", padding: 8, borderRadius: 8 },
  helpBtn: { position: "absolute", right: 16, bottom: 24, backgroundColor: "#1B4332", padding: 12, borderRadius: 24, flexDirection: "row", alignItems: "center" },
});
