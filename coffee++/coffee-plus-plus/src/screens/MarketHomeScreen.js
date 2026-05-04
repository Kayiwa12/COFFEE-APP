// src/screens/MarketHomeScreen.js
import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Image, Alert, Linking, SafeAreaView, Platform, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAddListingCallback, setEditListingCallback } from "../utils/NavigationCallbacks";

const LISTINGS_STORAGE_KEY = "@coffee_plus_plus_listings";

// Default seed listings shown on first install only
const DEFAULT_LISTINGS = [
  {
    id: "l1",
    title: "Washed Arabica beans (Rwenzori)",
    description: "High-quality, sun-dried, 60kg bags.",
    price: 720000,
    unit: "kg",
    images: ["https://via.placeholder.com/600x400.jpg"],
    seller: { id: "u1", name: "Amina", phone: "+256700000000" },
    allowChat: true,
    allowPhone: true,
    location: { district: "Kampala" },
    reviews: [{ user: "Peter", rating: 5, comment: "Great beans!", time: "2025-12-20 10:00" }],
  },
  {
    id: "l2",
    title: "Organic Robusta cherries",
    description: "Fresh cherries, small batch.",
    price: 450000,
    unit: "kg",
    images: ["https://via.placeholder.com/600x400.jpg"],
    seller: { id: "u2", name: "John", phone: "+256711111111" },
    allowChat: true,
    allowPhone: true,
    location: { district: "Mukono" },
    reviews: [],
  },
];

export default function MarketHomeScreen({ navigation }) {
  const currentSellerId = "u1";

  const [allListings, setAllListings] = useState([]);
  const [role, setRole] = useState("buyer");
  const [loading, setLoading] = useState(true); // show spinner while loading from storage

  // ── Load listings from AsyncStorage on mount ──────────────────────────────
  useEffect(() => {
    const loadListings = async () => {
      try {
        const stored = await AsyncStorage.getItem(LISTINGS_STORAGE_KEY);
        if (stored !== null) {
          // Previously saved listings exist — use them
          setAllListings(JSON.parse(stored));
        } else {
          // First launch — seed with defaults and persist them
          setAllListings(DEFAULT_LISTINGS);
          await AsyncStorage.setItem(LISTINGS_STORAGE_KEY, JSON.stringify(DEFAULT_LISTINGS));
        }
      } catch (e) {
        console.error("Failed to load listings:", e);
        // Fall back to defaults in memory if storage fails
        setAllListings(DEFAULT_LISTINGS);
      } finally {
        setLoading(false);
      }
    };

    loadListings();
  }, []);

  // ── Persist listings to AsyncStorage whenever they change ─────────────────
  useEffect(() => {
    // Don't persist the empty initial state before we've loaded
    if (loading) return;

    const saveListings = async () => {
      try {
        await AsyncStorage.setItem(LISTINGS_STORAGE_KEY, JSON.stringify(allListings));
      } catch (e) {
        console.error("Failed to save listings:", e);
      }
    };

    saveListings();
  }, [allListings, loading]);

  // ── Derived list based on role ─────────────────────────────────────────────
  const listings = role === "buyer"
    ? allListings
    : allListings.filter(l => l.seller?.id === currentSellerId);

  // ── Callbacks registered with NavigationCallbacks helper ──────────────────
  const addListing = (newListing) => {
    const listingWithSeller = {
      ...newListing,
      seller: newListing.seller?.id
        ? newListing.seller
        : { id: currentSellerId, name: newListing.seller?.name || "You", phone: newListing.seller?.phone || "" },
      reviews: newListing.reviews || [],
    };
    setAllListings(prev => [listingWithSeller, ...prev]);
  };

  const editListing = (updatedListing) => {
    setAllListings(prev => prev.map(l => (l.id === updatedListing.id ? updatedListing : l)));
  };

  const handleDelete = (id) => {
    Alert.alert("Delete Listing", "Are you sure you want to delete this listing?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => setAllListings(prev => prev.filter(l => l.id !== id)),
      },
    ]);
  };

  const handleCall = (phone) => {
    if (!phone) {
      Alert.alert("Phone not available", "Seller did not provide a phone number.");
      return;
    }
    const tel = `tel:${phone}`;
    Linking.canOpenURL(tel)
      .then((supported) => {
        if (!supported) {
          Alert.alert("Cannot make call", "Your device cannot make phone calls.");
        } else {
          return Linking.openURL(tel);
        }
      })
      .catch(() => Alert.alert("Error", "Unable to open dialer."));
  };

  const openPrivateChat = (item) => {
    const buyerId = item.buyer?.id;
    const sellerId = item.seller?.id;
    const sellerName = item.seller?.name || "Seller";
    const buyerName = item.buyer?.name || "Buyer";

    let toUserId = null;
    let toUserName = null;

    const currentUserId = role === "buyer" ? "buyer1" : currentSellerId;

    if (role === "buyer") {
      if (!item.buyer || !item.buyer.id) {
        const updated = { ...item, buyer: { id: currentUserId, name: "You" } };
        setAllListings(prev => prev.map(l => (l.id === item.id ? updated : l)));
      }
      toUserId = sellerId;
      toUserName = sellerName;
    } else {
      if (buyerId) {
        toUserId = buyerId;
        toUserName = buyerName;
      } else {
        Alert.alert("No buyer yet", "No buyer has contacted this listing yet.");
        return;
      }
    }

    if (!toUserId) {
      Alert.alert("Chat unavailable", "No user to chat with yet.");
      return;
    }

    navigation.navigate("PrivateChat", {
      listingId: item.id,
      toUserId,
      toUserName,
      currentUserId,
    });
  };

  const avgRating = (reviews = []) => {
    if (!reviews || reviews.length === 0) return 0;
    const sum = reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  };

  const goToCreateListing = () => {
    setAddListingCallback(addListing);
    setEditListingCallback(editListing);
    navigation.navigate("CreateListing", { currentSellerId });
  };

  const goToListingDetails = (item) => {
    setEditListingCallback(editListing);
    navigation.navigate("ListingDetails", { listing: item, role });
  };

  const renderListing = ({ item }) => (
    <View style={styles.card}>
      <Image
        source={{ uri: (item.images && item.images[0]) || "https://via.placeholder.com/600x400.jpg" }}
        style={styles.image}
      />

      <View style={styles.cardBody}>
        <TouchableOpacity onPress={() => goToListingDetails(item)} style={{ flex: 1 }}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.price}>UGX {Number(item.price).toLocaleString()} {item.unit ? `per ${item.unit}` : ""}</Text>

          <View style={styles.ratingRow}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Ionicons
                key={i}
                name={i < Math.round(avgRating(item.reviews || 0)) ? "star" : "star-outline"}
                size={14}
                color="#E6B800"
                style={{ marginRight: 4 }}
              />
            ))}
            <Text style={styles.ratingText}>{avgRating(item.reviews)} ({(item.reviews || []).length})</Text>
          </View>

          <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
        </TouchableOpacity>

        <View style={styles.actions}>
          {item.allowChat && (
            <TouchableOpacity style={styles.actionChip} onPress={() => openPrivateChat(item)}>
              <Ionicons name="chatbubble" size={16} color="#1B4332" />
              <Text style={styles.actionText}>Chat</Text>
            </TouchableOpacity>
          )}

          {role === "buyer" && item.allowPhone && item.seller?.phone && (
            <TouchableOpacity style={styles.actionChip} onPress={() => handleCall(item.seller.phone)}>
              <Ionicons name="call" size={16} color="#1B4332" />
              <Text style={styles.actionText}>Call</Text>
            </TouchableOpacity>
          )}

          {role === "seller" && (
            <>
              <TouchableOpacity style={styles.actionChip} onPress={() => {
                setEditListingCallback(editListing);
                navigation.navigate("CreateListing", { listing: item, currentSellerId });
              }}>
                <Ionicons name="create" size={16} color="#1B4332" />
                <Text style={styles.actionText}>Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionChip, styles.deleteChip]} onPress={() => handleDelete(item.id)}>
                <Ionicons name="trash" size={16} color="#B00020" />
                <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <TouchableOpacity style={styles.detailsBtn} onPress={() => goToListingDetails(item)}>
          <Text style={styles.detailsText}>View Details</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {role === "buyer" ? "Marketplace - Buyer" : "Marketplace - Seller"}
          </Text>
          <View style={styles.headerRightPlaceholder} />
        </View>

        <Text style={styles.guideText}>Choose your role to continue:</Text>
        <View style={styles.roleSwitch}>
          <TouchableOpacity
            style={[styles.roleBtn, role === "buyer" && styles.roleActive]}
            onPress={() => setRole("buyer")}
          >
            <Ionicons name="cart" size={22} color={role === "buyer" ? "#fff" : "#1B4332"} />
            <Text style={[styles.roleText, role === "buyer" && { color: "#fff" }]}>Buyer</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.roleBtn, role === "seller" && styles.roleActive]}
            onPress={() => setRole("seller")}
          >
            <Ionicons name="storefront" size={22} color={role === "seller" ? "#fff" : "#1B4332"} />
            <Text style={[styles.roleText, role === "seller" && { color: "#fff" }]}>Seller</Text>
          </TouchableOpacity>
        </View>

        {role === "seller" && (
          <TouchableOpacity style={styles.createBtn} onPress={goToCreateListing}>
            <Ionicons name="add-circle" size={20} color="#fff" />
            <Text style={styles.createText}>Create listing</Text>
          </TouchableOpacity>
        )}

        {/* Show spinner while loading from storage */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1B4332" />
            <Text style={styles.loadingText}>Loading listings…</Text>
          </View>
        ) : (
          <FlatList
            data={listings}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            renderItem={renderListing}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F2F4F3" },
  container: { flex: 1, backgroundColor: "transparent" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    backgroundColor: "#1B4332",
    height: Platform.OS === "ios" ? 110 : 96,
    paddingTop: Platform.OS === "ios" ? 34 : 22,
  },
  backBtn: { width: 36, alignItems: "flex-start" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "800", color: "#fff" },
  headerRightPlaceholder: { width: 36 },

  guideText: { textAlign: "center", color: "#555", marginTop: 10, marginBottom: 6 },
  roleSwitch: { flexDirection: "row", paddingHorizontal: 12, justifyContent: "center" },
  roleBtn: {
    flexDirection: "row", alignItems: "center", borderWidth: 1,
    borderColor: "#1B4332", borderRadius: 26, paddingHorizontal: 20,
    paddingVertical: 10, marginHorizontal: 6,
  },
  roleActive: { backgroundColor: "#1B4332" },
  roleText: { color: "#1B4332", fontWeight: "700", fontSize: 16 },

  createBtn: {
    flexDirection: "row", alignItems: "center", alignSelf: "center",
    backgroundColor: "#1B4332", borderRadius: 22, paddingHorizontal: 14,
    paddingVertical: 10, marginVertical: 12,
  },
  createText: { color: "#fff", fontWeight: "700" },

  listContainer: { padding: 12, paddingBottom: 24 },

  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, color: "#1B4332", fontWeight: "600" },

  card: {
    flexDirection: "row", backgroundColor: "#fff", borderRadius: 12,
    marginBottom: 12, overflow: "hidden", padding: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2, alignItems: "center",
  },
  image: { width: 120, height: 90, borderRadius: 8, resizeMode: "cover" },

  cardBody: { flex: 1, paddingLeft: 12, justifyContent: "space-between" },
  title: { fontWeight: "700", color: "#1B4332", marginTop: 2, fontSize: 15 },
  price: { color: "#333", fontWeight: "700", marginTop: 4 },
  ratingRow: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  ratingText: { marginLeft: 8, color: "#555", fontSize: 12 },
  desc: { color: "#555", marginTop: 6 },

  actions: { flexDirection: "row", marginTop: 8, flexWrap: "wrap" },
  actionChip: {
    flexDirection: "row", alignItems: "center", backgroundColor: "rgba(27,67,50,0.08)",
    borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, marginRight: 8, marginTop: 4,
  },
  actionText: { color: "#1B4332", fontWeight: "700" },
  deleteChip: { backgroundColor: "#fff0f0", borderWidth: 1, borderColor: "#ffd6d6" },
  deleteText: { color: "#B00020" },

  detailsBtn: { marginTop: 8, alignSelf: "flex-start" },
  detailsText: { color: "#1B4332", fontWeight: "700", textDecorationLine: "underline" },
});
