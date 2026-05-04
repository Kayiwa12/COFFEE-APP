// src/screens/AskBotanistScreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Video } from "expo-av";

export default function AskBotanistScreen({ navigation }) {
  const [messages, setMessages] = useState([
    { id: "b1", sender: "Botanist", text: "👩‍🔬 Welcome! Ask me about your coffee plants.", time: "08:00 PM" },
  ]);
  const [input, setInput] = useState("");

  const addMessage = (sender, text, media, type) => {
    const now = new Date();
    const newMsg = {
      id: Date.now().toString(),
      sender,
      text,
      media,
      type,
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  const sendMessage = () => {
    if (input.trim() === "") return;
    addMessage("Farmer", input.trim(), null, null);
    setInput("");
    // Simulate botanist reply
    setTimeout(() => {
      addMessage("Botanist", "Yellow spots may indicate magnesium deficiency. Try foliar spray with Epsom salts.", null, null);
    }, 1000);
  };

  const sendMediaMessage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "Please allow access to your media library.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 1,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      addMessage("Farmer", null, asset.uri, asset.type);
      setTimeout(() => {
        addMessage("Botanist", "Thanks for the photo. This looks like leaf rust infection. Consider copper-based fungicide.", null, null);
      }, 1500);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate("Home")}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ask Botanist</Text>
      </View>

      {/* Conversation */}
      <FlatList
        data={messages}
        keyExtractor={(msg) => msg.id}
        renderItem={({ item }) => (
          <View
            style={[
              styles.messageCard,
              item.sender === "Farmer" ? styles.farmerMsg : styles.botanistMsg,
            ]}
          >
            {item.text && <Text style={styles.messageText}>{item.text}</Text>}
            {item.media && item.type === "image" && (
              <Image source={{ uri: item.media }} style={styles.media} />
            )}
            {item.media && item.type === "video" && (
              <Video source={{ uri: item.media }} style={styles.media} useNativeControls resizeMode="contain" />
            )}
            <Text style={styles.messageTime}>{item.time}</Text>
          </View>
        )}
        style={styles.chatList}
      />

      {/* Input row */}
      <View style={styles.inputRow}>
        <TouchableOpacity style={styles.uploadButton} onPress={sendMediaMessage}>
          <Ionicons name="attach" size={22} color="#1B4332" />
        </TouchableOpacity>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask your question..."
        />
        <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Download button */}
      <TouchableOpacity style={styles.downloadButton}>
        <Ionicons name="download" size={20} color="#fff" />
        <Text style={styles.downloadText}>Download Report</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ECE5DD" },
  header: {
    backgroundColor: "#1B4332",
    height: 90,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
  },
  headerTitle: { fontSize: 22, fontWeight: "700", color: "#fff", marginLeft: 10 },
  chatList: { flex: 1, padding: 10 },
  messageCard: { maxWidth: "80%", padding: 10, borderRadius: 12, marginVertical: 5 },
  farmerMsg: { backgroundColor: "#DCF8C6", alignSelf: "flex-end" },
  botanistMsg: { backgroundColor: "#fff", alignSelf: "flex-start", borderWidth: 1, borderColor: "#ddd" },
  messageText: { fontSize: 14, color: "#333" },
  messageTime: { fontSize: 11, color: "#555", marginTop: 4, alignSelf: "flex-end" },
  media: { width: 220, height: 160, borderRadius: 10, marginTop: 6 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#ECE5DD",
    gap: 8,
  },
  uploadButton: { paddingHorizontal: 6, paddingVertical: 6 },
  input: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 20, paddingHorizontal: 12, backgroundColor: "#fff" },
  sendButton: {
    backgroundColor: "#1B4332",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  downloadButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1B4332",
    margin: 10,
    padding: 12,
    borderRadius: 10,
    justifyContent: "center",
  },
  downloadText: { color: "#fff", fontWeight: "600", marginLeft: 8 },
});
