let firebaseConfig = null;

try {
  ({ firebaseConfig } = await import("./firebase-config.js"));
} catch (error) {
  // The real project config is intentionally local and git-ignored.
  console.info("Firebase config not found. BuildMate will stay in guest mode.");
}

const firebaseConfigured = Boolean(
  firebaseConfig?.apiKey &&
  firebaseConfig?.authDomain &&
  firebaseConfig?.projectId &&
  firebaseConfig?.appId
);
let firebaseApi = null;

(() => {
  "use strict";

  // Shortcut: $("#someId")
  const $ = (selector) => document.querySelector(selector);

  const sidebar = $("#sidebar");
  const recentChatsList = $("#recentChatsList");
  const recentCount = $("#recentCount");
  const newChatButton = $("#newChatButton");
  const sidebarCheckerButton = $("#sidebarCheckerButton");
  const menuToggleButton = $("#menuToggleButton");
  const sidebarCloseButton = $("#sidebarCloseButton");

  const chatSection = $("#chatSection");
  const workspaceLayout = $("#workspaceLayout");
  const messageList = $("#messageList");
  const chatForm = $("#chatForm");
  const messageInput = $("#messageInput");
  const sendButton = $("#sendButton");
  const thinkButton = $("#thinkButton");
  const dictateButton = $("#dictateButton");

  const aboutButton = $("#aboutButton");
  const aboutPanel = $("#aboutPanel");
  const aboutCloseButton = $("#aboutCloseButton");
  const profileTrigger = $("#profileTrigger");
  const profileMenu = $("#profileMenu");
  const profileTriggerName = $(".profile-trigger-name");
  const topbarUserAvatar = $(".topbar-user-avatar");
  const profileMenuAvatar = $("#profileMenuAvatar");
  const profilePhotoButton = $("#profilePhotoButton");
  const profilePhotoInput = $("#profilePhotoInput");
  const profileMenuName = $("#profileMenuName");
  const profileMenuEmail = $("#profileMenuEmail");
  const profileSignInButton = $("#profileSignInButton");
  const profileCreateAccountButton = $("#profileCreateAccountButton");
  const profileSignOutButton = $("#profileSignOutButton");
  const profileSyncStatus = $("#profileSyncStatus");
  const authModal = $("#authModal");
  const authCloseButton = $("#authCloseButton");
  const authTitle = $("#authTitle");
  const authDescription = $("#authDescription");
  const authForm = $("#authForm");
  const authNameGroup = $("#authNameGroup");
  const authNameInput = $("#authNameInput");
  const authEmailInput = $("#authEmailInput");
  const authPasswordInput = $("#authPasswordInput");
  const authConfirmGroup = $("#authConfirmGroup");
  const authConfirmInput = $("#authConfirmInput");
  const authFeedback = $("#authFeedback");
  const authSubmitButton = $("#authSubmitButton");
  const authForgotButton = $("#authForgotButton");
  const authModePrompt = $("#authModePrompt");
  const authModeToggle = $("#authModeToggle");
  const quickPcPanel = $("#quickPcPanel");
  const quickCheckerButton = $("#quickCheckerButton");
  const quickPcStatus = $("#quickPcStatus");
  const quickCpuValue = $("#quickCpuValue");
  const quickRamValue = $("#quickRamValue");
  const quickStorageValue = $("#quickStorageValue");
  const quickGpuValue = $("#quickGpuValue");
  const quickMotherboardValue = $("#quickMotherboardValue");
  const quickPsuValue = $("#quickPsuValue");
  const appPageTitle = $("#appPageTitle");

  const checkerSection = $("#checkerSection");
  const checkerForm = $("#checkerForm");
  const cpuInput = $("#cpuInput");
  const ramSelect = $("#ramSelect");
  const customRamInput = $("#customRamInput");
  const storageSelect = $("#storageSelect");
  const customStorageInput = $("#customStorageInput");
  const gpuInput = $("#gpuInput");
  const motherboardInput = $("#motherboardInput");
  const psuInput = $("#psuInput");
  const analyzeButton = $("#analyzeButton");
  const analysisResult = $("#analysisResult");



  const chats = [];          // every chat: { id, title, messages: [{ role, content }] }
  let activeChatId = null;   // which chat is open right now
  let thinkMode = false;     // true when the "Think" button is on

  // LocalForage para ma-save yung chats kahit i-refresh or isara yung browser
  const CHAT_STORAGE_KEY = "chat-state";
  const chatStore = window.localforage
    ? window.localforage.createInstance({
        name: "BuildMateAI",
        storeName: "conversations"
      })
    : null;

  let chatStorageReady = Promise.resolve();
  let chatSaveQueue = Promise.resolve();
  let cloudSaveQueue = Promise.resolve();
  let currentUser = null;

  function getChatStorageKey(user = currentUser) {
    return user ? `${CHAT_STORAGE_KEY}:${user.uid}` : CHAT_STORAGE_KEY;
  }

  function timestampToMillis(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (value instanceof Date) return value.getTime();
    if (value && typeof value.toMillis === "function") return value.toMillis();
    return Date.now();
  }

  function normalizeChat(chat, idOverride = null) {
    if (!chat || typeof (idOverride || chat.id) !== "string") return null;

    const messages = Array.isArray(chat.messages)
      ? chat.messages
          .filter(message =>
            message &&
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string"
          )
          .map(message => ({
            role: message.role,
            content: message.content
          }))
      : [];

    return {
      id: idOverride || chat.id,
      title: typeof chat.title === "string" ? chat.title : "New chat",
      messages,
      createdAt: timestampToMillis(chat.createdAt),
      updatedAt: timestampToMillis(chat.updatedAt || chat.createdAt)
    };
  }

  async function readLocalChatState(storageKey) {
    if (!chatStore) return { chats: [], activeChatId: null };

    await chatStore.ready();
    const savedState = await chatStore.getItem(storageKey);

    return {
      chats: Array.isArray(savedState?.chats)
        ? savedState.chats.map(chat => normalizeChat(chat)).filter(Boolean)
        : [],
      activeChatId: typeof savedState?.activeChatId === "string"
        ? savedState.activeChatId
        : null
    };
  }

  function applyChatState(savedState) {
    const restoredChats = Array.isArray(savedState?.chats)
      ? savedState.chats.map(chat => normalizeChat(chat)).filter(Boolean)
      : [];

    chats.splice(0, chats.length, ...restoredChats);
    activeChatId = restoredChats.some(chat => chat.id === savedState?.activeChatId)
      ? savedState.activeChatId
      : null;

    renderRecents();
    renderActiveChat();
  }

  async function saveCloudConversation(user, chat) {
    if (!firebaseConfigured || !firebaseApi?.db || !user || !chat) return;

    const conversationRef = firebaseApi.doc(
      firebaseApi.db,
      "users",
      user.uid,
      "conversations",
      chat.id
    );

    await firebaseApi.setDoc(conversationRef, {
      title: chat.title.slice(0, 80),
      messages: chat.messages,
      createdAt: new Date(chat.createdAt || Date.now()),
      updatedAt: firebaseApi.serverTimestamp()
    }, { merge: true });
  }

  async function deleteCloudConversation(user, chatId) {
    if (!firebaseConfigured || !firebaseApi?.db || !user || !chatId) return;

    await firebaseApi.deleteDoc(firebaseApi.doc(
      firebaseApi.db,
      "users",
      user.uid,
      "conversations",
      chatId
    ));
  }

  function saveChatState() {
    const savedState = {
      chats: chats.map(chat => ({
        id: chat.id,
        title: chat.title,
        messages: chat.messages.map(message => ({
          role: message.role,
          content: message.content
        })),
        createdAt: chat.createdAt || Date.now(),
        updatedAt: chat.updatedAt || Date.now()
      })),
      activeChatId
    };

    const storageKey = getChatStorageKey();
    const userToSync = currentUser;
    const activeChat = savedState.chats.find(chat => chat.id === activeChatId);

    // Local persistence is the critical path for sending a message.
    // Firestore sync runs separately so a blocked/slow cloud request cannot
    // prevent the user from reaching /api/chat.
    chatSaveQueue = chatSaveQueue
      .catch(() => {})
      .then(async () => {
        if (chatStore) {
          await chatStore.setItem(storageKey, savedState);
        }
      })
      .catch(error => {
        console.error("Unable to save BuildMate conversations locally:", error);
      });

    if (userToSync && activeChat) {
      cloudSaveQueue = cloudSaveQueue
        .catch(() => {})
        .then(() => saveCloudConversation(userToSync, activeChat))
        .then(() => {
          if (profileSyncStatus && currentUser?.uid === userToSync.uid) {
            profileSyncStatus.textContent = "Cloud sync active";
          }
        })
        .catch(error => {
          console.error("Unable to sync BuildMate conversation to Firestore:", error);
          if (profileSyncStatus && currentUser?.uid === userToSync.uid) {
            profileSyncStatus.textContent = "Cloud sync paused · local copy kept";
          }
        });
    }

    return chatSaveQueue;
  }

  async function restoreChatState(storageKey = getChatStorageKey()) {
    try {
      if (!chatStore) {
        console.error("LocalForage did not load. Chat history will not persist.");
        applyChatState({ chats: [], activeChatId: null });
        return;
      }

      const savedState = await readLocalChatState(storageKey);
      applyChatState(savedState);
    } catch (error) {
      console.error("Unable to restore BuildMate conversations:", error);
      applyChatState({ chats: [], activeChatId: null });
    }
  }

  function mergeChatLists(...lists) {
    const byId = new Map();

    for (const list of lists) {
      for (const rawChat of list || []) {
        const chat = normalizeChat(rawChat);
        if (!chat) continue;

        const existing = byId.get(chat.id);
        if (!existing || chat.updatedAt >= existing.updatedAt) {
          byId.set(chat.id, chat);
        }
      }
    }

    return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  async function loadCloudConversations(user) {
    const conversationsRef = firebaseApi.collection(firebaseApi.db, "users", user.uid, "conversations");
    const conversationsQuery = firebaseApi.query(conversationsRef, firebaseApi.orderBy("updatedAt", "desc"));
    const snapshot = await firebaseApi.getDocs(conversationsQuery);

    return snapshot.docs
      .map(document => normalizeChat(document.data(), document.id))
      .filter(Boolean);
  }

  async function syncUserConversations(user, guestState) {
    const accountCacheKey = getChatStorageKey(user);
    const accountState = await readLocalChatState(accountCacheKey);

    let cloudChats = [];
    try {
      cloudChats = await loadCloudConversations(user);
    } catch (error) {
      console.error("Could not load cloud conversations:", error);
      const localOnlyChats = mergeChatLists(accountState.chats, guestState.chats);
      const preferredActiveId = accountState.activeChatId || guestState.activeChatId;
      applyChatState({
        chats: localOnlyChats,
        activeChatId: preferredActiveId
      });
      await chatStore?.setItem(accountCacheKey, {
        chats: localOnlyChats,
        activeChatId
      });
      if (profileSyncStatus) {
        profileSyncStatus.textContent = "Cloud unavailable · local copy kept";
      }
      return;
    }

    const mergedChats = mergeChatLists(
      accountState.chats,
      guestState.chats,
      cloudChats
    );

    const preferredActiveId = [accountState.activeChatId, guestState.activeChatId]
      .find(id => mergedChats.some(chat => chat.id === id)) || null;

    applyChatState({
      chats: mergedChats,
      activeChatId: preferredActiveId
    });

    // Cache the merged list for fast startup and upload guest-only/local-only chats.
    if (chatStore) {
      await chatStore.setItem(accountCacheKey, {
        chats: mergedChats,
        activeChatId
      });
    }

    let uploadFailures = 0;
    for (const chat of mergedChats) {
      try {
        await saveCloudConversation(user, chat);
      } catch (error) {
        uploadFailures += 1;
        console.error("Unable to sync conversation:", chat.id, error);
      }
    }

    if (profileSyncStatus) {
      profileSyncStatus.textContent = uploadFailures
        ? `Cloud sync incomplete · ${uploadFailures} conversation(s) kept locally`
        : `Cloud sync active · ${mergedChats.length} conversation(s)`;
    }
  }

  function renderAvatar(element, user, label) {
    element.replaceChildren();

    if (user?.photoURL) {
      const image = document.createElement("img");
      image.className = "avatar-photo";
      image.src = user.photoURL;
      image.alt = label + " profile photo";
      element.appendChild(image);
      return;
    }

    element.textContent = label.trim().charAt(0).toUpperCase() || "U";
  }

  function updateProfileUI(user) {
    const isSignedIn = Boolean(user);
    const label = user
      ? (user.displayName || user.email?.split("@")[0] || "Account")
      : "Guest";

    profileTriggerName.textContent = label;
    renderAvatar(topbarUserAvatar, user, label);
    renderAvatar(profileMenuAvatar, user, user?.displayName || "Guest");
    profileMenuName.textContent = user ? (user.displayName || "BuildMate User") : "Guest User";
    profileMenuEmail.textContent = user ? user.email : "Saved on this device";

    profileSignInButton.hidden = isSignedIn;
    profileCreateAccountButton.hidden = isSignedIn;
    profileSignOutButton.hidden = !isSignedIn;
    profilePhotoButton.hidden = !isSignedIn;

    if (!isSignedIn && profileSyncStatus) {
      profileSyncStatus.textContent = firebaseConfigured
        ? "Guest mode · chats stay on this device"
        : "Firebase setup needed · guest mode is active";
    }
  }

  async function handleAuthStateChange(user) {
    await chatStorageReady;

    if (user?.uid === currentUser?.uid) {
      updateProfileUI(user);
      return;
    }

    // Save whichever workspace is currently open before switching identities.
    await saveChatState();

    const previousUser = currentUser;
    const guestState = previousUser
      ? null
      : await readLocalChatState(CHAT_STORAGE_KEY);

    if (!user) {
      currentUser = null;
      updateProfileUI(null);

      if (previousUser) {
        await restoreChatState(CHAT_STORAGE_KEY);
      }
      return;
    }

    currentUser = user;
    updateProfileUI(user);

    try {
      await syncUserConversations(user, guestState || { chats: [], activeChatId: null });
    } catch (error) {
      console.error("Firebase conversation sync failed:", error);
      if (profileSyncStatus) {
        profileSyncStatus.textContent = "Sync error · local copy kept";
      }
    }
  }

  function getActiveChat() {
    return chats.find(chat => chat.id === activeChatId);
  }

  function createChat() {
    const chat = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: "New chat",
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    chats.push(chat);
    activeChatId = chat.id;

    return chat;
  }


  function setMenuOpen(open) {
    sidebar.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    sidebar.inert = !open;
    sidebar.setAttribute("aria-hidden", String(!open));
    menuToggleButton.setAttribute("aria-expanded", String(open));
  }

  function openSidebar() {
    setMenuOpen(true);
    const firstItem = sidebar.querySelector(".sidebar-button");
    if (firstItem) firstItem.focus();
  }

  function closeSidebar() {
    const wasOpen = sidebar.classList.contains("open");
    setMenuOpen(false);
    if (wasOpen) menuToggleButton.focus({ preventScroll: true });
  }

  function setMenuSelection(selectedButton = null) {
    [newChatButton, sidebarCheckerButton].forEach(button => {
      const isSelected = button === selectedButton;
      button.classList.toggle("active", isSelected);
      if (isSelected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function showChatSection() {
    setMenuSelection(getActiveChat() ? null : newChatButton);
    workspaceLayout.hidden = false;
    chatSection.hidden = false;
    checkerSection.hidden = true;
    quickPcPanel.hidden = false;
    appPageTitle.textContent = "Hardware Assistant";
    closeSidebar();
  }

  function showCheckerSection() {
    setMenuSelection(sidebarCheckerButton);
    workspaceLayout.hidden = true;
    chatSection.hidden = true;
    checkerSection.hidden = false;
    quickPcPanel.hidden = true;
    appPageTitle.textContent = "PC Hardware Checker";
    closeSidebar();
  }

  // Welcome screen (no messages yet) or chat screen (has messages)
  function setChatMode(hasMessages) {
    chatSection.classList.toggle("chat-mode", hasMessages);
    chatSection.classList.toggle("welcome-mode", !hasMessages);
  }

  function scrollToBottom() {
    messageList.scrollTop = messageList.scrollHeight;
  }


  // Turns the AI's markdown (**bold**, ## headings...) kasi first ver nakikita ng mga user yung **bold** instead of bold
  // Returns null pag ndi nag load yung libraries
  function markdownToHtml(text) {
    if (!window.marked || !window.DOMPurify) {
      return null;
    }

    const html = window.marked.parse(String(text));
    return window.DOMPurify.sanitize(html);
  }

  function createMessageElement(role, content) {
    const message = document.createElement("article");
    message.className = `message ${role}`;

    const profile = document.createElement("div");
    profile.className = "message-profile";

    if (role === "assistant") {
      const avatar = document.createElement("img");
      avatar.className = "message-avatar bot-avatar";
      avatar.src = "assets/mascot/working.png";
      avatar.alt = "BuildMate AI";
      profile.appendChild(avatar);
    } else if (currentUser?.photoURL) {
      const avatar = document.createElement("img");
      avatar.className = "message-avatar user-avatar avatar-photo";
      avatar.src = currentUser.photoURL;
      avatar.alt = (currentUser.displayName || "User") + " profile photo";
      profile.appendChild(avatar);
    } else {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar user-avatar";
      avatar.setAttribute("aria-label", "User profile");
      avatar.textContent = (currentUser?.displayName || "U").trim().charAt(0).toUpperCase();
      profile.appendChild(avatar);
    }

    const messageBody = document.createElement("div");
    messageBody.className = "message-body";

    const name = document.createElement("div");
    name.className = "message-name";
    name.textContent = role === "assistant" ? "BuildMate AI" : "You";
    messageBody.appendChild(name);

    const contentBox = document.createElement("div");
    contentBox.className = "message-content";

    if (role === "user") {
      contentBox.textContent = content;
      messageBody.appendChild(contentBox);
      message.append(profile, messageBody);
      return message;
    }

    const safeHtml = markdownToHtml(content);

    if (safeHtml === null) {
      contentBox.textContent = content;
    } else {
      contentBox.innerHTML = safeHtml;
    }
    messageBody.appendChild(contentBox);

    const actions = document.createElement("div");
    actions.className = "message-actions";
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "message-action-button";
    copyButton.textContent = "Copy";
    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(content);
        copyButton.textContent = "Copied";
        window.setTimeout(() => {
          copyButton.textContent = "Copy";
        }, 1400);
      } catch (error) {
        console.error("Unable to copy message:", error);
        copyButton.textContent = "Copy unavailable";
      }
    });

    actions.append(copyButton);
    messageBody.appendChild(actions);
    message.append(profile, messageBody);
    return message;
  }

  function addMessage(role, content) {
    const chat = getActiveChat();
    chat.messages.push({ role, content });
    chat.updatedAt = Date.now();

    // kung anong unang type mo sa ai yun yung magiging title ng chat
    if (role === "user" && chat.title === "New chat") {
      chat.title = content.slice(0, 38);
      addToRecents(chat);
    }

    messageList.appendChild(createMessageElement(role, content));
    setChatMode(true);
    scrollToBottom();
    void saveChatState();
  }

 // THESE ARE THE FUNCTION FOR RECENTS, THE SIDEBAR BUTTONS, AND THE CHAT RENDERING tldr; sila yung renders

  function renderRecents() {
    recentChatsList.replaceChildren();
    const visibleChats = [...chats].filter(chat => chat.messages.length > 0).reverse();
    recentCount.textContent = String(visibleChats.length);
    const empty = $("#recentEmpty");
    if (empty) empty.hidden = visibleChats.length > 0;

    for (const chat of visibleChats) {
      const row = document.createElement("div");
      row.className = "recent-chat-row";

      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "recent-chat-button";
      openButton.textContent = chat.title;
      openButton.title = chat.title;
      openButton.dataset.chatId = chat.id;
      openButton.addEventListener("click", () => {
        activeChatId = chat.id;
        void saveChatState();
        renderActiveChat();
        showChatSection();
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "recent-chat-delete";
      deleteButton.title = "Delete conversation";
      deleteButton.setAttribute("aria-label", `Delete conversation: ${chat.title}`);
      deleteButton.textContent = "×";
      deleteButton.addEventListener("click", event => {
        event.stopPropagation();
        if (!window.confirm(`Delete “${chat.title}”? This cannot be undone.`)) return;
        const index = chats.findIndex(item => item.id === chat.id);
        if (index !== -1) chats.splice(index, 1);
        if (currentUser) {
          void deleteCloudConversation(currentUser, chat.id).catch(error => {
            console.error("Unable to delete cloud conversation:", error);
            if (profileSyncStatus) profileSyncStatus.textContent = "Cloud delete failed · check connection";
          });
        }
        if (activeChatId === chat.id) activeChatId = null;
        renderRecents();
        renderActiveChat();
        void saveChatState();
      });

      row.append(openButton, deleteButton);
      recentChatsList.appendChild(row);
    }
    highlightActiveRecent();
  }

  function addToRecents(chat) {
    renderRecents();
  }

  function highlightActiveRecent() {
    for (const button of recentChatsList.querySelectorAll(".recent-chat-button")) {
      button.classList.toggle("active", button.dataset.chatId === activeChatId);
    }
  }

    function renderActiveChat() {
    messageList.replaceChildren();

    const chat = getActiveChat();

    if (chat) {
      for (const message of chat.messages) {
        messageList.appendChild(createMessageElement(message.role, message.content));
      }
    }

    setChatMode(Boolean(chat) && chat.messages.length > 0);
    setMenuSelection(chat ? null : newChatButton);
    scrollToBottom();
    highlightActiveRecent();
  }

  async function startNewChat() {
    await chatStorageReady;

    activeChatId = null;
    await saveChatState();

    messageInput.value = "";
    messageInput.style.height = "auto";

    renderActiveChat();
    showChatSection();
    messageInput.focus();
  }


  // BINABASA YUNG ANSWER NG AI, KUNG MAY ERROR, ITHROTHROWW YUNG ERROR, KUNG OKAY THEN IRERETURN YUNG DATA
  async function readJsonResponse(response) {
    const rawText = await response.text();
    let data = {};

    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(
        `Server returned an unreadable response (${response.status}). ` +
        "Make sure you opened the site through the Node server."
      );
    }

    if (!response.ok) {
      throw new Error(data.error || data.message || `Request failed (${response.status}).`);
    }

    return data;
  }

  async function sendChatMessage(text) {
    await chatStorageReady;

    const message = text.trim();

    if (!message) return;

    if (!getActiveChat()) createChat();

    addMessage("user", message);
    await saveChatState();

    messageInput.value = "";
    messageInput.style.height = "auto";

    // Send this conversation's history so the AI can follow the current chat.
    // The server adds the system prompt and applies a context-size limit.
    const activeChat = getActiveChat();
    const conversationMessages = activeChat.messages.map(item => ({
      role: item.role,
      content: item.content
    }));

    if (thinkMode && conversationMessages.length) {
      const lastMessage = conversationMessages[conversationMessages.length - 1];
      if (lastMessage.role === "user") {
        lastMessage.content =
          `Please give a more detailed answer and explain the key factors behind your response.\n\n${lastMessage.content}`;
      }
    }

    sendButton.disabled = true;
    messageInput.disabled = true;

    const loadingMessage = createMessageElement("assistant", "BuildMate AI is thinking...");
    messageList.appendChild(loadingMessage);
    scrollToBottom();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: conversationMessages })
      });

      const data = await readJsonResponse(response);

      loadingMessage.remove();
      addMessage("assistant", data.reply || "The AI returned an empty response.");
      await saveChatState();

    } catch (error) {
      loadingMessage.remove();
      addMessage("assistant", `**Connection error:** ${error.message}`);
      await saveChatState();
      console.error("BuildMate chat error:", error);

    } finally {
      sendButton.disabled = false;
      messageInput.disabled = false;
      messageInput.focus();
    }
  }

    //THIS IS FOR THE PC ANALYZER chinecheck nya kung may laman yung input, if wala error message, if meron then it will send the data to the server and get the response from the AI

  async function analyzePc() {
    
    if (!checkerForm.reportValidity()) return;

    const cpu = cpuInput.value.trim();
    const gpu = gpuInput.value.trim();
    const motherboard = motherboardInput.value.trim();
    const psu = psuInput.value.trim();

    const ram = ramSelect.value === "other"
      ? Number(customRamInput.value)
      : Number(ramSelect.value);

    const storage = storageSelect.value === "other"
      ? customStorageInput.value.trim()
      : storageSelect.value;

    if (!cpu || !ram || !storage || !gpu) {
      checkerForm.reportValidity();
      return;
    }

    analyzeButton.disabled = true;
    analyzeButton.textContent = "Analyzing...";
    analysisResult.textContent = "BuildMate AI is analyzing your PC. Please be patient...";

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpu, ram, storage, gpu, motherboard, psu })
      });

      const data = await readJsonResponse(response);
      const result = data.result || "The AI returned an empty analysis.";
      const safeHtml = markdownToHtml(result);

      if (safeHtml === null) {
        analysisResult.textContent = result;
      } else {
        analysisResult.innerHTML = safeHtml;
      }

    } catch (error) {
      analysisResult.textContent = `Unable to analyze your PC: ${error.message}`;
      console.error("BuildMate analysis error:", error);

    } finally {
      analyzeButton.disabled = false;
      analyzeButton.textContent = "Analyze My PC";
    }
  }

  
  function setupOtherOption(select, customInput) {
    select.addEventListener("change", () => {
      const isOther = select.value === "other";

      customInput.hidden = !isOther;
      customInput.required = isOther;

      if (isOther) {
        customInput.focus();
      } else {
        customInput.value = "";
      }
    });
  }

  // Ipakita lang sa Quick PC Check yung specs na talagang nilagay ng user.
  function updateQuickPcSummary() {
    const cpu = cpuInput.value.trim();
    const ram = ramSelect.value === "other"
      ? (customRamInput.value.trim() ? `${customRamInput.value.trim()} GB` : "")
      : (ramSelect.value ? `${ramSelect.value} GB` : "");
    const storage = storageSelect.value === "other"
      ? customStorageInput.value.trim()
      : storageSelect.value;
    const gpu = gpuInput.value.trim();
    const motherboard = motherboardInput.value.trim();
    const psu = psuInput.value.trim();

    quickCpuValue.textContent = cpu || "Not entered";
    quickRamValue.textContent = ram || "Not entered";
    quickStorageValue.textContent = storage || "Not entered";
    quickGpuValue.textContent = gpu || "Not entered";
    quickMotherboardValue.textContent = motherboard || "Not entered";
    quickPsuValue.textContent = psu || "Not entered";

    const hasSpecs = Boolean(cpu || ram || storage || gpu || motherboard || psu);
    quickPcStatus.textContent = hasSpecs ? "Your entered specifications" : "No specs added";
  }

  function setupQuickPcSummary() {
    [cpuInput, ramSelect, customRamInput, storageSelect, customStorageInput, gpuInput, motherboardInput, psuInput]
      .forEach(input => {
        input.addEventListener("input", updateQuickPcSummary);
        input.addEventListener("change", updateQuickPcSummary);
      });

    updateQuickPcSummary();
  }

  function setupAboutPanel() {
    function setAboutOpen(open) {
      aboutPanel.hidden = !open;
      aboutButton.setAttribute("aria-expanded", String(open));
    }

    aboutButton.addEventListener("click", () => {
      setAboutOpen(aboutPanel.hidden);
    });

    aboutCloseButton.addEventListener("click", () => {
      setAboutOpen(false);
    });

    document.addEventListener("click", event => {
      if (
        !aboutPanel.hidden &&
        !aboutPanel.contains(event.target) &&
        !aboutButton.contains(event.target)
      ) {
        setAboutOpen(false);
      }
    });
  }

  // dark mode on!

    // PARA SA DICTATION/AKA YUNG MIC BUTTON ETO YUNG NAGHAHANDLE SA PAGDICTATE NG USER, PAG NAGCLICK YUNG USER SA BUTTON, MAGOOPEN YUNG MIC, PAG MAY SINABING WORDS YUNG USER, ITO YUNG MAGAADD SA TEXTBOX
  function setupDictation() {
    dictateButton.addEventListener("click", () => {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      if (!SpeechRecognition) {
        window.alert("Voice dictation is not supported by this browser. You can type your message instead.");
        return;
      }

      const recognition = new SpeechRecognition();
      const label = dictateButton.querySelector("span");

      recognition.lang = navigator.language || "en-US";
      recognition.interimResults = false;

      dictateButton.disabled = true;
      label.textContent = "Listening...";

      recognition.onresult = event => {
        const spokenText = event.results[0][0].transcript;

        messageInput.value = `${messageInput.value} ${spokenText}`.trim();
        messageInput.dispatchEvent(new Event("input"));
      };

      recognition.onerror = event => {
        console.warn("Dictation error:", event.error);
      };

      recognition.onend = () => {
        dictateButton.disabled = false;
        label.textContent = "Dictate";
      };

      recognition.start();
    });
  }



  let authMode = "signin";

  function setAuthMode(mode) {
    authMode = mode;
    const isSignUp = mode === "signup";

    authNameGroup.hidden = !isSignUp;
    authConfirmGroup.hidden = !isSignUp;
    authNameInput.required = isSignUp;
    authConfirmInput.required = isSignUp;
    authPasswordInput.autocomplete = isSignUp ? "new-password" : "current-password";
    authForgotButton.hidden = isSignUp;

    authTitle.textContent = isSignUp ? "JOIN THE TEAM." : "WELCOME BACK.";
    authDescription.textContent = isSignUp
      ? "Create an account to keep your BuildMate conversations synced."
      : "Sign in to access your saved conversations across devices.";
    authSubmitButton.innerHTML = isSignUp
      ? 'CREATE ACCOUNT <span aria-hidden="true">→</span>'
      : 'SIGN IN <span aria-hidden="true">→</span>';
    authModePrompt.firstChild.textContent = isSignUp
      ? "Already have an account? "
      : "New to BuildMate? ";
    authModeToggle.textContent = isSignUp ? "Sign in" : "Create an account";
    authFeedback.textContent = "";
    authFeedback.classList.remove("error", "success");
  }

  function openAuthModal(mode = "signin") {
    profileMenu.hidden = true;
    profileTrigger.setAttribute("aria-expanded", "false");
    setAuthMode(mode);
    authModal.hidden = false;
    document.body.classList.add("auth-modal-open");
    authEmailInput.focus();
  }

  function closeAuthModal() {
    authModal.hidden = true;
    document.body.classList.remove("auth-modal-open");
    authPasswordInput.value = "";
    authConfirmInput.value = "";
  }

  function setAuthFeedback(message, type = "") {
    authFeedback.textContent = message;
    authFeedback.classList.toggle("error", type === "error");
    authFeedback.classList.toggle("success", type === "success");
  }

  function getFriendlyAuthError(error) {
    const messages = {
      "auth/email-already-in-use": "That email already has a BuildMate account. Try signing in.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/weak-password": "Choose a stronger password with at least 6 characters.",
      "auth/invalid-credential": "The email or password is incorrect.",
      "auth/user-disabled": "This account is currently disabled.",
      "auth/too-many-requests": "Too many attempts. Please try again later.",
      "auth/network-request-failed": "Network error. Check your internet connection.",
      "auth/operation-not-allowed": "Email and password sign-in is not enabled in Firebase yet."
    };

    return messages[error?.code] || "Something went wrong with your account request. Please try again.";
  }

  async function handleAuthFormSubmit(event) {
    event.preventDefault();

    if (!firebaseConfigured || !firebaseApi?.auth) {
      setAuthFeedback("Firebase is not configured yet. Add your Web App settings in public/firebase-config.js first.", "error");
      return;
    }

    const email = authEmailInput.value.trim();
    const password = authPasswordInput.value;

    if (!authEmailInput.checkValidity()) {
      authEmailInput.reportValidity();
      return;
    }

    if (password.length < 6) {
      setAuthFeedback("Your password must contain at least 6 characters.", "error");
      authPasswordInput.focus();
      return;
    }

    authSubmitButton.disabled = true;
    authSubmitButton.textContent = authMode === "signup" ? "CREATING ACCOUNT..." : "SIGNING IN...";
    setAuthFeedback("");

    try {
      if (authMode === "signup") {
        const displayName = authNameInput.value.trim();
        if (!displayName) {
          setAuthFeedback("Enter a display name.", "error");
          authNameInput.focus();
          return;
        }

        if (password !== authConfirmInput.value) {
          setAuthFeedback("The passwords do not match.", "error");
          authConfirmInput.focus();
          return;
        }

        const credential = await firebaseApi.createUserWithEmailAndPassword(firebaseApi.auth, email, password);
        await firebaseApi.updateProfile(credential.user, { displayName });
        await firebaseApi.sendEmailVerification(credential.user);
        updateProfileUI(credential.user);
        closeAuthModal();
        if (profileSyncStatus) {
          profileSyncStatus.textContent = "Account created · verification email sent";
        }
      } else {
        await firebaseApi.signInWithEmailAndPassword(firebaseApi.auth, email, password);
        closeAuthModal();
      }
    } catch (error) {
      console.error("Firebase authentication error:", error);
      setAuthFeedback(getFriendlyAuthError(error), "error");
    } finally {
      authSubmitButton.disabled = false;
      authSubmitButton.innerHTML = authMode === "signup"
        ? 'CREATE ACCOUNT <span aria-hidden="true">→</span>'
        : 'SIGN IN <span aria-hidden="true">→</span>';
    }
  }

  async function handleProfilePhotoChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!currentUser || !firebaseApi?.storage) {
      if (profileSyncStatus) {
        profileSyncStatus.textContent = "Profile photo storage is unavailable. Please sign in again.";
      }
      return;
    }

    const allowedTypes = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif"
    };

    if (!allowedTypes[file.type]) {
      window.alert("Choose a JPG, PNG, WEBP, or GIF image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      window.alert("Please choose an image smaller than 5 MB.");
      return;
    }

    profilePhotoButton.disabled = true;
    if (profileSyncStatus) profileSyncStatus.textContent = "Uploading profile photo...";

    try {
      const photoRef = firebaseApi.ref(
        firebaseApi.storage,
        "users/" + currentUser.uid + "/profile/avatar." + allowedTypes[file.type]
      );
      await firebaseApi.uploadBytes(photoRef, file, { contentType: file.type });
      const photoURL = await firebaseApi.getDownloadURL(photoRef);
      await firebaseApi.updateProfile(currentUser, { photoURL });
      updateProfileUI(currentUser);
      renderActiveChat();

      if (profileSyncStatus) profileSyncStatus.textContent = "Profile photo updated";
    } catch (error) {
      console.error("Profile photo upload failed:", error);
      if (profileSyncStatus) {
        profileSyncStatus.textContent = error.code === "storage/unauthorized"
          ? "Photo upload blocked · check Firebase Storage rules"
          : "Could not update profile photo · try again";
      }
    } finally {
      profilePhotoButton.disabled = false;
    }
  }

  async function handlePasswordReset() {
    if (!firebaseConfigured || !firebaseApi?.auth) {
      setAuthFeedback("Firebase is not configured yet. Add your Web App settings first.", "error");
      return;
    }

    const email = authEmailInput.value.trim();
    if (!authEmailInput.checkValidity()) {
      authEmailInput.reportValidity();
      return;
    }

    authForgotButton.disabled = true;
    try {
      await firebaseApi.sendPasswordResetEmail(firebaseApi.auth, email);
      setAuthFeedback("If an account exists for that email, a password reset message has been sent.", "success");
    } catch (error) {
      console.error("Password reset request failed:", error);
      setAuthFeedback(getFriendlyAuthError(error), "error");
    } finally {
      authForgotButton.disabled = false;
    }
  }

  function setupAuthUI() {
    updateProfileUI(null);

    profileSignInButton.addEventListener("click", () => openAuthModal("signin"));
    profileCreateAccountButton.addEventListener("click", () => openAuthModal("signup"));
    profilePhotoButton.addEventListener("click", () => profilePhotoInput.click());
    profilePhotoInput.addEventListener("change", handleProfilePhotoChange);

    profileSignOutButton.addEventListener("click", async () => {
      if (!firebaseApi?.auth || !currentUser) return;
      profileSignOutButton.disabled = true;
      try {
        await saveChatState();
        await firebaseApi.signOut(firebaseApi.auth);
        profileMenu.hidden = true;
        profileTrigger.setAttribute("aria-expanded", "false");
      } catch (error) {
        console.error("Sign out failed:", error);
        if (profileSyncStatus) profileSyncStatus.textContent = "Could not sign out. Try again.";
      } finally {
        profileSignOutButton.disabled = false;
      }
    });

    authForm.addEventListener("submit", handleAuthFormSubmit);
    authCloseButton.addEventListener("click", closeAuthModal);
    authModeToggle.addEventListener("click", () => {
      setAuthMode(authMode === "signin" ? "signup" : "signin");
    });
    authForgotButton.addEventListener("click", handlePasswordReset);

    authModal.addEventListener("click", event => {
      if (event.target === authModal || event.target.classList.contains("auth-modal-backdrop")) {
        closeAuthModal();
      }
    });
  }

  function setupFirebaseAuth() {
    if (!firebaseConfigured) {
      updateProfileUI(null);
      return;
    }

    if (profileSyncStatus) profileSyncStatus.textContent = "Connecting to Firebase...";

    import("./firebase.js")
      .then(api => {
        firebaseApi = api;
        if (!firebaseApi.auth || !firebaseApi.db) {
          throw new Error("Firebase did not initialize. Check public/firebase-config.js.");
        }

        firebaseApi.onAuthStateChanged(firebaseApi.auth, user => {
          handleAuthStateChange(user).catch(error => {
            console.error("Unable to restore Firebase account state:", error);
            if (profileSyncStatus) profileSyncStatus.textContent = "Account loaded · sync needs attention";
          });
        });
      })
      .catch(error => {
        console.error("Firebase could not be loaded:", error);
        updateProfileUI(null);
        if (profileSyncStatus) {
          profileSyncStatus.textContent = "Firebase unavailable · guest mode is active";
        }
      });
  }

  function setupEvents() {
    chatForm.addEventListener("submit", event => {
      event.preventDefault();
      sendChatMessage(messageInput.value);
    });

    // kanina kasi pag nag enter lang gagawa new line so basically ginagawa neto is u need to press shift + enter to create a new line, if you just press enter it will send the message
    messageInput.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        chatForm.requestSubmit();
      }
    });

    // mas lalaki yung textbox pag nagta type yung user, pero may limit na 150px lang yung height ng textbox
    messageInput.addEventListener("input", () => {
      messageInput.style.height = "auto";
      messageInput.style.height = `${Math.min(messageInput.scrollHeight, 150)}px`;
    });

    // Sidebar
    newChatButton.addEventListener("click", startNewChat);
    sidebarCheckerButton.addEventListener("click", showCheckerSection);
    menuToggleButton.addEventListener("click", () => {
      if (sidebar.classList.contains("open")) closeSidebar();
      else openSidebar();
    });
    sidebarCloseButton.addEventListener("click", closeSidebar);
    sidebar.addEventListener("click", event => {
      if (event.target === sidebar) closeSidebar();
    });

    // Checker
    profileTrigger.addEventListener("click", () => {
      const isOpen = !profileMenu.hidden;
      profileMenu.hidden = isOpen;
      profileTrigger.setAttribute("aria-expanded", String(!isOpen));
    });
    document.addEventListener("click", event => {
      if (!event.target.closest(".profile-menu-wrap")) {
        profileMenu.hidden = true;
        profileTrigger.setAttribute("aria-expanded", "false");
      }
    });

    analyzeButton.addEventListener("click", analyzePc);

    // "Think" button
    thinkButton.addEventListener("click", () => {
      thinkMode = !thinkMode;
      thinkButton.classList.toggle("active", thinkMode);
      thinkButton.setAttribute("aria-pressed", String(thinkMode));
    });

    // Open the PC checker from the right-hand Quick PC Check panel.
    quickCheckerButton.addEventListener("click", showCheckerSection);

    // Pindutin ang Esc para isara ang sidebar at About panel.
    document.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n" && !event.altKey) {
        event.preventDefault();
        closeSidebar();
        void startNewChat();
        return;
      }

      if (event.key === "Escape") {
        closeSidebar();
        closeAuthModal();
        aboutPanel.hidden = true;
        aboutButton.setAttribute("aria-expanded", "false");
        profileMenu.hidden = true;
        profileTrigger.setAttribute("aria-expanded", "false");
      }
    });
  }
 
  setupEvents();
  chatStorageReady = restoreChatState(CHAT_STORAGE_KEY);

  setupDictation();
  setupAuthUI();
  setupFirebaseAuth();
  setupAboutPanel();
  setupQuickPcSummary();
  setupOtherOption(ramSelect, customRamInput);
  setupOtherOption(storageSelect, customStorageInput);

})();