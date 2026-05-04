// src/screens/AdminSignInScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const ADMIN_CREDS_KEY = "admin_creds";

/**
 * AdminSignInScreen
 *
 * Behavior:
 * - On first mount, if no admin credentials exist in AsyncStorage, this screen seeds
 *   a default admin account with username "Kayiwa12" and password "Peter@2002".
 * - Admin can sign in using those defaults, then will be navigated to "AdminPanel".
 *
 * Note: For production you should remove the seeding behavior and secure credentials on a server.
 */
export default function AdminSignInScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [seeding, setSeeding] = useState(true);

  useEffect(() => {
    // Seed default admin credentials if none exist
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ADMIN_CREDS_KEY);
        if (!raw) {
          const defaultAdmin = { username: "Kayiwa12", password: "Peter@2002" };
          await AsyncStorage.setItem(ADMIN_CREDS_KEY, JSON.stringify(defaultAdmin));
        }
      } catch (err) {
        console.warn("AdminSignIn seed error", err);
      } finally {
        setSeeding(false);
      }
    })();
  }, []);

  const signIn = async () => {
    try {
      const raw = await AsyncStorage.getItem(ADMIN_CREDS_KEY);
      if (!raw) {
        Alert.alert("No admin account", "Admin credentials are not set.");
        return;
      }
      const creds = JSON.parse(raw);
      if (creds.username === username && creds.password === password) {
        navigation.replace("AdminPanel");
      } else {
        Alert.alert("Invalid credentials", "Username or password incorrect.");
      }
    } catch (err) {
      console.warn("AdminSignIn error", err);
      Alert.alert("Error", "Could not sign in. Try again.");
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.brand}>
        <Text style={styles.logo}>☕ COFFEE++</Text>
        <Text style={styles.subtitle}>Admin sign in</Text>
      </View>

      <View style={styles.card}>
        <TextInput
          placeholder="Admin username"
          value={username}
          onChangeText={setUsername}
          style={styles.input}
          autoCapitalize="none"
          editable={!seeding}
          placeholderTextColor="#9aa"
        />
        <TextInput
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          secureTextEntry
          editable={!seeding}
          placeholderTextColor="#9aa"
        />

        <TouchableOpacity style={styles.button} onPress={signIn} disabled={seeding}>
          <Text style={styles.buttonText}>{seeding ? "Preparing…" : "Sign in"}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
          <Text style={styles.link}>Back</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA", justifyContent: "center", padding: 20 },
  brand: { alignItems: "center", marginBottom: 18 },
  logo: { fontSize: 32, fontWeight: "800", color: "#1B4332" },
  subtitle: { color: "#666", marginTop: 6 },
  card: { backgroundColor: "#fff", padding: 18, borderRadius: 12, elevation: 3 },
  input: { backgroundColor: "#F3F4F6", padding: 12, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: "#eee" },
  button: { backgroundColor: "#1B4332", padding: 14, borderRadius: 10, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "700" },
  link: { color: "#1B4332", textAlign: "center" },
});
