// src/screens/BotanistChatScreen.js
import React, { useEffect, useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Image, Alert, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { db } from "../firebase";
import { doc, setDoc, getDoc, serverTimestamp, onSnapshot } from "firebase/firestore";
import { CONV_KEY } from "../constants/storage";
import { AppEvents } from "../utils/events";

export default function BotanistChatScreen({ route, navigation }) {
  const userId = route?.params?.userId ?? null;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!userId) {
      Alert.alert("Error", "No conversation selected.");
      navigation.goBack();
      return;
    }
    navigation.setOptions({ title: `Chat: ${userId}` });

    const docRef = doc(db, "conversations", userId);
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const conv = data.messages || [];
          setMessages(conv);
          (async () => {
            try {
              const raw = await AsyncStorage.getItem(CONV_KEY);
              const all = raw ? JSON.parse(raw) : {};
              all[userId] = conv;
              await AsyncStorage.setItem(CONV_KEY, JSON.stringify(all));
            } catch (e) {
              console.warn("local persist error", e);
            }
          })();
        } else {
          (async () => {
            try {
              const raw = await AsyncStorage.getItem(CONV_KEY);
              const all = raw ? JSON.parse(raw) : {};
              setMessages(all[userId] || []);
            } catch (e) {
              console.warn("load local conv error", e);
            }
          })();
        }
      },
      (err) => {
        console.warn("conversation onSnapshot error", err);
      }
    );

    return () => unsub();
  }, [userId]);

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
      } catch (e) {
        console.warn("saveConversation firestore error", e);
      }
      AppEvents.emit("conversation:updated", uid);
    } catch (e) {
      console.warn("saveConversation error", e);
    }
  };

  const sendReply = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      const now = new Date();
      const newMsg = {
        id: Date.now().toString(),
        sender: "Botanist",
        text: input.trim(),
        media: null,
        type: null,
        time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      const next = [...messages, newMsg];
      setMessages(next);
      setInput("");
      await saveConversation(userId, next);
    } catch (err) {
      console.warn("sendReply error", err);
      Alert.alert("Error", "Could not send reply.");
    } finally {
      setLoading(false);
    }
  };

  const sendMediaReply = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Please allow access to your media library.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.All, quality: 0.8 });
      if (!result.canceled) {
        const asset = result.assets[0];
        const type = asset.type || (asset.uri && asset.uri.endsWith(".mp4") ? "video" : "image");
        const now = new Date();
        const newMsg = {
          id: Date.now().toString(),
          sender: "Botanist",
          text: null,
          media: asset.uri,
          type,
          time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        const next = [...messages, newMsg];
        setMessages(next);
        await saveConversation(userId, next);
      }
    } catch (err) {
      console.warn("sendMediaReply error", err);
      Alert.alert("Error", "Could not pick media. Try again.");
    }
  };

  const renderItem = ({ item }) => (
    <View style={[styles.messageCard, item.sender === "Botanist" ? styles.botanistMsg : styles.farmerMsg]}>
      {item.text ? <Text style={styles.messageText}>{item.text}</Text> : null}
      {item.media && item.type === "image" ? <Image source={{ uri: item.media }} style={styles.media} /> : null}
      <Text style={styles.messageTime}>{item.time}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={24} color="#fff" /></TouchableOpacity>
        <Text style={styles.headerTitle}>{userId}</Text>
        <View style={{ width: 36 }} />
      </View>

      <FlatList data={messages} keyExtractor={(m) => m.id} renderItem={renderItem} contentContainerStyle={{ padding: 12 }} />

      <View style={styles.inputRow}>
        <TouchableOpacity onPress={sendMediaReply} activeOpacity={0.8}><View style={styles.uploadCircle}><Ionicons name="attach" size={18} color="#fff" /></View></TouchableOpacity>

        <TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Write a reply..." placeholderTextColor="#666" />

        <TouchableOpacity style={styles.sendButton} onPress={sendReply} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ECEFF1" },
  header: { backgroundColor: "#1B4332", height: 90, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, justifyContent: "space-between" },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#fff" },
  messageCard: { maxWidth: "80%", padding: 10, borderRadius: 12, marginVertical: 6 },
  botanistMsg: { backgroundColor: "#E8F5E9", alignSelf: "flex-end" },
  farmerMsg: { backgroundColor: "#fff", alignSelf: "flex-start", borderWidth: 1, borderColor: "#ddd" },
  messageText: { fontSize: 14, color: "#333" },
  messageTime: { fontSize: 11, color: "#555", marginTop: 6, alignSelf: "flex-end" },
  media: { width: 220, height: 160, borderRadius: 10, marginTop: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", padding: 10, borderTopWidth: 1, borderColor: "#ddd", backgroundColor: "#fff" },
  uploadCircle: { backgroundColor: "#1B4332", width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginRight: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 20, paddingHorizontal: 12, backgroundColor: "#fff", height: 44 },
  sendButton: { backgroundColor: "#1B4332", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 24, alignItems: "center", justifyContent: "center", marginLeft: 8 },
});
