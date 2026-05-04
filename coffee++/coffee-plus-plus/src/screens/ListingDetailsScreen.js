// src/screens/ListingDetailsScreen.js
import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, Image, TouchableOpacity, FlatList, TextInput, Alert, KeyboardAvoidingView, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ListingDetailsScreen({ route, navigation }) {
  const { listing: initialListing, role, onEditListing } = route.params || {};
  const [listing, setListing] = useState(initialListing || {});
  const [reviews, setReviews] = useState(initialListing?.reviews ? [...initialListing.reviews] : []);
  const [newReviewText, setNewReviewText] = useState("");
  const [newRating, setNewRating] = useState(5); // default 5 stars
  const [replyTexts, setReplyTexts] = useState({}); // map reviewIndex -> reply text

  useEffect(() => {
    setListing(initialListing || {});
    setReviews(initialListing?.reviews ? [...initialListing.reviews] : []);
  }, [initialListing]);

  // Helper: persist listing changes back to parent via onEditListing
  const persistListing = (updated) => {
    setListing(updated);
    if (typeof onEditListing === "function") {
      onEditListing(updated);
    }
  };

  // Buyer submits a review
  const handleAddReview = () => {
    if (!newReviewText.trim()) {
      Alert.alert("Empty review", "Please write a comment before submitting.");
      return;
    }
    const review = {
      user: "You",
      rating: Number(newRating),
      comment: newReviewText.trim(),
      time: new Date().toLocaleString(),
    };
    const updatedReviews = [...reviews, review];
    setReviews(updatedReviews);
    const updatedListing = { ...listing, reviews: updatedReviews };
    persistListing(updatedListing);
    setNewReviewText("");
    setNewRating(5);
    Alert.alert("Thanks", "Your review has been submitted.");
  };

  // Seller replies to a review at index
  const handleReply = (index) => {
    const reply = (replyTexts[index] || "").trim();
    if (!reply) {
      Alert.alert("Empty reply", "Please type a reply before sending.");
      return;
    }
    const updatedReviews = reviews.map((r, i) => (i === index ? { ...r, reply } : r));
    setReviews(updatedReviews);
    const updatedListing = { ...listing, reviews: updatedReviews };
    persistListing(updatedListing);
    setReplyTexts(prev => ({ ...prev, [index]: "" }));
    Alert.alert("Replied", "Your reply has been saved.");
  };

  // Render star row for selecting rating (interactive)
  const StarPicker = ({ rating, onChange }) => {
    const stars = [1, 2, 3, 4, 5];
    return (
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {stars.map((s) => (
          <TouchableOpacity key={s} onPress={() => onChange(s)} style={{ marginRight: 6 }}>
            <Ionicons name={s <= rating ? "star" : "star-outline"} size={28} color="#E6B800" />
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  // compute average rating for header display
  const avgRating = (reviewsList = []) => {
    if (!reviewsList || reviewsList.length === 0) return 0;
    const sum = reviewsList.reduce((s, r) => s + (Number(r.rating) || 0), 0);
    return Math.round((sum / reviewsList.length) * 10) / 10;
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Listing Details</Text>
      </View>

      <FlatList
        ListHeaderComponent={
          <View style={styles.container}>
            <Image source={{ uri: listing.images?.[0] || "https://via.placeholder.com/600x400.jpg" }} style={styles.cover} />
            <Text style={styles.title}>{listing.title}</Text>
            <Text style={styles.price}>UGX {Number(listing.price || 0).toLocaleString()} {listing.unit ? `per ${listing.unit}` : ""}</Text>

            {/* average rating */}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Ionicons key={i} name={i < Math.round(avgRating(reviews)) ? "star" : "star-outline"} size={16} color="#E6B800" style={{ marginRight: 4 }} />
              ))}
              <Text style={{ marginLeft: 8, color: "#555" }}>{avgRating(reviews)} ({reviews.length})</Text>
            </View>

            <Text style={styles.location}>Location: {listing.location?.district || "Unknown"}</Text>
            <Text style={styles.desc}>{listing.description}</Text>

            {role === "seller" && (
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => navigation.navigate("CreateListing", { listing, onEditListing })}
              >
                <Ionicons name="create" size={18} color="#fff" />
                <Text style={styles.editText}>Edit Listing</Text>
              </TouchableOpacity>
            )}

            <Text style={styles.subHeading}>Reviews</Text>
          </View>
        }
        data={reviews}
        keyExtractor={(_, i) => `${listing.id}-rev-${i}`}
        renderItem={({ item, index }) => (
          <View style={styles.review}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Ionicons name="person-circle" size={28} color="#888" />
                <View style={{ marginLeft: 8 }}>
                  <Text style={styles.revUser}>{item.user}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
                    {/* show rating stars */}
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Ionicons key={i} name={i < (item.rating || 0) ? "star" : "star-outline"} size={14} color="#E6B800" />
                    ))}
                    <Text style={{ marginLeft: 8, color: "#777", fontSize: 12 }}>{item.time}</Text>
                  </View>
                </View>
              </View>
            </View>

            <Text style={styles.revComment}>{item.comment}</Text>
            {item.reply && <Text style={styles.reply}>Seller reply: {item.reply}</Text>}

            {role === "seller" && (
              <View style={{ marginTop: 8 }}>
                <TextInput
                  placeholder="Reply to review..."
                  value={replyTexts[index] || ""}
                  onChangeText={(t) => setReplyTexts(prev => ({ ...prev, [index]: t }))}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.replyBtn} onPress={() => handleReply(index)}>
                  <Text style={styles.replyText}>Reply</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
        ListFooterComponent={
          role === "buyer" ? (
            <View style={{ padding: 12 }}>
              <Text style={{ fontWeight: "700", color: "#1B4332", marginBottom: 8 }}>Leave a review</Text>

              <StarPicker rating={newRating} onChange={setNewRating} />

              <TextInput
                placeholder="Write your review..."
                value={newReviewText}
                onChangeText={setNewReviewText}
                style={[styles.input, { marginTop: 8 }]}
                multiline
              />

              <TouchableOpacity style={styles.reviewBtn} onPress={handleAddReview}>
                <Text style={styles.reviewText}>Submit Review</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ height: 24 }} />
          )
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingVertical: 24, paddingHorizontal: 14, backgroundColor: "#1B4332" },
  headerTitle: { fontSize: 20, fontWeight: "800", color: "#fff", marginLeft: 12 },
  container: { padding: 12, backgroundColor: "#F6F7F8" },
  cover: { width: "100%", height: 220, borderRadius: 12, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: "800", color: "#1B4332" },
  price: { fontSize: 16, fontWeight: "800", color: "#333", marginTop: 4 },
  location: { color: "#555", marginTop: 6 },
  desc: { color: "#333", marginTop: 10, marginBottom: 10 },
  editBtn: { flexDirection: "row", alignItems: "center", backgroundColor: "#1B4332", borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, marginTop: 8 },
  editText: { color: "#fff", fontWeight: "700", marginLeft: 6 },
  subHeading: { fontSize: 16, fontWeight: "800", color: "#1B4332", marginTop: 16, marginBottom: 8 },
  review: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#eee", borderRadius: 10, padding: 10, marginHorizontal: 12, marginBottom: 10 },
  revUser: { fontWeight: "700", color: "#333" },
  revComment: { color: "#333", marginTop: 8 },
  reply: { color: "#1B4332", fontStyle: "italic", marginTop: 6 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 8, marginTop: 6, backgroundColor: "#fff" },
  replyBtn: { backgroundColor: "#1B4332", borderRadius: 8, padding: 8, marginTop: 6, alignItems: "center" },
  replyText: { color: "#fff", fontWeight: "700" },
  reviewBtn: { backgroundColor: "#1B4332", borderRadius: 8, padding: 12, marginTop: 12, alignItems: "center" },
  reviewText: { color: "#fff", fontWeight: "700" },
});
