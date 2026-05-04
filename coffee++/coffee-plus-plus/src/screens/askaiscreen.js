// src/screens/askaiscreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  Dimensions,
  Platform,
  SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Point this to your running server
const SERVER_URL = "http://10.26.3.166:4000";

export default function AskAIScreen({ navigation }) {
  const [messages, setMessages] = useState([
    {
      id: "m1",
      sender: "bot",
      type: "text",
      text: "Hi — ask me anything about coffee: cultivation, pests, diseases, processing, roasting, or brewing. Tell me the disease name or describe the problem.",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const callAskEndpoint = async ({ question }) => {
    const resp = await fetch(`${SERVER_URL}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`Server error ${resp.status}: ${txt}`);
    }
    return resp.json();
  };

  const sendTextMessage = async () => {
    if (!input.trim() || loading) return;
    const userText = input.trim();
    const userMsg = {
      id: Date.now().toString(),
      sender: "user",
      type: "text",
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((p) => [...p, userMsg]);
    setInput("");
    setLoading(true);

    const analyzingMsg = {
      id: Date.now().toString() + "a",
      sender: "bot",
      type: "analyzing",
      text: "Thinking...",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((p) => [...p, analyzingMsg]);

    try {
      const result = await callAskEndpoint({ question: userText });
      setMessages((prev) => prev.filter((m) => m.id !== analyzingMsg.id));

      const botMsg = {
        id: Date.now().toString() + "b",
        sender: "bot",
        type: "text",
        text: result.answer || "I couldn't generate an answer right now.",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((p) => [...p, botMsg]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== analyzingMsg.id));
      console.warn("ask failed", err);
      const botMsg = {
        id: Date.now().toString() + "err",
        sender: "bot",
        type: "text",
        text: "Sorry, I couldn't reach the server. Try again later.",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((p) => [...p, botMsg]);
    } finally {
      setLoading(false);
    }
  };

  const renderItem = ({ item }) => {
    if (item.type === "text" || item.type === "analyzing") {
      return (
        <View style={[styles.messageRow, item.sender === "user" ? styles.userRow : styles.botRow]}>
          <View style={[styles.bubble, item.sender === "user" ? styles.userBubble : styles.botBubble]}>
            <Text style={item.sender === "user" ? styles.userText : styles.botText}>{item.text}</Text>
            <Text style={styles.timeText}>{item.time}</Text>
          </View>
        </View>
      );
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ask AI</Text>
        <View style={styles.headerRight}>
          <Image source={require("../../assets/botanist-avatar.jpg")} style={styles.avatar} />
        </View>
      </View>

      <FlatList data={messages} keyExtractor={(m) => m.id} renderItem={renderItem} contentContainerStyle={styles.chatList} />

      <View style={styles.quickReplies}>
        {["How to treat leaf rust", "Prevention tips", "Best roast profile"].map((q) => (
          <TouchableOpacity
            key={q}
            style={styles.quickChip}
            onPress={() => {
              setInput(q);
              setTimeout(() => sendTextMessage(), 250);
            }}
          >
            <Text style={styles.quickText}>{q}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Type a coffee question or disease name..."
          placeholderTextColor="#888"
          returnKeyType="send"
          onSubmitEditing={sendTextMessage}
          editable={!loading}
        />

        <TouchableOpacity style={[styles.sendButton, loading ? { opacity: 0.6 } : null]} onPress={sendTextMessage} disabled={loading}>
          <Ionicons name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* Styles */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F8" },
  header: {
    height: 88,
    backgroundColor: "#1B4332",
    paddingHorizontal: 14,
    paddingTop: Platform.OS === "ios" ? 36 : 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  headerRight: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18 },

  chatList: { padding: 12, paddingBottom: 8 },

  messageRow: { marginVertical: 6 },
  userRow: { alignItems: "flex-end" },
  botRow: { alignItems: "flex-start" },

  bubble: {
    maxWidth: SCREEN_WIDTH * 0.78,
    padding: 12,
    borderRadius: 12,
  },
  userBubble: { backgroundColor: "#DCF8C6", borderBottomRightRadius: 6 },
  botBubble: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#eee" },

  userText: { color: "#333", fontSize: 14 },
  botText: { color: "#333", fontSize: 14 },
  timeText: { fontSize: 11, color: "#777", marginTop: 6, alignSelf: "flex-end" },

  quickReplies: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  quickChip: {
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    marginRight: 8,
  },
  quickText: { color: "#1B4332", fontWeight: "600" },

  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#eee",
    backgroundColor: "#fff",
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    paddingHorizontal: 14,
    backgroundColor: "#fff",
    color: "#222",
  },
  sendButton: {
    marginLeft: 8,
    backgroundColor: "#1B4332",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
