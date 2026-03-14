import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./src/api";

const TOKEN_KEY = "notes_app_token";
const USER_KEY = "notes_app_user";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("notes");

  useEffect(() => {
    bootstrap();
  }, []);

  async function bootstrap() {
    try {
      const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const savedUser = await AsyncStorage.getItem(USER_KEY);

      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  async function onLogin(payload) {
    const result = await api.login(payload);

    await AsyncStorage.setItem(TOKEN_KEY, result.token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(result.user));

    setToken(result.token);
    setUser(result.user);
    setActiveTab("notes");
  }

  async function onSignup(payload) {
    await api.signup(payload);
    await onLogin({ email: payload.email, password: payload.password });
  }

  async function onLogout() {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setToken(null);
    setUser(null);
    setActiveTab("notes");
  }

  const authContext = useMemo(
    () => ({ token, user, onLogout }),
    [token, user]
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#0f766e" />
      </SafeAreaView>
    );
  }

  if (!token) {
    return <AuthScreen onLogin={onLogin} onSignup={onSignup} />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Simple Notes</Text>
        <Text style={styles.headerSubtitle}>Assignment 3</Text>
      </View>

      <View style={styles.tabRow}>
        <TabButton
          label="Notes"
          isActive={activeTab === "notes"}
          onPress={() => setActiveTab("notes")}
        />
        <TabButton
          label="Profile"
          isActive={activeTab === "profile"}
          onPress={() => setActiveTab("profile")}
        />
      </View>

      {activeTab === "notes" ? (
        <NotesScreen token={authContext.token} onSessionExpired={authContext.onLogout} />
      ) : (
        <ProfileScreen
          token={authContext.token}
          user={authContext.user}
          onLogout={authContext.onLogout}
          onSessionExpired={authContext.onLogout}
        />
      )}
    </SafeAreaView>
  );
}

function TabButton({ label, isActive, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.tabButton, isActive ? styles.tabButtonActive : null]}
      onPress={onPress}
    >
      <Text style={[styles.tabButtonText, isActive ? styles.tabButtonTextActive : null]}>{label}</Text>
    </TouchableOpacity>
  );
}

function AuthScreen({ onLogin, onSignup }) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (!cleanEmail || !password || (isSignup && !cleanName)) {
      Alert.alert("Validation", "Please fill all required fields");
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        await onSignup({ name: cleanName, email: cleanEmail, password });
      } else {
        await onLogin({ email: cleanEmail, password });
      }
    } catch (error) {
      Alert.alert("Error", error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.authContainer}>
      <View style={styles.authCard}>
        <Text style={styles.authTitle}>{isSignup ? "Create Account" : "Welcome Back"}</Text>

        {isSignup ? (
          <TextInput
            value={name}
            onChangeText={setName}
            style={styles.input}
            placeholder="Full name"
          />
        ) : null}

        <TextInput
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholder="Email"
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Password"
          secureTextEntry
        />

        <TouchableOpacity style={styles.primaryButton} onPress={submit} disabled={submitting}>
          <Text style={styles.primaryButtonText}>{submitting ? "Please wait..." : isSignup ? "Signup" : "Login"}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsSignup((value) => !value)}>
          <Text style={styles.linkText}>
            {isSignup ? "Already have an account? Login" : "No account yet? Signup"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function NotesScreen({ token, onSessionExpired }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadNotes();
  }, []);

  async function loadNotes() {
    try {
      setLoading(true);
      const data = await api.getNotes(token);
      setNotes(data);
    } catch (error) {
      if (error.status === 401 || error.message.toLowerCase().includes("token") || error.message.toLowerCase().includes("unauthorized")) {
        Alert.alert("Session expired", "Please login again.");
        onSessionExpired();
        return;
      }
      Alert.alert("Error", error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createNote() {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Validation", "Title and content are required");
      return;
    }

    try {
      setSaving(true);
      const createdNote = await api.createNote(token, {
        title: title.trim(),
        content: content.trim()
      });
      // Optimistic list update so the note appears immediately below "Your Notes".
      setNotes((prevNotes) => [createdNote, ...prevNotes]);
      setTitle("");
      setContent("");
    } catch (error) {
      if (error.status === 401 || error.message.toLowerCase().includes("token") || error.message.toLowerCase().includes("unauthorized")) {
        Alert.alert("Session expired", "Please login again.");
        onSessionExpired();
        return;
      }
      Alert.alert("Error", error.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteNote(noteId) {
    try {
      await api.deleteNote(token, noteId);
      await loadNotes();
    } catch (error) {
      if (error.status === 401 || error.message.toLowerCase().includes("token") || error.message.toLowerCase().includes("unauthorized")) {
        Alert.alert("Session expired", "Please login again.");
        onSessionExpired();
        return;
      }
      Alert.alert("Error", error.message);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create Note</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          style={styles.input}
          placeholder="Title"
        />
        <TextInput
          value={content}
          onChangeText={setContent}
          style={[styles.input, styles.textArea]}
          placeholder="Write your note"
          multiline
          numberOfLines={4}
        />
        <TouchableOpacity style={styles.primaryButton} onPress={createNote} disabled={saving}>
          <Text style={styles.primaryButtonText}>{saving ? "Saving..." : "Save Note"}</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Your Notes</Text>

      {loading ? (
        <ActivityIndicator size="small" color="#0f766e" />
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.noteList}
          ListEmptyComponent={<Text style={styles.emptyText}>No notes yet. Add your first note.</Text>}
          renderItem={({ item }) => (
            <View style={styles.noteCard}>
              <Text style={styles.noteTitle}>{item.title}</Text>
              <Text style={styles.noteContent}>{item.content}</Text>
              <TouchableOpacity style={styles.deleteButton} onPress={() => deleteNote(item.id)}>
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        />
      )}
    </View>
  );
}

function ProfileScreen({ token, user, onLogout, onSessionExpired }) {
  const [profile, setProfile] = useState(user);

  useEffect(() => {
    loadProfile();
  }, []);

  async function loadProfile() {
    try {
      const data = await api.getProfile(token);
      setProfile(data);
    } catch (error) {
      if (error.status === 401 || error.message.toLowerCase().includes("token") || error.message.toLowerCase().includes("unauthorized")) {
        Alert.alert("Session expired", "Please login again.");
        onSessionExpired();
        return;
      }
      Alert.alert("Error", error.message);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Profile</Text>
        <Text style={styles.profileItem}>Name: {profile?.name}</Text>
        <Text style={styles.profileItem}>Email: {profile?.email}</Text>
        <Text style={styles.profileItem}>
          Joined: {profile?.createdAt ? new Date(profile.createdAt).toLocaleString() : "-"}
        </Text>

        <TouchableOpacity style={styles.logoutButton} onPress={onLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc"
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc"
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0"
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#0f172a"
  },
  headerSubtitle: {
    marginTop: 2,
    color: "#475569"
  },
  tabRow: {
    flexDirection: "row",
    padding: 10,
    gap: 10
  },
  tabButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#ffffff"
  },
  tabButtonActive: {
    borderColor: "#0f766e",
    backgroundColor: "#ccfbf1"
  },
  tabButtonText: {
    color: "#334155",
    fontWeight: "600"
  },
  tabButtonTextActive: {
    color: "#134e4a"
  },
  authContainer: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "#f1f5f9",
    padding: 20
  },
  authCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 18,
    shadowColor: "#0f172a",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3
  },
  authTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 14,
    color: "#0f172a"
  },
  screen: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 20
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 10
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 8
  },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    marginBottom: 10
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: "top"
  },
  primaryButton: {
    backgroundColor: "#0f766e",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center"
  },
  primaryButtonText: {
    color: "#ffffff",
    fontWeight: "700"
  },
  linkText: {
    marginTop: 12,
    color: "#0369a1",
    textAlign: "center",
    fontWeight: "600"
  },
  noteList: {
    paddingBottom: 80
  },
  noteCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 4
  },
  noteContent: {
    color: "#334155",
    marginBottom: 10
  },
  deleteButton: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#dc2626",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  deleteButtonText: {
    color: "#dc2626",
    fontWeight: "700"
  },
  emptyText: {
    color: "#475569",
    textAlign: "center",
    marginTop: 14
  },
  profileItem: {
    fontSize: 15,
    color: "#1e293b",
    marginBottom: 8
  },
  logoutButton: {
    marginTop: 8,
    backgroundColor: "#b91c1c",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center"
  },
  logoutButtonText: {
    color: "#ffffff",
    fontWeight: "700"
  }
});
