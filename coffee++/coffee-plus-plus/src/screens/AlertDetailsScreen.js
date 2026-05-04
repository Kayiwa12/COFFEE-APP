// src/screens/AlertDetailsScreen.js
import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform, Linking, Image, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function AlertDetailsScreen({ route, navigation }) {
  const alert = route?.params?.alert || null;
  if (!alert) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Alert details</Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={{ padding: 18 }}>
          <Text style={{ color: "#666" }}>No alert data available.</Text>
        </View>
      </View>
    );
  }

  const openSource = () => {
    if (alert?.source?.url) Linking.openURL(alert.source.url).catch(() => {});
  };

  const severityAccent = pillAccent(alert.severity || "info");
  const contentText = alert?.explanation?.trim?.() || alert?.summary?.trim?.() || "";

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Alert details</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Image first, full width. Use contain so the whole image is visible and not cropped */}
        {alert?.imageUrl ? (
          <View style={styles.detailImageWrap}>
            <Image source={{ uri: alert.imageUrl }} style={styles.detailImage} resizeMode="contain" />
          </View>
        ) : null}

        <View style={[styles.pill, severityAccent.bg]}>
          <Ionicons name={iconFor(alert.category)} size={14} color={severityAccent.text} />
          <Text style={[styles.pillText, { color: severityAccent.text }]}>{labelFor(alert.category)}</Text>
        </View>

        <Text style={styles.title}>{alert.title}</Text>
        <Text style={styles.meta}>{labelFor(alert.category)} • {alert.region} • {formatTime(alert.time)}</Text>

        {contentText ? <Text style={styles.content}>{contentText}</Text> : <Text style={styles.contentMuted}>No additional content provided by the source.</Text>}

        <View style={styles.actions}>
          <TouchableOpacity style={styles.sourceChip} onPress={openSource}>
            <Ionicons name="link" size={16} color="#1B4332" />
            <Text style={styles.sourceText}>{alert?.source?.name || "Source"}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sourceChip} onPress={() => { /* placeholder for save */ }}>
            <Ionicons name="bookmark" size={16} color="#1B4332" />
            <Text style={styles.sourceText}>Save</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sourceChip} onPress={() => { /* placeholder for mute */ }}>
            <Ionicons name="notifications-off" size={16} color="#1B4332" />
            <Text style={styles.sourceText}>Mute source</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
function pillAccent(sev) {
  if (sev === "urgent") return { bg: { backgroundColor: "rgba(176,0,32,0.12)" }, text: "#B00020" };
  if (sev === "warning") return { bg: { backgroundColor: "rgba(230,184,0,0.18)" }, text: "#8A6D00" };
  return { bg: { backgroundColor: "rgba(27,67,50,0.10)" }, text: "#1B4332" };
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

  body: { padding: 14, paddingBottom: 24 },

  /* image wrapper ensures the image fits and is centered */
  detailImageWrap: { width: "100%", height: 260, backgroundColor: "#f3f3f3", borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  detailImage: { width: "100%", height: "100%" },

  pill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, alignSelf: "flex-start" },
  pillText: { fontWeight: "800", fontSize: 12 },

  title: { fontSize: 20, fontWeight: "800", color: "#1B4332", marginTop: 6 },
  meta: { color: "#777", marginTop: 6 },

  content: { color: "#333", marginTop: 12, lineHeight: 20 },
  contentMuted: { color: "#777", marginTop: 12, fontStyle: "italic" },

  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
  sourceChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(27,67,50,0.08)", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 16 },
  sourceText: { color: "#1B4332", fontWeight: "700" },
});
