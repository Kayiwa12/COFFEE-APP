// src/screens/HistoryReports.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
// Use legacy FileSystem to avoid deprecation runtime warnings
import * as FileSystem from "expo-file-system/legacy";

export default function HistoryReports({ navigation }) {
  const [reports, setReports] = useState([]);
  const [exportingAll, setExportingAll] = useState(false);
  const BASE64_ENCODING = (FileSystem.EncodingType && FileSystem.EncodingType.Base64) || "base64";

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", loadReportsAndMigrate);
    loadReportsAndMigrate();
    return unsubscribe;
  }, [navigation]);

  /**
   * Load history and migrate any data: URIs to file URIs.
   * If reading AsyncStorage fails due to CursorWindow (huge entry), prompt user to clear history.
   */
  const loadReportsAndMigrate = async () => {
    try {
      let raw;
      try {
        raw = await AsyncStorage.getItem("diagnosisHistory");
      } catch (readErr) {
        // If reading fails (CursorWindow), prompt to clear history
        console.warn("AsyncStorage read error:", readErr);
        if (String(readErr).includes("CursorWindow") || String(readErr).includes("Row too big")) {
          Alert.alert(
            "Saved history too large",
            "Saved history is too large to load on this device. Clear saved reports to recover the app.",
            [
              { text: "Cancel", style: "cancel", onPress: () => setReports([]) },
              {
                text: "Clear history",
                style: "destructive",
                onPress: async () => {
                  try {
                    await AsyncStorage.removeItem("diagnosisHistory");
                    setReports([]);
                  } catch (e) {
                    console.warn("Failed to clear history:", e);
                    setReports([]);
                  }
                },
              },
            ]
          );
          return;
        } else {
          throw readErr;
        }
      }

      if (!raw) {
        setReports([]);
        return;
      }

      let list;
      try {
        list = JSON.parse(raw);
      } catch (parseErr) {
        console.warn("History parse failed:", parseErr);
        Alert.alert(
          "History load failed",
          "Saved history appears corrupted. Clear saved reports to recover.",
          [
            { text: "Cancel", style: "cancel", onPress: () => setReports([]) },
            {
              text: "Clear history",
              style: "destructive",
              onPress: async () => {
                await AsyncStorage.removeItem("diagnosisHistory");
                setReports([]);
              },
            },
          ]
        );
        return;
      }

      if (!Array.isArray(list) || list.length === 0) {
        setReports(Array.isArray(list) ? list : []);
        return;
      }

      // Migrate any entries with data: URIs to file URIs (so AsyncStorage doesn't hold base64)
      let migrated = false;
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (item && item.image && typeof item.image === "string" && item.image.startsWith("data:")) {
          try {
            const base64 = item.image.split(",")[1];
            const filename = `diagnosis_mig_${item.id || Date.now()}_${i}.jpg`;
            const fileUri = `${FileSystem.documentDirectory}${filename}`;
            await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: BASE64_ENCODING });
            item.image = fileUri;
            migrated = true;
          } catch (e) {
            console.warn("Migration write failed for item", item?.id, e);
          }
        }
      }

      if (migrated) {
        try {
          await AsyncStorage.setItem("diagnosisHistory", JSON.stringify(list));
        } catch (e) {
          console.warn("Failed to save migrated history:", e);
        }
      }

      setReports(list);
    } catch (err) {
      console.warn("Load history error:", err);
      Alert.alert("Error", "Could not load history.");
      setReports([]);
    }
  };

  const clearAll = async () => {
    Alert.alert("Clear history", "Are you sure you want to delete all saved reports?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await AsyncStorage.removeItem("diagnosisHistory");
          setReports([]);
        },
      },
    ]);
  };

  const openReport = (report) => {
    navigation.navigate("DiagnosisScreen", {
      processedImageUri: report.image,
      detections: report.detections || [],
      rawDetections: report.rawDetections || [],
    });
  };

  const buildHtmlForSingleReport = async (report) => {
    const imageUri = report.image;
    const detectionsList = report.detections || [];

    let imgTag = "";
    try {
      if (imageUri) {
        let base64 = null;
        let mime = "image/jpeg";
        if (imageUri.startsWith("data:")) {
          base64 = imageUri.split(",")[1];
          mime = imageUri.split(";")[0].split(":")[1] || "image/jpeg";
        } else {
          base64 = await FileSystem.readAsStringAsync(imageUri, { encoding: BASE64_ENCODING });
          const ext = imageUri.split(".").pop().split("?")[0];
          mime = ext === "png" ? "image/png" : "image/jpeg";
        }
        imgTag = `<img src="data:${mime};base64,${base64}" style="width:100%;max-width:500px;border-radius:8px;margin-bottom:12px;" />`;
      }
    } catch (err) {
      console.warn("Image to base64 failed for history item:", err);
      imgTag = "";
    }

    const rows = (detectionsList || []).map((d) => {
      const conf = d.confidence != null ? `${(d.confidence * 100).toFixed(1)}%` : "—";
      const rec = d.recommendation || "—";
      const src = d.raw && d.raw.source ? `<div style="font-size:12px;color:#1B4332;margin-top:6px;">Source: <a href="${d.raw.source}">${d.raw.source}</a></div>` : "";
      return `
        <div style="margin-bottom:14px;padding:10px;border:1px solid #e6e6e6;border-radius:8px;">
          <div style="font-weight:700;font-size:16px;color:#333;margin-bottom:6px;">${d.diseaseName}</div>
          <div style="font-size:14px;color:#444;margin-bottom:6px;"><strong>Confidence:</strong> ${conf}</div>
          <div style="font-size:14px;color:#444;"><strong>Recommendation:</strong> ${rec}</div>
          ${src}
        </div>
      `;
    }).join("");

    return `
      <div style="margin-bottom:28px;">
        <h2 style="color:#1B4332;margin-bottom:6px;">Report: ${new Date(report.timestamp).toLocaleString()}</h2>
        ${imgTag}
        <div style="font-size:14px;color:#444;margin-bottom:8px;"><strong>Findings</strong></div>
        ${rows || '<div style="padding:10px;border:1px solid #eee;border-radius:8px;color:#666;">No detections available.</div>'}
      </div>
    `;
  };

  const exportAllReportsPdf = async () => {
    if (!reports || reports.length === 0) {
      Alert.alert("No reports", "There are no saved reports to export.");
      return;
    }

    setExportingAll(true);
    try {
      const parts = [];
      for (let i = 0; i < reports.length; i++) {
        try {
          const htmlPart = await buildHtmlForSingleReport(reports[i]);
          parts.push(htmlPart);
        } catch (e) {
          console.warn("Failed to build HTML for report", reports[i]?.id, e);
        }
      }

      const fullHtml = `
        <html>
          <head><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
          <body style="font-family: -apple-system, Roboto, 'Helvetica Neue', Arial; padding:20px; color:#222;">
            <h1 style="color:#1B4332;margin-bottom:6px;">COFFEE++ All Reports</h1>
            <div style="color:#666;margin-bottom:12px;">Generated: ${new Date().toLocaleString()}</div>
            ${parts.join("<hr style='margin:24px 0;border:none;border-top:1px solid #eee;' />")}
            <footer style="margin-top:20px;font-size:12px;color:#888;">Reports exported from COFFEE++</footer>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html: fullHtml });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("Export ready", `PDF saved to: ${uri}`);
      } else {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share all diagnosis reports" });
      }
    } catch (err) {
      console.warn("Export all error:", err);
      Alert.alert("Error", "Could not export reports. Try again.");
    } finally {
      setExportingAll(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}><Ionicons name="chevron-back" size={24} color="#fff" /></TouchableOpacity>
        <View style={styles.headerCenter}><Text style={styles.headerTitle}>History & Reports</Text><Text style={styles.headerSubtitle}>{reports.length} saved</Text></View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={exportAllReportsPdf} style={{ paddingHorizontal: 8 }}>{exportingAll ? <ActivityIndicator color="#fff" /> : <Ionicons name="download-outline" size={22} color="#fff" />}</TouchableOpacity>
          <TouchableOpacity onPress={clearAll} style={{ padding: 8 }}><Ionicons name="trash-outline" size={22} color="#c0392b" /></TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={reports}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 12 }}
        ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyText}>No saved reports yet.</Text></View>}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.item} onPress={() => openReport(item)}>
            <Image source={{ uri: item.image }} style={styles.thumb} />
            <View style={styles.meta}>
              <Text style={styles.itemTitle}>{item.detections && item.detections[0]?.diseaseName ? item.detections[0].diseaseName : "Diagnosis"}</Text>
              <Text style={styles.itemSubtitle}>{new Date(item.timestamp).toLocaleString()}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#999" />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: { height: 84, paddingHorizontal: 12, paddingTop: 18, flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", borderBottomColor: "#e6e6e6", borderBottomWidth: 1, justifyContent: "space-between" },
  backButton: { width: 44, justifyContent: "center", alignItems: "center" },
  headerCenter: { flex: 1, paddingLeft: 6 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#fff" },
  headerSubtitle: { fontSize: 12, color: "#d9ead3" },
  item: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", padding: 10, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: "#eee" },
  thumb: { width: 72, height: 72, borderRadius: 8, marginRight: 12 },
  meta: { flex: 1 },
  itemTitle: { fontSize: 15, fontWeight: "700", color: "#333" },
  itemSubtitle: { fontSize: 12, color: "#666", marginTop: 6 },
  empty: { padding: 24, alignItems: "center" },
  emptyText: { color: "#777" },
});
