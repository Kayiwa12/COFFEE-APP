// src/screens/DiagnosisScreen.js
import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

const CLASS_MAP = {
  1: {
    diseaseName: "Coffee Leaf Rust",
    recommendation:
      "Improve airflow and sunlight (prune and manage shade), remove and destroy heavily infected leaves, monitor regularly, consider resistant varieties, and apply fungicides as part of an integrated program (rotate modes of action).",
    source: "https://worldcoffeeresearch.org/resources/prevention-and-control-of-coffee-leaf-rust",
    video: "https://www.youtube.com/watch?v=SYvOG_mpJjk",
  },
  2: {
    diseaseName: "Leaf Spot",
    recommendation:
      "Improve sanitation and remove infected material, reduce excessive shade, maintain good nutrition and drainage, and apply fungicides when incidence exceeds local thresholds.",
    source: "https://www.plantwise.org/",
    video: "https://www.youtube.com/results?search_query=coffee+leaf+spot+management",
  },
  3: {
    diseaseName: "Leaf Miner",
    recommendation:
      "Monitor for serpentine mines; remove and destroy heavily infested leaves; use biological control (parasitoids) where available; use targeted insecticides only when thresholds are exceeded and rotate modes of action.",
    source: "https://www.cabi.org/",
    video: "https://www.youtube.com/results?search_query=leaf+miner+control",
  },
  0: {
    diseaseName: "Healthy",
    recommendation: "No action needed; continue routine monitoring and good cultural practices.",
    source: null,
    video: null,
  },
};

// Farmer-friendly fallback recommendation and source (used only if server doesn't provide them)
const FALLBACK_RECOMMENDATION = `What to do now
- Remove infected leaves: pick off badly infected leaves and burn or bury them away from the farm.
- Open the canopy: prune small branches so wind and sun dry leaves faster.
- Keep trees strong: give balanced fertilizer and small amounts of micronutrients if available.
- Use safe treatments first: try biopesticides or friendly microbes before chemical fungicides.
- Protect yourself: if you must spray, wear gloves, a mask, and avoid spraying on windy days.

Quick checklist
- Remove infected leaves today.
- Prune for airflow this week.
- Check nutrition and ask local extension about biopesticides and resistant varieties.`;

// The link the "More details" button should always open
const DETAILS_LINK = "https://bioprotectionportal.com/resources/coffee-rust-symptoms-causes-and-solutions/";

// A recommended YouTube video to open from the Watch Video button
const VIDEO_URL = "https://www.youtube.com/watch?v=bYDjHMyiz4w";

// Severity-based recommendations (diagnosis screen will use these based on confidence)
const SEVERITY_RECOMMENDATIONS = {
  high: {
    title: "Severe infection",
    text:
      "Severe infection (high confidence). Act now:\n- Remove and destroy heavily infected leaves immediately; do not leave them on the ground.\n- Prune to open the canopy so sun and wind dry leaves quickly.\n- Talk to local extension about emergency treatment options and approved fungicides.\n- Consider spot-spraying affected trees with recommended products while wearing protective gear.\n- Plan to replace very weak plants with resistant varieties when possible.",
  },
  medium: {
    title: "Moderate infection",
    text:
      "Moderate infection (medium confidence). Take these steps:\n- Remove badly infected leaves and burn or bury them away from the farm.\n- Prune lightly to improve airflow and reduce humidity inside the canopy.\n- Use biopesticides or biological controls where available; monitor closely for spread.\n- Improve tree nutrition to help recovery.",
  },
  low: {
    title: "Early or mild infection",
    text:
      "Early or mild infection (lower confidence). Prevent spread:\n- Remove a few infected leaves and monitor the tree every few days.\n- Improve airflow and sunlight by pruning small branches.\n- Keep trees healthy with balanced fertilizer and small amounts of micronutrients.\n- Use low-risk biopesticides if available; avoid heavy chemical use unless advised.",
  },
  none: {
    title: "No rust detected",
    text:
      "No leaf rust detected with sufficient confidence. Continue routine monitoring and good cultural practices.",
  },
};

export default function DiagnosisScreen({ route, navigation }) {
  const { processedImageUri, originalImageUri, detections } = route.params || {};
  const rawDetections = route.params?.rawDetections || [];

  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  const BASE64_ENCODING = (FileSystem.EncodingType && FileSystem.EncodingType.Base64) || "base64";

  // Normalize detection objects from server or local model
  const normalize = (d = {}) => {
    const diseaseName =
      d.diseaseName || d.class_name || d.label || d.name || null;
    const classId = d.class != null ? d.class : (d.classId != null ? d.classId : null);
    const confidence = d.confidence != null ? d.confidence : (d.score != null ? d.score : null);
    const bboxPresent = !!(d.bbox || d.box || d.xyxy || d.mask || d.annotated === true);
    const recommendation = d.recommendation || null;
    const source = d.source || null;
    const video = d.video || null;
    return { diseaseName, classId, confidence, bboxPresent, recommendation, source, video, raw: d };
  };

  const isRustEntry = (entry) => {
    if (!entry) return false;
    const names = [];
    if (entry.diseaseName) names.push(entry.diseaseName);
    if (entry.raw && (entry.raw.label || entry.raw.name || entry.raw.class_name)) {
      names.push(entry.raw.label || entry.raw.name || entry.raw.class_name);
    }
    if (entry.classId != null && CLASS_MAP[entry.classId] && CLASS_MAP[entry.classId].diseaseName) {
      names.push(CLASS_MAP[entry.classId].diseaseName);
    }
    return names.some((n) => typeof n === "string" && n.toLowerCase().includes("rust"));
  };

  // Determine severity label and recommendation text based on confidence (local logic)
  const getSeverityFromConfidence = (conf) => {
    if (conf == null) return "none";
    if (conf >= 0.7) return "high";
    if (conf >= 0.6) return "medium";
    if (conf >= 0.5) return "low";
    return "none";
  };

  const rustSummary = useMemo(() => {
    const candidates = [];
    let annotatedRustCount = 0;
    let rustCount = 0;

    (detections || []).forEach((d) => {
      const n = normalize(d);
      if (isRustEntry(n)) {
        candidates.push(n);
        rustCount += 1;
        if (n.bboxPresent) annotatedRustCount += 1;
      }
    });

    (rawDetections || []).forEach((d) => {
      const n = normalize(d);
      if (isRustEntry(n)) {
        candidates.push(n);
        rustCount += 1;
        if (n.bboxPresent) annotatedRustCount += 1;
      }
    });

    if (candidates.length === 0) {
      return { best: null, rustCount: 0, annotatedRustCount: 0 };
    }

    candidates.sort((a, b) => {
      const ca = a.confidence != null ? a.confidence : 0;
      const cb = b.confidence != null ? b.confidence : 0;
      return cb - ca;
    });

    const best = candidates[0];

    // Determine severity locally and pick recommendation text accordingly.
    const conf = best.confidence != null ? best.confidence : null;
    const severity = getSeverityFromConfidence(conf);

    const severityInfo = SEVERITY_RECOMMENDATIONS[severity] || SEVERITY_RECOMMENDATIONS.none;

    let result = {
      diseaseName: best.diseaseName || "Coffee Leaf Rust",
      confidence: conf,
      classId: best.classId != null ? best.classId : null,
      bboxPresent: !!best.bboxPresent,
      // Use severity-based recommendation as primary
      recommendation: severityInfo.text,
      recommendationTitle: severityInfo.title,
      serverRecommendation: best.recommendation || null,
      source: best.source || null,
      video: best.video || null,
      severity,
      raw: best.raw,
    };

    // If classId maps to a local CLASS_MAP, merge helpful fields but keep severity-based recommendation
    if (result.classId != null && CLASS_MAP[result.classId]) {
      const map = CLASS_MAP[result.classId];
      result = {
        ...result,
        diseaseName: map.diseaseName || result.diseaseName,
        serverRecommendation: result.serverRecommendation || map.recommendation || null,
        source: result.source || map.source || null,
        video: result.video || map.video || null,
      };
    }

    return { best: result, rustCount, annotatedRustCount };
  }, [detections, rawDetections]);

  const hasRust = (rustSummary.rustCount || 0) > 0;
  const hasAnnotatedRust = (rustSummary.annotatedRustCount || 0) > 0;

  // Show processed (annotated) image whenever the server returned one,
  // even if detections array is empty. This ensures you see the model's annotated output.
  const imageToShow = processedImageUri || originalImageUri;

  const goBack = () => {
    if (navigation && typeof navigation.canGoBack === "function" && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    if (navigation && typeof navigation.navigate === "function") {
      navigation.navigate("Home");
      return;
    }
  };

  const saveToHistory = async () => {
    const imageToSave = processedImageUri || originalImageUri;
    if (!imageToSave) {
      Alert.alert("No image", "No image to save.");
      return;
    }

    try {
      let finalImageUri = imageToSave;
      if (imageToSave.startsWith("data:")) {
        const base64 = imageToSave.split(",")[1];
        const filename = `diagnosis_${Date.now()}.jpg`;
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: BASE64_ENCODING });
        finalImageUri = fileUri;
      }

      const newReport = {
        id: Date.now().toString(),
        image: finalImageUri,
        detections: (hasRust && rustSummary.best) ? [rustSummary.best] : [],
        rawDetections: rawDetections || [],
        timestamp: new Date().toISOString(),
      };

      const existing = await AsyncStorage.getItem("diagnosisHistory");
      const history = existing ? JSON.parse(existing) : [];
      history.unshift(newReport);
      const trimmed = history.slice(0, 200);
      await AsyncStorage.setItem("diagnosisHistory", JSON.stringify(trimmed));
      setSaved(true);
      Alert.alert("Saved", "Report saved to History.");
    } catch (err) {
      console.warn("Save error:", err);
      Alert.alert("Error", "Could not save report. Try again.");
    }
  };

  const buildHtmlForReport = async (imageUri, detectionsList = []) => {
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
      console.warn("Image to base64 failed:", err);
      imgTag = "";
    }

    const rows = (detectionsList || []).map((d) => {
      const conf = d.confidence != null ? `${(d.confidence * 100).toFixed(1)}%` : null;
      const rec = d.recommendation || FALLBACK_RECOMMENDATION;
      const src = d.source ? `<div style="font-size:12px;color:#1B4332;margin-top:6px;">Source: <a href="${d.source}">${d.source}</a></div>` : `<div style="font-size:12px;color:#1B4332;margin-top:6px;">Source: <a href="${DETAILS_LINK}">${DETAILS_LINK}</a></div>`;
      const vid = d.video ? `<div style="font-size:12px;color:#1B4332;margin-top:6px;">Video: <a href="${d.video}">${d.video}</a></div>` : "";
      return `
        <div style="margin-bottom:14px;padding:10px;border:1px solid #e6e6e6;border-radius:8px;">
          <div style="font-weight:700;font-size:16px;color:#333;margin-bottom:6px;">${d.diseaseName}</div>
          ${conf ? `<div style="font-size:14px;color:#444;margin-bottom:6px;"><strong>Confidence:</strong> ${conf}</div>` : ""}
          <div style="font-size:14px;color:#444;"><strong>Recommendation:</strong> ${rec}</div>
          ${src}
          ${vid}
        </div>
      `;
    }).join("");

    const html = `
      <html>
        <head><meta name="viewport" content="width=device-width, initial-scale=1.0"/></head>
        <body style="font-family: -apple-system, Roboto, 'Helvetica Neue', Arial; padding:20px; color:#222;">
          <h1 style="color:#1B4332;margin-bottom:6px;">COFFEE++ Diagnosis Report</h1>
          <div style="color:#666;margin-bottom:12px;">Generated: ${new Date().toLocaleString()}</div>
          ${imgTag}
          <h2 style="color:#1B4332;margin-top:6px;">Findings</h2>
          ${rows || '<div style="padding:10px;border:1px solid #eee;border-radius:8px;color:#666;">No detections available.</div>'}
          <footer style="margin-top:20px;font-size:12px;color:#888;">Report generated by COFFEE++</footer>
        </body>
      </html>
    `;
    return html;
  };

  const exportPdf = async () => {
    setExporting(true);
    try {
      const imageToUse = processedImageUri || originalImageUri;
      const html = await buildHtmlForReport(imageToUse, (hasRust && rustSummary.best) ? [rustSummary.best] : []);
      const { uri } = await Print.printToFileAsync({ html });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("Export ready", `PDF saved to: ${uri}`);
      } else {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share diagnosis report" });
      }
    } catch (err) {
      console.warn("PDF export error:", err);
      Alert.alert("Error", "Could not generate PDF. Try again.");
    } finally {
      setExporting(false);
    }
  };

  // Prepare recommendation and source for display (use severity-based recommendation from diagnosis screen)
  const recText = (rustSummary.best && rustSummary.best.recommendation) ? rustSummary.best.recommendation : FALLBACK_RECOMMENDATION;
  const recTitle = (rustSummary.best && rustSummary.best.recommendationTitle) ? rustSummary.best.recommendationTitle : null;
  // "More details" must always open the provided DETAILS_LINK
  const sourceLink = DETAILS_LINK;
  // Video link (if available from server or CLASS_MAP). Prefer server/class video, otherwise CLASS_MAP fallback.
  const videoLink =
    (rustSummary.best && rustSummary.best.video) ||
    (rustSummary.best && rustSummary.best.serverRecommendation && rustSummary.best.serverRecommendation.includes("youtube"))
      ? (rustSummary.best.video || (CLASS_MAP[rustSummary.best.classId] && CLASS_MAP[rustSummary.best.classId].video) || null)
      : (CLASS_MAP[rustSummary.best?.classId] && CLASS_MAP[rustSummary.best.classId].video) || null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color="#1B4332" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Diagnosis</Text>
          <Text style={styles.headerSubtitle}>Results</Text>
        </View>

        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {imageToShow ? (
          <Image source={{ uri: imageToShow }} style={styles.mainImage} resizeMode="contain" />
        ) : (
          <View style={styles.noImage}>
            <Text style={styles.noImageText}>No image provided</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>Findings</Text>

        {hasRust && rustSummary.best ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{rustSummary.best.diseaseName}</Text>

            {rustSummary.best.confidence != null ? (
              <Text style={styles.cardText}>
                <Text style={styles.bold}>Confidence: </Text>
                {`${(rustSummary.best.confidence * 100).toFixed(1)}%`}
              </Text>
            ) : null}

            {recTitle ? (
              <Text style={[styles.cardText, { marginTop: 6, fontWeight: "700" }]}>{recTitle}</Text>
            ) : null}

            <Text style={[styles.cardText, { marginTop: 8 }]}>
              {recText.split("\n").map((line, i) => (
                <Text key={i}>
                  {line}
                  {"\n"}
                </Text>
              ))}
            </Text>

            {/* Buttons row: Watch video (left) + More details (right) */}
            <View style={styles.linkRow}>
              <TouchableOpacity
                style={[styles.linkButton, styles.videoButton]}
                onPress={() => Linking.openURL(VIDEO_URL)}
              >
                <View style={styles.videoInner}>
                  <Ionicons name="play" size={14} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.linkText}>Watch video</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => Linking.openURL(sourceLink)}
              >
                <Text style={styles.linkText}>More details</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>No leaf rust detected</Text>
            <Text style={styles.cardText}>No leaf rust detected on the image shared.</Text>
          </View>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, saved && styles.buttonDisabled]}
            onPress={saveToHistory}
            disabled={saved}
          >
            <Text style={styles.buttonText}>{saved ? "Saved" : "Save to History"}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.pdfButton]}
            onPress={exportPdf}
            disabled={exporting}
          >
            {exporting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Download PDF</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: {
    height: 84,
    paddingHorizontal: 12,
    paddingTop: 18,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderBottomColor: "#e6e6e6",
    borderBottomWidth: 1,
  },
  backButton: { width: 44, justifyContent: "center", alignItems: "center" },
  headerCenter: { flex: 1, paddingLeft: 6, alignItems: "center" },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#1B4332" },
  headerSubtitle: { fontSize: 12, color: "#666" },
  headerRightPlaceholder: { width: 44 },

  content: { padding: 16, paddingBottom: 40, alignItems: "center" },
  mainImage: { width: "100%", height: 320, borderRadius: 12, marginBottom: 16, backgroundColor: "#fff" },
  noImage: {
    width: "100%",
    height: 260,
    borderRadius: 12,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  noImageText: { color: "#777" },

  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#1B4332", marginBottom: 8, alignSelf: "flex-start" },
  card: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#eee",
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#333", marginBottom: 6 },
  cardText: { color: "#444", marginBottom: 6 },
  bold: { fontWeight: "700" },

  // New styles for the buttons row
  linkRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  linkButton: {
    backgroundColor: "#1B4332",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginRight: 10,
  },
  videoButton: {
    backgroundColor: "#0b6b4a",
  },
  videoInner: {
    flexDirection: "row",
    alignItems: "center",
  },
  linkText: { color: "#fff", fontSize: 13, fontWeight: "700" },

  actions: { marginTop: 12, flexDirection: "row", alignItems: "center" },
  button: {
    backgroundColor: "#1B4332",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginRight: 12,
  },
  buttonDisabled: { backgroundColor: "#9aa79a" },
  buttonText: { color: "#fff", fontWeight: "700" },
  pdfButton: { backgroundColor: "#0b6b4a" },
});
