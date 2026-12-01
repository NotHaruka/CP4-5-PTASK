(() => {
  "use strict";

  // Shortcut: $("#someId")
  const $ = (selector) => document.querySelector(selector);

  const sidebar = $("#sidebar");
  const recentChatsList = $("#recentChatsList");
  const recentCount = $("#recentCount");
  const newChatButton = $("#newChatButton");
  const sidebarCheckerButton = $("#sidebarCheckerButton");
  const mobileMenuButton = $("#mobileMenuButton");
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

  const lightThemeButton = $("#lightThemeButton");
  const darkThemeButton = $("#darkThemeButton");
  const aboutButton = $("#aboutButton");
  const aboutPanel = $("#aboutPanel");
  const aboutCloseButton = $("#aboutCloseButton");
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

  function saveChatState() {
    if (!chatStore) return Promise.resolve();

    // Snapshot ng conversations para consistent yung order ng saves
    const savedState = {
      chats: chats.map(chat => ({
        id: chat.id,
        title: chat.title,
        messages: chat.messages.map(message => ({
          role: message.role,
          content: message.content
        }))
      })),
      activeChatId
    };

    // Queue yung saves para hindi mauna yung older data sa newer messages
    chatSaveQueue = chatSaveQueue
      .catch(() => {})
      .then(() => chatStore.setItem(CHAT_STORAGE_KEY, savedState))
      .catch(error => {
        console.error("Hindi ma-save yung chat history:", error);
      });

    return chatSaveQueue;
  }

  async function restoreChatState() {
    if (!chatStore) {
      console.error("LocalForage did not load. Chat history will not persist.");
      renderActiveChat();
      return;
    }

    try {
      await chatStore.ready();

      const savedState = await chatStore.getItem(CHAT_STORAGE_KEY);

      if (!savedState || !Array.isArray(savedState.chats)) {
        renderActiveChat();
        return;
      }

      // I-validate muna yung saved data bago ilagay sa chats array
      const restoredChats = savedState.chats
        .filter(chat => chat && typeof chat.id === "string")
        .map(chat => ({
          id: chat.id,
          title: typeof chat.title === "string" ? chat.title : "New chat",
          messages: Array.isArray(chat.messages)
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
            : []
        }));

      chats.splice(0, chats.length, ...restoredChats);

      // Ibalik kung anong conversation yung huling binuksan
      activeChatId = restoredChats.some(
        chat => chat.id === savedState.activeChatId
      )
        ? savedState.activeChatId
        : null;

      // Rebuild yung Recents sidebar; yung latest chat ang nasa taas
      recentChatsList.replaceChildren();
      recentCount.textContent = "0";

      for (const chat of restoredChats) {
        if (chat.messages.length > 0) {
          renderRecents();
        }
      }

      renderActiveChat();

    } catch (error) {
      console.error("Hindi ma-restore yung chat history:", error);
      renderActiveChat();
    }
  }

  function getActiveChat() {
    return chats.find(chat => chat.id === activeChatId);
  }

  function createChat() {
    const chat = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: "New chat",
      messages: []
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
    if (mobileMenuButton) {
      mobileMenuButton.setAttribute("aria-expanded", String(open));
    }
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
    } else {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar user-avatar";
      avatar.setAttribute("aria-label", "User profile");
      avatar.textContent = "U";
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

    // eto for think mode, pag naka on siya mag bibigay ng mas detailed answer yung AI
    const messageForApi = thinkMode
      ? `Please give a more detailed answer and explain the key factors behind your response.\n\n${message}`
      : message;

    sendButton.disabled = true;
    messageInput.disabled = true;

    const loadingMessage = createMessageElement("assistant", "BuildMate AI is thinking...");
    messageList.appendChild(loadingMessage);
    scrollToBottom();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageForApi })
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

  function applyTheme(theme) {
    const isDark = theme === "dark";

    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    lightThemeButton.classList.toggle("active", !isDark);
    darkThemeButton.classList.toggle("active", isDark);
    lightThemeButton.setAttribute("aria-pressed", String(!isDark));
    darkThemeButton.setAttribute("aria-pressed", String(isDark));
  }

  function setupThemeToggle() {
    let savedTheme = "light";

    try {
      savedTheme = localStorage.getItem("buildmate-theme") || "light";
    } catch {
      // Continue with the default light theme if browser storage is unavailable.
    }

    applyTheme(savedTheme);

    lightThemeButton.addEventListener("click", () => {
      applyTheme("light");
      try {
        localStorage.setItem("buildmate-theme", "light");
      } catch {
        // Theme still works for the current page session.
      }
    });

    darkThemeButton.addEventListener("click", () => {
      applyTheme("dark");
      try {
        localStorage.setItem("buildmate-theme", "dark");
      } catch {
        // Theme still works for the current page session.
      }
    });
  }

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
    mobileMenuButton.addEventListener("click", () => {
      if (sidebar.classList.contains("open")) closeSidebar();
      else openSidebar();
    });
    sidebarCloseButton.addEventListener("click", closeSidebar);
    sidebar.addEventListener("click", event => {
      if (event.target === sidebar) closeSidebar();
    });

    // Checker
    const profileTrigger = $("#profileTrigger");
    const profileMenu = $("#profileMenu");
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
        aboutPanel.hidden = true;
        aboutButton.setAttribute("aria-expanded", "false");
        profileMenu.hidden = true;
        profileTrigger.setAttribute("aria-expanded", "false");
      }
    });
  }
 
  setupEvents();
  chatStorageReady = restoreChatState();

  setupDictation();
  setupThemeToggle();
  setupAboutPanel();
  setupQuickPcSummary();
  setupOtherOption(ramSelect, customRamInput);
  setupOtherOption(storageSelect, customStorageInput);

})();