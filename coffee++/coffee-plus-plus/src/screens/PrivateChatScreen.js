// src/screens/PrivateChatScreen.js
import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput, KeyboardAvoidingView, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { sendMessage, subscribeConversation, getConversation } from "../utils/ChatStore";

export default function PrivateChatScreen({ route, navigation }) {
  const { listingId, toUserId, toUserName, currentUserId: routeCurrentUserId } = route.params || {};
  // Use passed currentUserId (from MarketHomeScreen) or fallback to "me"
  const currentUserId = routeCurrentUserId || "me";

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const flatRef = useRef(null);

  useEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    if (!listingId || !toUserId || !currentUserId) return;

    const unsub = subscribeConversation(listingId, currentUserId, toUserId, (msgs) => {
      setMessages(msgs);
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 80);
    });

    getConversation(listingId, currentUserId, toUserId).then((msgs) => {
      setMessages(msgs || []);
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 80);
    });

    return () => unsub();
  }, [listingId, toUserId, currentUserId]);

  const send = async () => {
    if (!text.trim() || !listingId || !toUserId || !currentUserId) return;
    const payload = { listingId, from: currentUserId, to: toUserId, text: text.trim() };
    setText("");
    await sendMessage(payload);
    // subscription will update messages and delivered flag when simulated ack arrives
  };

  const renderItem = ({ item }) => {
    const isMe = item.from === currentUserId;
    return (
      <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
        <View style={[styles.msgBubble, isMe ? styles.msgBubbleMe : styles.msgBubbleThem]}>
          <Text style={isMe ? styles.msgTextMe : styles.msgTextThem}>{item.text}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 6 }}>
            <Text style={{ fontSize: 10, color: "#999", marginRight: 6 }}>{new Date(item.time).toLocaleTimeString()}</Text>
            {isMe ? (
              item.delivered ? (
                <Ionicons name="checkmark-done" size={14} color="#1B4332" />
              ) : (
                <Ionicons name="checkmark" size={14} color="#999" />
              )
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{toUserName || "Private Chat"}</Text>
      </View>

      <FlatList
        ref={flatRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ padding: 12 }}
      />

      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Type a message..."
          value={text}
          onChangeText={setText}
          multiline
        />
        <TouchableOpacity style={styles.sendBtn} onPress={send}>
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingVertical: 14, paddingHorizontal: 12, backgroundColor: "#1B4332" },
  headerTitle: { color: "#fff", fontWeight: "800", fontSize: 18, marginLeft: 12 },
  composer: { flexDirection: "row", padding: 8, borderTopWidth: 1, borderColor: "#eee", backgroundColor: "#fff", alignItems: "center" },
  input: { flex: 1, borderWidth: 1, borderColor: "#ddd", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, backgroundColor: "#fff" },
  sendBtn: { backgroundColor: "#1B4332", padding: 10, borderRadius: 20 },
  msgRow: { marginVertical: 6 },
  msgRowLeft: { alignSelf: "flex-start" },
  msgRowRight: { alignSelf: "flex-end" },
  msgBubble: { maxWidth: "80%", padding: 10, borderRadius: 12 },
  msgBubbleMe: { backgroundColor: "#1B4332" },
  msgBubbleThem: { backgroundColor: "#eee" },
  msgTextMe: { color: "#fff" },
  msgTextThem: { color: "#333" },
  msgTime: { fontSize: 10, color: "#999", marginTop: 6, textAlign: "right" },
});
