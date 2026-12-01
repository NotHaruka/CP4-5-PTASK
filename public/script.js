(() => {
  "use strict";

  // Shortcut: $("#someId")
  const $ = (selector) => document.querySelector(selector);

  const sidebar = $("#sidebar");
  const recentChatsList = $("#recentChatsList");
  const newChatButton = $("#newChatButton");
  const sidebarCheckerButton = $("#sidebarCheckerButton");
  const mobileMenuButton = $("#mobileMenuButton");

  const chatSection = $("#chatSection");
  const messageList = $("#messageList");
  const chatForm = $("#chatForm");
  const messageInput = $("#messageInput");
  const sendButton = $("#sendButton");
  const thinkButton = $("#thinkButton");
  const dictateButton = $("#dictateButton");

  const toolsMenu = $("#toolsMenu");
  const toolsMenuButton = $("#toolsMenuButton");
  const themeToggleButton = $("#themeToggleButton");
  const themeToggleIcon = $("#themeToggleIcon");
  const themeToggleLabel = $("#themeToggleLabel");

  const checkerSection = $("#checkerSection");
  const checkerForm = $("#checkerForm");
  const cpuInput = $("#cpuInput");
  const ramSelect = $("#ramSelect");
  const customRamInput = $("#customRamInput");
  const storageSelect = $("#storageSelect");
  const customStorageInput = $("#customStorageInput");
  const gpuInput = $("#gpuInput");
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

      for (const chat of restoredChats) {
        if (chat.messages.length > 0) {
          addToRecents(chat);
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


  function closeSidebar() {
    sidebar.classList.remove("open");
  }

  function closeToolsMenu() {
    toolsMenu.hidden = true;
    toolsMenuButton.setAttribute("aria-expanded", "false");
  }

  function showChatSection() {
    chatSection.hidden = false;
    checkerSection.hidden = true;
    closeSidebar();
  }

  function showCheckerSection() {
    chatSection.hidden = true;
    checkerSection.hidden = false;
    closeToolsMenu();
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
    const message = document.createElement("div");
    message.className = `message ${role}`;

    if (role === "user") {
      message.textContent = content;
      return message;
    }

    const contentBox = document.createElement("div");
    contentBox.className = "message-content";

    const safeHtml = markdownToHtml(content);

    if (safeHtml === null) {
      contentBox.textContent = content;
    } else {
      contentBox.innerHTML = safeHtml;
    }

    message.appendChild(contentBox);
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

  function addToRecents(chat) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "recent-chat-button";
    button.textContent = chat.title;
    button.title = chat.title;
    button.dataset.chatId = chat.id;

    button.addEventListener("click", () => {
      activeChatId = chat.id;
      void saveChatState();
      renderActiveChat();
      showChatSection();
    });

    recentChatsList.prepend(button);
    highlightActiveRecent();
  }

  function highlightActiveRecent() {
    for (const button of recentChatsList.children) {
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
        body: JSON.stringify({ cpu, ram, storage, gpu })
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

  // dark mode on!

  function applyTheme(theme) {
    const isDark = theme === "dark";

    document.documentElement.dataset.theme = theme;
    themeToggleButton.setAttribute("aria-pressed", String(isDark));
    themeToggleLabel.textContent = isDark ? "Light mode" : "Dark mode";
    themeToggleIcon.src = isDark
  ? "assets/sprites/lightmode.png"
  : "assets/sprites/darkmode.png";
  }

  function setupThemeToggle() {
    let savedTheme = "light";

    try {
      savedTheme = localStorage.getItem("buildmate-theme") || "light";
    } catch {
      
    }

    applyTheme(savedTheme);

    themeToggleButton.addEventListener("click", () => {
      const newTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";

      applyTheme(newTheme);
      closeToolsMenu();

      try {
        localStorage.setItem("buildmate-theme", newTheme);
      } catch {
        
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
    mobileMenuButton.addEventListener("click", () => sidebar.classList.toggle("open"));

    // Checker
    analyzeButton.addEventListener("click", analyzePc);

    // "Think" button
    thinkButton.addEventListener("click", () => {
      thinkMode = !thinkMode;
      thinkButton.classList.toggle("active", thinkMode);
      thinkButton.setAttribute("aria-pressed", String(thinkMode));
    });

    // "+" menu
    toolsMenuButton.addEventListener("click", () => {
      const willOpen = toolsMenu.hidden;

      toolsMenu.hidden = !willOpen;
      toolsMenuButton.setAttribute("aria-expanded", String(willOpen));
    });

    // Close the "+" menu pag nag click ka sa labas ng menu or sa labas ng button
    document.addEventListener("click", event => {
      const clickedInsideMenu = toolsMenu.contains(event.target);
      const clickedMenuButton = toolsMenuButton.contains(event.target);

      if (!clickedInsideMenu && !clickedMenuButton) {
        closeToolsMenu();
      }
    });

    // pindutin mo esc key para ma close yung tools menu and sidebar
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeToolsMenu();
        closeSidebar();
      }
    });
  }
 
  setupEvents();
  chatStorageReady = restoreChatState();

  setupDictation();
  setupThemeToggle();
  setupOtherOption(ramSelect, customRamInput);
  setupOtherOption(storageSelect, customStorageInput);

})();