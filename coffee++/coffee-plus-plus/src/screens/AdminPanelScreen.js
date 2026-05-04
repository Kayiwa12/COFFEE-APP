// src/screens/AdminPanelScreen.js
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ActivityIndicator,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { db } from "../firebase";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  doc,
  deleteDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

const BOTANIST_CREDS_KEY = "botanist_creds";
const ADMIN_CREDS_KEY = "admin_creds";
const LOCAL_USER_KEY = "coffee_app_user_v1";
const ALERTS_STORAGE_KEY = "alerts_v1";

export default function AdminPanelScreen({ navigation }) {
  // creds
  const [botUsername, setBotUsername] = useState("");
  const [botPassword, setBotPassword] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [savingCreds, setSavingCreds] = useState(false);

  // users
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // alerts form (summary removed)
  const [alertTitle, setAlertTitle] = useState("");
  const [alertContent, setAlertContent] = useState("");
  const [alertImageUrl, setAlertImageUrl] = useState(""); // can be remote URL or local URI
  const [alertSourceName, setAlertSourceName] = useState("");
  const [alertSourceUrl, setAlertSourceUrl] = useState("");
  const [alertCategory, setAlertCategory] = useState("news");
  const [alertSeverity, setAlertSeverity] = useState("info");
  const [alertRegion, setAlertRegion] = useState("");
  const [savingAlert, setSavingAlert] = useState(false);

  // load stored creds on mount
  useEffect(() => {
    (async () => {
      try {
        const rawBot = await AsyncStorage.getItem(BOTANIST_CREDS_KEY);
        const rawAdmin = await AsyncStorage.getItem(ADMIN_CREDS_KEY);
        if (rawBot) {
          const b = JSON.parse(rawBot);
          setBotUsername(b.username || "");
          setBotPassword(b.password || "");
        }
        if (rawAdmin) {
          const a = JSON.parse(rawAdmin);
          setAdminUsername(a.username || "");
          setAdminPassword(a.password || "");
        }
      } catch (err) {
        console.warn("AdminPanel load creds error", err);
      }
    })();
  }, []);

  // subscribe to users collection (real-time)
  useEffect(() => {
    setUsersLoading(true);
    const coll = collection(db, "users");
    const q = query(coll, orderBy("lastLogin", "desc"));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data() || {};
          list.push({
            id: docSnap.id,
            displayName: d.displayName || docSnap.id,
            email: d.email || "",
            role: d.role || "user",
            lastLogin: d.lastLogin || null,
            createdAt: d.createdAt || null,
          });
        });
        setUsers(list);
        setUsersLoading(false);
      },
      (err) => {
        console.error("[AdminPanel] onSnapshot error:", err);
        setUsersLoading(false);
        Alert.alert("Data error", "Could not load users. Check console for details.");
      }
    );
    return () => unsub();
  }, []);

  // save botanist/admin creds
  const saveBotanist = async () => {
    if (!botUsername.trim() || !botPassword) {
      Alert.alert("Validation", "Please provide botanist username and password.");
      return;
    }
    try {
      setSavingCreds(true);
      await AsyncStorage.setItem(BOTANIST_CREDS_KEY, JSON.stringify({ username: botUsername.trim(), password: botPassword }));
      Alert.alert("Saved", "Botanist credentials saved.");
    } catch (err) {
      console.warn("saveBotanist error", err);
      Alert.alert("Error", "Could not save botanist credentials.");
    } finally {
      setSavingCreds(false);
    }
  };

  const saveAdmin = async () => {
    if (!adminUsername.trim() || !adminPassword) {
      Alert.alert("Validation", "Please provide admin username and password.");
      return;
    }
    try {
      setSavingCreds(true);
      await AsyncStorage.setItem(ADMIN_CREDS_KEY, JSON.stringify({ username: adminUsername.trim(), password: adminPassword }));
      Alert.alert("Saved", "Admin credentials saved.");
    } catch (err) {
      console.warn("saveAdmin error", err);
      Alert.alert("Error", "Could not save admin credentials.");
    } finally {
      setSavingCreds(false);
    }
  };

  const clearBotanist = async () => {
    Alert.alert("Confirm", "Remove botanist credentials?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await AsyncStorage.removeItem(BOTANIST_CREDS_KEY);
            setBotUsername("");
            setBotPassword("");
            Alert.alert("Removed", "Botanist credentials removed.");
          } catch (err) {
            console.warn("clearBotanist error", err);
            Alert.alert("Error", "Could not remove botanist credentials.");
          }
        },
      },
    ]);
  };

  const clearAdmin = async () => {
    Alert.alert("Confirm", "Remove admin credentials?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await AsyncStorage.removeItem(ADMIN_CREDS_KEY);
            setAdminUsername("");
            setAdminPassword("");
            Alert.alert("Removed", "Admin credentials removed.");
          } catch (err) {
            console.warn("clearAdmin error", err);
            Alert.alert("Error", "Could not remove admin credentials.");
          }
        },
      },
    ]);
  };

  const formatTimestamp = (ts) => {
    if (!ts) return "Never";
    try {
      const date = ts.toDate ? ts.toDate() : new Date(ts);
      return date.toLocaleString([], { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch {
      return String(ts);
    }
  };

  const confirmDeleteUser = (userId) => {
    Alert.alert("Delete user", "Permanently delete this user and their conversation? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteUserPermanently(userId),
      },
    ]);
  };

  // fast parallel deletion
  const deleteUserPermanently = async (userId) => {
    try {
      setActionLoading(true);

      const userDocRef = doc(db, "users", userId);
      const convDocRef = doc(db, "conversations", userId);

      await Promise.allSettled([
        deleteDoc(userDocRef).catch((e) => console.warn("delete users doc error", e)),
        deleteDoc(convDocRef).catch((e) => console.warn("delete conversation doc error", e)),
        (async () => {
          try {
            const raw = await AsyncStorage.getItem(LOCAL_USER_KEY);
            if (raw) {
              const local = JSON.parse(raw);
              if (String(local.id) === String(userId)) {
                await AsyncStorage.removeItem(LOCAL_USER_KEY);
              }
            }
          } catch (e) {
            console.warn("local cleanup error", e);
          }
        })(),
      ]);

      Alert.alert("Deleted", "User and conversation removed.");
    } catch (err) {
      console.warn("deleteUserPermanently error", err);
      Alert.alert("Error", "Could not delete user. See logs.");
    } finally {
      setActionLoading(false);
    }
  };

  // pick image from device and set alertImageUrl to local URI
  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Please allow access to your media library.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: true,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        setAlertImageUrl(asset.uri);
      }
    } catch (err) {
      console.warn("pickImage error", err);
      Alert.alert("Error", "Could not pick image. Try again.");
    }
  };

  // save alert (local + Firestore background)
  const saveAlert = async () => {
    if (!alertTitle.trim()) {
      Alert.alert("Validation", "Please provide an alert title.");
      return;
    }
    if (!alertContent.trim()) {
      Alert.alert("Validation", "Please provide the full content for the alert.");
      return;
    }

    const id = Date.now().toString();
    const nowIso = new Date().toISOString();

    // derive short summary from content (first 140 chars)
    const derivedSummary = alertContent.trim().slice(0, 140) + (alertContent.trim().length > 140 ? "…" : "");

    const alertObj = {
      id,
      title: alertTitle.trim(),
      summary: derivedSummary,
      explanation: alertContent.trim(),
      imageUrl: alertImageUrl.trim() || null,
      source: {
        name: alertSourceName.trim() || null,
        url: alertSourceUrl.trim() || null,
      },
      category: alertCategory || "news",
      severity: alertSeverity || "info",
      region: alertRegion || "",
      time: nowIso,
      createdAt: serverTimestamp(),
    };

    try {
      setSavingAlert(true);

      // local persist
      try {
        const raw = await AsyncStorage.getItem(ALERTS_STORAGE_KEY);
        const all = raw ? JSON.parse(raw) : [];
        all.unshift(alertObj);
        await AsyncStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(all));
      } catch (e) {
        console.warn("local alerts save error", e);
      }

      // Firestore background write
      try {
        const alertsColl = collection(db, "alerts");
        const docRef = doc(alertsColl, id);
        setDoc(docRef, { ...alertObj, createdAt: serverTimestamp() }).catch((err) => {
          console.warn("Background Firestore alert write failed", err);
        });
      } catch (e) {
        console.warn("Firestore alerts write start failed", e);
      }

      // clear form
      setAlertTitle("");
      setAlertContent("");
      setAlertImageUrl("");
      setAlertSourceName("");
      setAlertSourceUrl("");
      setAlertCategory("news");
      setAlertSeverity("info");
      setAlertRegion("");

      Alert.alert("Saved", "Alert published and will appear to users.");
    } catch (err) {
      console.warn("saveAlert error", err);
      Alert.alert("Error", "Could not save alert. See logs.");
    } finally {
      setSavingAlert(false);
    }
  };

  // filtered users for FlatList
  const filtered = users.filter((u) => {
    if (!filter) return true;
    const q = filter.toLowerCase();
    return (u.displayName || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q) || (u.id || "").toLowerCase().includes(q);
  });

  // render user row
  const renderUser = useCallback(
    ({ item }) => (
      <View style={styles.userRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.userName}>{item.displayName}</Text>
          <Text style={styles.userEmail}>{item.email || item.id}</Text>
        </View>

        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.userRole}>{item.role}</Text>
          <Text style={styles.userTime}>{formatTimestamp(item.lastLogin)}</Text>

          <View style={{ flexDirection: "row", marginTop: 8 }}>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => navigation.navigate("AdminUserDetail", { userId: item.id })}
              disabled={actionLoading}
            >
              <Ionicons name="eye" size={16} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.smallBtn, { backgroundColor: "#D9534F", marginLeft: 8 }]}
              onPress={() => confirmDeleteUser(item.id)}
              disabled={actionLoading}
            >
              {actionLoading ? <ActivityIndicator color="#fff" /> : <Ionicons name="trash" size={16} color="#fff" />}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    ),
    [actionLoading, users]
  );

  // Header component for FlatList (contains forms and controls)
  const ListHeader = (
    <View>
      {/* Credentials */}
      <Text style={styles.sectionTitle}>Botanist Credentials</Text>
      <TextInput placeholder="Botanist username" value={botUsername} onChangeText={setBotUsername} style={styles.input} autoCapitalize="none" />
      <TextInput placeholder="Botanist password" value={botPassword} onChangeText={setBotPassword} style={styles.input} secureTextEntry />
      <View style={styles.row}>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveBotanist} disabled={savingCreds}>
          {savingCreds ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save Botanist</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.ghostBtn} onPress={clearBotanist}>
          <Text style={styles.ghostText}>Remove</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 18 }} />

      <Text style={styles.sectionTitle}>Admin Credentials</Text>
      <TextInput placeholder="Admin username" value={adminUsername} onChangeText={setAdminUsername} style={styles.input} autoCapitalize="none" />
      <TextInput placeholder="Admin password" value={adminPassword} onChangeText={setAdminPassword} style={styles.input} secureTextEntry />
      <View style={styles.row}>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveAdmin} disabled={savingCreds}>
          {savingCreds ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save Admin</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.ghostBtn} onPress={clearAdmin}>
          <Text style={styles.ghostText}>Remove</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 18 }} />

      {/* Alerts creation (summary removed) */}
      <Text style={styles.sectionTitle}>Publish Alert</Text>
      <TextInput placeholder="Title (emojis allowed)" value={alertTitle} onChangeText={setAlertTitle} style={styles.input} />
      <TextInput
        placeholder="Full story / content (visible in details)"
        value={alertContent}
        onChangeText={setAlertContent}
        style={[styles.input, { height: 120, textAlignVertical: "top" }]}
        multiline
      />

      {/* Image controls: preview, pick from device, or paste URL */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <TouchableOpacity style={styles.imageBtn} onPress={pickImage}>
          <Ionicons name="image" size={18} color="#fff" />
          <Text style={{ color: "#fff", marginLeft: 8 }}>Pick image</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.ghostBtn, { paddingVertical: 10 }]}
          onPress={() => {
            setAlertImageUrl("");
          }}
        >
          <Text style={styles.ghostText}>Clear image</Text>
        </TouchableOpacity>
      </View>

      {alertImageUrl ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={{ color: "#666", marginBottom: 6 }}>Preview</Text>
          <Image source={{ uri: alertImageUrl }} style={{ width: "100%", height: 160, borderRadius: 10, backgroundColor: "#eee" }} resizeMode="cover" />
        </View>
      ) : null}

      <TextInput placeholder="Or paste image URL (optional)" value={alertImageUrl} onChangeText={setAlertImageUrl} style={styles.input} autoCapitalize="none" />

      <TextInput placeholder="Source name (optional)" value={alertSourceName} onChangeText={setAlertSourceName} style={styles.input} />
      <TextInput placeholder="Source URL (optional)" value={alertSourceUrl} onChangeText={setAlertSourceUrl} style={styles.input} autoCapitalize="none" />

      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput placeholder="Category (news, weather, disease)" value={alertCategory} onChangeText={setAlertCategory} style={[styles.input, { flex: 1 }]} />
        <TextInput placeholder="Severity (info, warning, urgent)" value={alertSeverity} onChangeText={setAlertSeverity} style={[styles.input, { flex: 1 }]} />
      </View>

      <TextInput placeholder="Region (optional)" value={alertRegion} onChangeText={setAlertRegion} style={styles.input} />

      <View style={{ flexDirection: "row", marginTop: 8 }}>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveAlert} disabled={savingAlert}>
          {savingAlert ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Publish Alert</Text>}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ghostBtn, { marginLeft: 8 }]}
          onPress={() => {
            setAlertTitle("");
            setAlertContent("");
            setAlertImageUrl("");
            setAlertSourceName("");
            setAlertSourceUrl("");
            setAlertCategory("news");
            setAlertSeverity("info");
            setAlertRegion("");
          }}
        >
          <Text style={styles.ghostText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 18 }} />

      {/* Users header */}
      <Text style={styles.sectionTitle}>Users Dashboard</Text>
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color="#666" />
        <TextInput placeholder="Search users" placeholderTextColor="#888" style={styles.searchInput} value={filter} onChangeText={setFilter} />
        <TouchableOpacity onPress={() => setFilter("")}><Ionicons name="close" size={18} color="#666" /></TouchableOpacity>
      </View>

      {usersLoading && (
        <View style={{ padding: 20, alignItems: "center" }}>
          <ActivityIndicator size="large" color="#1B4332" />
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Use FlatList as the main scrollable container to avoid nested VirtualizedLists */}
      <FlatList
        data={filtered}
        keyExtractor={(i) => i.id}
        renderItem={renderUser}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ padding: 18, paddingBottom: 120 }}
        ListEmptyComponent={!usersLoading ? <Text style={{ color: "#666", marginTop: 12 }}>No users found.</Text> : null}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F8" },
  header: { backgroundColor: "#1B4332", paddingTop: 44, paddingBottom: 14, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#1B4332", marginBottom: 8 },
  input: { backgroundColor: "#fff", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, borderWidth: 1, borderColor: "#eee", marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  primaryBtn: { flex: 1, backgroundColor: "#1B4332", paddingVertical: 12, borderRadius: 10, alignItems: "center", marginRight: 8 },
  primaryText: { color: "#fff", fontWeight: "700" },
  ghostBtn: { width: 100, backgroundColor: "#fff", borderRadius: 10, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: "#eee" },
  ghostText: { color: "#D9534F", fontWeight: "700" },
  hint: { color: "#666", marginTop: 8, lineHeight: 18 },

  searchRow: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: "#eee", marginBottom: 12 },
  searchInput: { flex: 1, marginLeft: 8, color: "#222" },

  userRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: 1, borderColor: "#f5f5f5" },
  userName: { fontWeight: "700", fontSize: 15 },
  userEmail: { color: "#666", marginTop: 4 },
  userRole: { color: "#1B4332", fontWeight: "700" },
  userTime: { color: "#999", marginTop: 6, fontSize: 12 },

  smallBtn: { backgroundColor: "#1B4332", padding: 8, borderRadius: 8, alignItems: "center", justifyContent: "center" },

  imageBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
});
