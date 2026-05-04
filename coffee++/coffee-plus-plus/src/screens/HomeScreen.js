// src/screens/HomeScreen.js
import React, { useRef, useEffect, useState, useCallback, useContext } from "react";
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  Animated,
  Modal,
  Platform,
  Linking,
  Alert,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import ConfettiCannon from "react-native-confetti-cannon";
import * as ImagePicker from "expo-image-picker";
import YoutubePlayer from "react-native-youtube-iframe";
import { Video } from "expo-av";
import { AuthContext } from "../context/AuthProvider";

const screenWidth = Dimensions.get("window").width;

/** Server endpoint  */
const SERVER_URL = "http://10.26.3.166:5000/predict";

/** class map if server returns class ids only */
const CLASS_MAP = {
  // 0: { diseaseName: "Healthy", recommendation: "No action needed" },
  // 1: { diseaseName: "Rust", recommendation: "Remove infected leaves" },
};

function extractYouTubeId(urlOrId) {
  if (!urlOrId) return null;
  if (!urlOrId.includes("youtube") && !urlOrId.includes("youtu.be")) return urlOrId;
  try {
    const u = new URL(urlOrId);
    if (u.hostname.includes("youtu.be")) return u.pathname.replace("/", "");
    const v = u.searchParams.get("v");
    if (v) return v;
    const parts = u.pathname.split("/");
    return parts.pop() || parts[parts.length - 1];
  } catch (e) {
    return urlOrId.split("?")[0].split("/").pop();
  }
}

const reduceDetectionsToHighest = (detections = []) => {
  const grouped = {};
  detections.forEach((d) => {
    const diseaseName =
      d.diseaseName ||
      (d.class != null && CLASS_MAP[d.class] && CLASS_MAP[d.class].diseaseName) ||
      (d.class != null ? `class_${d.class}` : "unknown");
    const recommendation =
      d.recommendation || (d.class != null && CLASS_MAP[d.class] && CLASS_MAP[d.class].recommendation) || null;
    const confidence = d.confidence != null ? d.confidence : d.score != null ? d.score : 0;

    const entry = {
      diseaseName,
      confidence,
      recommendation,
      bbox: d.bbox || null,
      raw: d,
    };

    if (!grouped[diseaseName] || entry.confidence > grouped[diseaseName].confidence) {
      grouped[diseaseName] = entry;
    }
  });
  return Object.values(grouped);
};

export default function HomeScreen({ navigation }) {
  // Auth
  const { user, signOut, signUp, deleteAccount } = useContext(AuthContext);
  const firstName = user?.firstName || "Friend";
  const accountIdentifier = user?.email || user?.username || "";

  // animation + UI state
  const waveAnim = useRef(new Animated.Value(0)).current;
  const [showConfetti, setShowConfetti] = useState(true);
  const [leafImage, setLeafImage] = useState(null);
  const [uploading, setUploading] = useState(false);

  // account modal state
  const [accountVisible, setAccountVisible] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editFirstName, setEditFirstName] = useState(user?.firstName || "");
  const [editLastName, setEditLastName] = useState(user?.lastName || "");
  const [editUsername, setEditUsername] = useState(user?.username || "");
  const [editEmail, setEditEmail] = useState(user?.email || "");
  const [processingAccount, setProcessingAccount] = useState(false);

  // YouTube modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState(null);
  const [playing, setPlaying] = useState(false);

  // Local video modal state (bundled files)
  const [localVideoSource, setLocalVideoSource] = useState(null);
  const [localModalVisible, setLocalModalVisible] = useState(false);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(waveAnim, { toValue: 15, duration: 300, useNativeDriver: true }),
        Animated.timing(waveAnim, { toValue: -15, duration: 300, useNativeDriver: true }),
        Animated.timing(waveAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      ])
    ).start();

    const t = setTimeout(() => setShowConfetti(false), 3500);
    return () => clearTimeout(t);
  }, [waveAnim]);

  // Image upload flow
  const requestMediaPermission = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Permission to access the photo library is required to upload images.");
        return false;
      }
      return true;
    } catch (err) {
      console.warn("Permission request error:", err);
      return false;
    }
  };

  const sendImageToServer = async (imageUri) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", {
        uri: imageUri,
        type: "image/jpeg",
        name: "leaf.jpg",
      });

      const resp = await fetch(SERVER_URL, {
        method: "POST",
        body: formData,
      });

      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        throw new Error(`Server responded ${resp.status} ${text}`);
      }

      const data = await resp.json();

      // reduce detections to highest per disease
      const reduced = reduceDetectionsToHighest(data.detections || []);

      // annotated image as data URI (optional)
      const processedImageUri = data.annotated_image ? `data:image/jpeg;base64,${data.annotated_image}` : null;

      // clear preview so it doesn't linger on Home
      setLeafImage(null);

      // navigate to DiagnosisScreen with reduced detections and raw detections
      navigation.navigate("DiagnosisScreen", {
        processedImageUri,
        originalImageUri: imageUri,
        detections: reduced,
        rawDetections: data.detections || [],
      });
    } catch (err) {
      console.warn("Upload / server error:", err);
      Alert.alert(
        "Processing failed",
        "Could not send image to server. Make sure the server is running and your phone is on the same Wi‑Fi network."
      );
    } finally {
      setUploading(false);
    }
  };

  const openGallery = async () => {
    try {
      const ok = await requestMediaPermission();
      if (!ok) return;

      const result = await ImagePicker.launchImageLibraryAsync({
        quality: 1,
        allowsEditing: false,
      });

      if (!result.canceled) {
        const uri = result.assets && result.assets[0] && result.assets[0].uri ? result.assets[0].uri : result.uri;
        if (!uri) {
          Alert.alert("Error", "Could not read selected image.");
          return;
        }
        setLeafImage(uri);
        await sendImageToServer(uri);
      }
    } catch (err) {
      console.warn("ImagePicker error:", err);
      Alert.alert("Error", "Could not open gallery. Try again.");
    }
  };

  // Features & videos (kept as before)
  const features = [
    { title: "Ask Botanist", subtitle: "Expert plant advice", icon: "chatbox-ellipses", onPress: () => navigation.navigate("AskBotanist") },
    { title: "History & Reports", subtitle: "Diagnosis history", icon: "document-text", onPress: () => navigation.navigate("HistoryReports") },
    { title: "Invite Friends", subtitle: "Earn credits & help", icon: "people", onPress: () => navigation.navigate("InviteFriends") },
  ];

  const learnVideos = [
    { id: "R9sV-zIEXSo", thumbnail: require("../../assets/video1.jpg"), title: "Pruning Coffee Plantations — Shape & Renew", description: "Step-by-step pruning techniques to improve yield and tree health.", url: "https://youtu.be/R9sV-zIEXSo", localVideo: require("../../assets/videos/demo.mp4") },
    { id: "gDwbAiZZFiY", thumbnail: require("../../assets/video2.jpg"), title: "Coffee Farming Essentials — What to Know", description: "Site selection, soil, shade and basic farm management tips.", url: "https://youtu.be/gDwbAiZZFiY", localVideo: require("../../assets/videos/demo1.mp4") },
    { id: "CbTz8q0HKb4", thumbnail: require("../../assets/video3.jpg"), title: "Planting & Spacing — Optimize Coffee Rows", description: "How spacing affects canopy, airflow and disease prevention.", url: "https://youtu.be/CbTz8q0HKb4" },
    { id: "DZiIuIt4b-w", thumbnail: require("../../assets/video4.jpg"), title: "Tip Cutting & Bending — Train Branches Safely", description: "Learn tip-cutting methods to bend branches for better fruiting.", url: "https://youtu.be/DZiIuIt4b-w" },
  ];

  const openVideo = useCallback((videoIdOrUrl, fallbackUrl) => {
    const id = extractYouTubeId(videoIdOrUrl);
    if (!id) {
      if (fallbackUrl) Linking.openURL(fallbackUrl).catch(() => {});
      return;
    }
    setActiveVideoId(id);
    setModalVisible(true);
    setTimeout(() => setPlaying(true), 300);
  }, []);

  const closeVideo = useCallback(() => {
    setPlaying(false);
    setModalVisible(false);
    setActiveVideoId(null);
  }, []);

  const openLocalVideo = useCallback((videoRequire) => {
    setLocalVideoSource(videoRequire);
    setLocalModalVisible(true);
  }, []);

  const closeLocalVideo = useCallback(() => {
    setLocalModalVisible(false);
    setLocalVideoSource(null);
  }, []);

  const handlePlayerError = useCallback((err) => {
    console.warn("YouTube player error:", err);
    if (activeVideoId) {
      const url = `https://youtu.be/${activeVideoId}`;
      Linking.openURL(url).catch(() => {});
      closeVideo();
    }
  }, [activeVideoId, closeVideo]);

  // Account modal actions
  const openAccount = () => {
    setEditFirstName(user?.firstName || "");
    setEditLastName(user?.lastName || "");
    setEditUsername(user?.username || "");
    setEditEmail(user?.email || "");
    setEditing(false);
    setAccountVisible(true);
  };

  const onSignOut = async () => {
    try {
      await signOut();
      setAccountVisible(false);
      navigation.replace("SignIn");
    } catch (err) {
      Alert.alert("Error", "Could not sign out. Try again.");
    }
  };

  const onDeleteAccount = async () => {
    Alert.alert(
      "Delete account",
      "This will permanently delete your account and all local data. This action cannot be undone. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              setProcessingAccount(true);
              await deleteAccount();
              setProcessingAccount(false);
              setAccountVisible(false);
              navigation.replace("SignIn");
            } catch (err) {
              setProcessingAccount(false);
              Alert.alert("Error", "Could not delete account. Try again.");
            }
          },
        },
      ]
    );
  };

  const onSaveAccountEdits = async () => {
    if (!editFirstName || !editUsername) {
      Alert.alert("Validation", "Please provide at least a first name and username.");
      return;
    }
    try {
      setProcessingAccount(true);
      // For demo: reuse signUp to persist updated user info (overwrites stored user)
      await signUp({
        firstName: editFirstName,
        lastName: editLastName,
        username: editUsername,
        email: editEmail,
        password: "hidden",
      });
      setProcessingAccount(false);
      setEditing(false);
      setAccountVisible(false);
      Alert.alert("Saved", "Your profile was updated.");
    } catch (err) {
      setProcessingAccount(false);
      Alert.alert("Error", "Could not save changes. Try again.");
    }
  };

  return (
    <View style={{ flex: 1 }}>
      {showConfetti && <ConfettiCannon count={100} origin={{ x: screenWidth / 2, y: 0 }} fadeOut={true} />}

      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {/* Banner */}
        <View style={styles.banner}>
          <View style={styles.bannerHeader}>
            <View>
              <Text style={styles.title}>COFFEE++</Text>
              <Text style={styles.appOneLine}>Diagnose coffee leaf issues with photos and expert guidance</Text>
            </View>

            {/* account icon moved slightly left (closer to title) */}
            <TouchableOpacity onPress={openAccount} style={styles.accountIconWrap}>
              <Ionicons name="person-circle-outline" size={44} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Welcome Card (dynamic name) */}
        <View style={[styles.card, { marginTop: 24 }]}>
          <Animated.Text
            style={{
              fontSize: 26,
              transform: [
                {
                  rotate: waveAnim.interpolate({
                    inputRange: [-15, 15],
                    outputRange: ["-15deg", "15deg"],
                  }),
                },
              ],
            }}
          >
            👋
          </Animated.Text>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.greeting}>🎉 Welcome back, {firstName}!</Text>
            <Text style={styles.greetingSub}>We’re glad to see you again</Text>
          </View>
        </View>

        {/* Health Check Card */}
        <TouchableOpacity onPress={openGallery} activeOpacity={0.8}>
          <View style={styles.card}>
            <View style={styles.cardLeft}>
              <View style={styles.iconWrapper}>
                <Ionicons name="camera" size={22} color="#1B4332" />
              </View>
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>Health Check</Text>
              <Text style={styles.cardSubtitle}>Upload a leaf image</Text>
            </View>
            <View style={styles.cardRight}>
              <Ionicons name="chevron-forward" size={18} color="#999" />
            </View>
          </View>
        </TouchableOpacity>

        {/* Preview uploaded leaf image (temporary while uploading) */}
        {leafImage && (
          <View style={{ alignItems: "center" }}>
            <Image source={{ uri: leafImage }} style={styles.preview} />
            {uploading && (
              <View style={{ position: "absolute", top: 80, left: (screenWidth * 0.9) / 2 - 18 }}>
                <ActivityIndicator size="large" color="#1B4332" />
              </View>
            )}
          </View>
        )}

        {/* Other Feature Cards */}
        {features.map((item, index) => (
          <TouchableOpacity style={styles.card} key={index} onPress={item.onPress} activeOpacity={0.8}>
            <View style={styles.cardLeft}>
              <View style={styles.iconWrapper}>
                <Ionicons name={item.icon} size={22} color="#1B4332" />
              </View>
            </View>
            <View style={styles.cardCenter}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
            </View>
            <View style={styles.cardRight}>
              <Ionicons name="chevron-forward" size={18} color="#999" />
            </View>
          </TouchableOpacity>
        ))}

        {/* Learn & Grow */}
        <Text style={styles.sectionTitle}>Learn & Grow</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
          {learnVideos.map((video, index) => (
            <View style={styles.videoCard} key={index}>
              <TouchableOpacity
                onPress={() => {
                  if (video.localVideo) {
                    openLocalVideo(video.localVideo);
                  } else {
                    openVideo(video.id || video.url, video.url);
                  }
                }}
                activeOpacity={0.85}
              >
                <Image source={video.thumbnail} style={styles.videoThumb} />
                <View style={styles.playOverlay}>
                  <View style={styles.playButton}>
                    <Ionicons name="play" size={18} color="#fff" />
                  </View>
                </View>
              </TouchableOpacity>
              <Text style={styles.videoTitle}>{video.title}</Text>
              <Text style={styles.videoDesc} numberOfLines={2}>
                {video.description}
              </Text>
            </View>
          ))}
        </ScrollView>
      </ScrollView>

      {/* YouTube Video Modal */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={closeVideo}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeVideo}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Learn & Grow</Text>
            <View style={{ width: 26 }} />
          </View>

          <View style={styles.playerContainer}>
            {activeVideoId ? (
              <YoutubePlayer
                height={Platform.OS === "ios" ? 340 : 280}
                play={playing}
                videoId={activeVideoId}
                onReady={() => {
                  setPlaying(true);
                }}
                onChangeState={(state) => {
                  if (state === "ended") setPlaying(false);
                }}
                onError={(e) => {
                  console.warn("YouTube player error:", e);
                  const url = `https://youtu.be/${activeVideoId}`;
                  Linking.openURL(url).catch(() => console.warn("Failed to open fallback URL"));
                  setPlaying(false);
                  setModalVisible(false);
                  setActiveVideoId(null);
                }}
                webViewStyle={{ opacity: 0.99 }}
              />
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Local Video Modal (bundled files) */}
      <Modal visible={localModalVisible} animationType="slide" onRequestClose={closeLocalVideo}>
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeLocalVideo}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Video</Text>
            <View style={{ width: 26 }} />
          </View>

          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#000" }}>
            {localVideoSource && (
              <Video
                source={localVideoSource}
                useNativeControls
                resizeMode="contain"
                style={{ width: "100%", height: Platform.OS === "ios" ? 340 : 280 }}
                onError={(e) => {
                  console.warn("Local video error:", e);
                  closeLocalVideo();
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Account Modal */}
      <Modal visible={accountVisible} animationType="slide" onRequestClose={() => setAccountVisible(false)} transparent>
        <View style={styles.accountOverlay}>
          <View style={styles.accountModal}>
            <View style={styles.accountHeader}>
              <Text style={styles.accountTitle}>My Account</Text>
              <TouchableOpacity onPress={() => setAccountVisible(false)}>
                <Ionicons name="close" size={22} color="#333" />
              </TouchableOpacity>
            </View>

            <View style={styles.accountBody}>
              <View style={styles.accountRow}>
                <View style={styles.avatarCircle}>
                  <Ionicons name="person" size={28} color="#fff" />
                </View>
                <View style={{ marginLeft: 12 }}>
                  <Text style={styles.accountName}>{user?.firstName} {user?.lastName}</Text>
                  <Text style={styles.accountEmail}>{accountIdentifier}</Text>
                </View>
              </View>

              {!editing ? (
                <>
                  <Text style={styles.sectionHeadingSmall}>Profile</Text>
                  <Text style={styles.accountField}><Text style={{ fontWeight: "700" }}>First name: </Text>{user?.firstName || "—"}</Text>
                  <Text style={styles.accountField}><Text style={{ fontWeight: "700" }}>Last name: </Text>{user?.lastName || "—"}</Text>
                  <Text style={styles.accountField}><Text style={{ fontWeight: "700" }}>Username: </Text>{user?.username || "—"}</Text>

                  <View style={{ marginTop: 14 }}>
                    <TouchableOpacity style={styles.accountBtn} onPress={() => setEditing(true)}>
                      <Text style={styles.accountBtnText}>Edit information</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={[styles.accountBtn, { backgroundColor: "#fff", borderWidth: 1, borderColor: "#eee", marginTop: 10 }]} onPress={onSignOut}>
                      <Text style={[styles.accountBtnText, { color: "#1B4332" }]}>Sign out</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={[styles.accountBtn, { backgroundColor: "#fff", marginTop: 10 }]} onPress={onDeleteAccount}>
                      <Text style={[styles.accountBtnText, { color: "#D9534F" }]}>Delete account</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.sectionHeadingSmall}>Edit profile</Text>

                  <TextInput value={editFirstName} onChangeText={setEditFirstName} placeholder="First name" style={styles.editInput} />
                  <TextInput value={editLastName} onChangeText={setEditLastName} placeholder="Last name" style={styles.editInput} />
                  <TextInput value={editUsername} onChangeText={setEditUsername} placeholder="Username" style={styles.editInput} autoCapitalize="none" />
                  <TextInput value={editEmail} onChangeText={setEditEmail} placeholder="Email" style={styles.editInput} keyboardType="email-address" autoCapitalize="none" />

                  <View style={{ marginTop: 12 }}>
                    <TouchableOpacity style={styles.accountBtn} onPress={onSaveAccountEdits} disabled={processingAccount}>
                      {processingAccount ? <ActivityIndicator color="#fff" /> : <Text style={styles.accountBtnText}>Save changes</Text>}
                    </TouchableOpacity>

                    <TouchableOpacity style={[styles.accountBtn, { backgroundColor: "#fff", borderWidth: 1, borderColor: "#eee", marginTop: 10 }]} onPress={() => setEditing(false)}>
                      <Text style={[styles.accountBtnText, { color: "#1B4332" }]}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8F9FA" },
  content: { paddingBottom: 20 },
  banner: {
    backgroundColor: "#1B4332",
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  bannerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 30, fontWeight: "bold", color: "#ffffff" },
  appOneLine: { color: "#d9ead3", marginTop: 6, fontSize: 13 },
  accountIconWrap: { marginRight: 5 }, // moved slightly left (closer to title)
  greeting: { fontSize: 17, fontWeight: "700", color: "#1B4332" },
  greetingSub: { fontSize: 13, color: "#555" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginHorizontal: 20,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e0e0e0",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
    minHeight: 85,
  },
  cardLeft: { marginRight: 12 },
  iconWrapper: {
    backgroundColor: "rgba(27, 67, 50, 0.12)",
    padding: 10,
    borderRadius: 50,
  },
  cardCenter: { flex: 1 },
  cardRight: { marginLeft: 8 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#1B4332" },
  cardSubtitle: { fontSize: 13, color: "#555", marginTop: 2 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 20,
    color: "#1B4332",
  },
  videoCard: { width: screenWidth * 0.45, marginLeft: 20, marginRight: 8, backgroundColor: "#fff", borderRadius: 10, paddingBottom: 8 },
  videoThumb: { width: "100%", height: 95, borderRadius: 10, marginBottom: 6 },
  playOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center", alignItems: "center", pointerEvents: "none" },
  playButton: { width: 48, height: 48, borderRadius: 12, backgroundColor: "#1B4332", justifyContent: "center", alignItems: "center", opacity: 0.95 },
  videoTitle: { fontSize: 13, fontWeight: "500", color: "#333" },
  videoDesc: { fontSize: 12, color: "#666", marginTop: 4 },
  preview: {
    width: screenWidth * 0.9,
    height: 200,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 12,
  },
  modalContainer: { flex: 1, backgroundColor: "#000" },
  modalHeader: {
    height: 64,
    paddingHorizontal: 14,
    backgroundColor: "#1B4332",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: { color: "#fff", fontWeight: "700", fontSize: 16 },
  playerContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#000" },

  /* Account modal styles */
  accountOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
  accountModal: { width: "100%", maxWidth: 720, backgroundColor: "#fff", borderRadius: 12, padding: 18 },
  accountHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  accountTitle: { fontSize: 18, fontWeight: "800", color: "#1B4332" },
  accountBody: { marginTop: 6 },
  accountRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  avatarCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1B4332", alignItems: "center", justifyContent: "center" },
  accountName: { fontSize: 16, fontWeight: "700", color: "#222" },
  accountEmail: { fontSize: 13, color: "#666" },
  sectionHeadingSmall: { fontSize: 13, fontWeight: "700", color: "#1B4332", marginTop: 8, marginBottom: 6 },
  accountField: { fontSize: 14, color: "#333", marginBottom: 6 },
  accountBtn: { backgroundColor: "#1B4332", padding: 12, borderRadius: 10, alignItems: "center" },
  accountBtnText: { color: "#fff", fontWeight: "700" },
  editInput: { backgroundColor: "#F8F9FA", padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#eee", marginBottom: 10 },

  /* small helpers */
  smallText: { fontSize: 12, color: "#666" },
});
