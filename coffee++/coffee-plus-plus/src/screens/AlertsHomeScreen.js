// src/screens/AlertsHomeScreen.js
import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Linking,
  Platform,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AlertsContext } from "../context/AlertsContext";

export default function AlertsHomeScreen({ navigation }) {
  const { alerts, setAlerts, unreadCount } = useContext(AlertsContext);

  const markRead = (id) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, read: true } : a)));
  };

  const openSource = (url) => {
    if (url) Linking.openURL(url).catch(() => {});
  };

  const renderItem = ({ item }) => {
    const accent = accentBySeverity(item.severity || "info");

    return (
      <TouchableOpacity
        activeOpacity={0.95}
        style={[styles.card, { borderColor: accent.border, backgroundColor: accent.bg }]}
        onPress={() => {
          markRead(item.id);
          navigation.navigate("AlertDetails", { alert: item });
        }}
      >
        {/* Image first (full width thumbnail). Use contain so the whole image is visible */}
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.cardImage} resizeMode="contain" />
        ) : null}

        {/* Title then summary and meta */}
        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            <View style={[styles.pill, { backgroundColor: accent.pill }]}>
              <Ionicons name={iconFor(item.category)} size={14} color={accent.text} />
              <Text style={[styles.pillText, { color: accent.text }]}>{labelFor(item.category)}</Text>
            </View>
            {!item.read && <View style={styles.unreadDot} />}
          </View>

          <Text style={styles.cardTitle}>{item.title}</Text>

          <Text style={styles.cardSummary} numberOfLines={3}>
            {item.summary}
          </Text>

          {item.explanation ? (
            <Text style={styles.explanation} numberOfLines={3}>
              {item.explanation}
            </Text>
          ) : null}

          <View style={styles.metaRow}>
            <Text style={styles.metaText}>{item.region}</Text>
            <Text style={styles.metaText}>{formatTime(item.time)}</Text>
          </View>

          <View style={styles.sourceRow}>
            <TouchableOpacity style={styles.sourceChip} onPress={() => openSource(item.source?.url)}>
              <Ionicons name="link" size={14} color="#1B4332" />
              <Text style={styles.sourceText}>{item.source?.name || "Source"}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.sourceChip} onPress={() => navigation.navigate("AlertDetails", { alert: item })}>
              <Ionicons name="document-text" size={14} color="#1B4332" />
              <Text style={styles.sourceText}>Details</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alerts</Text>
        <View style={styles.headerRight}>
          {unreadCount > 0 && (
            <View style={styles.counter}>
              <Text style={styles.counterText}>{unreadCount}</Text>
            </View>
          )}
        </View>
      </View>

      <FlatList data={alerts} keyExtractor={(a) => a.id} contentContainerStyle={{ padding: 12, paddingBottom: 24 }} renderItem={renderItem} />
    </View>
  );
}

/* helpers */
function iconFor(category) {
  switch (category) {
    case "disease": return "medkit";
    case "government": return "flag";
    case "weather": return "cloudy";
    case "news": return "newspaper";
    default: return "alert-circle";
  }
}
function labelFor(category) {
  switch (category) {
    case "disease": return "Disease";
    case "government": return "Gov";
    case "weather": return "Weather";
    case "news": return "News";
    default: return "Alert";
  }
}
function accentBySeverity(sev) {
  if (sev === "urgent") return { border: "#B00020", bg: "rgba(176,0,32,0.06)", pill: "rgba(176,0,32,0.12)", text: "#B00020" };
  if (sev === "warning") return { border: "#E6B800", bg: "rgba(230,184,0,0.08)", pill: "rgba(230,184,0,0.18)", text: "#8A6D00" };
  return { border: "#e5e5e5", bg: "#ffffff", pill: "rgba(27,67,50,0.10)", text: "#1B4332" };
}
function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString([], { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso || "";
  }
}

/* styles */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F6F7F8" },
  header: { height: 88, backgroundColor: "#1B4332", paddingHorizontal: 14, paddingTop: Platform.OS === "ios" ? 36 : 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  counter: { minWidth: 28, height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: "#FFE082", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#B00020" },
  counterText: { color: "#1B4332", fontWeight: "800", fontSize: 12 },

  card: { borderWidth: 2, borderRadius: 14, padding: 0, marginBottom: 12, overflow: "hidden" },
  cardImage: { width: "100%", height: 180, backgroundColor: "#eee" , alignSelf: "stretch"},
  cardBody: { padding: 12 },

  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  pillText: { fontWeight: "800", fontSize: 12 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#B00020" },

  cardTitle: { fontSize: 16, fontWeight: "800", color: "#1B4332", marginTop: 8 },
  cardSummary: { color: "#333", marginTop: 8 },
  explanation: { color: "#555", marginTop: 8, fontStyle: "italic" },

  metaRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  metaText: { color: "#777", fontSize: 12 },

  sourceRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  sourceChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(27,67,50,0.08)", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16 },
  sourceText: { color: "#1B4332", fontWeight: "700" },
});
