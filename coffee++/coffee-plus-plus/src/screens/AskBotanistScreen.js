// src/screens/AskBotanistScreen.js
import React, { useState, useEffect, useContext } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Image, Alert, ActivityIndicator, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { AuthContext } from "../context/AuthProvider";
import { CONV_KEY, LOCAL_ID_KEY } from "../constants/storage";
import { AppEvents } from "../utils/events";
import { db } from "../firebase";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";

export default function AskBotanistScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const [userId, setUserId] = useState(null);
  const displayName = user?.firstName || user?.username || "Farmer";

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const paramId = route?.params?.userId ?? null;
    if (paramId) setUserId(String(paramId));
    (async () => {
      if (!paramId) {
        if (user?.id) setUserId(String(user.id));
        else {
          try {
            let localId = await AsyncStorage.getItem(LOCAL_ID_KEY);
            if (!localId) {
              localId = `local_${Date.now()}`;
              await AsyncStorage.setItem(LOCAL_ID_KEY, localId);
            }
            setUserId(localId);
          } catch (err) {
            console.warn("fallback id error", err);
            setUserId(`local_${Date.now()}`);
          }
        }
      }
    })();
  }, [route?.params, user]);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const conv = await loadConversation(userId);
      setMessages(conv);
    })();

    const onUpdate = (uid) => {
      if (uid === userId) {
        loadConversation(userId).then(setMessages).catch((e) => console.warn(e));
      }
    };
    AppEvents.on("conversation:updated", onUpdate);
    return () => AppEvents.off("conversation:updated", onUpdate);
  }, [userId]);

  const loadConversation = async (uid) => {
    try {
      const raw = await AsyncStorage.getItem(CONV_KEY);
      const all = raw ? JSON.parse(raw) : {};
      return all[uid] || [
        {
          id: "b1",
          sender: "Botanist",
          text: "👩‍🔬 Welcome! Ask me about your coffee plants.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ];
    } catch (e) {
      console.warn("loadConversation error", e);
      return [];
    }
  };

  const saveConversation = async (uid, conv) => {
    try {
      const raw = await AsyncStorage.getItem(CONV_KEY);
      const all = raw ? JSON.parse(raw) : {};
      all[uid] = conv;
      await AsyncStorage.setItem(CONV_KEY, JSON.stringify(all));

      try {
        const docRef = doc(db, "conversations", uid);
        setDoc(docRef, { messages: conv, lastUpdated: serverTimestamp() }, { merge: true }).catch((err) => {
          console.warn("Background conversation save failed", err);
        });
      } catch (err) {
        console.warn("Firestore save error", err);
      }

      AppEvents.emit("conversation:updated", uid);
      console.log(`[AskBotanist] saved conversation for ${uid}, messages=${conv.length}`);
    } catch (e) {
      console.warn("saveConversation error", e);
    }
  };

  const addMessageLocal = async (sender, text, media, type) => {
    const now = new Date();
    const newMsg = {
      id: Date.now().toString(),
      sender,
      text,
      media,
      type,
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const next = [...messages, newMsg];
    setMessages(next);
    if (userId) await saveConversation(userId, next);
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      await addMessageLocal(displayName, input.trim(), null, null);
      setInput("");
    } catch (err) {
      console.warn("sendMessage error", err);
      Alert.alert("Error", "Could not send message.");
    } finally {
      setLoading(false);
    }
  };

  const sendMediaMessage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Please allow access to your media library.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 0.8,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        const type = asset.type || (asset.uri && asset.uri.endsWith(".mp4") ? "video" : "image");
        await addMessageLocal(displayName, null, asset.uri, type);
      }
    } catch (err) {
      console.warn("sendMediaMessage error", err);
      Alert.alert("Error", "Could not pick media. Try again.");
    }
  };

  const renderItem = ({ item }) => (
    <View style={[styles.messageCard, item.sender === displayName ? styles.farmerMsg : styles.botanistMsg]}>
      {item.text ? <Text style={styles.messageText}>{item.text}</Text> : null}
      {item.media && item.type === "image" ? <Image source={{ uri: item.media }} style={styles.media} /> : null}
      <Text style={styles.messageTime}>{item.time}</Text>
    </View>
  );

  const escapeHtml = (unsafe) => {
    if (!unsafe) return "";
    return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  };

  const buildHtmlForPdf = (conv, title = "Chat with Botanist") => {
    const rows = conv
      .map((m) => {
        const who = m.sender === displayName ? "You" : m.sender;
        const text = m.text ? `<div style="margin:6px 0;line-height:1.3">${escapeHtml(m.text)}</div>` : "";
        const media = m.media ? `<div style="margin:6px 0;"><a href="${m.media}">[media]</a></div>` : "";
        return `<div style="margin-bottom:10px;"><strong>${escapeHtml(who)}</strong> <span style="color:#666;font-size:12px"> ${escapeHtml(m.time)}</span>${text}${media}</div>`;
      })
      .join("");
    return `
      <html>
        <head><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
        <body style="font-family: Arial, Helvetica, sans-serif; padding:18px;">
          <h2 style="color:#1B4332">${escapeHtml(title)}</h2>
          <div>${rows}</div>
        </body>
      </html>
    `;
  };

  const downloadChatAsPDF = async () => {
    if (!messages || messages.length === 0) {
      Alert.alert("No messages", "There are no messages to download.");
      return;
    }
    setDownloading(true);
    try {
      const html = buildHtmlForPdf(messages, `Chat - ${displayName}`);
      const { uri } = await Print.printToFileAsync({ html });
      if (Platform.OS === "web") {
        Alert.alert("Download ready", "Open the printed file in the browser to save as PDF.");
      } else {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
      }
    } catch (err) {
      console.warn("downloadChatAsPDF error", err);
      Alert.alert("Error", "Could not create PDF. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color="#fff" /></TouchableOpacity>
        <Text style={styles.headerTitle}>Ask Botanist</Text>
        <TouchableOpacity onPress={downloadChatAsPDF} style={{ opacity: downloading ? 0.6 : 1 }}>
          {downloading ? <ActivityIndicator color="#fff" /> : <Ionicons name="download" size={22} color="#fff" />}
        </TouchableOpacity>
      </View>

      <FlatList data={messages} keyExtractor={(msg) => msg.id} renderItem={renderItem} style={styles.chatList} contentContainerStyle={{ paddingBottom: 12 }} />

      <View style={styles.inputRow}>
        <TouchableOpacity onPress={sendMediaMessage} activeOpacity={0.8}><View style={styles.uploadCircle}><Ionicons name="attach" size={18} color="#fff" /></View></TouchableOpacity>

        <TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Ask your question..." placeholderTextColor="#666" />

        <TouchableOpacity style={styles.sendButton} onPress={sendMessage} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ECE5DD" },
  header: { backgroundColor: "#1B4332", height: 90, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, justifyContent: "space-between" },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#fff" },
  chatList: { flex: 1, padding: 10 },
  messageCard: { maxWidth: "80%", padding: 10, borderRadius: 12, marginVertical: 6 },
  farmerMsg: { backgroundColor: "#DCF8C6", alignSelf: "flex-end" },
  botanistMsg: { backgroundColor: "#fff", alignSelf: "flex-start", borderWidth: 1, borderColor: "#ddd" },
  messageText: { fontSize: 14, color: "#333" },
  messageTime: { fontSize: 11, color: "#555", marginTop: 6, alignSelf: "flex-end" },
  media: { width: 220, height: 160, borderRadius: 10, marginTop: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", padding: 10, borderTopWidth: 1, borderColor: "#ddd", backgroundColor: "#ECE5DD" },
  uploadCircle: { backgroundColor: "#1B4332", width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginRight: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 20, paddingHorizontal: 12, backgroundColor: "#fff", height: 44 },
  sendButton: { backgroundColor: "#1B4332", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 24, alignItems: "center", justifyContent: "center", marginLeft: 8 },
});
