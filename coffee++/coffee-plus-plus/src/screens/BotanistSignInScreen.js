// src/screens/BotanistSignInScreen.js
import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BOTANIST_CREDS_KEY = "botanist_creds";

export default function BotanistSignInScreen({ navigation }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const signIn = async () => {
    try {
      const raw = await AsyncStorage.getItem(BOTANIST_CREDS_KEY);
      if (!raw) return Alert.alert("No botanist account", "Ask admin to set botanist credentials.");
      const creds = JSON.parse(raw);
      if (creds.username === username && creds.password === password) {
        navigation.replace("BotanistInbox");
      } else {
        Alert.alert("Invalid credentials", "Username or password incorrect.");
      }
    } catch (err) {
      console.warn(err);
      Alert.alert("Error", "Could not sign in.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>☕ COFFEE++</Text>
      <Text style={styles.subtitle}>Botanist sign in</Text>

      <View style={styles.card}>
        <TextInput placeholder="Botanist username" value={username} onChangeText={setUsername} style={styles.input} autoCapitalize="none" />
        <TextInput placeholder="Password" value={password} onChangeText={setPassword} style={styles.input} secureTextEntry />
        <TouchableOpacity style={styles.button} onPress={signIn}>
          <Text style={styles.buttonText}>Sign in</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
          <Text style={styles.link}>Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA", justifyContent: "center", padding: 20 },
  logo: { fontSize: 32, fontWeight: "800", color: "#1B4332", textAlign: "center" },
  subtitle: { textAlign: "center", color: "#666", marginTop: 6, marginBottom: 18 },
  card: { backgroundColor: "#fff", padding: 18, borderRadius: 12, elevation: 3 },
  input: { backgroundColor: "#F3F4F6", padding: 12, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: "#eee" },
  button: { backgroundColor: "#1B4332", padding: 14, borderRadius: 10, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "700" },
  link: { color: "#1B4332", textAlign: "center" },
});
