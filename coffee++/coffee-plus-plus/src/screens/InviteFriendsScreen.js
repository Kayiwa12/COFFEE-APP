import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
  Share,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";

export default function InviteFriendsScreen({ navigation }) {
  const [referralCode] = useState("COFFEE-REF-1234"); // generate or fetch dynamically if needed
  const [message, setMessage] = useState(
    `Join me on Coffee++ to scan coffee leaves and get expert help. Use my code ${referralCode}`
  );

  const onShare = async () => {
    try {
      await Share.share({
        message,
      });
    } catch (error) {
      Alert.alert("Share failed", error.message);
    }
  };

  const copyCode = async () => {
    await Clipboard.setStringAsync(referralCode);
    Alert.alert("Copied", "Referral code copied to clipboard");
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invite Friends</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.title}>Share Coffee++ with friends</Text>
        <Text style={styles.subtitle}>
          Invite friends to join Coffee++ and earn credits when they sign up.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Your referral code</Text>
          <View style={styles.codeRow}>
            <Text style={styles.code}>{referralCode}</Text>
            <TouchableOpacity style={styles.copyBtn} onPress={copyCode}>
              <Ionicons name="copy" size={18} color="#1B4332" />
            </TouchableOpacity>
          </View>

          <Text style={[styles.cardLabel, { marginTop: 12 }]}>Message to share</Text>
          <TextInput
            style={styles.messageInput}
            multiline
            value={message}
            onChangeText={setMessage}
          />

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.shareBtn} onPress={onShare}>
              <Ionicons name="share-social" size={18} color="#fff" />
              <Text style={styles.shareText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.copyTextBtn}
              onPress={async () => {
                await Clipboard.setStringAsync(message);
                Alert.alert("Copied", "Share message copied to clipboard");
              }}
            >
              <Text style={styles.copyText}>Copy message</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.hint}>
          When a friend signs up with your code, you both earn credits.
        </Text>
      </View>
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
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#fff", marginLeft: 10 },
  content: { padding: 16 },
  title: { fontSize: 20, fontWeight: "700", color: "#1B4332", marginBottom: 6 },
  subtitle: { fontSize: 14, color: "#555", marginBottom: 16 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  cardLabel: { fontSize: 13, color: "#555", marginBottom: 6 },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  code: { fontSize: 18, fontWeight: "700", color: "#1B4332" },
  copyBtn: {
    backgroundColor: "rgba(27,67,50,0.08)",
    padding: 8,
    borderRadius: 8,
  },
  messageInput: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#e6e6e6",
    borderRadius: 8,
    padding: 10,
    minHeight: 80,
    textAlignVertical: "top",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    justifyContent: "space-between",
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1B4332",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  shareText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
  copyTextBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  copyText: { color: "#1B4332", fontWeight: "600" },
  hint: { marginTop: 14, color: "#555" },
});
