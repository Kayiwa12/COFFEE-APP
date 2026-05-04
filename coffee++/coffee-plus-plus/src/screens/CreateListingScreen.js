// src/screens/CreateListing.js
import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Image, Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { getAddListingCallback, getEditListingCallback } from "../utils/NavigationCallbacks";

export default function CreateListing({ navigation, route }) {
  const editing = !!route.params?.listing;
  const existing = route.params?.listing;

  const [title, setTitle] = useState(existing?.title || "");
  const [description, setDescription] = useState(existing?.description || "");
  const [price, setPrice] = useState(existing?.price ? String(existing.price) : "");
  const [unit, setUnit] = useState(existing?.unit || "kg");
  const [location, setLocation] = useState(existing?.location?.district || "");
  const [phone, setPhone] = useState(existing?.seller?.phone || "");
  const [image, setImage] = useState(existing?.images?.[0] || null);
  const [allowChat, setAllowChat] = useState(existing?.allowChat ?? true);
  const [allowPhone, setAllowPhone] = useState(existing?.allowPhone ?? true);

  const currentSellerId = route.params?.currentSellerId || (existing?.seller?.id || "u1");

  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          // ignore
        }
      } catch (e) {}
    })();
  }, []);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.7,
      });
      if (!result.canceled) {
        setImage(result.assets[0].uri);
      }
    } catch (e) {
      Alert.alert("Image error", "Could not pick image.");
    }
  };

  const validateFields = () => {
    if (!title.trim()) return "Title is required";
    if (!description.trim()) return "Description is required";
    if (!price.trim() || isNaN(Number(price)) || Number(price) <= 0) return "Valid price is required";
    if (!unit) return "Price unit is required";
    if (!location.trim()) return "Location is required";
    if (!phone.trim()) return "Phone number is required";
    if (!image) return "Please upload an image";
    return null;
  };

  const handleSubmit = () => {
    const validationError = validateFields();
    if (validationError) {
      Alert.alert("Missing or invalid field", validationError);
      return;
    }

    const listingPayload = {
      id: editing ? existing.id : Date.now().toString(),
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      unit,
      images: image ? [image] : [],
      seller: { id: currentSellerId, name: "You", phone: phone.trim() },
      allowChat,
      allowPhone,
      location: { district: location.trim() },
      reviews: existing?.reviews || [],
    };

    if (editing) {
      const editCb = getEditListingCallback();
      if (typeof editCb === "function") editCb(listingPayload);
    } else {
      const addCb = getAddListingCallback();
      if (typeof addCb === "function") addCb(listingPayload);
    }

    Alert.alert("Success", editing ? "Listing updated" : "Listing created");
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      {/* header and form same as before */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{editing ? "Edit Listing" : "Create Listing"}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.form}>
        {/* form fields unchanged */}
        <Text style={styles.label}>Title</Text>
        <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Enter product title" />

        <Text style={styles.label}>Description</Text>
        <TextInput style={[styles.input, { height: 80 }]} value={description} onChangeText={setDescription} placeholder="Enter product description" multiline />

        <Text style={styles.label}>Price (UGX)</Text>
        <TextInput style={styles.input} value={price} onChangeText={setPrice} placeholder="Enter price" keyboardType="numeric" />

        <Text style={styles.label}>Price Unit</Text>
        <View style={styles.pickerWrapper}>
          <Picker selectedValue={unit} onValueChange={(v) => setUnit(v)} style={styles.picker}>
            <Picker.Item label="Per kg" value="kg" />
            <Picker.Item label="Per tonne" value="tonne" />
            <Picker.Item label="Per bag (60kg)" value="bag" />
            <Picker.Item label="Per sack (100kg)" value="sack" />
            <Picker.Item label="Per crate" value="crate" />
            <Picker.Item label="Per bunch" value="bunch" />
            <Picker.Item label="Per litre" value="litre" />
            <Picker.Item label="Per gallon" value="gallon" />
            <Picker.Item label="Per piece" value="piece" />
          </Picker>
        </View>

        <Text style={styles.label}>Location (district)</Text>
        <TextInput style={styles.input} value={location} onChangeText={setLocation} placeholder="Enter district/location" />

        <Text style={styles.label}>Seller Phone Number</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="Enter phone number" keyboardType="phone-pad" />

        <View style={{ flexDirection: "row", marginTop: 10 }}>
          <TouchableOpacity style={styles.toggleBtn} onPress={() => setAllowChat(prev => !prev)}>
            <Ionicons name={allowChat ? "chatbubble" : "chatbubble-outline"} size={18} color="#1B4332" />
            <Text style={styles.toggleText}>{allowChat ? "Chat enabled" : "Chat disabled"}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.toggleBtn, { marginLeft: 10 }]} onPress={() => setAllowPhone(prev => !prev)}>
            <Ionicons name={allowPhone ? "call" : "call-outline"} size={18} color="#1B4332" />
            <Text style={styles.toggleText}>{allowPhone ? "Call enabled" : "Call disabled"}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Upload Image</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
          <Ionicons name="image" size={20} color="#fff" />
          <Text style={styles.uploadText}>Choose Image</Text>
        </TouchableOpacity>
        {image ? <Image source={{ uri: image }} style={styles.preview} /> : null}

        <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit}>
          <Ionicons name="checkmark-circle" size={20} color="#fff" />
          <Text style={styles.submitText}>{editing ? "Save changes" : "Save Listing"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

// styles same as before (copy from your existing CreateListing)
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F7F8" },
  header: { flexDirection: "row", alignItems: "center", paddingVertical: 24, paddingHorizontal: 14, backgroundColor: "#1B4332" },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#fff", marginLeft: 12 },
  form: { padding: 16 },
  label: { fontWeight: "700", color: "#1B4332", marginTop: 12 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, backgroundColor: "#fff", marginTop: 6 },
  pickerWrapper: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, marginTop: 6, backgroundColor: "#fff" },
  picker: { height: 50 },
  uploadBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, marginTop: 8, alignSelf: "flex-start" },
  uploadText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
  preview: { width: "100%", height: 200, borderRadius: 12, marginTop: 10 },
  submitBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", borderRadius: 22, paddingHorizontal: 14, paddingVertical: 12, marginTop: 20, alignSelf: "center" },
  submitText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
  toggleBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: "#ddd" },
  toggleText: { color: "#1B4332", fontWeight: "700", marginLeft: 8 },
});
