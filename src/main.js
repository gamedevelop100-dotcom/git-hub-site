let activeChat = "group";
let unsubscribeMessages = null;
import { getDoc } from "firebase/firestore";
import "../firebase.js";
import { app } from "../firebase.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
} from "firebase/firestore";

import "./style.css";

const auth = getAuth(app);
const provider = new GoogleAuthProvider();
const db = getFirestore(app);

onAuthStateChanged(auth, (user) => {
  if (user) {
    showLoggedInUI(user);
  } else {
    showLoginUI();
  }
});

function showLoginUI() {
  const appDiv = document.getElementById("app");
  appDiv.innerHTML = "";

  const loginBtn = document.createElement("button");
  loginBtn.textContent = "Login with Google";
  loginBtn.style.fontSize = "20px";
  loginBtn.style.padding = "10px";

  loginBtn.onclick = async () => {
    await signInWithPopup(auth, provider);
  };

  appDiv.appendChild(loginBtn);
}

function showLoggedInUI(user) {
  // mark online
  setDoc(
    doc(db, "users", user.uid),
    {
      displayName: user.displayName,
      photoURL: user.photoURL,
      online: true,
      lastLogin: serverTimestamp(),
    },
    { merge: true }
  );

  const appDiv = document.getElementById("app");

  appDiv.innerHTML = `
  <div class="app-container">

    <div class="topbar">
      <div class="logo">ChatCore</div>

      <div class="profile" id="profileCorner">
        <img src="${user.photoURL}" class="avatar-small"/>
        <span>${user.displayName}</span>
        <button id="logoutBtn" class="logout-btn">Logout</button>
      </div>
    </div>

    <div class="main-layout">

      <div class="sidebar">
        <div class="sidebar-title">Chats</div>
        <div id="usersList"></div>
      </div>

      <div class="chat-area">
      <div id="chatHeader" class="chat-header">
  🌎 Group Chat
</div>
        <div id="chatBox" class="chat-box"></div>

        <div class="chat-input-area">
          <input id="chatInput" placeholder="Type message..." />
          <button id="sendBtn">Send</button>
        </div>
      </div>

    </div>
  </div>
`;

  // =========================
  // USERS PANEL
  // =========================

  const usersQuery = query(collection(db, "users"));

  onSnapshot(usersQuery, (snapshot) => {
    const usersList = document.getElementById("usersList");
    usersList.innerHTML = "";

    // 🌎 Group Chat Button
    const groupDiv = document.createElement("div");
    groupDiv.textContent = "🌎 Group Chat";
    groupDiv.style.fontWeight = "bold";
    groupDiv.style.cursor = "pointer";
    groupDiv.style.marginBottom = "12px";
    groupDiv.onclick = () => {
  activeChat = "group";
  document.getElementById("chatHeader").textContent = "🌎 Group Chat";
  loadMessages(user);
};
    usersList.appendChild(groupDiv);

    snapshot.forEach((docSnap) => {
      const u = docSnap.data();
      const uid = docSnap.id;

      // ❌ Skip yourself
      if (uid === user.uid) return;

      const userDiv = document.createElement("div");
      userDiv.style.display = "flex";
      userDiv.style.alignItems = "center";
      userDiv.style.cursor = "pointer";
      userDiv.style.marginBottom = "10px";

      const avatarWrapper = document.createElement("div");
      avatarWrapper.style.position = "relative";
      avatarWrapper.style.width = "35px";
      avatarWrapper.style.height = "35px";
      avatarWrapper.style.marginRight = "8px";

      const avatar = document.createElement("img");
      avatar.src = u.photoURL || "";
      avatar.style.width = "40px";
      avatar.style.height = "40px";
      avatar.style.borderRadius = "50%";
      avatar.style.objectFit = "cover";

      const statusDot = document.createElement("div");
      statusDot.style.position = "absolute";
      statusDot.style.bottom = "0";
      statusDot.style.right = "0";
      statusDot.style.width = "10px";
      statusDot.style.height = "10px";
      statusDot.style.borderRadius = "50%";
      statusDot.style.border = "2px solid white";
      statusDot.style.background = u.online ? "limegreen" : "red";

      const name = document.createElement("span");
      name.textContent = u.displayName || "User";

      avatarWrapper.appendChild(avatar);
      avatarWrapper.appendChild(statusDot);

      userDiv.appendChild(avatarWrapper);
      userDiv.appendChild(name);

      userDiv.onclick = () => {
  activeChat = uid;

  const header = document.getElementById("chatHeader");
  if (header) header.textContent = u.displayName;

  loadMessages(user);
};

      usersList.appendChild(userDiv);
    });
  });

  // =========================
  // SEND MESSAGE
  // =========================

  document.getElementById("sendBtn").onclick = async () => {
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;

    if (activeChat === "group") {
      await addDoc(collection(db, "messages"), {
        text,
        uid: user.uid,
        displayName: user.displayName,
        createdAt: serverTimestamp(),
      });
    } else {
      await addDoc(collection(db, "privateMessages"), {
        text,
        from: user.uid,
        to: activeChat,
        displayName: user.displayName,
        createdAt: serverTimestamp(),
      });
    }

    input.value = "";
  };

  
  // =========================
  // LOGOUT
  // =========================

  document.getElementById("logoutBtn").onclick = async () => {
    await setDoc(
      doc(db, "users", user.uid),
      { online: false },
      { merge: true }
    );

    await signOut(auth);
  };

  // Load default chat
  loadMessages(user);
  initSettings(user);
}

function loadMessages(currentUser) {
  const chatBox = document.getElementById("chatBox");
  chatBox.innerHTML = "";

  if (unsubscribeMessages) {
    unsubscribeMessages();
  }

  let messagesQuery;

  if (activeChat === "group") {
    messagesQuery = query(
      collection(db, "messages"),
      orderBy("createdAt", "asc")
    );
  } else {
    messagesQuery = query(
      collection(db, "privateMessages"),
      orderBy("createdAt", "asc")
    );
  }

  unsubscribeMessages = onSnapshot(messagesQuery, (snapshot) => {
    chatBox.innerHTML = "";

    snapshot.forEach((docSnap) => {
      const msg = docSnap.data();

      if (activeChat !== "group") {
        if (
          !(
            (msg.from === currentUser.uid && msg.to === activeChat) ||
            (msg.from === activeChat && msg.to === currentUser.uid)
          )
        ) {
          return;
        }
      }

      const isMe =
        msg.from === currentUser.uid ||
        msg.uid === currentUser.uid;

      const bubble = document.createElement("div");
      bubble.className = "message-row" + (isMe ? " me" : "");
      bubble.style.justifyContent = isMe ? "flex-end" : "flex-start";
      bubble.style.margin = "6px 0";

      const inner = document.createElement("div");
      inner.className = "message-bubble " + (isMe ? "me" : "other");
      inner.style.color = isMe ? "white" : "black";
      inner.style.padding = "8px 12px";
      inner.style.borderRadius = "12px";
      inner.style.maxWidth = "70%";

      inner.innerHTML = `<strong>${msg.displayName || "Anonymous"}</strong><br/>${msg.text}`;

      bubble.appendChild(inner);
      chatBox.appendChild(bubble);
    });

    chatBox.scrollTop = chatBox.scrollHeight;
  });
}