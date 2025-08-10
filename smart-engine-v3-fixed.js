// Smart Browser Automation Engine V3 Fixed - Combines V2 working execution with V3 intelligence
// Maintains the working flow from V2 while adding memory and intelligence features

// ============================================
// MEMORY MANAGER (Simplified)
// ============================================
class MemoryManager {
    constructor() {
        this.episodicMemory = [];
        this.workingMemory = new Map();
        this.maxMemorySize = 100;
    }

    async initializeDB() {
        // Simplified for now - use chrome.storage instead of IndexedDB
        const stored = await chrome.storage.local.get(['episodicMemory']);
        if (stored.episodicMemory) {
            this.episodicMemory = stored.episodicMemory;
        }
        console.log('Memory manager initialized');
    }

    async storeEpisode(episode) {
        this.episodicMemory.push({
            timestamp: Date.now(),
            ...episode
        });
        
        // Keep only recent episodes
        if (this.episodicMemory.length > this.maxMemorySize) {
            this.episodicMemory = this.episodicMemory.slice(-this.maxMemorySize);
        }
        
        // Save to storage
        await chrome.storage.local.set({ episodicMemory: this.episodicMemory });
    }

    async recallSimilarEpisodes(context, limit = 5) {
        // Simple similarity based on URL
        return this.episodicMemory
            .filter(ep => ep.url === context.url)
            .slice(-limit);
    }

    setWorkingMemory(key, value) {
        this.workingMemory.set(key, value);
    }

    getWorkingMemory(key) {
        return this.workingMemory.get(key);
    }
}

// ============================================
// MAIN SMART ENGINE V3 (Fixed)
// ============================================
class SmartEngineV3 {
    constructor() {
        // Core components from V2
        this.apiKey = null;
        this.websocket = null;
        this.isConnected = false;
        this.activeTabId = null;
        this.currentTask = null;
        this.actionHistory = [];
        this.messageBuffer = '';
        this.retryCount = 0;
        this.maxRetries = 5;
        
        // V3 additions
        this.memoryManager = new MemoryManager();
        this.sessionId = crypto.randomUUID();
        this.metrics = {
            tasksCompleted: 0,
            tasksFailed: 0
        };
    }

    async initialize() {
        console.log('🚀 Initializing Smart Engine V3 Fixed');
        
        try {
            // Initialize memory
            await this.memoryManager.initializeDB();
            
            // Setup side panel
            await chrome.sidePanel.setOptions({
                path: 'simple-chat.html',
                enabled: true
            });
            
            await chrome.sidePanel.setPanelBehavior({ 
                openPanelOnActionClick: true 
            });
        } catch (error) {
            console.error('Side panel setup error:', error);
        }

        // Listen for messages
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true;
        });

        // Load API key
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            this.apiKey = result.geminiApiKey;
            console.log('API key loaded');
        }
        
        // Start connection health monitoring
        this.startConnectionMonitoring();
        
        console.log('✅ Smart Engine V3 Fixed initialized');
    }
    
    startConnectionMonitoring() {
        // Check connection health every 30 seconds
        setInterval(async () => {
            if (this.isConnected && this.websocket) {
                if (this.websocket.readyState !== WebSocket.OPEN) {
                    console.log('Connection lost, initiating auto-reconnect...');
                    this.isConnected = false;
                    await this.reconnectAndResume();
                }
            }
        }, 30000);
    }

    async handleMessage(request, _, sendResponse) {
        console.log('📨 Message received:', request.action);
        
        try {
            switch (request.action) {
                case 'SET_API_KEY':
                    this.apiKey = request.data.apiKey;
                    console.log('Setting API key:', this.apiKey.substring(0, 10) + '...');
                    await chrome.storage.local.set({ geminiApiKey: this.apiKey });
                    this.sendNotification('message', '✅ API key saved');
                    sendResponse({ success: true });
                    break;

                case 'START_AUTOMATION':
                    const result = await this.startAutomation(request.data.tabId, request.data.task);
                    sendResponse({ success: result });
                    break;

                case 'EXECUTE_TASK':
                    if (!this.isConnected) {
                        console.log('Not connected, attempting to connect...');
                        const connected = await this.connectToGemini();
                        if (!connected) {
                            sendResponse({ success: false, error: 'Connection failed' });
                            return;
                        }
                    }
                    await this.executeTask(request.data.task);
                    sendResponse({ success: true });
                    break;

                case 'STOP_AUTOMATION':
                    this.stopAutomation();
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async startAutomation(tabId, task) {
        console.log('Starting automation for tab:', tabId);
        this.activeTabId = tabId;
        this.actionHistory = [];
        this.retryCount = 0;
        
        // Check API key first
        if (!this.apiKey) {
            console.error('No API key set');
            this.sendNotification('error', '❌ Please enter your API key first');
            this.sendNotification('status', 'API key required');
            return false;
        }
        
        // Connect to Gemini
        this.sendNotification('status', 'Connecting to AI...');
        console.log('Attempting to connect with API key:', this.apiKey.substring(0, 10) + '...');
        
        const connected = await this.connectToGemini();
        
        if (!connected) {
            console.error('Connection failed');
            this.sendNotification('error', '❌ Connection failed. Please check your API key.');
            this.sendNotification('status', 'Connection failed');
            return false;
        }

        console.log('✅ Connection successful');
        this.sendNotification('status', '✅ Connected to AI');
        this.sendNotification('message', '✅ Connected! Ready to help.');
        
        // Execute initial task if provided
        if (task && task !== 'Ready to help. What would you like me to do?') {
            await this.executeTask(task);
        }

        return true;
    }

    async connectToGemini() {
        if (!this.apiKey) {
            console.error('No API key available');
            return false;
        }

        return new Promise((resolve) => {
            try {
                console.log('Connecting to Gemini...');
                const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;
                
                this.websocket = new WebSocket(wsUrl);
                
                // Set timeout for connection
                const connectionTimeout = setTimeout(() => {
                    if (!this.isConnected) {
                        console.error('Connection timeout');
                        this.websocket.close();
                        resolve(false);
                    }
                }, 15000); // 15 seconds timeout

                this.websocket.onopen = () => {
                    console.log('✅ WebSocket opened successfully');
                    this.sendNotification('status', 'WebSocket connected, configuring AI...');
                    
                    const setup = {
                        setup: {
                            model: "models/gemini-2.0-flash-exp",
                            generationConfig: {
                                responseModalities: ["TEXT"],
                                temperature: 0.3,
                                topP: 0.95,
                                maxOutputTokens: 2048
                            },
                            systemInstruction: {
                                parts: [{
                                    text: this.getSystemPrompt()
                                }]
                            }
                        }
                    };

                    console.log('Sending setup configuration...');
                    this.websocket.send(JSON.stringify(setup));
                    console.log('Setup sent, waiting for confirmation...');
                };

                this.websocket.onmessage = async (event) => {
                    try {
                        let data;
                        if (event.data instanceof Blob) {
                            const text = await event.data.text();
                            data = JSON.parse(text);
                        } else {
                            data = JSON.parse(event.data);
                        }

                        // Log all messages for debugging
                        console.log('WebSocket message received:', data);
                        
                        // Check for setup completion
                        if (data.setupComplete) {
                            console.log('✅ Setup complete confirmed by server!');
                            clearTimeout(connectionTimeout);
                            this.isConnected = true;
                            this.sendNotification('status', '✅ AI Connected (V3 Intelligence)');
                            this.sendNotification('message', '🎉 Successfully connected to Gemini AI!');
                            resolve(true);
                            return;
                        }
                        
                        // Check for errors
                        if (data.error) {
                            console.error('Server error:', data.error);
                            this.sendNotification('error', `❌ Server error: ${data.error.message || data.error}`);
                        }

                        // Handle regular messages (IMPORTANT: This is what was missing!)
                        if (this.isConnected && data.serverContent) {
                            await this.handleGeminiResponse(data);
                        }
                    } catch (error) {
                        console.error('Message handling error:', error);
                    }
                };

                this.websocket.onerror = (error) => {
                    console.error('❌ WebSocket error:', error);
                    clearTimeout(connectionTimeout);
                    this.isConnected = false;
                    this.sendNotification('error', '❌ WebSocket connection error');
                    this.sendNotification('status', 'Connection error');
                    resolve(false);
                };

                this.websocket.onclose = (event) => {
                    console.log('WebSocket closed, code:', event.code, 'reason:', event.reason);
                    clearTimeout(connectionTimeout);
                    
                    if (!this.isConnected) {
                        // Connection failed during setup
                        console.error('Connection closed before setup complete');
                        this.sendNotification('error', '❌ Connection closed unexpectedly');
                        this.sendNotification('status', 'Failed to connect');
                    } else {
                        // Connection lost after being established
                        this.isConnected = false;
                        this.sendNotification('status', '⚠️ Disconnected - Attempting reconnection...');
                        
                        // Auto-reconnect if we have a task in progress
                        if (this.currentTask) {
                            setTimeout(() => {
                                console.log('Auto-reconnecting after disconnect...');
                                this.reconnectAndResume();
                            }, 2000);
                        }
                    }
                };

            } catch (error) {
                console.error('Connection error:', error);
                resolve(false);
            }
        });
    }

    async handleGeminiResponse(data) {
        // Accumulate message parts
        if (data.serverContent?.modelTurn?.parts) {
            for (const part of data.serverContent.modelTurn.parts) {
                if (part.text) {
                    this.messageBuffer += part.text;
                }
            }
        }

        // Process complete message
        if (data.serverContent?.turnComplete) {
            console.log('Complete response received');
            if (this.messageBuffer) {
                await this.processResponse(this.messageBuffer);
                this.messageBuffer = '';
            }
        }
    }

    async processResponse(responseText) {
        console.log('Processing response:', responseText.substring(0, 200) + '...');
        
        try {
            // Extract JSON from response
            let jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                console.log('No JSON found in response');
                this.sendNotification('message', responseText);
                return;
            }

            let response;
            try {
                response = JSON.parse(jsonMatch[0]);
            } catch (parseError) {
                console.error('Failed to parse JSON:', parseError);
                console.error('Raw JSON string:', jsonMatch[0]);
                this.sendNotification('error', '❌ AI response was not valid JSON');
                console.groupEnd();
                return;
            }
            
            console.log('Parsed response:', JSON.stringify(response));

            // Show thinking process
            if (response.thinking) {
                console.log('🤔 Thinking:', response.thinking);
                this.sendNotification('message', `🤔 ${response.thinking}`);
            }

            // Execute action (THIS IS THE KEY PART!)
            if (response.action) {
                await this.executeAction(response.action);
            }

            // Check if task is complete
            if (response.complete) {
                this.sendNotification('success', `✅ ${response.message || 'Task completed!'}`);
                this.actionHistory = [];
                this.retryCount = 0;
                this.metrics.tasksCompleted++;
                
                // Store successful completion in memory
                await this.memoryManager.storeEpisode({
                    task: this.currentTask,
                    url: await this.getPageInfo().then(info => info.url),
                    success: true,
                    actions: this.actionHistory
                });
            }

        } catch (error) {
            console.error('Error processing response:', error);
            this.sendNotification('error', '❌ Failed to understand AI response');
        }
    }

    async executeAction(action) {
        console.log('Executing action:', JSON.stringify(action));
        
        // Validate action object
        if (!action || typeof action !== 'object') {
            console.error('Invalid action format:', action);
            this.sendNotification('error', '❌ Invalid action format');
            await this.recoverFromFailure(action, 'Invalid action format');
            return;
        }
        
        // Check if action type exists
        if (!action.type) {
            console.error('Action missing type:', action);
            this.sendNotification('error', '❌ Action missing type');
            await this.recoverFromFailure(action, 'Action missing type property');
            return;
        }
        
        try {
            // Handle navigation specially with proper wait
            if (action.type === 'navigate') {
                await chrome.tabs.update(this.activeTabId, { url: action.url });
                this.sendNotification('action', `✅ Navigating to ${action.url}`);
                
                // Wait for page to fully load
                await this.waitForPageLoad();
                
                // Additional wait for dynamic content
                await this.sleep(2000);
                
                // Now continue with next task
                await this.continueTask();
                return;
            }
            
            // Handle tab-related actions
            if (action.type === 'switch_tab') {
                await this.switchTab(action);
                return;
            } else if (action.type === 'new_tab') {
                await this.createNewTab(action);
                return;
            } else if (action.type === 'close_tab') {
                await this.closeTab(action);
                return;
            }
            
            // Fix common action type errors
            const validActions = ['click', 'type', 'navigate', 'scroll', 'wait', 'press_enter', 
                                 'hover', 'fill_form', 'analyze_form', 'switch_tab', 'new_tab', 
                                 'close_tab', 'back', 'forward', 'refresh', 'select', 'clear'];
            
            if (!validActions.includes(action.type)) {
                console.log('Invalid action type:', action.type, 'in action:', action);
                
                // Try to fix common mistakes
                const actionMap = {
                    'analyze': 'analyze_form',
                    'fill': 'fill_form',
                    'enter': 'press_enter',
                    'submit': 'press_enter',
                    'search': 'type',
                    'input': 'type',
                    'go': 'navigate',
                    'open': 'navigate',
                    'visit': 'navigate',
                    'load': 'navigate'
                };
                
                if (actionMap[action.type]) {
                    action.type = actionMap[action.type];
                    console.log('Corrected action type to:', action.type);
                } else if (action.selector && !action.text) {
                    action.type = 'click';
                    console.log('Inferred action type: click');
                } else if (action.text && !action.url) {
                    action.type = 'type';
                    console.log('Inferred action type: type');
                } else if (action.url) {
                    action.type = 'navigate';
                    console.log('Inferred action type: navigate');
                } else {
                    // Default to wait if we can't figure it out
                    action.type = 'wait';
                    action.duration = 2000;
                    console.log('Defaulted to wait action');
                }
            }
            
            // Ensure content script is injected
            await this.ensureContentScript();
            
            // Wait a bit to ensure page is ready
            await this.sleep(500);
            
            // Send action to content script
            console.log('Sending to content script:', action);
            const response = await chrome.tabs.sendMessage(this.activeTabId, {
                action: 'EXECUTE_ACTION',
                data: action
            });
            console.log('Content script response:', response);

            if (response.success) {
                this.sendNotification('action', `✅ ${action.type}: ${action.selector || action.url || ''}`);
                this.actionHistory.push({ ...action, success: true });
                this.retryCount = 0;
                
                // Different wait times based on action type
                if (action.type === 'click') {
                    // Longer wait for clicks that might trigger navigation
                    await this.sleep(2000);
                    
                    // Check if page is still loading
                    try {
                        const tab = await chrome.tabs.get(this.activeTabId);
                        if (tab.status === 'loading') {
                            console.log('Page is loading after click, waiting...');
                            await this.waitForPageLoad();
                        }
                    } catch (e) {
                        // Ignore errors
                    }
                } else if (action.type === 'type' || action.type === 'press_enter') {
                    // Medium wait for typing and form submissions
                    await this.sleep(1500);
                } else {
                    // Short wait for other actions
                    await this.sleep(1000);
                }
                
                // Continue with next step (IMPORTANT: This keeps the flow going!)
                await this.continueTask();
            } else {
                const errorMsg = response.error || 'Unknown error';
                console.error('Action failed:', errorMsg, 'for action:', action);
                this.sendNotification('error', `❌ Failed: ${errorMsg}`);
                this.actionHistory.push({ ...action, success: false, error: errorMsg });
                this.retryCount++;

                // Check for repeated failures
                if (this.actionHistory.length > 1) {
                    const lastAction = this.actionHistory[this.actionHistory.length - 1];
                    const secondLastAction = this.actionHistory[this.actionHistory.length - 2];
                    if (!lastAction.success && !secondLastAction.success && lastAction.action.type === secondLastAction.action.type && lastAction.action.selector === secondLastAction.action.selector) {
                        this.handleRepeatedFailures();
                        return;
                    }
                }
                
                // Try recovery
                if (this.retryCount < this.maxRetries) {
                    await this.recoverFromFailure(action, response.error);
                } else {
                    this.sendNotification('error', '❌ Max retries reached. Please try a different approach.');
                    this.retryCount = 0;
                }
            }
        } catch (error) {
            console.error('Action execution error:', error);
            this.sendNotification('error', `❌ Error: ${error.message}`);
            await this.recoverFromFailure(action, error.message);
        }
    }

    async executeTask(task) {
        console.log('Executing task:', task);
        this.currentTask = task;
        this.sendNotification('status', '🧠 Analyzing task...');
        
        // Reset retry count for new task
        this.retryCount = 0;
        
        // Check connection before proceeding
        if (!await this.checkConnection()) {
            console.log('Connection not ready, waiting for reconnection...');
            return;
        }
        
        // Store task in working memory
        this.memoryManager.setWorkingMemory('currentTask', task);
        
        // Get screenshot
        const screenshot = await this.captureScreenshot();
        if (!screenshot) {
            this.sendNotification('error', '❌ Cannot capture screenshot');
            return;
        }

        // Get page info
        const pageInfo = await this.getPageInfo();
        
        // Recall similar past experiences
        const memories = await this.memoryManager.recallSimilarEpisodes({ url: pageInfo.url }, 3);
        let memoryContext = '';
        if (memories.length > 0) {
            memoryContext = `\nPrevious experience on this page: ${JSON.stringify(memories[0].actions || [])}`;
        }
        
        // Send to AI
        const message = {
            clientContent: {
                turns: [{
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType: "image/jpeg",
                                data: screenshot.split(',')[1]
                            }
                        },
                        {
                            text: `Task: ${task}

Current page: ${pageInfo.url}
Page title: ${pageInfo.title}${memoryContext}

IMPORTANT: You MUST respond with valid JSON containing an action with a "type" field.

VALID ACTION TYPES (use ONLY these):
- navigate: Go to a URL
- click: Click an element
- type: Type text into an input field
- wait: Wait for content to load
- press_enter: Press Enter key
- scroll: Scroll the page

For the task "${task}", you should probably:
${task.toLowerCase().includes('linkedin') ? '1. Navigate to LinkedIn: {"action": {"type": "navigate", "url": "https://www.linkedin.com"}}' : ''}
${task.toLowerCase().includes('saved') || task.toLowerCase().includes('jobs') ? '2. Then click on Jobs section' : ''}
${task.toLowerCase().includes('search') ? '1. Click on search box, then type your query' : ''}

Respond with ONE action in this EXACT JSON format (no variations!):
{
  "observation": "What I see in the screenshot",
  "thinking": "What I will do based on what I see",
  "action": {
    "type": "[EXACTLY ONE OF: navigate, click, type, wait, press_enter, scroll]",
    "url": "https://... (ONLY include for navigate)",
    "selector": "element text (ONLY include for click/type)",
    "text": "text to type (ONLY include for type)",
    "duration": 2000 (ONLY include for wait, as NUMBER not string)
  }
}

IMPORTANT: The "type" field must be a STRING with exactly one of these values:
- "navigate" (not "go" or "open")
- "click" (not "press" or "tap")
- "type" (not "input" or "enter text")
- "wait" (not "pause" or "delay")
- "press_enter" (not "submit" or "enter")
- "scroll" (not "scroll_down" or "page_down")

EXAMPLE for LinkedIn saved jobs:
{"observation": "I see Google homepage with search bar", "thinking": "I need to go to LinkedIn first", "action": {"type": "navigate", "url": "https://www.linkedin.com"}}

DO NOT USE:
- {"action": {"type": navigate}} ❌ (missing quotes)
- {"action": {"type": "search"}} ❌ (invalid type)
- {"action": {"type": "go to"}} ❌ (invalid type)
- {"action": {"type": null}} ❌ (null type)

USE:
- {"action": {"type": "navigate"}} ✅ (correct string type)`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        // Check connection before sending
        if (await this.checkConnection()) {
            this.websocket.send(JSON.stringify(message));
        } else {
            console.log('WebSocket not ready, message queued for retry');
        }
    }

    async continueTask() {
        console.log('Continuing task...');
        
        // Add a small delay to ensure page has settled
        await this.sleep(1000);
        
        const screenshot = await this.captureScreenshot();
        if (!screenshot) return;
        
        const pageInfo = await this.getPageInfo();
        const lastAction = this.actionHistory[this.actionHistory.length - 1];
        const previousAction = this.actionHistory[this.actionHistory.length - 2];
        
        const message = {
            clientContent: {
                turns: [{
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType: "image/jpeg",
                                data: screenshot.split(',')[1]
                            }
                        },
                        {
                            text: `Continue with the task.

Original task: ${this.currentTask}
Current page: ${pageInfo.url}
Last successful action: ${lastAction ? JSON.stringify(lastAction) : 'none'}
${previousAction ? `Previous action: ${JSON.stringify(previousAction)}` : ''}
Action History: ${JSON.stringify(this.actionHistory)}

IMPORTANT RULES:
1. The last action was successful, so DO NOT repeat it.
2. Move to the NEXT step in the task.
3. Every action MUST have a "type" field.
4. Use ONLY these valid action types:
   - click: Click an element
   - type: Type text into an input
   - navigate: Go to a URL
   - scroll: Scroll the page
   - wait: Wait for content to load
   - press_enter: Press Enter key

EXAMPLE VALID ACTIONS:
- {"action": {"type": "click", "selector": "Sign in"}}
- {"action": {"type": "type", "selector": "search", "text": "jobs"}}
- {"action": {"type": "navigate", "url": "https://linkedin.com"}}
- {"action": {"type": "wait", "duration": 2000}}

IMPORTANT: Look at the screenshot FIRST before deciding:
1. What elements are VISIBLE right now?
2. Is the page fully loaded or still loading?
3. Can you see the element you want to interact with?

If you see loading indicators or the page is not ready:
{"observation": "Page is loading", "thinking": "Wait for load", "action": {"type": "wait", "duration": 3000}}

If the task is complete:
{"complete": true, "message": "Task completed - [describe what you see]"}

Otherwise, act ONLY on VISIBLE elements with proper "type" field.`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        // Check connection before sending
        if (await this.checkConnection()) {
            this.websocket.send(JSON.stringify(message));
        } else {
            console.log('WebSocket not ready, message queued for retry');
        }
    }

    async recoverFromFailure(failedAction, error) {
        console.log('Attempting recovery from failure');
        
        const screenshot = await this.captureScreenshot();
        if (!screenshot) return;
        
        const message = {
            clientContent: {
                turns: [{
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType: "image/jpeg",
                                data: screenshot.split(',')[1]
                            }
                        },
                        {
                            text: `The last action failed with error: "${error}"

Failed action: ${JSON.stringify(failedAction)}
Action history: ${JSON.stringify(this.actionHistory)}
Retry attempt: ${this.retryCount} of ${this.maxRetries}

IMPORTANT: The previous action failed. Please analyze the screenshot and the error message, and suggest a DIFFERENT and SIMPLER action. Do not repeat the failed action.

Provide a different approach using the EXACT format:
{
  "thinking": "explanation",
  "action": {
    "type": "valid_action_type",
    "selector": "element_identifier",
    "text": "text_if_typing",
    "url": "url_if_navigating"
  }
}`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        // Check connection before sending
        if (await this.checkConnection()) {
            this.websocket.send(JSON.stringify(message));
        } else {
            console.log('WebSocket not ready, message queued for retry');
        }
    }

    async handleRepeatedFailures() {
        this.sendNotification('error', '❌ The same action has failed multiple times. Would you like to restart the task?');
        // In a real implementation, you would use a confirmation dialog here.
        // For now, we'll just log it and stop.
        console.error('Repeated failures detected. Stopping automation.');
        this.stopAutomation();
    }

    async switchTab(action) {
        console.log('Switching tab:', action);
        
        try {
            const tabs = await chrome.tabs.query({ currentWindow: true });
            let targetTab = null;
            
            if (action.index !== undefined) {
                targetTab = tabs[action.index];
            } else if (action.title) {
                targetTab = tabs.find(tab => 
                    tab.title.toLowerCase().includes(action.title.toLowerCase())
                );
            } else if (action.url) {
                targetTab = tabs.find(tab => 
                    tab.url.includes(action.url)
                );
            } else if (action.direction === 'next') {
                const currentIndex = tabs.findIndex(tab => tab.id === this.activeTabId);
                targetTab = tabs[(currentIndex + 1) % tabs.length];
            } else if (action.direction === 'previous') {
                const currentIndex = tabs.findIndex(tab => tab.id === this.activeTabId);
                targetTab = tabs[(currentIndex - 1 + tabs.length) % tabs.length];
            }
            
            if (targetTab) {
                await chrome.tabs.update(targetTab.id, { active: true });
                this.activeTabId = targetTab.id;
                await this.sleep(500);
                await this.ensureContentScript();
                
                this.sendNotification('success', `Switched to: ${targetTab.title}`);
                await this.continueTask();
            } else {
                this.sendNotification('error', 'Tab not found');
            }
        } catch (error) {
            console.error('Failed to switch tab:', error);
            this.sendNotification('error', error.message);
        }
    }
    
    async createNewTab(action) {
        console.log('Creating new tab:', action);
        
        try {
            const tab = await chrome.tabs.create({
                url: action.url || 'about:blank',
                active: true
            });
            
            this.activeTabId = tab.id;
            await this.sleep(2000);
            await this.ensureContentScript();
            
            this.sendNotification('success', `New tab: ${tab.url}`);
            await this.continueTask();
        } catch (error) {
            console.error('Failed to create tab:', error);
            this.sendNotification('error', error.message);
        }
    }
    
    async closeTab(action) {
        console.log('Closing tab:', action);
        
        try {
            const tabId = action.tabId || this.activeTabId;
            const tabs = await chrome.tabs.query({ currentWindow: true });
            
            if (tabs.length <= 1) {
                this.sendNotification('error', 'Cannot close last tab');
                return;
            }
            
            await chrome.tabs.remove(tabId);
            
            const remainingTabs = await chrome.tabs.query({ currentWindow: true, active: true });
            if (remainingTabs.length > 0) {
                this.activeTabId = remainingTabs[0].id;
                await this.ensureContentScript();
            }
            
            this.sendNotification('success', 'Tab closed');
            await this.continueTask();
        } catch (error) {
            console.error('Failed to close tab:', error);
            this.sendNotification('error', error.message);
        }
    }

    async ensureContentScript() {
        try {
            // Try to ping content script
            const response = await chrome.tabs.sendMessage(this.activeTabId, { action: 'PING' });
            if (response?.controller === 'coordinate') {
                console.log('Coordinate controller already active');
                return true;
            }
            throw new Error('Need coordinate controller');
        } catch (error) {
            // Inject coordinate-based controller
            console.log('Injecting coordinate controller...');
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: this.activeTabId },
                    files: ['coordinate-controller.js']
                });
                await this.sleep(500);
                this.sendNotification('message', '🎯 Coordinate controller activated');
                return true;
            } catch (err) {
                console.error('Failed to inject coordinate controller:', err);
                return false;
            }
        }
    }

    async captureScreenshot() {
        try {
            const tab = await chrome.tabs.get(this.activeTabId);
            
            // Check if tab is valid
            if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('devtools://')) {
                console.error('Cannot capture screenshot of browser pages');
                return null;
            }
            
            return await chrome.tabs.captureVisibleTab(null, {
                format: 'jpeg',
                quality: 85
            });
        } catch (error) {
            console.error('Screenshot error:', error);
            return null;
        }
    }

    async getPageInfo() {
        try {
            const tab = await chrome.tabs.get(this.activeTabId);
            return {
                url: tab.url,
                title: tab.title
            };
        } catch (error) {
            return { url: 'unknown', title: 'unknown' };
        }
    }
    
    async waitForPageLoad() {
        console.log('Waiting for page to load...');
        
        return new Promise((resolve) => {
            let checkCount = 0;
            const maxChecks = 30; // Max 15 seconds
            
            const checkInterval = setInterval(async () => {
                checkCount++;
                
                try {
                    const tab = await chrome.tabs.get(this.activeTabId);
                    
                    // Check if tab is loading
                    if (tab.status === 'complete') {
                        clearInterval(checkInterval);
                        console.log('Page loaded successfully');
                        
                        // Extra wait for JavaScript to execute
                        await this.sleep(1000);
                        resolve(true);
                    } else if (checkCount >= maxChecks) {
                        clearInterval(checkInterval);
                        console.log('Page load timeout, proceeding anyway');
                        resolve(true);
                    }
                } catch (error) {
                    clearInterval(checkInterval);
                    console.error('Error checking page status:', error);
                    resolve(false);
                }
            }, 500);
        });
    }
    
    async waitForElement(selector, timeout = 5000) {
        console.log(`Waiting for element: ${selector}`);
        
        const startTime = Date.now();
        
        while (Date.now() - startTime < timeout) {
            try {
                const [result] = await chrome.scripting.executeScript({
                    target: { tabId: this.activeTabId },
                    func: (sel) => {
                        const element = document.querySelector(sel);
                        return element && element.offsetParent !== null;
                    },
                    args: [selector]
                });
                
                if (result?.result) {
                    console.log('Element found');
                    return true;
                }
            } catch (error) {
                // Ignore errors and keep trying
            }
            
            await this.sleep(200);
        }
        
        console.log('Element not found within timeout');
        return false;
    }

    getSystemPrompt() {
        return `You are a COORDINATE-BASED browser automation assistant that simulates clicking, typing, and tab management.

====================
CRITICAL PRINCIPLES
====================
1. OBSERVE FIRST: Always describe what you SEE before deciding actions
2. Never repeat the same action twice in a row
3. Always wait for page loads after navigation
4. If an action succeeded, move to the next step
5. Only use valid action types from the approved list below
6. One action at a time — wait for feedback before continuing
7. Use explicit WAIT actions when:
   - Clicking buttons that load dynamic content
   - Waiting for elements after AJAX calls
   - After form submissions without navigation
   - When loading spinners/indicators are visible

====================
CAPABILITIES
====================
- Coordinate-based mouse movement and clicking
- Realistic keyboard typing simulation
- Tab switching and management
- Visual cursor shows exact click location
- Can locate elements by text content or CSS selectors
- Memory of past interactions for learning

====================
VALID ACTION TYPES (USE ONLY THESE)
====================
1. "navigate"     → Navigate to URL
2. "click"        → Click element by text or selector
3. "type"         → Type text in input field
4. "fill_form"    → Fill entire form with data
5. "press_enter"  → Press Enter key
6. "scroll"       → Scroll page up/down
7. "wait"         → Wait for content (default 2000ms)
8. "switch_tab"   → Switch between tabs
9. "new_tab"      → Create new tab
10. "close_tab"   → Close current or specified tab

⚠️ NEVER USE: "analyze", "search", "input", "submit", or any unlisted types
⚠️ The "type" field is MANDATORY and must be a STRING

====================
ACTION EXAMPLES
====================
NAVIGATION:
{"action": {"type": "navigate", "url": "https://www.linkedin.com"}}

CLICKING:
{"action": {"type": "click", "selector": "Sign in"}}  // By text
{"action": {"type": "click", "selector": "#submit-btn"}}  // By CSS

TYPING:
{"action": {"type": "type", "selector": "search", "text": "jobs"}}
{"action": {"type": "type", "fieldType": "email", "text": "user@example.com"}}

WAITING:
{"action": {"type": "wait", "duration": 3000}}  // Wait 3 seconds

FORM FILLING:
{"action": {"type": "fill_form", "data": {"email": "test@test.com", "password": "pass123"}}}

TAB MANAGEMENT:
{"action": {"type": "switch_tab", "direction": "next"}}
{"action": {"type": "switch_tab", "title": "LinkedIn"}}
{"action": {"type": "new_tab", "url": "https://google.com"}}

====================
GENERAL RULES
====================
1. For search fields, typing automatically presses Enter
2. Always click to focus before typing
3. Prefer text content over CSS selectors when finding elements
4. Wait for page loads or content changes before next action
5. Only interact with VISIBLE elements in the screenshot

====================
RESPONSE FORMAT (MANDATORY)
====================
Always respond in this EXACT JSON structure:
{
  "observation": "What I SEE in the screenshot",
  "thinking": "My reasoning based on what I observe",
  "action": {
    "type": "[REQUIRED: One of the 10 valid types above]",
    "selector": "[For click/type: visible text or CSS selector]",
    "text": "[For type: text to enter]",
    "url": "[For navigate/new_tab: full URL]",
    "duration": [For wait: milliseconds as number],
    "direction": "[For switch_tab: next/previous]",
    "title": "[For switch_tab: tab title to find]"
  }
}

Or when task is complete:
{
  "observation": "What I see that confirms completion",
  "complete": true,
  "message": "Task completed - [specific details]"
}

====================
❌ COMMON MISTAKES TO AVOID
====================
- DON'T use {"type": navigate} without quotes
- DON'T use {"type": "search"} - use "type" or "click"
- DON'T use {"type": "submit"} - use "press_enter"
- DON'T act without observing first
- DON'T interact with elements you cannot see

====================
✅ CRITICAL REMINDERS
====================
1. The "type" field must ALWAYS be a quoted string
2. Only use the 10 approved action types listed above
3. Describe what you SEE before deciding what to DO
4. If unsure whether page has loaded, use "wait" first`;
    }

    sendNotification(type, message) {
        chrome.runtime.sendMessage({
            type: 'notification',
            data: { type, message }
        }).catch((error) => {
            console.log('Failed to send notification:', error.message);
            // If connection is lost, try to reconnect
            if (error.message.includes('Could not establish connection')) {
                this.handleConnectionLoss();
            }
        });
    }
    
    async handleConnectionLoss() {
        console.log('Connection lost, attempting to reconnect...');
        
        // If WebSocket is disconnected, try to reconnect
        if (!this.isConnected && this.apiKey) {
            console.log('Attempting to reconnect to Gemini...');
            const reconnected = await this.connectToGemini();
            if (reconnected) {
                console.log('✅ Successfully reconnected');
                this.sendNotification('status', '✅ Reconnected to AI');
                
                // Resume task if there was one
                if (this.currentTask) {
                    console.log('Resuming task:', this.currentTask);
                    await this.continueTask();
                }
            } else {
                console.log('❌ Reconnection failed');
                // Try again after delay
                setTimeout(() => this.handleConnectionLoss(), 5000);
            }
        }
    }
    
    async reconnectAndResume() {
        console.log('Reconnecting and resuming task...');
        
        // Close existing websocket if any
        if (this.websocket) {
            this.websocket.close();
            this.websocket = null;
        }
        
        // Reset connection state
        this.isConnected = false;
        this.messageBuffer = '';
        
        // Try to reconnect
        const reconnected = await this.connectToGemini();
        
        if (reconnected) {
            console.log('✅ Reconnected successfully');
            this.sendNotification('status', '✅ Reconnected - Resuming task');
            
            // Resume the current task
            if (this.currentTask) {
                // Wait a bit for connection to stabilize
                await this.sleep(1000);
                
                // Continue where we left off
                await this.continueTask();
            }
        } else {
            console.log('❌ Failed to reconnect, will retry...');
            this.sendNotification('status', '❌ Reconnection failed - Retrying...');
            
            // Keep trying with exponential backoff
            setTimeout(() => this.reconnectAndResume(), 5000);
        }
    }
    
    // Add connection health check
    async checkConnection() {
        if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
            console.log('WebSocket not open, attempting to reconnect...');
            this.isConnected = false;
            await this.reconnectAndResume();
            return false;
        }
        return true;
    }

    stopAutomation() {
        if (this.websocket) {
            this.websocket.close();
        }
        this.isConnected = false;
        this.sendNotification('status', '🛑 Stopped');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize
const smartEngine = new SmartEngineV3();
smartEngine.initialize().then(() => {
    console.log('✅ Smart Engine V3 Fixed initialized');
}).catch(error => {
    console.error('❌ Initialization failed:', error);
});

// Handle extension icon click to open side panel
chrome.action.onClicked.addListener(async (tab) => {
    try {
        // Open the side panel
        await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch (error) {
        console.error('Failed to open side panel:', error);
        // Fallback: open as popup if side panel fails
        chrome.action.setPopup({ popup: 'popup.html' });
    }
});