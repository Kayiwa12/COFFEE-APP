import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AuthContext } from "../context/AuthProvider";

const BOTANIST_CREDS_KEY = "botanist_creds";

export default function SignInScreen({ navigation }) {
  const { onSignIn } = useContext(AuthContext);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showOther, setShowOther] = useState(false);

  const tryBotanist = async () => {
    const raw = await AsyncStorage.getItem(BOTANIST_CREDS_KEY);
    if (!raw) return false;
    try {
      const creds = JSON.parse(raw);
      if (creds.username === identifier && creds.password === password) {
        await onSignIn({
          id: creds.username,
          firstName: creds.username,
          role: "botanist",
          email: null,
        });
        navigation.replace("BotanistInbox");
        return true;
      }
    } catch (e) {
      console.warn("botanist creds parse error", e);
    }
    return false;
  };

  const signInFarmer = async () => {
    const localId = `farmer_${(identifier && identifier.trim()) || `guest_${Date.now()}`}`;
    await onSignIn({
      id: localId,
      firstName: identifier || "Farmer",
      role: "farmer",
      email: identifier.includes("@") ? identifier : null,
    });
    navigation.replace("MainTabs"); // go to home
    return true;
  };

  const onSignInPress = async () => {
    if (!identifier.trim() || !password) {
      Alert.alert("Validation", "Please enter username/email and password.");
      return;
    }

    setLoading(true);
    try {
      const botOk = await tryBotanist();
      if (botOk) return;

      await signInFarmer();
    } catch (err) {
      console.warn("SignIn error", err);
      Alert.alert("Error", "Sign in failed. See console for details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.brand}>
        <Text style={styles.logo}>☕ COFFEE++</Text>
        <Text style={styles.tag}>Diagnose leaf issues with photos and expert advice</Text>
      </View>

      <View style={styles.card}>
        <TextInput
          placeholder="Username or email"
          value={identifier}
          onChangeText={setIdentifier}
          style={styles.input}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor="#9aa"
        />

        <TextInput
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          secureTextEntry
          placeholderTextColor="#9aa"
        />

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.8 }]}
          onPress={onSignInPress}
          activeOpacity={0.85}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign in</Text>
          )}
        </TouchableOpacity>

        <View style={styles.row}>
          <TouchableOpacity onPress={() => navigation.navigate("SignUp")}>
            <Text style={styles.link}>Create an account</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setShowOther((s) => !s)}>
            <Text style={styles.linkSecondary}>
              {showOther ? "Hide options" : "Other ways to sign in"}
            </Text>
          </TouchableOpacity>
        </View>

        {showOther && (
          <View style={styles.hiddenBox}>
            <TouchableOpacity
              onPress={() => {
                setShowOther(false);
                navigation.navigate("BotanistSignIn");
              }}
              style={styles.hiddenBtn}
            >
              <Text style={styles.hiddenText}>Sign in as Botanist</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setShowOther(false);
                navigation.navigate("AdminSignIn");
              }}
              style={styles.hiddenBtn}
            >
              <Text style={styles.hiddenText}>Sign in as Admin</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F8", justifyContent: "center", padding: 20 },
  brand: { alignItems: "center", marginBottom: 18 },
  logo: { fontSize: 34, fontWeight: "800", color: "#1B4332" },
  tag: { color: "#556", marginTop: 6, textAlign: "center", paddingHorizontal: 12 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 18,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    elevation: 3,
  },
  input: {
    height: 48,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#ECECEC",
  },
  button: {
    backgroundColor: "#1B4332",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 6,
  },
  buttonText: { color: "#fff", fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  link: { color: "#1B4332", fontWeight: "600" },
  linkSecondary: { color: "#6b6b6b" },
  hiddenBox: {
    marginTop: 12,
    backgroundColor: "#FBFBFB",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#EEE",
  },
  hiddenBtn: { paddingVertical: 10 },
  hiddenText: { color: "#1B4332", fontWeight: "700" },
});
