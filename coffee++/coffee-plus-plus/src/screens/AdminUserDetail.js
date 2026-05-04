// src/screens/AdminUserDetail.js
import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { db } from "../firebase";
import { doc, getDoc, setDoc, deleteDoc } from "firebase/firestore";

export default function AdminUserDetail({ route, navigation }) {
  const { userId } = route.params || {};
  const [user, setUser] = useState(null);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) {
      Alert.alert("Error", "No user selected");
      navigation.goBack();
      return;
    }
    navigation.setOptions({ title: `User: ${userId}` });
    (async () => {
      try {
        const snap = await getDoc(doc(db, "users", userId));
        if (snap.exists()) {
          const data = snap.data();
          setUser(data);
          setRole(data.role || "farmer");
        } else {
          setUser(null);
        }
      } catch (err) {
        console.warn("AdminUserDetail load error", err);
        Alert.alert("Error", "Could not load user. See logs.");
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  const saveRole = async () => {
    if (!role) return;
    setSaving(true);
    try {
      await setDoc(doc(db, "users", userId), { role }, { merge: true });
      Alert.alert("Saved", "User role updated.");
    } catch (err) {
      console.warn("saveRole error", err);
      Alert.alert("Error", "Could not update role.");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert("Delete user", "Permanently delete this user and their conversation? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: deleteUser },
    ]);
  };

  const deleteUser = async () => {
    setSaving(true);
    try {
      await deleteDoc(doc(db, "users", userId));
      await deleteDoc(doc(db, "conversations", userId)).catch(() => {});
      const raw = await AsyncStorage.getItem("coffee_app_user_v1");
      if (raw) {
        const local = JSON.parse(raw);
        if (String(local.id) === String(userId)) await AsyncStorage.removeItem("coffee_app_user_v1");
      }
      Alert.alert("Deleted", "User removed.");
      navigation.goBack();
    } catch (err) {
      console.warn("deleteUser error", err);
      Alert.alert("Error", "Could not delete user.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#1B4332" /></View>;
  if (!user) return <View style={styles.center}><Text>User not found</Text></View>;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>ID</Text>
        <Text style={styles.value}>{userId}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Name</Text>
        <Text style={styles.value}>{user.displayName || "-"}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{user.email || "-"}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Role</Text>
        <TextInput value={role} onChangeText={setRole} style={styles.input} />
      </View>

      <View style={{ flexDirection: "row", marginTop: 18 }}>
        <TouchableOpacity style={styles.saveBtn} onPress={saveRole} disabled={saving}>
          <Ionicons name="save" size={18} color="#fff" />
          <Text style={styles.saveText}>{saving ? "Saving..." : "Save Role"}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteBtn} onPress={confirmDelete} disabled={saving}>
          <Ionicons name="trash" size={18} color="#fff" />
          <Text style={styles.deleteText}>Delete User</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: "#fff", flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  row: { marginBottom: 12 },
  label: { color: "#666", fontSize: 12 },
  value: { fontSize: 16, fontWeight: "700", marginTop: 4 },
  input: { backgroundColor: "#F3F4F6", padding: 10, borderRadius: 8, marginTop: 6 },
  saveBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", padding: 12, borderRadius: 8, marginRight: 8 },
  saveText: { color: "#fff", marginLeft: 8, fontWeight: "700" },
  deleteBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#D9534F", padding: 12, borderRadius: 8 },
  deleteText: { color: "#fff", marginLeft: 8, fontWeight: "700" },
});
