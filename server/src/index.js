const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const authMiddleware = require("./middleware/auth");
const { readDb, writeDb } = require("./db");

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is required. Create server/.env from .env.example");
}

app.use(cors());
app.use(express.json());

app.get("/health", (_, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/signup", async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const db = readDb();

  const exists = db.users.find((user) => user.email === normalizedEmail);
  if (exists) {
    return res.status(409).json({ message: "Email already exists" });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    id: uuidv4(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  writeDb(db);

  return res.status(201).json({ message: "Signup successful" });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const db = readDb();
  const user = db.users.find((entry) => entry.email === normalizedEmail);

  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { userId: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt
    }
  });
});

app.get("/api/profile", authMiddleware, (req, res) => {
  const db = readDb();
  const user = db.users.find((entry) => entry.id === req.user.userId);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt
  });
});

app.get("/api/notes", authMiddleware, (req, res) => {
  const db = readDb();
  const notes = db.notes
    .filter((note) => note.userId === req.user.userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return res.json(notes);
});

app.post("/api/notes", authMiddleware, (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({ message: "Title and content are required" });
  }

  const db = readDb();
  const note = {
    id: uuidv4(),
    userId: req.user.userId,
    title: title.trim(),
    content: content.trim(),
    createdAt: new Date().toISOString()
  };

  db.notes.push(note);
  writeDb(db);

  return res.status(201).json(note);
});

app.delete("/api/notes/:id", authMiddleware, (req, res) => {
  const { id } = req.params;
  const db = readDb();

  const note = db.notes.find((entry) => entry.id === id && entry.userId === req.user.userId);
  if (!note) {
    return res.status(404).json({ message: "Note not found" });
  }

  db.notes = db.notes.filter((entry) => entry.id !== id);
  writeDb(db);

  return res.json({ message: "Note deleted" });
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
