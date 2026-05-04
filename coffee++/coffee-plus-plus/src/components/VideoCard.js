// src/components/VideoCard.js
import React, { useCallback, useRef, useState } from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet, Modal, Platform } from "react-native";
import YoutubePlayer from "react-native-youtube-iframe";
import { Ionicons } from "@expo/vector-icons";

/**
 * VideoCard
 * Props:
 * - thumbnailUrl: string (image shown in card)
 * - videoId: string (YouTube video id)
 * - title: optional string (displayed under thumbnail if needed)
 * - buttonColor: optional string (defaults to "#1B4332")
 */
export default function VideoCard({ thumbnailUrl, videoId, title, buttonColor = "#1B4332" }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playerRef = useRef(null);

  const onStateChange = useCallback((state) => {
    if (state === "ended") {
      setPlaying(false);
    }
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.thumbWrap}>
        <Image source={{ uri: thumbnailUrl }} style={styles.thumbnail} />
        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.playBtn, { backgroundColor: buttonColor }]}
          onPress={() => {
            setOpen(true);
            setPlaying(true);
          }}
        >
          <Ionicons name="play" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {title ? <Text style={styles.title} numberOfLines={2}>{title}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => { setOpen(false); setPlaying(false); }}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => { setOpen(false); setPlaying(false); }}>
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{title || "Video"}</Text>
            <View style={{ width: 26 }} />
          </View>

          <View style={styles.playerContainer}>
            <YoutubePlayer
              ref={playerRef}
              height={Platform.OS === "ios" ? 320 : 260}
              play={playing}
              videoId={videoId}
              onChangeState={onStateChange}
              webViewStyle={{ opacity: 0.99 }}
            />
          </View>

          <View style={styles.controls}>
            <TouchableOpacity
              style={[styles.controlBtn, { backgroundColor: buttonColor }]}
              onPress={() => setPlaying((p) => !p)}
            >
              <Ionicons name={playing ? "pause" : "play"} size={18} color="#fff" />
              <Text style={styles.controlText}>{playing ? "Pause" : "Play"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: 120, marginRight: 8 },
  thumbWrap: {
    width: 120,
    height: 90,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
    // subtle shadow to match card
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  thumbnail: { width: "100%", height: "100%", resizeMode: "cover" },
  playBtn: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    opacity: 0.95,
  },
  title: { marginTop: 6, fontSize: 12, color: "#333", maxWidth: 120 },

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
  controls: { padding: 16, alignItems: "center" },
  controlBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
  },
  controlText: { color: "#fff", marginLeft: 8, fontWeight: "700" },
});
