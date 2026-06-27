// Gemini AI Nexus Chatbot Client Logic

// Configuration & State
let state = {
  conversations: [],
  activeConversationId: null,
  isGenerating: false,
  abortController: null
};

// DOM Elements
const sidebar = document.getElementById('sidebar');
const menuBtn = document.getElementById('menuBtn');
const closeSidebarBtn = document.getElementById('closeSidebarBtn');
const newChatBtn = document.getElementById('newChatBtn');
const chatList = document.getElementById('chatList');
const activeChatTitle = document.getElementById('activeChatTitle');
const activeModelBadge = document.getElementById('activeModelBadge');
const deleteCurrentChatBtn = document.getElementById('deleteCurrentChatBtn');
const clearChatBtn = document.getElementById('clearChatBtn');
const chatFeed = document.getElementById('chatFeed');
const welcomeContainer = document.getElementById('welcomeContainer');
const messagesContainer = document.getElementById('messagesContainer');
const typingIndicator = document.getElementById('typingIndicator');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const abortBtn = document.getElementById('abortBtn');

// Configuration Inputs
const modelSelect = document.getElementById('modelSelect');
const tempSlider = document.getElementById('tempSlider');
const tempVal = document.getElementById('tempVal');
const systemPrompt = document.getElementById('systemPrompt');

// Create mobile overlay element dynamically
const overlay = document.createElement('div');
overlay.className = 'sidebar-overlay';
document.body.appendChild(overlay);

// Configure marked with custom code block renderer
const renderer = new marked.Renderer();
renderer.code = function(codeOrToken, language) {
  let codeText = '';
  let lang = '';
  
  if (codeOrToken && typeof codeOrToken === 'object') {
    codeText = codeOrToken.text || '';
    lang = codeOrToken.lang || '';
  } else {
    codeText = codeOrToken || '';
    lang = language || '';
  }
  
  lang = lang.trim();
  if (!lang) lang = 'plaintext';
  
  // Escape HTML entities to prevent rendering issues inside code block
  const escapedCode = codeText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
    
  return `
    <div class="code-block-container">
      <div class="code-block-header">
        <span class="code-block-lang">${lang}</span>
        <button class="copy-code-btn" type="button">
          <i data-lucide="copy" style="width: 14px; height: 14px;"></i>
          <span>Copy</span>
        </button>
      </div>
      <pre><code class="language-${lang}">${escapedCode}</code></pre>
    </div>
  `;
};
marked.setOptions({ renderer });

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  // Load State from LocalStorage
  loadStateFromStorage();
  
  // Initialize Lucide Icons
  if (window.lucide) {
    lucide.createIcons();
  }
  
  // Set up Event Listeners
  initEventListeners();
  
  // Select first conversation or show default state
  if (state.conversations.length > 0) {
    selectConversation(state.conversations[0].id);
  } else {
    updateWorkspaceUI();
  }
});

// Load & Save functions
function loadStateFromStorage() {
  try {
    const savedConvs = localStorage.getItem('nexus_conversations');
    const savedActiveId = localStorage.getItem('nexus_active_conversation_id');
    
    if (savedConvs) {
      state.conversations = JSON.parse(savedConvs);
    }
    if (savedActiveId) {
      state.activeConversationId = savedActiveId;
    }
  } catch (error) {
    console.error('Error loading state from localStorage:', error);
  }
}

function saveStateToStorage() {
  try {
    localStorage.setItem('nexus_conversations', JSON.stringify(state.conversations));
    localStorage.setItem('nexus_active_conversation_id', state.activeConversationId || '');
  } catch (error) {
    console.error('Error saving state to localStorage:', error);
  }
}

// Event Listeners
function initEventListeners() {
  // Mobile sidebar controls
  menuBtn.addEventListener('click', toggleSidebar);
  closeSidebarBtn.addEventListener('click', toggleSidebar);
  overlay.addEventListener('click', toggleSidebar);

  // New Chat Action
  newChatBtn.addEventListener('click', () => {
    createNewConversation();
    if (window.innerWidth <= 768) {
      toggleSidebar();
    }
  });

  // Input changes
  tempSlider.addEventListener('input', (e) => {
    tempVal.textContent = e.target.value;
    updateActiveConversationConfig();
  });
  
  modelSelect.addEventListener('change', () => {
    updateActiveConversationConfig();
    updateModelBadge();
  });
  
  systemPrompt.addEventListener('input', updateActiveConversationConfig);
  


  // Suggestion Cards click
  document.querySelectorAll('.suggestion-card').forEach(card => {
    card.addEventListener('click', () => {
      const promptText = card.getAttribute('data-prompt');
      chatInput.value = promptText;
      adjustTextareaHeight();
      sendMessage();
    });
  });

  // Dynamic textarea height
  chatInput.addEventListener('input', adjustTextareaHeight);

  // Keypress in text area (Enter to send, Shift+Enter for new line)
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Buttons actions
  sendBtn.addEventListener('click', sendMessage);
  abortBtn.addEventListener('click', abortGeneration);
  
  clearChatBtn.addEventListener('click', clearCurrentChatMessages);
  deleteCurrentChatBtn.addEventListener('click', deleteCurrentConversation);

  // Event delegation on code block copy buttons and chat item list clicks
  messagesContainer.addEventListener('click', handleMessageContainerClicks);
  chatList.addEventListener('click', handleChatListClicks);
}

// Sidebar Toggles
function toggleSidebar() {
  sidebar.classList.toggle('open');
  overlay.classList.toggle('active');
}

// Adjust Textarea Height dynamically
function adjustTextareaHeight() {
  chatInput.style.height = 'auto';
  chatInput.style.height = (chatInput.scrollHeight) + 'px';
  if (chatInput.value === '') {
    chatInput.style.height = '24px';
  }
}

// Update settings of current chat session
function updateActiveConversationConfig() {
  const active = getActiveConversation();
  if (active) {
    active.model = modelSelect.value;
    active.temperature = parseFloat(tempSlider.value);
    active.systemInstruction = systemPrompt.value;
    saveStateToStorage();
  }
}

// Model badge UI update
function updateModelBadge() {
  const model = modelSelect.value;
  activeModelBadge.querySelector('span').textContent = model;
}

// Chat Item List Click Handlers (Switching, deleting, editing title)
function handleChatListClicks(e) {
  const chatItem = e.target.closest('.chat-item');
  if (!chatItem) return;
  
  const convId = chatItem.getAttribute('data-id');
  
  // Delete action click
  const deleteBtn = e.target.closest('.delete-btn');
  if (deleteBtn) {
    e.stopPropagation();
    deleteConversationById(convId);
    return;
  }

  // Edit action click
  const editBtn = e.target.closest('.edit-btn');
  if (editBtn) {
    e.stopPropagation();
    renameConversationById(convId);
    return;
  }

  // Select chat item
  selectConversation(convId);
  if (window.innerWidth <= 768) {
    toggleSidebar();
  }
}

// Message container clicks (handles copy buttons)
function handleMessageContainerClicks(e) {
  const btn = e.target.closest('.copy-code-btn');
  if (!btn) return;
  
  const codeContainer = btn.closest('.code-block-container');
  const codeEl = codeContainer.querySelector('pre code');
  if (!codeEl) return;

  const codeText = codeEl.innerText;
  
  navigator.clipboard.writeText(codeText).then(() => {
    const span = btn.querySelector('span');
    const originalHTML = btn.innerHTML;
    
    btn.innerHTML = `<i data-lucide="check" style="width: 14px; height: 14px; color: #00e5ff;"></i> <span style="color: #00e5ff;">Copied!</span>`;
    if (window.lucide) lucide.createIcons();
    
    setTimeout(() => {
      btn.innerHTML = originalHTML;
      if (window.lucide) lucide.createIcons();
    }, 2000);
  }).catch(err => {
    console.error('Failed to copy code block:', err);
  });
}

// State Operations
function createNewConversation() {
  const newId = 'conv_' + Date.now();
  const newConv = {
    id: newId,
    title: 'New Chat',
    messages: [],
    model: modelSelect.value,
    temperature: parseFloat(tempSlider.value),
    systemInstruction: systemPrompt.value
  };
  
  state.conversations.unshift(newConv);
  state.activeConversationId = newId;
  
  saveStateToStorage();
  renderChatList();
  selectConversation(newId);
}

function selectConversation(id) {
  state.activeConversationId = id;
  saveStateToStorage();
  
  const active = getActiveConversation();
  if (active) {
    // Populate configurations
    modelSelect.value = active.model || 'gemini-2.5-flash';
    tempSlider.value = active.temperature !== undefined ? active.temperature : 0.7;
    tempVal.textContent = tempSlider.value;
    systemPrompt.value = active.systemInstruction || '';
    
    // Update Header
    activeChatTitle.textContent = active.title;
    updateModelBadge();
    
    // Enable/Disable delete conversation button
    deleteCurrentChatBtn.disabled = false;
  } else {
    deleteCurrentChatBtn.disabled = true;
  }
  
  renderChatList();
  updateWorkspaceUI();
}

function getActiveConversation() {
  return state.conversations.find(c => c.id === state.activeConversationId);
}

function deleteCurrentConversation() {
  if (state.activeConversationId) {
    if (confirm('Are you sure you want to delete this chat session?')) {
      deleteConversationById(state.activeConversationId);
    }
  }
}

function deleteConversationById(id) {
  const index = state.conversations.findIndex(c => c.id === id);
  if (index !== -1) {
    state.conversations.splice(index, 1);
    
    if (state.activeConversationId === id) {
      state.activeConversationId = state.conversations.length > 0 ? state.conversations[0].id : null;
    }
    
    saveStateToStorage();
    renderChatList();
    if (state.activeConversationId) {
      selectConversation(state.activeConversationId);
    } else {
      updateWorkspaceUI();
    }
  }
}

function renameConversationById(id) {
  const conv = state.conversations.find(c => c.id === id);
  if (!conv) return;
  
  const newTitle = prompt('Rename this conversation:', conv.title);
  if (newTitle && newTitle.trim() !== '') {
    conv.title = newTitle.trim();
    saveStateToStorage();
    renderChatList();
    if (state.activeConversationId === id) {
      activeChatTitle.textContent = conv.title;
    }
  }
}

function clearCurrentChatMessages() {
  const active = getActiveConversation();
  if (!active) return;
  
  if (active.messages.length === 0) return;
  
  if (confirm('Clear all messages in the current chat session?')) {
    active.messages = [];
    saveStateToStorage();
    updateWorkspaceUI();
  }
}

// UI Rendering
function renderChatList() {
  chatList.innerHTML = '';
  
  if (state.conversations.length === 0) {
    chatList.innerHTML = '<div class="chat-list-empty">No recent chats</div>';
    return;
  }
  
  state.conversations.forEach(conv => {
    const isSelected = conv.id === state.activeConversationId;
    const item = document.createElement('div');
    item.className = `chat-item ${isSelected ? 'active' : ''}`;
    item.setAttribute('data-id', conv.id);
    
    item.innerHTML = `
      <div class="chat-item-left">
        <i data-lucide="message-square" style="width: 16px; height: 16px; flex-shrink: 0;"></i>
        <div class="chat-item-title" title="${escapeHtml(conv.title)}">${escapeHtml(conv.title)}</div>
      </div>
      <div class="chat-item-actions">
        <button class="chat-item-btn edit-btn" title="Rename chat">
          <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i>
        </button>
        <button class="chat-item-btn delete-btn" title="Delete chat">
          <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
        </button>
      </div>
    `;
    
    chatList.appendChild(item);
  });
  
  if (window.lucide) {
    lucide.createIcons();
  }
}

function updateWorkspaceUI() {
  const active = getActiveConversation();
  
  if (!active || active.messages.length === 0) {
    // Show Welcome cards
    welcomeContainer.style.display = 'flex';
    messagesContainer.style.display = 'none';
    activeChatTitle.textContent = active ? active.title : 'New Chat';
    deleteCurrentChatBtn.disabled = active ? false : true;
  } else {
    // Show messages feed
    welcomeContainer.style.display = 'none';
    messagesContainer.style.display = 'flex';
    messagesContainer.innerHTML = '';
    
    active.messages.forEach(msg => {
      appendMessageToDOM(msg.role, msg.content);
    });
    
    scrollToBottom();
  }
  
  // Highlight static code block elements if any
  document.querySelectorAll('pre code').forEach((block) => {
    hljs.highlightElement(block);
  });
  
  if (window.lucide) {
    lucide.createIcons();
  }
}

function appendMessageToDOM(role, content, isStreaming = false) {
  const isUser = role === 'user';
  
  const msgWrapper = document.createElement('div');
  msgWrapper.className = `message-wrapper ${isUser ? 'user' : 'bot'}`;
  
  // Render html from markdown for bot, simple text for user (avoiding injection issues)
  let parsedContent = '';
  if (isUser) {
    parsedContent = `<p>${escapeHtml(content).replace(/\n/g, '<br>')}</p>`;
  } else {
    parsedContent = marked.parse(content);
  }
  
  const avatarIcon = isUser ? 'user' : 'bot';
  
  msgWrapper.innerHTML = `
    ${!isUser ? `<div class="message-avatar"><i data-lucide="${avatarIcon}"></i></div>` : ''}
    <div class="message-bubble">${parsedContent}</div>
    ${isUser ? `<div class="message-avatar"><i data-lucide="${avatarIcon}"></i></div>` : ''}
  `;
  
  messagesContainer.appendChild(msgWrapper);
  
  if (window.lucide) {
    lucide.createIcons();
  }
  
  return msgWrapper;
}

// Chat Send Logic
async function sendMessage() {
  const promptText = chatInput.value.trim();
  if (promptText === '' || state.isGenerating) return;
  
  // 1. Ensure we have an active conversation
  let active = getActiveConversation();
  if (!active) {
    createNewConversation();
    active = getActiveConversation();
  }
  
  // 2. Add message to state
  const userMsg = { role: 'user', content: promptText };
  active.messages.push(userMsg);
  
  // If first user message, rename conversation to first 25 characters of prompt
  if (active.title === 'New Chat') {
    active.title = promptText.length > 25 ? promptText.slice(0, 25) + '...' : promptText;
    activeChatTitle.textContent = active.title;
    renderChatList();
  }
  
  saveStateToStorage();
  
  // 3. Update UI to hide welcome, show messages, and clear input
  welcomeContainer.style.display = 'none';
  messagesContainer.style.display = 'flex';
  appendMessageToDOM('user', promptText);
  
  chatInput.value = '';
  adjustTextareaHeight();
  
  // Show typing indicator
  typingIndicator.style.display = 'flex';
  scrollToBottom();
  
  // Start Generation
  state.isGenerating = true;
  setGeneratingUIState(true);
  
  state.abortController = new AbortController();
  
  // Create an empty bot message wrapper to stream content into
  let botMessageWrapper = null;
  let botMessageContentDiv = null;
  let cumulativeResponse = '';
  
  try {
    const apiPayload = {
      messages: active.messages,
      model: active.model || modelSelect.value,
      temperature: active.temperature !== undefined ? active.temperature : 0.7,
      systemInstruction: active.systemInstruction || undefined
    };
    
    // Headers setup
    const headers = {
      'Content-Type': 'application/json'
    };
    
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(apiPayload),
      signal: state.abortController.signal
    });
    
    // Hide typing indicator once we start receiving connection chunks
    typingIndicator.style.display = 'none';
    
    if (!response.ok) {
      const errData = await response.json().catch(() => ({ error: 'Unknown server error.' }));
      throw new Error(errData.error || `HTTP error ${response.status}`);
    }
    
    // Check if the response body is streamable
    if (!response.body) {
      throw new Error('Response is not a streamable interface.');
    }
    
    // Append blank bot message
    botMessageWrapper = appendMessageToDOM('assistant', '');
    botMessageContentDiv = botMessageWrapper.querySelector('.message-bubble');
    
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value, { stream: true });
      cumulativeResponse += chunk;
      
      // Update DOM
      botMessageContentDiv.innerHTML = marked.parse(cumulativeResponse);
      
      // Highlight any code tags
      botMessageContentDiv.querySelectorAll('pre code').forEach((block) => {
        hljs.highlightElement(block);
      });
      
      // Re-initialize lucide icons inside generated html (for copy buttons)
      if (window.lucide) {
        lucide.createIcons();
      }
      
      scrollToBottom();
    }
    
    // Save generated message
    active.messages.push({ role: 'assistant', content: cumulativeResponse });
    saveStateToStorage();
    
  } catch (error) {
    typingIndicator.style.display = 'none';
    
    if (error.name === 'AbortError') {
      console.log('Generation aborted.');
      cumulativeResponse += '\n\n*[Generation stopped by user]*';
      if (botMessageContentDiv) {
        botMessageContentDiv.innerHTML = marked.parse(cumulativeResponse);
      }
      active.messages.push({ role: 'assistant', content: cumulativeResponse });
      saveStateToStorage();
    } else {
      console.error('Fetch error:', error);
      
      const errorMsg = `\n\n**Error:** ${error.message || 'An error occurred while fetching response.'}`;
      
      if (!botMessageWrapper) {
        botMessageWrapper = appendMessageToDOM('assistant', errorMsg);
      } else {
        cumulativeResponse += errorMsg;
        botMessageWrapper.querySelector('.message-bubble').innerHTML = marked.parse(cumulativeResponse);
      }
      
      // If we got partial response before error, save it
      active.messages.push({ role: 'assistant', content: cumulativeResponse });
      saveStateToStorage();
    }
  } finally {
    state.isGenerating = false;
    state.abortController = null;
    setGeneratingUIState(false);
    scrollToBottom();
  }
}

// Stop generation
function abortGeneration() {
  if (state.abortController) {
    state.abortController.abort();
  }
}

// UI controls for generation status
function setGeneratingUIState(generating) {
  if (generating) {
    sendBtn.style.display = 'none';
    abortBtn.style.display = 'flex';
    modelSelect.disabled = true;
    tempSlider.disabled = true;
    systemPrompt.disabled = true;
  } else {
    sendBtn.style.display = 'flex';
    abortBtn.style.display = 'none';
    modelSelect.disabled = false;
    tempSlider.disabled = false;
    systemPrompt.disabled = false;
  }
}

// Utility Helpers
function scrollToBottom() {
  chatFeed.scrollTop = chatFeed.scrollHeight;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
