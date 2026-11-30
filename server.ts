import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import cookieParser from "cookie-parser";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit
} from "firebase/firestore";

// Read Firebase Config
let firebaseConfig: any = {};
try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
    console.log("Loaded Firebase config for database: " + firebaseConfig.firestoreDatabaseId);
  } else {
    console.warn("firebase-applet-config.json not found. Using fallback config.");
  }
} catch (err) {
  console.error("Error loading Firebase config:", err);
}

// Initialize Firebase
const firebaseApp = initializeApp({
  apiKey: firebaseConfig.apiKey || "dummy-key",
  authDomain: firebaseConfig.authDomain || "dummy.firebaseapp.com",
  projectId: firebaseConfig.projectId || "dummy-project",
  storageBucket: firebaseConfig.storageBucket || "dummy.appspot.com",
  messagingSenderId: firebaseConfig.messagingSenderId || "12345678",
  appId: firebaseConfig.appId || "1:1234:web:1234"
});

// Explicitly use the custom database ID provisioned by AI Studio
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || undefined);

// Password hashing utility using Node's native crypto
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// Simple Session management (using a clean Firestore collection `sessions` for persistence)
async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

  await setDoc(doc(db, "sessions", token), {
    userId,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString()
  });

  return token;
}

async function validateSession(token: string): Promise<string | null> {
  if (!token) return null;
  try {
    const sessionDoc = await getDoc(doc(db, "sessions", token));
    if (!sessionDoc.exists()) return null;
    const data = sessionDoc.data();
    if (new Date(data.expiresAt) < new Date()) {
      return null;
    }
    return data.userId;
  } catch (err) {
    return null;
  }
}

// Helper to build a unified users lookup map supporting both Firestore doc ID and user_id property
async function buildUsersMap(): Promise<Map<string, any>> {
  const usersSnap = await getDocs(collection(db, "users"));
  const usersMap = new Map<string, any>();
  usersSnap.docs.forEach(docSnap => {
    const u = docSnap.data();
    usersMap.set(docSnap.id, u);
    if (u.user_id) {
      usersMap.set(u.user_id, u);
    }
  });
  return usersMap;
}

// Helper to safely retrieve user author metadata
async function getAuthorInfo(authorId: string) {
  if (!authorId) return { username: "Anonymous", trust_level: 1, communication_bio: "" };
  try {
    let authorDoc = await getDoc(doc(db, "users", authorId));
    let authorData = authorDoc.exists() ? authorDoc.data() : null;
    if (!authorData) {
      const q = query(collection(db, "users"), where("user_id", "==", authorId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        authorData = snap.docs[0].data();
      }
    }
    return {
      username: authorData?.username || "Anonymous",
      trust_level: authorData?.trust_level || 1,
      communication_bio: authorData?.communication_bio || ""
    };
  } catch (err) {
    return { username: "Anonymous", trust_level: 1, communication_bio: "" };
  }
}

// Seed Initial Categories if they don't exist
async function seedCategories() {
  try {
    const catSnap = await getDocs(collection(db, "categories"));
    if (catSnap.empty) {
      console.log("Seeding categories into Firestore...");
      const initialCategories = [
        {
          category_id: "general-support",
          title: "General Support",
          description: "A welcoming space for general discussions, sharing daily experiences, and mutual support.",
          slug: "general-support"
        },
        {
          category_id: "creative-ideas",
          title: "Creative Ideas",
          description: "A space to share projects, hyperfixations, and artistic sparks.",
          slug: "creative-ideas"
        },
        {
          category_id: "deep-interests",
          title: "Deep Interests",
          description: "Unpack and deep-dive into your special topics or current focus area.",
          slug: "deep-interests"
        },
        {
          category_id: "sensory-tips",
          title: "Sensory Tips",
          description: "Share low-stimulation environments, sound management, and tactile preferences.",
          slug: "sensory-tips"
        }
      ];

      for (const cat of initialCategories) {
        await setDoc(doc(db, "categories", cat.category_id), cat);
      }
      console.log("Categories seeded successfully.");
    }
  } catch (err) {
    console.error("Error seeding categories:", err);
  }
}

async function startServer() {
  const app = express();

  const PORT = Number(process.env.PORT) || 3000;

  const allowedOrigins = new Set<string>([
    "https://akcoder15.github.io",
    "http://localhost:5173",
    "http://localhost:3000",
  ]);

  for (const origin of (process.env.ALLOWED_ORIGINS || "").split(",")) {
    const normalized = origin.trim().replace(/\/+$/, "");
    if (normalized) allowedOrigins.add(normalized);
  }

  if (process.env.APP_URL) {
    const normalizedAppUrl = process.env.APP_URL.trim().replace(/\/+$/, "");
    if (normalizedAppUrl) allowedOrigins.add(normalizedAppUrl);
  }

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin?.replace(/\/+$/, "");
    if (requestOrigin) {
      const isLocalDevOrigin =
        process.env.NODE_ENV !== "production" &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(requestOrigin);
      const isAiStudioOrigin = /^https:\/\/[a-z0-9-]+\.([a-z0-9-]+\.)?run\.app$/i.test(requestOrigin);

      if (allowedOrigins.has(requestOrigin) || isLocalDevOrigin || isAiStudioOrigin) {
        res.setHeader("Access-Control-Allow-Origin", requestOrigin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-session-token");
      }
    }

    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }

    next();
  });

  app.use("/api/transcribe", express.json({ limit: "20mb" }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Seed categories on server startup
  await seedCategories();

  // Helper to retrieve session token from authorization header, custom header, or cookie
  const getSessionToken = (req: express.Request): string | undefined => {
    if (req.headers["authorization"]) {
      const authHeader = req.headers["authorization"] as string;
      if (authHeader.startsWith("Bearer ")) {
        return authHeader.substring(7);
      }
    }
    if (req.headers["x-session-token"]) {
      return req.headers["x-session-token"] as string;
    }
    if (req.cookies && req.cookies.session_token) {
      return req.cookies.session_token;
    }
    return undefined;
  };

  // Middleware to retrieve authenticated user
  const authenticateUser = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const sessionToken = getSessionToken(req);
    if (!sessionToken) {
      res.status(401).json({ error: "Unauthorized. Please log in." });
      return;
    }
    const userId = await validateSession(sessionToken);
    if (!userId) {
      res.status(401).json({ error: "Session expired or invalid. Please log in again." });
      return;
    }
    req.headers["x-user-id"] = userId;
    next();
  };

  // Auth: Register
  app.post("/api/auth/register", async (req, res) => {
    const { username, email, password, communication_bio } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({ error: "Username, email, and password are required." });
      return;
    }

    if (username.length > 30) {
      res.status(400).json({ error: "Username must be 30 characters or less." });
      return;
    }

    try {
      // Check if username already exists
      const userQ = query(collection(db, "users"), where("username", "==", username));
      const userSnap = await getDocs(userQ);
      if (!userSnap.empty) {
        res.status(400).json({ error: "Username already taken." });
        return;
      }

      // Check if email already exists
      const emailQ = query(collection(db, "users"), where("email", "==", email));
      const emailSnap = await getDocs(emailQ);
      if (!emailSnap.empty) {
        res.status(400).json({ error: "Email already registered." });
        return;
      }

      const userId = "user_" + crypto.randomBytes(8).toString("hex");
      const passwordHash = hashPassword(password);

      // Create user document
      const userDocRef = doc(db, "users", userId);
      const newUser = {
        user_id: userId,
        username,
        email,
        password_hash: passwordHash,
        created_at: new Date().toISOString(),
        communication_bio: communication_bio || "",
        trust_level: 1
      };

      await setDoc(userDocRef, newUser);

      // Database Hook: Automatically instantiate default configurations row in user_accessibility_settings
      const settingsDocRef = doc(db, "user_accessibility_settings", userId);
      const defaultSettings = {
        user_id: userId,
        theme_mode: "pastel_cream",
        font_style: "system_sans",
        disable_animations: false,
        enable_pagination: true,
        revealed_thread_ids: []
      };
      await setDoc(settingsDocRef, defaultSettings);

      const token = await createSession(userId);
      res.cookie("session_token", token, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.status(201).json({
        token,
        user: {
          user_id: userId,
          username,
          email,
          communication_bio: newUser.communication_bio,
          trust_level: 1
        },
        settings: defaultSettings
      });
    } catch (err: any) {
      console.error("Registration error:", err);
      res.status(500).json({ error: "Failed to register user. " + err.message });
    }
  });

  // Auth: Login
  app.post("/api/auth/login", async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ error: "Username and password are required." });
      return;
    }

    try {
      const userQ = query(collection(db, "users"), where("username", "==", username));
      const userSnap = await getDocs(userQ);
      if (userSnap.empty) {
        res.status(400).json({ error: "Username does not exist." });
        return;
      }

      const userDoc = userSnap.docs[0];
      const userData = userDoc.data();
      const pHash = hashPassword(password);

      if (userData.password_hash !== pHash) {
        res.status(400).json({ error: "Wrong password." });
        return;
      }

      // Fetch Accessibility settings
      const settingsDoc = await getDoc(doc(db, "user_accessibility_settings", userData.user_id));
      const settingsData = settingsDoc.exists()
        ? {
            revealed_thread_ids: [],
            ...settingsDoc.data()
          }
        : {
            user_id: userData.user_id,
            theme_mode: "pastel_cream",
            font_style: "system_sans",
            disable_animations: false,
            enable_pagination: true,
            revealed_thread_ids: []
          };

      const token = await createSession(userData.user_id);
      res.cookie("session_token", token, {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.json({
        token,
        user: {
          user_id: userData.user_id,
          username: userData.username,
          email: userData.email,
          communication_bio: userData.communication_bio || "",
          trust_level: userData.trust_level
        },
        settings: settingsData
      });
    } catch (err: any) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Login failed. " + err.message });
    }
  });

  // Auth: Logout
  app.post("/api/auth/logout", async (req, res) => {
    const token = getSessionToken(req);
    if (token) {
      try {
        await deleteDoc(doc(db, "sessions", token));
      } catch (err) {
        // Ignore errors during deletion
      }
    }
    res.clearCookie("session_token", {
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict"
    });
    res.json({ success: true, message: "Logged out successfully." });
  });

  // GET Me
  app.get("/api/me", async (req, res) => {
    const sessionToken = getSessionToken(req);
    if (!sessionToken) {
      res.json({ user: null, settings: null });
      return;
    }
    const userId = await validateSession(sessionToken);
    if (!userId) {
      res.json({ user: null, settings: null });
      return;
    }

    try {
      const userDoc = await getDoc(doc(db, "users", userId));
      if (!userDoc.exists()) {
        res.json({ user: null, settings: null });
        return;
      }

      const userData = userDoc.data();
      const settingsDoc = await getDoc(doc(db, "user_accessibility_settings", userId));
      const settingsData = settingsDoc.exists()
        ? {
            revealed_thread_ids: [],
            ...settingsDoc.data()
          }
        : {
            user_id: userId,
            theme_mode: "pastel_cream",
            font_style: "system_sans",
            disable_animations: false,
            enable_pagination: true,
            revealed_thread_ids: []
          };

      res.json({
        user: {
          user_id: userId,
          username: userData.username,
          email: userData.email,
          communication_bio: userData.communication_bio || "",
          trust_level: userData.trust_level
        },
        settings: settingsData
      });
    } catch (err) {
      res.json({ user: null, settings: null });
    }
  });

  // GET Categories
  app.get("/api/categories", async (req, res) => {
    try {
      const catSnap = await getDocs(collection(db, "categories"));
      const categories = catSnap.docs.map(d => d.data());
      res.json(categories);
    } catch (err: any) {
      res.status(500).json({ error: "Failed to fetch categories: " + err.message });
    }
  });

  // GET Threads (supports category filtering and simple pagination)
  app.get("/api/threads", async (req, res) => {
    const categoryId = req.query.category as string;
    const pageNum = parseInt(req.query.page as string || "1", 10);
    const limitNum = 5; // Page size of 5 threads

    if (!categoryId) {
      res.status(400).json({ error: "category parameter is required." });
      return;
    }

    try {
      // Query threads for this category ordered by pinned and created_at
      const threadsQ = query(
        collection(db, "threads"),
        where("category_id", "==", categoryId)
      );

      const threadSnap = await getDocs(threadsQ);
      let threads = threadSnap.docs.map(d => d.data() as any);

      // Fetch creator details for each thread to satisfy the join requirement
      const usersMap = await buildUsersMap();

      threads = threads.map(t => {
        const creator = usersMap.get(t.creator_id);
        return {
          ...t,
          creator_username: creator ? creator.username : "Anonymous",
          creator_trust_level: creator ? creator.trust_level : 1,
          creator_bio: creator ? creator.communication_bio : ""
        };
      });

      // Sort: pinned threads first, then by created_at descending
      threads.sort((a, b) => {
        if (a.is_pinned && !b.is_pinned) return -1;
        if (!a.is_pinned && b.is_pinned) return 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      // Perform server-side pagination if enabled
      const totalCount = threads.length;
      const totalPages = Math.ceil(totalCount / limitNum) || 1;

      // Slice the array for pagination
      const startIndex = (pageNum - 1) * limitNum;
      const paginatedThreads = threads.slice(startIndex, startIndex + limitNum);

      res.json({
        threads: paginatedThreads,
        pagination: {
          page: pageNum,
          totalPages,
          totalCount,
          hasMore: pageNum < totalPages
        }
      });
    } catch (err: any) {
      console.error("Error fetching threads:", err);
      res.status(500).json({ error: "Failed to fetch threads: " + err.message });
    }
  });

  // POST Thread
  app.post("/api/threads/new", authenticateUser, async (req, res) => {
    const { category_id, title, raw_content, content_warning_tag } = req.body;
    const creatorId = req.headers["x-user-id"] as string;

    if (!category_id || !title || !raw_content) {
      res.status(400).json({ error: "Category ID, title, and post content are required." });
      return;
    }

    if (title.length > 150) {
      res.status(400).json({ error: "Title must be 150 characters or less." });
      return;
    }

    try {
      const threadId = "thread_" + crypto.randomBytes(8).toString("hex");
      const postId = "post_" + crypto.randomBytes(8).toString("hex");
      const createdAt = new Date().toISOString();

      const newThread = {
        thread_id: threadId,
        category_id,
        creator_id: creatorId,
        title,
        created_at: createdAt,
        is_pinned: false,
        content_warning_tag: content_warning_tag || null
      };

      const firstPost = {
        post_id: postId,
        thread_id: threadId,
        author_id: creatorId,
        parent_id: null,
        raw_content,
        created_at: createdAt
      };

      // Save Thread
      await setDoc(doc(db, "threads", threadId), newThread);
      // Save Initial Post
      await setDoc(doc(db, "posts", postId), firstPost);

      const authorInfo = await getAuthorInfo(creatorId);
      const newThreadWithAuthor = {
        ...newThread,
        creator_username: authorInfo.username,
        creator_trust_level: authorInfo.trust_level,
        creator_bio: authorInfo.communication_bio
      };

      res.status(201).json({ thread: newThreadWithAuthor, post: firstPost });
    } catch (err: any) {
      console.error("Error creating thread:", err);
      res.status(500).json({ error: "Failed to create thread: " + err.message });
    }
  });

  // GET Posts (supports nested comments mapping: flat or 1-level deep)
  app.get("/api/posts", async (req, res) => {
    const threadId = req.query.thread_id as string;
    if (!threadId) {
      res.status(400).json({ error: "thread_id parameter is required." });
      return;
    }

    try {
      // Get the thread first to check content warnings or details
      const threadDoc = await getDoc(doc(db, "threads", threadId));
      if (!threadDoc.exists()) {
        res.status(404).json({ error: "Thread not found." });
        return;
      }

      const threadData = threadDoc.data();

      // Query posts for this thread
      const postsQ = query(
        collection(db, "posts"),
        where("thread_id", "==", threadId)
      );

      const postsSnap = await getDocs(postsQ);
      let posts = postsSnap.docs.map(d => {
        const data = d.data();
        return {
          ...data,
          post_id: data.post_id || d.id
        };
      }) as any[];

      // Sort posts chronologically by default
      posts.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      // Fetch user details for each post author
      const usersMap = await buildUsersMap();

      posts = posts.map(p => {
        const author = usersMap.get(p.author_id);
        return {
          ...p,
          author_username: author ? author.username : "Anonymous",
          author_trust_level: author ? author.trust_level : 1,
          author_bio: author ? author.communication_bio : ""
        };
      });

      res.json({
        thread: threadData,
        posts
      });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to fetch posts: " + err.message });
    }
  });

  // POST Post (add a comment/reply)
  app.post("/api/posts/new", authenticateUser, async (req, res) => {
    const { thread_id, parent_id, raw_content } = req.body;
    const authorId = req.headers["x-user-id"] as string;

    if (!thread_id || !raw_content) {
      res.status(400).json({ error: "Thread ID and post content are required." });
      return;
    }

    try {
      const postId = "post_" + crypto.randomBytes(8).toString("hex");
      const createdAt = new Date().toISOString();

      const newPost = {
        post_id: postId,
        thread_id,
        author_id: authorId,
        parent_id: parent_id || null,
        raw_content,
        created_at: createdAt
      };

      await setDoc(doc(db, "posts", postId), newPost);

      // Query author info to send back fully populated object
      const authorInfo = await getAuthorInfo(authorId);

      res.status(201).json({
        ...newPost,
        author_username: authorInfo.username,
        author_trust_level: authorInfo.trust_level,
        author_bio: authorInfo.communication_bio
      });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to submit post: " + err.message });
    }
  });

  // DELETE Post (Reply or comment in discussion)
  app.delete("/api/posts/:post_id", authenticateUser, async (req, res) => {
    const { post_id } = req.params;
    const userId = req.headers["x-user-id"] as string;

    if (!post_id || post_id === "undefined") {
      res.status(400).json({ error: "Invalid or missing post ID." });
      return;
    }

    try {
      let postRef = doc(db, "posts", post_id);
      let postDoc = await getDoc(postRef);

      if (!postDoc.exists()) {
        const q = query(collection(db, "posts"), where("post_id", "==", post_id));
        const snap = await getDocs(q);
        if (!snap.empty) {
          postDoc = snap.docs[0];
          postRef = postDoc.ref;
        }
      }

      if (!postDoc.exists()) {
        res.json({ success: true, message: "Post already deleted or not found." });
        return;
      }

      const postData = postDoc.data();
      if (postData.author_id !== userId) {
        res.status(403).json({ error: "You can only delete your own posts." });
        return;
      }

      await deleteDoc(postRef);
      res.json({ success: true, message: "Post deleted successfully." });
    } catch (err: any) {
      console.error("Error deleting post:", err);
      res.status(500).json({ error: "Failed to delete post: " + err.message });
    }
  });

  // PATCH User Settings
  app.patch("/api/user/settings", authenticateUser, async (req, res) => {
    const userId = req.headers["x-user-id"] as string;
    const {
      theme_mode,
      font_style,
      disable_animations,
      enable_pagination,
      communication_bio,
      revealed_thread_ids
    } = req.body;

    try {
      const settingsRef = doc(db, "user_accessibility_settings", userId);
      const updateData: any = {};

      if (theme_mode !== undefined) updateData.theme_mode = theme_mode;
      if (font_style !== undefined) updateData.font_style = font_style;
      if (disable_animations !== undefined) updateData.disable_animations = disable_animations;
      if (enable_pagination !== undefined) updateData.enable_pagination = enable_pagination;

      if (revealed_thread_ids !== undefined) {
        if (!Array.isArray(revealed_thread_ids)) {
          res.status(400).json({ error: "revealed_thread_ids must be an array of thread IDs." });
          return;
        }
        const existingSnap = await getDoc(settingsRef);
        const existingIds: string[] = Array.isArray(existingSnap.data()?.revealed_thread_ids)
          ? existingSnap.data()!.revealed_thread_ids
          : [];
        const sanitizedIncoming = revealed_thread_ids
          .filter((id): id is string => typeof id === "string" && id.trim().length > 0 && id.length <= 128)
          .map(id => id.trim());
        updateData.revealed_thread_ids = Array.from(new Set([...existingIds, ...sanitizedIncoming])).slice(-500);
      }

      if (Object.keys(updateData).length > 0) {
        await setDoc(settingsRef, { user_id: userId, ...updateData }, { merge: true });
      }

      if (communication_bio !== undefined) {
        await updateDoc(doc(db, "users", userId), { communication_bio });
      }

      // Fetch latest states
      const latestSettings = await getDoc(settingsRef);
      const latestUser = await getDoc(doc(db, "users", userId));

      res.json({
        settings: {
          revealed_thread_ids: [],
          ...latestSettings.data()
        },
        user: {
          user_id: userId,
          username: latestUser.data()?.username,
          email: latestUser.data()?.email,
          communication_bio: latestUser.data()?.communication_bio || "",
          trust_level: latestUser.data()?.trust_level
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to update accessibility settings: " + err.message });
    }
  });

  // GET Chat Messages for a Channel
  app.get("/api/chat", async (req, res) => {
    const categoryId = req.query.category as string;
    if (!categoryId) {
      res.status(400).json({ error: "category query parameter is required." });
      return;
    }

    try {
      const messagesQ = query(
        collection(db, "chat_messages"),
        where("category_id", "==", categoryId)
      );
      const snap = await getDocs(messagesQ);
      let messages = snap.docs.map(d => {
        const data = d.data();
        return {
          ...data,
          message_id: data.message_id || d.id
        };
      }) as any[];

      // Fetch user details to populate usernames
      const usersMap = await buildUsersMap();

      messages = messages.map(m => {
        const author = usersMap.get(m.author_id);
        return {
          ...m,
          author_username: author ? author.username : "Anonymous",
          author_trust_level: author ? author.trust_level : 1,
          author_bio: author ? author.communication_bio : ""
        };
      });

      // Sort messages chronologically
      messages.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      res.json(messages);
    } catch (err: any) {
      res.status(500).json({ error: "Failed to fetch chat messages: " + err.message });
    }
  });

  // POST Chat Message
  app.post("/api/chat/new", authenticateUser, async (req, res) => {
    const { category_id, raw_content, tag } = req.body;
    const authorId = req.headers["x-user-id"] as string;

    if (!category_id || !raw_content) {
      res.status(400).json({ error: "category_id and raw_content are required." });
      return;
    }

    try {
      const messageId = "msg_" + crypto.randomBytes(8).toString("hex");
      const createdAt = new Date().toISOString();

      const newMessage = {
        message_id: messageId,
        category_id,
        author_id: authorId,
        raw_content,
        created_at: createdAt,
        tag: tag || null
      };

      await setDoc(doc(db, "chat_messages", messageId), newMessage);

      // Fetch author info to send back fully populated message
      const authorInfo = await getAuthorInfo(authorId);

      res.status(201).json({
        ...newMessage,
        author_username: authorInfo.username,
        author_trust_level: authorInfo.trust_level,
        author_bio: authorInfo.communication_bio
      });
    } catch (err: any) {
      res.status(500).json({ error: "Failed to send chat message: " + err.message });
    }
  });

  // DELETE Chat Message
  app.delete("/api/chat/:message_id", authenticateUser, async (req, res) => {
    const { message_id } = req.params;
    const userId = req.headers["x-user-id"] as string;

    if (!message_id || message_id === "undefined") {
      res.status(400).json({ error: "Invalid or missing message ID." });
      return;
    }

    try {
      let msgRef = doc(db, "chat_messages", message_id);
      let msgDoc = await getDoc(msgRef);

      if (!msgDoc.exists()) {
        const q = query(collection(db, "chat_messages"), where("message_id", "==", message_id));
        const snap = await getDocs(q);
        if (!snap.empty) {
          msgDoc = snap.docs[0];
          msgRef = msgDoc.ref;
        }
      }

      if (!msgDoc.exists()) {
        res.json({ success: true, message: "Chat message already deleted or not found." });
        return;
      }

      const msgData = msgDoc.data();
      if (msgData.author_id !== userId) {
        res.status(403).json({ error: "You can only delete your own chat messages." });
        return;
      }

      await deleteDoc(msgRef);
      res.json({ success: true, message: "Chat message deleted successfully." });
    } catch (err: any) {
      console.error("Error deleting chat message:", err);
      res.status(500).json({ error: "Failed to delete chat message: " + err.message });
    }
  });

  // Speech-to-Text Transcription via Groq (whisper-large-v3-turbo)
  const ALLOWED_AUDIO_EXTENSIONS: Record<string, string> = {
    "audio/webm": "webm",
    "audio/mp4": "mp4",
    "audio/m4a": "m4a",
    "audio/x-m4a": "m4a",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/flac": "flac",
    "audio/aac": "aac"
  };

  app.post("/api/transcribe", authenticateUser, async (req, res) => {
    const groqApiKey = process.env.GROQ_API_KEY?.trim();
    if (!groqApiKey) {
      res.status(503).json({
        error: "Speech-to-text is not configured yet. Please add GROQ_API_KEY in server secrets."
      });
      return;
    }

    const { audioBase64, mimeType } = req.body ?? {};
    if (typeof audioBase64 !== "string" || !audioBase64.trim()) {
      res.status(400).json({ error: "Audio recording data is required." });
      return;
    }

    const rawMime = typeof mimeType === "string" ? mimeType.split(";")[0].trim().toLowerCase() : "audio/webm";
    const fileExtension = ALLOWED_AUDIO_EXTENSIONS[rawMime];
    if (!fileExtension) {
      res.status(400).json({ error: "Unsupported audio format." });
      return;
    }

    let audioBuffer: Buffer;
    try {
      audioBuffer = Buffer.from(audioBase64, "base64");
    } catch {
      res.status(400).json({ error: "Invalid base64 audio payload." });
      return;
    }

    if (audioBuffer.length === 0) {
      res.status(400).json({ error: "Recorded audio is empty." });
      return;
    }

    if (audioBuffer.length > 15 * 1024 * 1024) {
      res.status(413).json({ error: "Recording exceeds the 15MB maximum size limit." });
      return;
    }

    try {
      const formData = new FormData();
      const audioFile = new File([audioBuffer], `recording.${fileExtension}`, { type: rawMime });
      formData.append("file", audioFile);
      formData.append("model", "whisper-large-v3-turbo");
      formData.append("response_format", "json");

      const groqResponse = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqApiKey}`
        },
        body: formData,
        signal: AbortSignal.timeout(30000)
      });

      const responseData: any = await groqResponse.json().catch(() => ({}));
      if (!groqResponse.ok) {
        const upstreamError = responseData?.error?.message || `Groq transcription failed (${groqResponse.status}).`;
        console.error("Groq transcription upstream error:", groqResponse.status);
        res.status(groqResponse.status >= 400 && groqResponse.status < 500 ? 400 : 502).json({
          error: upstreamError
        });
        return;
      }

      res.json({
        text: typeof responseData.text === "string" ? responseData.text.trim() : ""
      });
    } catch (err: any) {
      console.error("Transcription request failed:", err?.message || err);
      res.status(502).json({ error: "Failed to transcribe speech. Please try again." });
    }
  });

  // Express API logic serves first, then SPA Vite assets
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[NeuroForum Server] Active and running on http://localhost:${PORT}`);
  });
}

startServer();
