document.addEventListener('DOMContentLoaded', () => {
    // Standardize all element selectors
    const sidebar = document.getElementById('sidebar');
    const sidebarDesktopToggle = document.getElementById('sidebarDesktopToggle');
    const mobileMenuToggle = document.getElementById('mobileMenuToggle');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    const newChatBtn = document.getElementById('newChatBtn');
    const chatArea = document.getElementById('chatArea');
    const messagesContainer = document.getElementById('messagesContainer');
    const chatInput = document.getElementById('userInput'); // Maps to HTML ID
    const sendBtn = document.getElementById('sendBtn');
    const backendStatus = document.getElementById('backendStatus');

    // Hubungkan Backend & Frontend Connectivity Check
    async function checkBackendStatus() {
        const checkUrl = window.location.protocol === 'file:' ? 'http://localhost:5001/api/status' : '/api/status';
        try {
            const res = await fetch(checkUrl, { method: 'GET', mode: 'cors' });
            if (res.ok) {
                backendStatus.classList.add('online');
                backendStatus.classList.remove('offline');
                backendStatus.querySelector('.status-text').innerText = 'Connected';
            } else {
                throw new Error();
            }
        } catch (e) {
            backendStatus.classList.add('offline');
            backendStatus.classList.remove('online');
            backendStatus.querySelector('.status-text').innerText = 'Offline';
        }
    }
    checkBackendStatus();
    setInterval(checkBackendStatus, 10000); // Re-check every 10s
    
    let chats = [];
    try {
        const storedChats = localStorage.getItem('zon_chats');
        chats = storedChats ? JSON.parse(storedChats) : [];
        if (!Array.isArray(chats)) chats = [];
    } catch (e) {
        console.error("Failed to parse chats:", e);
        chats = [];
    }
    
    let currentThreadId = localStorage.getItem('currentThreadId');
    let isPendingChat = true;
    let attachedFiles = [];
    const fileInput = document.getElementById('fileInput');
    const filePreviewArea = document.getElementById('filePreviewArea');

    // Desktop Sidebar Toggle
    if (sidebarDesktopToggle && sidebar) {
        sidebarDesktopToggle.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
        });

        const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        if (isCollapsed) sidebar.classList.add('collapsed');
    }

    // Mobile Sidebar Toggle
    if (mobileMenuToggle && sidebar && sidebarOverlay) {
        mobileMenuToggle.addEventListener('click', () => {
            const isActive = sidebar.classList.contains('active');
            if (isActive) {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
                mobileMenuToggle.classList.remove('active');
            } else {
                sidebar.classList.add('active');
                sidebarOverlay.classList.add('active');
                mobileMenuToggle.classList.add('active');
            }
        });
    }

    // Close buttons & triggers
    [sidebarToggle, sidebarOverlay].forEach(trigger => {
        if (trigger) {
            trigger.addEventListener('click', () => {
                sidebar.classList.remove('active');
                sidebarOverlay.classList.remove('active');
                if (mobileMenuToggle) mobileMenuToggle.classList.remove('active');
            });
        }
    });

    // New Chat Button logic
    if (newChatBtn) {
        newChatBtn.addEventListener('click', () => {
            createNewChat();
        });
    }

    function createNewChat() {
        if (messagesContainer) messagesContainer.innerHTML = '';
        const welcome = document.querySelector('.welcome-container');
        if (welcome) welcome.style.display = 'block';
        if (chatInput) {
            chatInput.value = '';
            chatInput.style.height = 'auto';
        }
        isPendingChat = true;
        currentThreadId = `zon-session-${Date.now()}`;
        localStorage.setItem('currentThreadId', currentThreadId);
        
        renderChatList();
        showChatView();
    }

    // Auto-resize textarea
    if (chatInput) {
        chatInput.addEventListener('input', () => {
            chatInput.style.height = 'auto';
            chatInput.style.height = chatInput.scrollHeight + 'px';
        });
    }

    // Message Limit Logic
    const MESSAGE_LIMIT = 50;
    
    // Send message logic
    function sendMessage() {
        if (!chatInput) return;
        const text = chatInput.value.trim();
        if (text || attachedFiles.length > 0) {
            // Check Message Limit
            const currentCount = parseInt(localStorage.getItem('zon_msg_count') || '0');
            if (currentCount >= MESSAGE_LIMIT) {
                alert("Batas pesan harian tercapai.");
                chatInput.value = '';
                chatInput.style.height = 'auto';
                return;
            }

            const isFirstUserMessage = messagesContainer ? messagesContainer.querySelectorAll('.message.user').length === 0 : true;

            // Handle Attachments (Images)
            const filePromises = attachedFiles.map(file => {
                return new Promise((resolve) => {
                    if (file.type.startsWith('image/')) {
                        const reader = new FileReader();
                        reader.onload = (e) => resolve({ type: 'image', data: e.target.result, name: file.name });
                        reader.readAsDataURL(file);
                    } else {
                        resolve({ type: 'file', name: file.name });
                    }
                });
            });

            Promise.all(filePromises).then(processedAttachments => {
                addMessage(text, 'user', processedAttachments);
                chatInput.value = '';
                chatInput.style.height = 'auto';
                
                // Clear attachments
                attachedFiles = [];
                if (filePreviewArea) filePreviewArea.innerHTML = '';
                
                if (isPendingChat) isPendingChat = false;
                
                // Add Loading State to Button
                if (sendBtn) sendBtn.classList.add('is-loading');

                // Show Thinking Indicator
                const loadingMsg = addMessage("Zon AI sedang berpikir...", 'ai loading');
                
                const processTracker = document.getElementById('processTracker');
                const processSteps = document.getElementById('processSteps');
                if (processTracker) processTracker.style.display = 'flex';
                if (processSteps) processSteps.innerHTML = `
                    <div class="step-node active" id="step-check"><div class="step-dot"></div>Analisis</div>
                    <div class="step-node" id="step-decompose"><div class="step-dot"></div>Decomposition</div>
                    <div class="step-node" id="step-agent"><div class="step-dot"></div>Research</div>
                    <div class="step-node" id="step-reflect"><div class="step-dot"></div>Reflection</div>
                `;

                // Prepare Payload
                let payloadText = text;
                if (processedAttachments.some(a => a.type === 'image')) {
                    payloadText += "\n[PENGGUNA MENGIRIM GAMBAR - ANALISIS VISUAL DIMINTA]";
                }

                // Get omni prompt rules
                try {
                    const rulesRaw = localStorage.getItem('zon_logic_rules');
                    let rulesText = "";
                    if (rulesRaw) {
                        const rules = JSON.parse(rulesRaw);
                        if (Array.isArray(rules) && rules.length > 0) {
                            rulesText = rules.map((r, i) => `${i+1}. ${r}`).join('\n');
                        }
                    }
                    if (rulesText) {
                        payloadText = `ZON_LOGIC_RULES:\n${rulesText}\n\nUSER_MESSAGE: ${payloadText}`;
                    }
                } catch(e) {}

                const apiUrl = window.location.protocol === 'file:' ? 'http://localhost:5001/api/chat' : '/api/chat';
                fetch(apiUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: payloadText,
                        thread_id: currentThreadId
                    })
                })
                .then(async (response) => {
                    loadingMsg.remove();
                    if (!response.ok) throw new Error("HTTP error " + response.status);
                    if (!response.body) throw new Error("No response body");

                    const reader = response.body.getReader();
                    const decoder = new TextDecoder();
                    let aiMsg = null;
                    let fullContent = "";
                    let buffer = "";

                    while (true) {
                        const { done, value } = await reader.read();
                        if (done) break;

                        buffer += decoder.decode(value, { stream: true });
                        let boundary = buffer.indexOf('\n');
                        
                        while (boundary !== -1) {
                            const line = buffer.slice(0, boundary);
                            buffer = buffer.slice(boundary + 1);
                            
                            if (line.trim().startsWith('data: ')) {
                                try {
                                    const payload = JSON.parse(line.trim().slice(6));
                                    const data = payload.response;

                                    const dataStr = (typeof data === 'string') ? data
                                        : (Array.isArray(data) ? data.map(p => (typeof p === 'string' ? p : (p && p.text ? p.text : ''))).join('') 
                                        : (data ? String(data) : null));

                                    if (dataStr && dataStr.startsWith('__STATUS__:')) {
                                        const node = dataStr.split(':')[1];
                                        updateProcessStep(node);
                                    } else if (dataStr === '__HEARTBEAT__') {
                                        // Abaikan heartbeat, hanya untuk menjaga koneksi
                                        console.log("[HEARTBEAT] Koneksi tetap aktif...");
                                        continue;
                                    } else if (dataStr && dataStr.startsWith('__PLAN__:')) {
                                        const plan = dataStr.slice(8);
                                        addPlanNotice(plan);
                                    } else if (dataStr) {
                                        if (!aiMsg) aiMsg = addMessage('', 'ai');
                                        fullContent += dataStr;
                                        aiMsg.querySelector('.message-content').innerText = fullContent;
                                        if (chatArea) chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
                                    }
                                } catch (e) {}
                            }
                            boundary = buffer.indexOf('\n');
                        }
                    }

                    if (processTracker) {
                        setTimeout(() => {
                            processTracker.style.opacity = '0';
                            setTimeout(() => { processTracker.style.display = 'none'; processTracker.style.opacity = '1'; }, 500);
                        }, 2000);
                    }

                    if (sendBtn) sendBtn.classList.remove('is-loading');

                    if (isFirstUserMessage) {
                        saveChat(currentThreadId, text, []);
                    }
                    updateChatMessages(currentThreadId);
                    const newCount = currentCount + 1;
                    localStorage.setItem('zon_msg_count', newCount.toString());
                })
                .catch(err => {
                    loadingMsg.remove();
                    if (sendBtn) sendBtn.classList.remove('is-loading');
                    addMessage("Koneksi terputus.", 'ai error');
                });
            });
        }
    }

    function addMessage(text, type, attachments = []) {
        if (!messagesContainer) return;
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message');
        if (type) {
            type.split(' ').forEach(cls => messageDiv.classList.add(cls));
        }
        
        const index = messagesContainer.children.length;
        messageDiv.style.animationDelay = `${index * 0.1}s`;

        let attachmentsHtml = '';
        if (attachments && attachments.length > 0) {
            attachmentsHtml = '<div class="message-attachments">';
            attachments.forEach(ext => {
                if (ext.type === 'image') {
                    attachmentsHtml += `
                        <div class="message-image-content">
                            <img src="${ext.data}" alt="Lampiran" onclick="window.open(this.src)">
                        </div>`;
                } else {
                    attachmentsHtml += `
                        <div class="file-chip">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
                            ${ext.name}
                        </div>`;
                }
            });
            attachmentsHtml += '</div>';
        }

        messageDiv.innerHTML = `
            ${attachmentsHtml}
            <div class="message-content">${text}</div>
        `;
        messagesContainer.appendChild(messageDiv);
        
        if (chatArea) {
            chatArea.scrollTo({
                top: chatArea.scrollHeight,
                behavior: 'smooth'
            });
        }
        
        // Hide welcome
        const welcome = document.querySelector('.welcome-container');
        if (welcome) welcome.style.display = 'none';

        return messageDiv;
    }

    function loadChats() {
        if (chats.length > 0) {
            if (!currentThreadId) {
                currentThreadId = chats[0].id;
                localStorage.setItem('currentThreadId', currentThreadId);
            }
            renderChatList();
            const currentChat = chats.find(c => c.id === currentThreadId);
            if (currentChat && currentChat.messages.length > 0) {
                renderMessages(currentChat.messages);
                isPendingChat = false;
            } else {
                createNewChat();
            }
        } else {
            createNewChat();
        }
    }

    function saveChat(id, title, messages) {
        const existingIndex = chats.findIndex(c => c.id === id);
        if (existingIndex >= 0) {
            chats[existingIndex].title = title;
            if (messages.length > 0) chats[existingIndex].messages = messages;
        } else {
            chats.unshift({ id, title, messages });
        }
        localStorage.setItem('zon_chats', JSON.stringify(chats));
        renderChatList();
    }

    function updateChatMessages(id) {
        const chat = chats.find(c => c.id === id);
        if (chat) {
            const currentMessages = [];
            messagesContainer.querySelectorAll('.message').forEach(msgDiv => {
                if (!msgDiv.classList.contains('loading')) {
                    currentMessages.push({
                        text: msgDiv.querySelector('.message-content').innerText,
                        type: Array.from(msgDiv.classList).filter(c => c !== 'message').join(' ')
                    });
                }
            });
            chat.messages = currentMessages;
            localStorage.setItem('zon_chats', JSON.stringify(chats));
        }
    }

    function renderChatList() {
        const activeChatList = document.getElementById('activeChatList');
        if (!activeChatList) return;
        activeChatList.innerHTML = '';

        chats.forEach(chat => {
            const item = document.createElement('li');
            item.className = `chat-item ${chat.id === currentThreadId ? 'active' : ''}`;
            item.innerHTML = `
                <svg class="chat-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                <span class="chat-text">${chat.title}</span>
                <div class="chat-item-actions">
                    <button class="action-btn edit" title="Edit">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    </button>
                    <button class="action-btn delete" title="Hapus">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                    </button>
                </div>
            `;

            item.addEventListener('click', (e) => {
                if (e.target.closest('.action-btn')) return;
                switchChat(chat.id);
            });

            item.querySelector('.delete').addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm('Hapus percakapan ini?')) {
                    deleteChat(chat.id);
                }
            });

            item.querySelector('.edit').addEventListener('click', (e) => {
                e.stopPropagation();
                const newTitle = prompt('Masukkan nama baru untuk percakapan:', chat.title);
                if (newTitle && newTitle.trim() !== "") {
                    chat.title = newTitle.trim();
                    localStorage.setItem('zon_chats', JSON.stringify(chats));
                    renderChatList();
                }
            });

            activeChatList.appendChild(item);
        });
    }

    function switchChat(id) {
        currentThreadId = id;
        localStorage.setItem('currentThreadId', id);
        isPendingChat = false;
        
        const chat = chats.find(c => c.id === id);
        if (chat) {
            renderMessages(chat.messages);
        }
        renderChatList();
        showChatView();
    }

    function renderMessages(messages) {
        if (!messagesContainer) return;
        messagesContainer.innerHTML = '';
        if (messages.length === 0) {
            const welcome = document.querySelector('.welcome-container');
            if (welcome) welcome.style.display = 'block';
            return;
        }
        
        const welcome = document.querySelector('.welcome-container');
        if (welcome) welcome.style.display = 'none';

        messages.forEach(msg => {
            addMessage(msg.text, msg.type);
        });
    }

    function deleteChat(id) {
        chats = chats.filter(c => c.id !== id);
        localStorage.setItem('zon_chats', JSON.stringify(chats));
        if (currentThreadId === id) {
            if (chats.length > 0) {
                switchChat(chats[0].id);
            } else {
                createNewChat();
            }
        } else {
            renderChatList();
        }
    }

    // simulateAIResponse removed in favor of real API in sendMessage()

    // User Profile Interaction
    const userProfile = document.getElementById('userProfile');
    if (userProfile) {
        userProfile.addEventListener('click', () => {
            userProfile.classList.toggle('active');
            
            // Optional: Auto-remove after a short animation period if it's just a pulse
            // setTimeout(() => userProfile.classList.remove('active'), 1000);
        });
    }

    sendBtn.addEventListener('click', sendMessage);

    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Logic for chat file attachment plus button
    // The plus button is inside the prompt-column, it has a class or an icon
    const promptPlusBtn = document.querySelector('.icon-plus-svg')?.parentElement;
    if (promptPlusBtn && fileInput) {
        promptPlusBtn.addEventListener('click', () => {
            fileInput.click();
        });
    }

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const files = Array.from(e.target.files);
            files.forEach(file => {
                if (!attachedFiles.some(f => f.name === file.name)) {
                    attachedFiles.push(file);
                    addFileChip(file);
                }
            });
            fileInput.value = '';
        });
    }

    function addFileChip(file) {
        if (!filePreviewArea) return;
        const chip = document.createElement('div');
        chip.className = 'file-chip';
        
        let previewHtml = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>`;
        
        if (file.type.startsWith('image/')) {
            const tempUrl = URL.createObjectURL(file);
            previewHtml = `<img src="${tempUrl}" class="file-preview-thumb">`;
        }

        chip.innerHTML = `
            ${previewHtml}
            <span class="file-name">${file.name}</span>
            <button class="remove-file-btn">
                <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="3" fill="none">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        `;

        chip.querySelector('.remove-file-btn').addEventListener('click', () => {
            attachedFiles = attachedFiles.filter(f => f.name !== file.name);
            chip.remove();
        });

        filePreviewArea.appendChild(chip);
    }

    // Zon Logic & Settings View Switching & Nav Active State
    const zonLogicLink = document.getElementById('zonLogicLink');
    const settingsLink = document.getElementById('settingsLink');
    const zonLogicArea = document.getElementById('zonLogicArea');
    const settingsArea = document.getElementById('settingsArea');
    const btnBackSettings = document.getElementById('btnBackSettings');
    const promptColumn = document.querySelector('.prompt-column');
    
    // Helper to un-focus chat items
    function clearActiveChatItems() {
        document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('active'));
    }

    // Helper to un-focus nav items
    function clearActiveNavItems() {
        if(zonLogicLink) zonLogicLink.classList.remove('active-nav');
        if(settingsLink) settingsLink.classList.remove('active-nav');
    }

    function showZonLogic() {
        if (chatArea) chatArea.style.display = 'none';
        if (promptColumn) promptColumn.style.display = 'none';
        if (settingsArea) settingsArea.style.display = 'none';
        if (zonLogicArea) zonLogicArea.style.display = 'flex';
        
        clearActiveChatItems();
        clearActiveNavItems();
        if(zonLogicLink) zonLogicLink.classList.add('active-nav');
    }

    function showSettingsView() {
        if (chatArea) chatArea.style.display = 'none';
        if (promptColumn) promptColumn.style.display = 'none';
        if (zonLogicArea) zonLogicArea.style.display = 'none';
        if (settingsArea) settingsArea.style.display = 'flex';
        
        clearActiveChatItems();
        clearActiveNavItems();
        if(settingsLink) settingsLink.classList.add('active-nav');
    }

    function showChatView() {
        if (chatArea) chatArea.style.display = 'flex';
        if (promptColumn) promptColumn.style.display = 'block'; 
        if (zonLogicArea) zonLogicArea.style.display = 'none';
        if (settingsArea) settingsArea.style.display = 'none';
        clearActiveNavItems(); // When in chat, none of the system nav links should be active
    }

    // Profile Dropdown Logic
    const userProfileBtn = document.getElementById('userProfile');
    const profileDropdown = document.getElementById('profileDropdown');

    if (userProfileBtn && profileDropdown) {
        userProfileBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent document click from immediately closing it
            const isVisible = profileDropdown.style.display === 'block';
            profileDropdown.style.display = isVisible ? 'none' : 'block';
        });

        // Close dropdown when clicking anywhere else
        document.addEventListener('click', (e) => {
            if (!profileDropdown.contains(e.target) && e.target !== userProfileBtn) {
                profileDropdown.style.display = 'none';
            }
        });
    }

    if (zonLogicLink) {
        zonLogicLink.addEventListener('click', (e) => {
            e.preventDefault();
            showZonLogic();
            if (profileDropdown) profileDropdown.style.display = 'none'; // Close dropdown on nav
        });
    }
    
    if (settingsLink) {
        settingsLink.addEventListener('click', (e) => {
            e.preventDefault();
            showSettingsView();
            if (profileDropdown) profileDropdown.style.display = 'none'; // Close dropdown on nav
        });
    }

    // Direct Settings link from profile dropdown
    const menuSettings = document.getElementById('menuSettings');
    if (menuSettings) {
        menuSettings.addEventListener('click', (e) => {
            e.preventDefault();
            showSettingsView();
            if (profileDropdown) profileDropdown.style.display = 'none';
        });
    }

    if (btnBackSettings) {
        btnBackSettings.addEventListener('click', (e) => {
            e.preventDefault();
            showChatView();
        });
    }

    // Hook into new chat button to show chat view
    if (newChatBtn) {
        newChatBtn.addEventListener('click', () => {
            showChatView();
        });
    }

    // Make sure clicking a chat item switches back to chat view
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.attributeName === 'class') {
                const target = mutation.target;
                if (target.classList.contains('chat-item') && target.classList.contains('active')) {
                    showChatView();
                }
            }
        });
    });

    const activeChatList = document.getElementById('activeChatList');
    if(activeChatList) {
        observer.observe(activeChatList, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }

    // Initialize Profile from SessionStorage
    function initializeProfile() {
        const userEmail = sessionStorage.getItem('zon_user');
        
        // Clean up old localStorage if exists
        if (localStorage.getItem('zon_user')) {
            localStorage.removeItem('zon_user');
        }

        const dropdownName = document.getElementById('dropdownName');
        const dropdownEmail = document.getElementById('dropdownEmail');
        const dropdownAvatar = document.getElementById('dropdownAvatar');
        const userProfileBtn = document.getElementById('userProfile');
        const inputShopName = document.getElementById('inputShopName');
        const inputEmail = document.getElementById('inputEmail');
        const settingsAvatar = document.getElementById('settingsAvatar');
        const settingsShopNameMain = document.getElementById('settingsShopNameMain');
        const settingsEmailMain = document.getElementById('settingsEmailMain');

        if (userEmail) {
            // Logged In State
            const name = userEmail.split('@')[0];
            const shopName = name.charAt(0).toUpperCase() + name.slice(1);
            const initials = name.substring(0, 2).toUpperCase();

            if (dropdownName) dropdownName.innerText = shopName;
            if (dropdownEmail) dropdownEmail.innerText = userEmail;
            if (dropdownAvatar) dropdownAvatar.innerText = initials;
            if (userProfileBtn) {
                userProfileBtn.querySelector('.profile-initials').innerText = initials;
                userProfileBtn.title = userEmail;
            }
            
            // Update Settings (Profile Card)
            if (settingsAvatar) {
                settingsAvatar.querySelector('.profile-initials-large').innerText = initials;
            }
            if (settingsShopNameMain) settingsShopNameMain.innerText = shopName;
            if (settingsEmailMain) settingsEmailMain.innerText = userEmail;
            
            // Update Settings (Input Fields)
            if (inputShopName) inputShopName.value = shopName;
            if (inputEmail) inputEmail.value = userEmail;

            // Load Saved Profile Image if any
            const savedPic = localStorage.getItem('zon_profile_pic');
            if (savedPic) {
                updateAvatarUI(savedPic);
            }
        } else {
            // Guest State
            if (dropdownName) dropdownName.innerText = 'Tamu';
            if (dropdownEmail) dropdownEmail.innerText = 'Belum masuk';
            if (dropdownAvatar) dropdownAvatar.innerText = 'T';
            if (userProfileBtn) {
                const initialsEl = userProfileBtn.querySelector('.profile-initials');
                if (initialsEl) initialsEl.innerText = 'T';
                userProfileBtn.title = 'Tamu (Guest)';
            }
            
            // Update Settings
            if (settingsAvatar) settingsAvatar.innerText = 'T';
            if (settingsShopNameMain) settingsShopNameMain.innerText = 'Zon AI Tamu';
            if (settingsEmailMain) settingsEmailMain.innerText = 'Belum masuk';
            if (inputShopName) inputShopName.value = 'Zon AI Partner';
            if (inputEmail) inputEmail.value = '';
        }

        // Logic for Saving Settings
        const btnSaveSettings = document.getElementById('btnSaveSettings');
        if (btnSaveSettings) {
            btnSaveSettings.addEventListener('click', () => {
                const newName = inputShopName.value.trim();
                const newEmail = inputEmail.value.trim();
                
                if (newName && newEmail) {
                    sessionStorage.setItem('zon_user', newEmail);
                    // Update UI immediately
                    initializeProfile();
                    alert('Profil berhasil diperbarui!');
                } else {
                    alert('Nama dan Email tidak boleh kosong!');
                }
            });
        }
    }

    // Profile Image Upload Handling
    const profileImageInput = document.getElementById('profileImageInput');
    const triggerProfileUpload = () => profileImageInput && profileImageInput.click();

    if (userProfile) {
        userProfile.addEventListener('click', (e) => {
            e.stopPropagation();
            triggerProfileUpload();
        });
    }
    
    // settingsAvatar is identified inside initializeProfile usually, but let's be safe
    const settingsAvatarEl = document.getElementById('settingsAvatar');
    if (settingsAvatarEl) {
        settingsAvatarEl.addEventListener('click', (e) => {
            e.stopPropagation();
            triggerProfileUpload();
        });
    }

    if (profileImageInput) {
        profileImageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file && file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const dataUrl = event.target.result;
                    localStorage.setItem('zon_profile_pic', dataUrl);
                    updateAvatarUI(dataUrl);
                };
                reader.readAsDataURL(file);
            }
        });
    }

    function updateAvatarUI(dataUrl) {
        const headerAvatar = document.getElementById('userProfile');
        const setAvatar = document.getElementById('settingsAvatar');
        const dropAvatar = document.getElementById('dropdownAvatar');
        
        [headerAvatar, setAvatar, dropAvatar].forEach(av => {
            if (av) {
                av.style.backgroundImage = `url("${dataUrl}")`;
                av.classList.add('has-image');
            }
        });
    }

    // Logout Helper
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            sessionStorage.removeItem('zon_user');
            // Redirect happens naturally via href="login.html"
        });
    }

    // Helper to update process steps UI
    function updateProcessStep(nodeName) {
        const steps = ['check', 'decompose', 'agent', 'reflect'];
        const currentIndex = steps.indexOf(nodeName);
        if (currentIndex === -1) return;

        steps.forEach((step, idx) => {
            const el = document.getElementById(`step-${step}`);
            if (!el) return;
            if (idx < currentIndex) {
                el.classList.remove('active');
                el.classList.add('completed');
            } else if (idx === currentIndex) {
                el.classList.add('active');
                el.classList.remove('completed');
            } else {
                el.classList.remove('active', 'completed');
            }
        });
    }

    function addPlanNotice(planText) {
        if (!messagesContainer) return;
        const notice = document.createElement('div');
        notice.className = 'plan-notice';
        notice.innerHTML = `<strong>Strategic Plan:</strong> ${planText}`;
        messagesContainer.appendChild(notice);
        
        if (chatArea) {
            chatArea.scrollTo({
                top: chatArea.scrollHeight,
                behavior: 'smooth'
            });
        }
    }

    function showLimitMessage() {
        if (!messagesContainer) return;
        const limitDiv = document.createElement('div');
        limitDiv.className = 'message ai limit-reached';
        limitDiv.innerHTML = `
            <div class="message-content">
                <div class="limit-card">
                    <div class="limit-header">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                        Limit Percakapan Tercapai
                    </div>
                    <p>Anda telah mencapai batas <strong>${MESSAGE_LIMIT}/50</strong> pesan harian untuk akun ini.</p>
                    <p class="limit-sub">Silakan hubungi administrator atau coba lagi besok untuk akses lebih lanjut.</p>
                    <div class="limit-footer">Kuota Token Terlampaui</div>
                </div>
            </div>
        `;
        messagesContainer.appendChild(limitDiv);
        if (chatArea) chatArea.scrollTo({ top: chatArea.scrollHeight, behavior: 'smooth' });
    }

    // Initialize UI at the very end to prevent crashes from blocking interaction
    try {
        loadChats();
        initializeProfile();
    } catch (e) {
        console.error("Critical error in loadChats:", e);
        createNewChat();
    }

    // ==========================================
    // OMNI PROMPT LOGIC (MULTIPLE RULES)
    // ==========================================
    const omniPromptTextarea = document.getElementById('omniPromptTextarea');
    const savePromptBtn = document.getElementById('btnSaveOmni');
    const cancelPromptBtn = document.getElementById('btnCancelOmni');
    const editOmniBtn = document.getElementById('btnEditOmni');
    const omniViewState = document.getElementById('omniViewState');
    const omniEditState = document.getElementById('omniEditState');
    const omniRuleList = document.getElementById('omniRuleList');
    
    function getOmniRules() {
        try {
            const rulesRaw = localStorage.getItem('zon_logic_rules');
            if (rulesRaw && rulesRaw.startsWith('[')) {
                return JSON.parse(rulesRaw);
            }
            // Migration
            const oldPrompt = localStorage.getItem('zon_omni_prompt');
            if (oldPrompt && oldPrompt.trim() !== '') {
                const arr = [oldPrompt.trim()];
                localStorage.setItem('zon_logic_rules', JSON.stringify(arr));
                localStorage.removeItem('zon_omni_prompt');
                return arr;
            }
            return [];
        } catch(e) {
            return [];
        }
    }

    function saveOmniRules(rules) {
        localStorage.setItem('zon_logic_rules', JSON.stringify(rules));
    }

    function renderOmniRules() {
        if (!omniRuleList) return;
        const rules = getOmniRules();
        
        omniRuleList.innerHTML = '';
        
        if (rules.length === 0) {
            omniRuleList.innerHTML = `
                <div class="omni-saved-card" style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 3rem 1rem; border: 2px dashed rgba(0,0,0,0.06); border-radius: 16px; background: transparent;">
                    <svg viewBox="0 0 24 24" width="36" height="36" stroke="rgba(0,0,0,0.15)" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 1rem;">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 8v4"></path>
                        <path d="M12 16h.01"></path>
                    </svg>
                    <p style="font-size: 0.95rem; color: var(--text-muted); line-height: 1.5; font-style: normal; margin: 0; text-align: center;">
                        Belum ada aturan persona tersistem.<br>Klik tombol <strong>ikon (+)</strong> di pojok kanan atas untuk menyusun karakter Zon.
                    </p>
                </div>
            `;
        } else {
            rules.forEach((rule, index) => {
                const cardDiv = document.createElement('div');
                cardDiv.className = 'omni-saved-card';
                cardDiv.style.cssText = 'background: white; border: 1px solid var(--border-light); box-shadow: 0 4px 12px rgba(0,0,0,0.02); padding: 1.25rem 1.5rem; border-radius: 14px; position: relative; transition: all 0.2s ease; display: flex; gap: 1rem; align-items: flex-start;';
                
                const badge = document.createElement('div');
                badge.innerText = index + 1;
                badge.style.cssText = 'background: rgba(2, 132, 199, 0.08); color: var(--brand-blue); width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.75em; font-weight: 700; flex-shrink: 0; margin-top: 1px;';

                const textDiv = document.createElement('div');
                textDiv.style.cssText = 'flex: 1; min-width: 0;';

                const textP = document.createElement('p');
                textP.style.cssText = 'font-size: 0.95rem; color: var(--text-primary); line-height: 1.6; white-space: pre-wrap; font-style: normal; margin: 0; word-break: break-word;';
                textP.innerText = rule;

                textDiv.appendChild(textP);

                const deleteBtn = document.createElement('button');
                deleteBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`;
                deleteBtn.title = 'Hapus Aturan';
                deleteBtn.style.cssText = 'background: transparent; border: none; color: #ef4444; width: 32px; height: 32px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; opacity: 0.5; transition: all 0.2s;';
                
                deleteBtn.addEventListener('mouseenter', () => { deleteBtn.style.opacity = '1'; deleteBtn.style.background = 'rgba(239, 68, 68, 0.08)'; });
                deleteBtn.addEventListener('mouseleave', () => { deleteBtn.style.opacity = '0.5'; deleteBtn.style.background = 'transparent'; });
                
                deleteBtn.addEventListener('click', () => {
                    if(confirm('Hapus prompt aturan ini?')) {
                        const currentRules = getOmniRules();
                        currentRules.splice(index, 1);
                        saveOmniRules(currentRules);
                        renderOmniRules();
                    }
                });

                cardDiv.appendChild(badge);
                cardDiv.appendChild(textDiv);
                cardDiv.appendChild(deleteBtn);
                omniRuleList.appendChild(cardDiv);
            });
        }
        
        if (omniViewState) omniViewState.style.display = 'block';
        if (omniEditState) omniEditState.style.display = 'none';
        if (omniPromptTextarea) omniPromptTextarea.value = '';
    }

    if (omniPromptTextarea && omniViewState && omniEditState) {
        // Render existing cards on load
        renderOmniRules();
        
        if (editOmniBtn) {
            editOmniBtn.addEventListener('click', () => {
                // We don't hide omniViewState so old cards stay visible
                omniEditState.style.display = 'flex';
                omniPromptTextarea.focus();
            });
        }
        
        if (cancelPromptBtn) {
            cancelPromptBtn.addEventListener('click', () => {
                omniEditState.style.display = 'none';
                omniPromptTextarea.value = '';
            });
        }
        
        if (savePromptBtn) {
            savePromptBtn.addEventListener('click', () => {
                const newPrompt = omniPromptTextarea.value.trim();
                const negativeKeywords = ['hina', 'maki', 'kasar', 'jahat', 'benci', 'tolol', 'goblok', 'bodoh', 'anjing', 'babi', 'brengsek'];
                
                if (newPrompt !== '') {
                    // Simple local safety check for very negative words
                    const hasNegative = negativeKeywords.some(kw => newPrompt.toLowerCase().includes(kw));
                    if (hasNegative) {
                        alert("Peringatan: Zon AI mendeteksi unsur negatif dalam aturan Anda. Sistem akan memblokir instruksi yang bersifat merusak, namun instruksi positif lainnya tetap akan diproses.");
                    }
                    
                    const rules = getOmniRules();
                    rules.push(newPrompt);
                    saveOmniRules(rules);
                }
                
                // Visual feedback (Color change only, preserving the SVG icon)
                savePromptBtn.style.background = '#10b981';
                savePromptBtn.style.borderColor = '#10b981';
                
                setTimeout(() => {
                    savePromptBtn.style.background = '';
                    savePromptBtn.style.borderColor = '';
                    renderOmniRules();
                }, 500);
            });
        }
        
        // Match chat behavior: Enter to send
        omniPromptTextarea.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                savePromptBtn.click();
            }
        });
        
        // Auto-resize match for textarea
        omniPromptTextarea.addEventListener('input', () => {
            omniPromptTextarea.style.height = 'auto';
            omniPromptTextarea.style.height = omniPromptTextarea.scrollHeight + 'px';
        });
    }

});
