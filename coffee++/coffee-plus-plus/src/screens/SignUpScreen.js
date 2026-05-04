// src/screens/SignUpScreen.js
import React, { useState, useContext } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from "react-native";
import { AuthContext } from "../context/AuthProvider";

export default function SignUpScreen({ navigation }) {
  const { signUp } = useContext(AuthContext);
  const [firstName, setFirstName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!firstName.trim() || !username.trim() || !password) {
      Alert.alert("Validation", "Please fill required fields");
      return;
    }
    try {
      setLoading(true);
      await signUp({ firstName: firstName.trim(), lastName: "", username: username.trim(), email: email.trim(), password, role: "farmer" });
      navigation.replace("MainTabs");
    } catch (err) {
      console.warn("signup error", err);
      Alert.alert("Error", err?.message || "Sign up failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.brand}>
        <Text style={styles.logo}>☕ COFFEE++</Text>
        <Text style={styles.tag}>Create your account</Text>
      </View>

      <View style={styles.card}>
        <TextInput placeholder="First name" value={firstName} onChangeText={setFirstName} style={styles.input} />
        <TextInput placeholder="Username" value={username} onChangeText={setUsername} style={styles.input} autoCapitalize="none" />
        <TextInput placeholder="Email (optional)" value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none" />
        <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />

        <TouchableOpacity style={[styles.button, loading && { opacity: 0.8 }]} onPress={onSubmit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign up</Text>}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("SignIn")} style={{ marginTop: 12 }}>
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F8", justifyContent: "center", padding: 20 },
  brand: { alignItems: "center", marginBottom: 18 },
  logo: { fontSize: 32, fontWeight: "800", color: "#1B4332" },
  tag: { color: "#556", marginTop: 6 },
  card: { backgroundColor: "#fff", borderRadius: 14, padding: 18, shadowColor: "#000", shadowOpacity: 0.06, elevation: 3 },
  input: { height: 48, borderRadius: 10, backgroundColor: "#F3F4F6", paddingHorizontal: 12, marginBottom: 12, borderWidth: 1, borderColor: "#ECECEC" },
  button: { backgroundColor: "#1B4332", paddingVertical: 14, borderRadius: 10, alignItems: "center", marginTop: 6 },
  buttonText: { color: "#fff", fontWeight: "700" },
  link: { color: "#1B4332", textAlign: "center" },
});
