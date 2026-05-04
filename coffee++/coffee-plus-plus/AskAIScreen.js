// src/screens/askaiscreen.js
import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  Modal,
  Animated,
  Dimensions,
  Platform,
  SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function AskAIScreen({ navigation }) {
  const [messages, setMessages] = useState([
    {
      id: "m1",
      sender: "bot",
      type: "text",
      text: "Hi — send a photo or ask a question.",
      time: "08:00",
    },
  ]);
  const [input, setInput] = useState("");
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [pickedImage, setPickedImage] = useState(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const mockResult = {
    label: "Leaf Rust",
    confidence: 0.86,
    shortAdvice: "Remove heavily infected leaves and apply copper fungicide as directed.",
    imageUri: null,
    heatmapUri: null,
    sources: [
      { title: "FAO Leaf Rust Guide", url: "https://example.org/fao-leaf-rust" },
      { title: "University Extension", url: "https://example.org/extension" },
    ],
    steps: [
      { title: "Immediate", text: "Remove and destroy infected leaves." },
      { title: "Short term", text: "Apply copper fungicide every 7–14 days." },
      { title: "Long term", text: "Improve airflow and avoid overhead irrigation." },
    ],
  };

  const openImagePicker = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (!result.canceled) {
        const uri = result.assets[0].uri;
        setPickedImage(uri);
        setIsReviewOpen(true);
      }
    } catch (e) {
      console.warn("Image picker error", e);
    }
  };

  const sendTextMessage = () => {
    if (!input.trim()) return;
    const msg = {
      id: Date.now().toString(),
      sender: "user",
      type: "text",
      text: input.trim(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((p) => [...p, msg]);
    setInput("");
    setTimeout(() => {
      const botMsg = {
        id: Date.now().toString() + "b",
        sender: "bot",
        type: "text",
        text: "Short answer: try the prevention tips or upload a photo for diagnosis.",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((p) => [...p, botMsg]);
    }, 700);
  };

  const confirmImageSend = () => {
    setIsReviewOpen(false);
    const userMsg = {
      id: Date.now().toString(),
      sender: "user",
      type: "image",
      imageUri: pickedImage,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((p) => [...p, userMsg]);

    const analyzingMsg = {
      id: Date.now().toString() + "a",
      sender: "bot",
      type: "analyzing",
      text: "Analyzing image...",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setMessages((p) => [...p, analyzingMsg]);

    setTimeout(() => {
      setMessages((prev) => prev.filter((m) => m.id !== analyzingMsg.id));
      const resultMsg = {
        id: Date.now().toString() + "r",
        sender: "bot",
        type: "result",
        result: { ...mockResult, imageUri: pickedImage },
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((p) => [...p, resultMsg]);
      setSelectedResult(resultMsg.result);
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    }, 1200);
  };

  const openDetails = (result) => {
    setSelectedResult(result);
    setIsDetailsOpen(true);
  };

  const renderItem = ({ item }) => <MessageBubble item={item} onOpenDetails={openDetails} />;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ask AI</Text>
        <View style={styles.headerRight}>
          <Image source={require("../assets/botanist-avatar.jpg")} style={styles.avatar} />
        </View>
      </View>

      <FlatList data={messages} keyExtractor={(m) => m.id} renderItem={renderItem} contentContainerStyle={styles.chatList} />

      <View style={styles.quickReplies}>
        {["How to treat?", "Prevention", "Show sources"].map((q) => (
          <TouchableOpacity
            key={q}
            style={styles.quickChip}
            onPress={() => {
              setMessages((p) => [
                ...p,
                {
                  id: Date.now().toString(),
                  sender: "user",
                  type: "text",
                  text: q,
                  time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ]);
              setTimeout(() => {
                setMessages((p) => [
                  ...p,
                  {
                    id: Date.now().toString() + "b",
                    sender: "bot",
                    type: "text",
                    text: "Short answer for " + q,
                    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  },
                ]);
              }, 600);
            }}
          >
            <Text style={styles.quickText}>{q}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.inputRow}>
        <TouchableOpacity onPress={openImagePicker} style={styles.uploadButton} activeOpacity={0.85}>
          <View style={styles.uploadCircle}>
            <Ionicons name="camera" size={18} color="#fff" />
          </View>
        </TouchableOpacity>

        <TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Ask about this leaf or type a question..." placeholderTextColor="#888" />

        <TouchableOpacity style={styles.sendButton} onPress={sendTextMessage}>
          <Ionicons name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      <Modal visible={isReviewOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.reviewModal}>
            <Text style={styles.modalTitle}>Review photo</Text>
            {pickedImage ? (
              <Image source={{ uri: pickedImage }} style={styles.reviewImage} />
            ) : (
              <Image source={require("../assets/placeholder.jpeg")} style={styles.reviewImage} />
            )}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtn} onPress={() => setIsReviewOpen(false)}>
                <Text style={styles.modalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalPrimary]} onPress={confirmImageSend}>
                <Text style={[styles.modalBtnText, { color: "#fff" }]}>Send for analysis</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={isDetailsOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.detailsModal}>
            <View style={styles.detailsHeader}>
              <Text style={styles.detailsTitle}>{selectedResult?.label}</Text>
              <TouchableOpacity onPress={() => setIsDetailsOpen(false)}>
                <Ionicons name="close" size={22} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.detailsBody}>
              {selectedResult?.imageUri ? (
                <Image source={{ uri: selectedResult.imageUri }} style={styles.detailsImage} />
              ) : (
                <Image source={require("../assets/placeholder.jpeg")} style={styles.detailsImage} />
              )}
              <Text style={styles.detailsConfidence}>Confidence {Math.round((selectedResult?.confidence || 0) * 100)}%</Text>
              <Text style={styles.detailsAdvice}>{selectedResult?.shortAdvice}</Text>

              <Text style={styles.sectionHeading}>Steps</Text>
              {selectedResult?.steps?.map((s, i) => (
                <View key={i} style={styles.stepRow}>
                  <View style={styles.stepIndex}>
                    <Text style={styles.stepIndexText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle}>{s.title}</Text>
                    <Text style={styles.stepText}>{s.text}</Text>
                  </View>
                </View>
              ))}

              <Text style={styles.sectionHeading}>Sources</Text>
              {selectedResult?.sources?.map((src, i) => (
                <Text key={i} style={styles.sourceText}>
                  • {src.title}
                </Text>
              ))}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* MessageBubble component */
function MessageBubble({ item, onOpenDetails }) {
  if (item.type === "text") {
    return (
      <View style={[styles.messageRow, item.sender === "user" ? styles.userRow : styles.botRow]}>
        <View style={[styles.bubble, item.sender === "user" ? styles.userBubble : styles.botBubble]}>
          <Text style={item.sender === "user" ? styles.userText : styles.botText}>{item.text}</Text>
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
      </View>
    );
  }

  if (item.type === "image") {
    return (
      <View style={[styles.messageRow, styles.userRow]}>
        <View style={styles.imageBubble}>
          <Image source={item.imageUri ? { uri: item.imageUri } : require("../assets/placeholder.jpeg")} style={styles.imageThumb} />
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
      </View>
    );
  }

  if (item.type === "analyzing") {
    return (
      <View style={[styles.messageRow, styles.botRow]}>
        <View style={[styles.bubble, styles.botBubble]}>
          <Text style={styles.botText}>{item.text}</Text>
        </View>
      </View>
    );
  }

  if (item.type === "result") {
    return (
      <View style={[styles.messageRow, styles.botRow]}>
        <View style={styles.resultWrapper}>
          <ResultCard result={item.result} onOpenDetails={() => onOpenDetails(item.result)} />
          <Text style={styles.timeText}>{item.time}</Text>
        </View>
      </View>
    );
  }

  return null;
}

/* ResultCard component */
function ResultCard({ result, onOpenDetails }) {
  return (
    <Animated.View style={styles.resultCard}>
      <View style={styles.resultTop}>
        <View style={styles.resultBadge}>
          <Text style={styles.resultLabel}>{result.label}</Text>
        </View>
        <Text style={styles.resultConfidence}>{Math.round(result.confidence * 100)}%</Text>
      </View>

      <View style={styles.resultBody}>
        <Image source={result.imageUri ? { uri: result.imageUri } : require("../assets/placeholder.jpeg")} style={styles.resultImage} />
        <View style={styles.resultRight}>
          <Text style={styles.resultAdvice}>{result.shortAdvice}</Text>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionChip} onPress={onOpenDetails}>
              <Ionicons name="document-text" size={16} color="#1B4332" />
              <Text style={styles.actionText}>More details</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionChip}>
              <Ionicons name="leaf" size={16} color="#1B4332" />
              <Text style={styles.actionText}>Prevention</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Animated.View>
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

  imageBubble: {
    backgroundColor: "transparent",
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
  },
  imageThumb: { width: 220, height: 160, borderRadius: 12 },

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
  uploadButton: { marginRight: 8 },
  uploadCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#1B4332",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 4,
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

  resultWrapper: { maxWidth: SCREEN_WIDTH * 0.86 },
  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#eee",
    width: SCREEN_WIDTH * 0.86,
  },
  resultTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  resultBadge: { backgroundColor: "rgba(27,67,50,0.08)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20 },
  resultLabel: { color: "#1B4332", fontWeight: "700" },
  resultConfidence: { color: "#666", fontWeight: "600" },

  resultBody: { flexDirection: "row", marginTop: 10 },
  resultImage: { width: 120, height: 90, borderRadius: 8, marginRight: 10 },
  resultRight: { flex: 1 },
  resultAdvice: { color: "#333", fontSize: 13, marginBottom: 8 },

  actionRow: { flexDirection: "row" },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(27,67,50,0.06)",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  actionText: { color: "#1B4332", marginLeft: 6, fontWeight: "600" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  reviewModal: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
  },
  modalTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  reviewImage: { width: "100%", height: 320, borderRadius: 10, marginBottom: 12 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end" },
  modalBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8 },
  modalPrimary: { backgroundColor: "#1B4332" },
  modalBtnText: { color: "#1B4332", fontWeight: "700" },

  detailsModal: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    maxHeight: "90%",
  },
  detailsHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  detailsTitle: { fontSize: 18, fontWeight: "800", color: "#1B4332" },
  detailsBody: { marginTop: 12 },
  detailsImage: { width: "100%", height: 220, borderRadius: 10, marginBottom: 10 },
  detailsConfidence: { color: "#666", marginBottom: 8 },
  detailsAdvice: { fontSize: 14, color: "#333", marginBottom: 12 },

  sectionHeading: { fontSize: 15, fontWeight: "700", color: "#1B4332", marginTop: 8, marginBottom: 6 },
  stepRow: { flexDirection: "row", marginBottom: 10 },
  stepIndex: { width: 30, height: 30, borderRadius: 16, backgroundColor: "#E9F6EE", alignItems: "center", justifyContent: "center", marginRight: 10 },
  stepIndexText: { color: "#1B4332", fontWeight: "700" },
  stepTitle: { fontWeight: "700", color: "#333" },
  stepText: { color: "#555" },

  sourceText: { color: "#555", marginBottom: 6 },
});
