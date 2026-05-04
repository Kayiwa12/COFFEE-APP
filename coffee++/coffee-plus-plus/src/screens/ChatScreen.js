// src/screens/ChatScreen.js
import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { Video } from "expo-av";

// Stable date key (YYYY-MM-DD)
const toDateKey = (date = new Date()) => date.toISOString().split("T")[0];

// WhatsApp-like date label
const formatDateLabel = (dateKey) => {
  const todayKey = toDateKey(new Date());
  const yesterdayKey = toDateKey(new Date(Date.now() - 86400000));
  if (dateKey === todayKey) return "Today";
  if (dateKey === yesterdayKey) return "Yesterday";
  const [y, m, d] = dateKey.split("-");
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function ChatScreen({ navigation }) {
  // Hooks always declared at top-level
  const [region, setRegion] = useState(null);
  const todayKey = toDateKey(new Date());
  const yesterdayKey = toDateKey(new Date(Date.now() - 86400000));

  const [messages, setMessages] = useState({
    Western: [
      { id: "w1", user: "Farmer W", text: "Hello from Western region!", time: "10:30 AM", dateKey: yesterdayKey },
      { id: "w2", user: "Farmer W", text: "Mulch helped during the dry spell.", time: "02:10 PM", dateKey: todayKey },
    ],
    Eastern: [
      { id: "e1", user: "Farmer E", text: "Eastern farmers unite 🌿", time: "11:00 AM", dateKey: todayKey },
    ],
    Central: [
      { id: "c1", user: "Farmer C", text: "Central region checking in!", time: "11:15 AM", dateKey: todayKey },
      { id: "c2", user: "Farmer C", text: "Shade trees improved yield.", time: "03:42 PM", dateKey: todayKey },
    ],
  });

  const [input, setInput] = useState("");

  // Sections for date separators
  const sections = useMemo(() => {
    if (!region) return [];
    const group = {};
    for (const msg of messages[region]) {
      (group[msg.dateKey] ||= []).push(msg);
    }
    return Object.keys(group)
      .sort()
      .map((dateKey) => ({ dateKey, items: group[dateKey] }));
  }, [messages, region]);

  const sendMessage = () => {
    if (!region || input.trim() === "") return;
    const now = new Date();
    const newMsg = {
      id: Date.now().toString(),
      user: "You",
      text: input.trim(),
      media: null,
      type: null,
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      dateKey: toDateKey(now),
    };
    setMessages((prev) => ({
      ...prev,
      [region]: [...prev[region], newMsg],
    }));
    setInput("");
  };

  // Request permission helper for media library
  const ensureMediaLibraryPermission = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    return status === "granted";
  };

  // Request permission helper for camera
  const ensureCameraPermission = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    return status === "granted";
  };

  // Pick from library (image or video)
  const pickFromLibrary = async () => {
    if (!region) return;
    const granted = await ensureMediaLibraryPermission();
    if (!granted) {
      Alert.alert("Permission required", "Please allow access to your media library.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 1,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      addMediaMessage(asset.uri, asset.type);
    }
  };

  // Capture from camera (image or video)
  const captureFromCamera = async () => {
    if (!region) return;
    const granted = await ensureCameraPermission();
    if (!granted) {
      Alert.alert("Permission required", "Please allow camera access.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 1,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      addMediaMessage(asset.uri, asset.type);
    }
  };

  // Add media message to state
  const addMediaMessage = (uri, type) => {
    const now = new Date();
    const newMsg = {
      id: Date.now().toString(),
      user: "You",
      text: null,
      media: uri,
      type: type || "image",
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      dateKey: toDateKey(now),
    };
    setMessages((prev) => ({
      ...prev,
      [region]: [...prev[region], newMsg],
    }));
  };

  // Show options to user: Camera or Library
  const onPressUpload = () => {
    Alert.alert(
      "Upload media",
      "Choose source",
      [
        { text: "Camera", onPress: captureFromCamera },
        { text: "Gallery", onPress: pickFromLibrary },
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true }
    );
  };

  // Region selector UI
  if (!region) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.navigate("Home")}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Coffee++ Chatroom</Text>
        </View>

        <Text style={styles.subtitle}>Choose Your Region</Text>

        {["Western", "Eastern", "Central"].map((r) => (
          <TouchableOpacity key={r} style={styles.regionCard} onPress={() => setRegion(r)}>
            <Text style={styles.regionText}>{r} Farmers</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  // Regional chat UI
  return (
    <View style={styles.chatContainer}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setRegion(null)}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{region} Farmers Chat</Text>
      </View>

      <View style={styles.pinnedCard}>
        <Ionicons name="person-circle" size={28} color="#1B4332" />
        <View>
          <Text style={styles.pinnedTitle}>Pinned Farmer</Text>
          <Text style={styles.pinnedText}>Moderator: Coffee Leaf Rust Alert 🚨</Text>
        </View>
      </View>

      <FlatList
        data={sections}
        keyExtractor={(s) => s.dateKey}
        renderItem={({ item }) => (
          <View>
            <View style={styles.dateSeparator}>
              <Text style={styles.dateText}>{formatDateLabel(item.dateKey)}</Text>
            </View>

            {item.items.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.messageCard,
                  msg.user === "You" ? styles.myMessage : styles.otherMessage,
                ]}
              >
                <Text style={styles.messageUser}>{msg.user}</Text>

                {msg.text && <Text style={styles.messageText}>{msg.text}</Text>}

                {msg.media && msg.type === "image" && (
                  <Image source={{ uri: msg.media }} style={styles.media} />
                )}

                {msg.media && msg.type === "video" && (
                  <Video
                    source={{ uri: msg.media }}
                    style={styles.media}
                    useNativeControls
                    resizeMode="contain"
                  />
                )}

                <Text style={styles.messageTime}>{msg.time}</Text>
              </View>
            ))}
          </View>
        )}
        style={styles.chatList}
      />

      <View style={styles.inputRow}>
        <TouchableOpacity style={styles.uploadButton} onPress={onPressUpload}>
          <Ionicons name="attach" size={22} color="#1B4332" />
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder={`Message ${region} farmers...`}
        />

        <TouchableOpacity style={styles.sendButton} onPress={sendMessage}>
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Region selector
  container: { flex: 1, backgroundColor: "#F8F9FA" },

  // Chat container (WhatsApp-like background)
  chatContainer: { flex: 1, backgroundColor: "#ECE5DD", paddingBottom: 10 },

  // Header (rectangular, bigger than cards)
  header: {
    backgroundColor: "#1B4332",
    height: 90,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
  },
  headerTitle: { fontSize: 22, fontWeight: "700", color: "#fff", marginLeft: 10 },

  subtitle: { fontSize: 18, fontWeight: "600", margin: 20, color: "#1B4332" },

  // Region cards (compact)
  regionCard: {
    backgroundColor: "#E9F5EC",
    padding: 20,
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 12,
    elevation: 2,
  },
  regionText: { fontSize: 18, fontWeight: "600", color: "#1B4332" },

  // Pinned announcement
  pinnedCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 12,
    margin: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    gap: 8,
  },
  pinnedTitle: { fontSize: 14, fontWeight: "700", color: "#1B4332" },
  pinnedText: { fontSize: 13, color: "#333" },

  // Date separator chip
  dateSeparator: {
    alignSelf: "center",
    backgroundColor: "#D3E4CD",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    marginVertical: 8,
  },
  dateText: { fontSize: 13, fontWeight: "600", color: "#1B4332" },

  // Message bubbles (WhatsApp style, smaller)
  chatList: { flex: 1, padding: 10 },
  messageCard: {
    maxWidth: "75%",
    padding: 8,
    borderRadius: 12,
    marginVertical: 3,
  },
  myMessage: { backgroundColor: "#DCF8C6", alignSelf: "flex-end" },
  otherMessage: {
    backgroundColor: "#fff",
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  messageUser: { fontSize: 12, fontWeight: "600", marginBottom: 2, color: "#1B4332" },
  messageText: { fontSize: 14, color: "#333" },
  messageTime: { fontSize: 11, color: "#555", marginTop: 2, alignSelf: "flex-end" },

  // Media styles
  media: {
    width: 220,
    height: 160,
    borderRadius: 10,
    marginTop: 6,
    backgroundColor: "#000",
  },

  // Input row
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#ECE5DD",
    gap: 8,
  },
  uploadButton: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
  },
  sendButton: {
    backgroundColor: "#1B4332",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
});
