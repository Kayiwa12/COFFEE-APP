// App.js
import React, { useContext } from "react";
import { View, Text, StyleSheet, Alert, Platform } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

// Hardcoded model server URL (temporary)
const MODEL_URL = "http://10.26.3.166:5000/predict";

// Screens (existing)
import HomeScreen from "./src/screens/HomeScreen";
import DiagnosisScreen from "./src/screens/DiagnosisScreen";
import HistoryReports from "./src/screens/HistoryReports";
import ChatScreen from "./src/screens/ChatScreen";
import AskBotanistScreen from "./src/screens/AskBotanistScreen";
import AskAIScreen from "./src/screens/askaiscreen";
import InviteFriendsScreen from "./src/screens/InviteFriendsScreen";

// Marketplace
import MarketHomeScreen from "./src/screens/MarketHomeScreen";
import CreateListingScreen from "./src/screens/CreateListingScreen";
import ListingDetailsScreen from "./src/screens/ListingDetailsScreen";
import PrivateChatScreen from "./src/screens/PrivateChatScreen";

// Alerts
import AlertsHomeScreen from "./src/screens/AlertsHomeScreen";
import AlertDetailsScreen from "./src/screens/AlertDetailsScreen";

// New auth / botanist / admin screens
import SignInScreen from "./src/screens/SignInScreen";
import SignUpScreen from "./src/screens/SignUpScreen";
import BotanistSignInScreen from "./src/screens/BotanistSignInScreen";
import BotanistInboxScreen from "./src/screens/BotanistInboxScreen";
import BotanistChatScreen from "./src/screens/BotanistChatScreen";
import AdminSignInScreen from "./src/screens/AdminSignInScreen";
import AdminPanelScreen from "./src/screens/AdminPanelScreen"; // optional admin UI

// Context
import { AlertsProvider, AlertsContext } from "./src/context/AlertsContext";
import { AuthProvider } from "./src/context/AuthProvider";

const Tab = createBottomTabNavigator();
const RootStack = createStackNavigator();
const HomeStack = createStackNavigator();
const MarketStack = createStackNavigator();
const AlertsStack = createStackNavigator();

function HomeStackScreen() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={HomeScreen} />
      <HomeStack.Screen name="AskBotanist" component={AskBotanistScreen} />
      <HomeStack.Screen name="InviteFriends" component={InviteFriendsScreen} />
    </HomeStack.Navigator>
  );
}

function MarketStackScreen() {
  return (
    <MarketStack.Navigator screenOptions={{ headerShown: false }}>
      <MarketStack.Screen name="MarketHome" component={MarketHomeScreen} />
      <MarketStack.Screen name="CreateListing" component={CreateListingScreen} />
      <MarketStack.Screen name="ListingDetails" component={ListingDetailsScreen} />
      <MarketStack.Screen name="PrivateChat" component={PrivateChatScreen} />
    </MarketStack.Navigator>
  );
}

function AlertsStackScreen() {
  return (
    <AlertsStack.Navigator screenOptions={{ headerShown: false }}>
      <AlertsStack.Screen name="AlertsHome" component={AlertsHomeScreen} />
      <AlertsStack.Screen name="AlertDetails" component={AlertDetailsScreen} />
    </AlertsStack.Navigator>
  );
}

function BottomTabs() {
  const { unreadCount } = useContext(AlertsContext);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarIcon: ({ focused }) => {
          let iconName;
          let label;
          if (route.name === "Home") {
            iconName = focused ? "home" : "home-outline";
            label = "Home";
          } else if (route.name === "Market") {
            iconName = focused ? "cart" : "cart-outline";
            label = "Market";
          } else if (route.name === "Scan") {
            iconName = focused ? "camera" : "camera-outline";
            label = "Scan";
          } else if (route.name === "Chat") {
            iconName = focused ? "chatbubble" : "chatbubble-outline";
            label = "Chat";
          } else if (route.name === "Ask AI") {
            iconName = focused ? "bulb" : "bulb-outline";
            label = "Ask AI";
          } else if (route.name === "Alerts") {
            iconName = focused ? "notifications" : "notifications-outline";
            label = "Alerts";
          }

          return (
            <View style={styles.footerItem}>
              <Ionicons
                name={iconName}
                size={26}
                color={focused ? "#1B4332" : "#999"}
                style={{ marginBottom: 4 }}
              />
              <Text
                style={[
                  styles.footerLabel,
                  {
                    color: focused ? "#1B4332" : "#999",
                    fontWeight: focused ? "600" : "400",
                  },
                ]}
              >
                {label}
              </Text>
            </View>
          );
        },
        tabBarStyle: styles.footer,
      })}
    >
      <Tab.Screen name="Home" component={HomeStackScreen} />
      <Tab.Screen name="Market" component={MarketStackScreen} />

      <Tab.Screen
        name="Scan"
        component={HomeStackScreen}
        listeners={({ navigation }) => ({
          tabPress: async (e) => {
            e.preventDefault();
            try {
              const pickerOptions = { quality: 1 };
              if (ImagePicker.MediaType && ImagePicker.MediaType.Image) {
                pickerOptions.mediaTypes = ImagePicker.MediaType.Image;
              } else if (
                ImagePicker.MediaTypeOptions &&
                ImagePicker.MediaTypeOptions.Images
              ) {
                pickerOptions.mediaTypes = ImagePicker.MediaTypeOptions.Images;
              }

              const result = await ImagePicker.launchCameraAsync(pickerOptions);

              const canceled =
                result?.canceled === true || result?.cancelled === true;
              if (canceled) return;

              const uri = Array.isArray(result.assets)
                ? result.assets[0]?.uri
                : result.uri;
              if (!uri) {
                Alert.alert("Camera error", "Could not capture image. Try again.");
                return;
              }

              // Upload captured image to model server (MODEL_URL)
              try {
                const normalizedUri =
                  Platform.OS === "android" && uri.startsWith("file://") ? uri : uri;

                const formData = new FormData();
                formData.append("image", {
                  uri: normalizedUri,
                  name: "scan.jpg",
                  type: "image/jpeg",
                });

                console.log("Uploading scan to:", MODEL_URL, "uri:", normalizedUri);

                const resp = await fetch(MODEL_URL, {
                  method: "POST",
                  body: formData,
                });

                if (!resp.ok) {
                  const text = await resp.text().catch(() => "");
                  throw new Error(`Server responded ${resp.status} ${text}`);
                }

                let data;
                try {
                  data = await resp.json();
                } catch {
                  const text = await resp.text();
                  console.warn("Non-JSON response from model server:", text);
                  throw new Error("Model server returned non-JSON response");
                }

                // Prepare navigation payload similar to HomeScreen flow
                const processedImageUri = data.annotated_image
                  ? `data:image/jpeg;base64,${data.annotated_image}`
                  : uri;

                const detections = data.detections || [];

                navigation.navigate("DiagnosisScreen", {
                  processedImageUri,
                  originalImageUri: uri,
                  detections,
                  rawDetections: detections,
                });
              } catch (uploadErr) {
                console.warn("Scan upload error:", uploadErr);
                Alert.alert(
                  "Upload failed",
                  "Could not send the photo to the model server. Make sure the server is running and your phone is on the same Wi‑Fi network."
                );
              }
            } catch (err) {
              console.warn("Scan (camera) error:", err);
              Alert.alert("Error", "Could not open camera. Try again.");
            }
          },
        })}
      />

      <Tab.Screen name="Chat" component={ChatScreen} />
      <Tab.Screen name="Ask AI" component={AskAIScreen} />
      <Tab.Screen
        name="Alerts"
        component={AlertsStackScreen}
        options={{
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AlertsProvider>
        <NavigationContainer>
          <RootStack.Navigator screenOptions={{ headerShown: false }}>
            {/* Authentication */}
            <RootStack.Screen name="SignIn" component={SignInScreen} />
            <RootStack.Screen name="SignUp" component={SignUpScreen} />

            {/* Botanist / Admin flows */}
            <RootStack.Screen name="BotanistSignIn" component={BotanistSignInScreen} />
            <RootStack.Screen name="BotanistInbox" component={BotanistInboxScreen} />
            <RootStack.Screen name="BotanistChat" component={BotanistChatScreen} />
            <RootStack.Screen name="AdminSignIn" component={AdminSignInScreen} />
            <RootStack.Screen name="AdminPanel" component={AdminPanelScreen} />

            {/* Main app */}
            <RootStack.Screen name="MainTabs" component={BottomTabs} />

            {/* Deep links / detail screens */}
            <RootStack.Screen
              name="DiagnosisScreen"
              component={DiagnosisScreen}
              options={{ headerShown: false }}
            />
            <RootStack.Screen
              name="HistoryReports"
              component={HistoryReports}
              options={{ headerShown: false }}
            />
          </RootStack.Navigator>
        </NavigationContainer>
      </AlertsProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  footer: {
    backgroundColor: "#ffffff",
    borderTopColor: "#e0e0e0",
    borderTopWidth: 1,
    height: 86,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  footerItem: { width: 70, alignItems: "center", justifyContent: "center" },
  footerLabel: { fontSize: 11, marginTop: 2, textAlign: "center" },
});
