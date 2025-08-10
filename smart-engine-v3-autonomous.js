// Smart Browser Automation Engine V3 Autonomous - Full self-correction and recovery
// Complete autonomy with advanced error handling and self-healing

// ============================================
// MEMORY MANAGER
// ============================================
class MemoryManager {
    constructor() {
        this.episodicMemory = [];
        this.workingMemory = new Map();
        this.failurePatterns = new Map();
        this.successPatterns = new Map();
        this.maxMemorySize = 100;
    }

    async initializeDB() {
        const stored = await chrome.storage.local.get(['episodicMemory', 'patterns']);
        if (stored.episodicMemory) {
            this.episodicMemory = stored.episodicMemory;
        }
        if (stored.patterns) {
            this.successPatterns = new Map(stored.patterns.success || []);
            this.failurePatterns = new Map(stored.patterns.failure || []);
        }
        console.log('Memory manager initialized with learning capabilities');
    }

    async storeEpisode(episode) {
        this.episodicMemory.push({
            timestamp: Date.now(),
            ...episode
        });
        
        // Learn from the episode
        if (episode.success) {
            const pattern = `${episode.action.type}_${episode.url}`;
            this.successPatterns.set(pattern, episode.action);
        } else {
            const pattern = `${episode.action.type}_${episode.error}`;
            this.failurePatterns.set(pattern, episode.alternative || 'retry');
        }
        
        if (this.episodicMemory.length > this.maxMemorySize) {
            this.episodicMemory = this.episodicMemory.slice(-this.maxMemorySize);
        }
        
        await chrome.storage.local.set({ 
            episodicMemory: this.episodicMemory,
            patterns: {
                success: Array.from(this.successPatterns.entries()),
                failure: Array.from(this.failurePatterns.entries())
            }
        });
    }

    getAlternativeAction(failedAction, error) {
        const pattern = `${failedAction.type}_${error}`;
        return this.failurePatterns.get(pattern) || null;
    }

    getSuccessfulPattern(action, url) {
        const pattern = `${action.type}_${url}`;
        return this.successPatterns.get(pattern) || null;
    }
}

// ============================================
// ACTION VALIDATOR & CORRECTOR
// ============================================
class ActionValidator {
    constructor() {
        this.validActionTypes = [
            'click', 'type', 'navigate', 'scroll', 'wait', 
            'press_enter', 'hover', 'fill_form', 'analyze_form',
            'switch_tab', 'new_tab', 'close_tab', 'complete',
            'select', 'clear', 'back', 'forward', 'refresh',
            'screenshot', 'extract'
        ];
        
        this.actionCorrections = {
            'press enter': 'press_enter',
            'enter': 'press_enter',
            'submit': 'press_enter',
            'analyze': 'analyze_form',
            'analyse': 'analyze_form',
            'fill': 'fill_form',
            'input': 'type',
            'write': 'type',
            'go to': 'navigate',
            'open': 'navigate',
            'visit': 'navigate'
        };
    }

    validateAndCorrect(action) {
        if (!action || typeof action !== 'object') {
            return { success: false, error: 'Invalid action format' };
        }

        // Auto-correct common action type mistakes
        let actionType = action.type?.toLowerCase().trim();
        
        // Check if it's a known correction
        if (this.actionCorrections[actionType]) {
            actionType = this.actionCorrections[actionType];
            action.type = actionType;
        }

        // Validate action type
        if (!this.validActionTypes.includes(actionType)) {
            // Try to infer the correct action
            const inferredAction = this.inferActionType(action);
            if (inferredAction) {
                action.type = inferredAction;
                return { success: true, corrected: true, action };
            }
            return { success: false, error: `Unknown action type: ${actionType}` };
        }

        // Validate required parameters
        const validation = this.validateParameters(action);
        if (!validation.success) {
            // Try to fix missing parameters
            const fixed = this.fixParameters(action);
            if (fixed.success) {
                return { success: true, corrected: true, action: fixed.action };
            }
            return validation;
        }

        return { success: true, action };
    }

    inferActionType(action) {
        // Infer from other properties
        if (action.selector && action.text) return 'type';
        if (action.selector && !action.text) return 'click';
        if (action.url) return 'navigate';
        if (action.direction) return 'scroll';
        if (action.duration) return 'wait';
        if (action.data) return 'fill_form';
        
        // Infer from description
        const desc = (action.description || '').toLowerCase();
        if (desc.includes('click')) return 'click';
        if (desc.includes('type') || desc.includes('enter text')) return 'type';
        if (desc.includes('navigate') || desc.includes('go to')) return 'navigate';
        if (desc.includes('scroll')) return 'scroll';
        if (desc.includes('wait')) return 'wait';
        
        return null;
    }

    validateParameters(action) {
        switch (action.type) {
            case 'click':
                if (!action.selector && !action.coordinates) {
                    return { success: false, error: 'Click action needs selector or coordinates' };
                }
                break;
            case 'type':
                if (!action.text) {
                    return { success: false, error: 'Type action needs text' };
                }
                break;
            case 'navigate':
                if (!action.url) {
                    return { success: false, error: 'Navigate action needs URL' };
                }
                break;
        }
        return { success: true };
    }

    fixParameters(action) {
        switch (action.type) {
            case 'click':
                // If no selector, try to extract from description
                if (!action.selector && action.description) {
                    const match = action.description.match(/["']([^"']+)["']/);
                    if (match) {
                        action.selector = match[1];
                        return { success: true, action };
                    }
                }
                break;
            case 'type':
                // If text is in wrong property
                if (!action.text && action.value) {
                    action.text = action.value;
                    return { success: true, action };
                }
                break;
            case 'navigate':
                // Fix URL format
                if (action.url && !action.url.startsWith('http')) {
                    action.url = 'https://' + action.url;
                    return { success: true, action };
                }
                break;
        }
        return { success: false };
    }
}

// ============================================
// MAIN SMART ENGINE V3 AUTONOMOUS
// ============================================
class SmartEngineV3Autonomous {
    constructor() {
        // Core components
        this.apiKey = null;
        this.websocket = null;
        this.isConnected = false;
        this.activeTabId = null;
        this.currentTask = null;
        this.actionHistory = [];
        this.messageBuffer = '';
        this.retryCount = 0;
        this.maxRetries = 5; // More retries with different strategies
        
        // Autonomous components
        this.memoryManager = new MemoryManager();
        this.actionValidator = new ActionValidator();
        this.failureStrategies = [
            'retry_same',
            'retry_with_wait',
            'alternative_selector',
            'coordinate_based',
            'javascript_fallback',
            'user_assistance'
        ];
        this.currentStrategyIndex = 0;
    }

    async initialize() {
        console.log('🚀 Initializing Smart Engine V3 Autonomous');
        
        try {
            await this.memoryManager.initializeDB();
            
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

        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true;
        });

        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            this.apiKey = result.geminiApiKey;
            console.log('API key loaded');
        }
        
        console.log('✅ Smart Engine V3 Autonomous initialized');
    }

    async handleMessage(request, sender, sendResponse) {
        console.log('📨 Message received:', request.action);
        
        try {
            switch (request.action) {
                case 'SET_API_KEY':
                    this.apiKey = request.data.apiKey;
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
        console.log('Starting autonomous automation for tab:', tabId);
        this.activeTabId = tabId;
        this.actionHistory = [];
        this.retryCount = 0;
        this.currentStrategyIndex = 0;
        
        if (!this.apiKey) {
            this.sendNotification('error', '❌ Please enter your API key first');
            return false;
        }
        
        this.sendNotification('status', 'Connecting to AI...');
        const connected = await this.connectToGemini();
        
        if (!connected) {
            this.sendNotification('error', '❌ Connection failed');
            return false;
        }

        this.sendNotification('status', '✅ Connected to AI');
        this.sendNotification('message', '✅ Autonomous mode activated!');
        
        if (task && task !== 'Ready to help. What would you like me to do?') {
            await this.executeTask(task);
        }

        return true;
    }

    async connectToGemini() {
        if (!this.apiKey) return false;

        return new Promise((resolve) => {
            try {
                const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;
                this.websocket = new WebSocket(wsUrl);
                
                const connectionTimeout = setTimeout(() => {
                    if (!this.isConnected) {
                        this.websocket.close();
                        resolve(false);
                    }
                }, 15000);

                this.websocket.onopen = () => {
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
                                    text: this.getEnhancedSystemPrompt()
                                }]
                            }
                        }
                    };

                    this.websocket.send(JSON.stringify(setup));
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

                        if (data.setupComplete) {
                            clearTimeout(connectionTimeout);
                            this.isConnected = true;
                            this.sendNotification('status', '✅ AI Connected (V3 Autonomous)');
                            resolve(true);
                            return;
                        }
                        
                        if (data.error) {
                            console.error('Server error:', data.error);
                            this.sendNotification('error', `❌ Server error: ${data.error.message || data.error}`);
                        }

                        if (this.isConnected && data.serverContent) {
                            await this.handleGeminiResponse(data);
                        }
                    } catch (error) {
                        console.error('Message handling error:', error);
                    }
                };

                this.websocket.onerror = (error) => {
                    clearTimeout(connectionTimeout);
                    this.isConnected = false;
                    resolve(false);
                };

            } catch (error) {
                console.error('Connection error:', error);
                resolve(false);
            }
        });
    }

    async handleGeminiResponse(data) {
        if (data.serverContent?.modelTurn?.parts) {
            for (const part of data.serverContent.modelTurn.parts) {
                if (part.text) {
                    this.messageBuffer += part.text;
                }
            }
        }

        if (data.serverContent?.turnComplete) {
            if (this.messageBuffer) {
                await this.processResponse(this.messageBuffer);
                this.messageBuffer = '';
            }
        }
    }

    async processResponse(responseText) {
        console.log('Processing response:', responseText.substring(0, 200) + '...');
        
        try {
            let jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                console.log('No JSON found, asking AI to clarify');
                await this.askForClarification();
                return;
            }

            const response = JSON.parse(jsonMatch[0]);
            console.log('Parsed response:', response);

            if (response.thinking) {
                this.sendNotification('message', `🤔 ${response.thinking}`);
            }

            // AUTONOMOUS ACTION VALIDATION AND EXECUTION
            if (response.action) {
                // Validate and auto-correct the action
                const validation = this.actionValidator.validateAndCorrect(response.action);
                
                if (!validation.success) {
                    console.log('Action validation failed:', validation.error);
                    
                    // Try to fix it autonomously
                    const fixedAction = await this.autonomousActionFix(response.action, validation.error);
                    if (fixedAction) {
                        await this.executeAction(fixedAction);
                    } else {
                        // Ask AI for a different approach
                        await this.requestAlternativeAction(validation.error);
                    }
                } else {
                    if (validation.corrected) {
                        console.log('Action auto-corrected:', validation.action);
                    }
                    await this.executeAction(validation.action);
                }
            }

            if (response.complete) {
                this.sendNotification('success', `✅ ${response.message || 'Task completed autonomously!'}`);
                this.actionHistory = [];
                this.retryCount = 0;
                this.currentStrategyIndex = 0;
            }

        } catch (error) {
            console.error('Error processing response:', error);
            await this.handleProcessingError(error);
        }
    }

    async autonomousActionFix(action, error) {
        console.log('Attempting autonomous fix for:', error);
        
        // Try to fix common issues
        if (error.includes('Unknown action type')) {
            // Map unknown actions to known ones
            const actionMap = {
                'search': { type: 'type', selector: '[name="q"]' },
                'submit': { type: 'press_enter' },
                'go back': { type: 'back' },
                'refresh': { type: 'refresh' },
                'clear': { type: 'clear', selector: action.selector }
            };
            
            const mapped = actionMap[action.type?.toLowerCase()];
            if (mapped) {
                return { ...action, ...mapped };
            }
        }
        
        if (error.includes('needs selector')) {
            // Try to find selector from page context
            const selector = await this.findSelectorAutonomously(action);
            if (selector) {
                return { ...action, selector };
            }
        }
        
        if (error.includes('needs text')) {
            // Extract text from description or use default
            const text = action.description?.match(/["']([^"']+)["']/)?.[1] || 'test';
            return { ...action, text };
        }
        
        return null;
    }

    async findSelectorAutonomously(action) {
        // Try to find element based on action context
        const possibleSelectors = [];
        
        if (action.type === 'click') {
            possibleSelectors.push(
                'button',
                '[type="submit"]',
                '.btn',
                'a',
                '[role="button"]'
            );
        } else if (action.type === 'type') {
            possibleSelectors.push(
                'input[type="text"]',
                'input[type="search"]',
                'textarea',
                '[contenteditable="true"]',
                'input:not([type="hidden"])'
            );
        }
        
        // Test each selector
        for (const selector of possibleSelectors) {
            try {
                const element = document.querySelector(selector);
                if (element && element.offsetParent !== null) {
                    return selector;
                }
            } catch (e) {
                // Invalid selector, skip
            }
        }
        
        return null;
    }

    async executeAction(action) {
        console.log('Executing action:', action);
        
        try {
            // Special handling for navigation and tab actions
            if (action.type === 'navigate') {
                await chrome.tabs.update(this.activeTabId, { url: action.url });
                await this.sleep(3000);
                this.sendNotification('action', `✅ Navigated to ${action.url}`);
                await this.continueTask();
                return;
            }
            
            if (['switch_tab', 'new_tab', 'close_tab'].includes(action.type)) {
                await this.handleTabAction(action);
                return;
            }
            
            // Ensure content script
            await this.ensureContentScript();
            
            // Execute with fallback strategies
            const response = await this.executeWithFallback(action);

            if (response.success) {
                this.sendNotification('action', `✅ ${action.type}: ${action.selector || ''}`);
                this.actionHistory.push({ ...action, success: true });
                this.retryCount = 0;
                this.currentStrategyIndex = 0;
                
                // Store successful action
                await this.memoryManager.storeEpisode({
                    action,
                    url: await this.getPageInfo().then(info => info.url),
                    success: true
                });
                
                await this.sleep(1500);
                await this.continueTask();
            } else {
                await this.handleActionFailure(action, response.error);
            }
        } catch (error) {
            console.error('Action execution error:', error);
            await this.handleActionFailure(action, error.message);
        }
    }

    async executeWithFallback(action) {
        try {
            // First try normal execution
            const response = await chrome.tabs.sendMessage(this.activeTabId, {
                action: 'EXECUTE_ACTION',
                data: action
            });
            
            return response;
        } catch (error) {
            // Try alternative execution methods
            console.log('Primary execution failed, trying fallback');
            
            // Fallback 1: Try with coordinates
            if (action.type === 'click' && action.selector) {
                const coords = await this.getElementCoordinates(action.selector);
                if (coords) {
                    return await chrome.tabs.sendMessage(this.activeTabId, {
                        action: 'EXECUTE_ACTION',
                        data: { type: 'click', coordinates: coords }
                    });
                }
            }
            
            // Fallback 2: Try with JavaScript injection
            if (action.type === 'click') {
                await chrome.scripting.executeScript({
                    target: { tabId: this.activeTabId },
                    func: (selector) => {
                        const el = document.querySelector(selector);
                        if (el) {
                            el.click();
                            return true;
                        }
                        return false;
                    },
                    args: [action.selector]
                });
                return { success: true, fallback: 'javascript' };
            }
            
            throw error;
        }
    }

    async handleActionFailure(action, error) {
        console.log(`Action failed: ${error}, retry ${this.retryCount}/${this.maxRetries}`);
        this.actionHistory.push({ ...action, success: false, error });
        this.retryCount++;
        
        // Store failure for learning
        await this.memoryManager.storeEpisode({
            action,
            url: await this.getPageInfo().then(info => info.url),
            success: false,
            error
        });
        
        if (this.retryCount <= this.maxRetries) {
            // Try different recovery strategies
            const strategy = this.failureStrategies[this.currentStrategyIndex];
            this.currentStrategyIndex = (this.currentStrategyIndex + 1) % this.failureStrategies.length;
            
            console.log(`Trying recovery strategy: ${strategy}`);
            await this.applyRecoveryStrategy(strategy, action, error);
        } else {
            this.sendNotification('error', '❌ Task failed after maximum retries');
            await this.askForUserHelp(action, error);
        }
    }

    async applyRecoveryStrategy(strategy, action, error) {
        switch (strategy) {
            case 'retry_same':
                await this.sleep(1000);
                await this.executeAction(action);
                break;
                
            case 'retry_with_wait':
                await this.sleep(3000);
                await this.executeAction(action);
                break;
                
            case 'alternative_selector':
                await this.requestAlternativeSelector(action, error);
                break;
                
            case 'coordinate_based':
                if (action.selector) {
                    const coords = await this.getElementCoordinates(action.selector);
                    if (coords) {
                        await this.executeAction({ ...action, coordinates: coords, selector: null });
                    }
                }
                break;
                
            case 'javascript_fallback':
                await this.executeJavaScriptAction(action);
                break;
                
            case 'user_assistance':
                await this.askForUserHelp(action, error);
                break;
        }
    }

    async requestAlternativeAction(error) {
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
                            text: `The last action failed with error: ${error}
                            
Please provide a completely different approach to achieve the same goal.
Use only these valid action types: click, type, navigate, scroll, wait, press_enter

Respond with a valid action in this format:
{
  "thinking": "explanation",
  "action": {
    "type": "valid_action_type",
    "selector": "element_selector_or_text",
    "text": "text_if_typing"
  }
}`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        this.websocket.send(JSON.stringify(message));
    }

    async requestAlternativeSelector(action, error) {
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
                            text: `The selector "${action.selector}" failed with: ${error}
                            
Please provide an alternative way to identify this element.
Try using:
1. Different CSS selector
2. Text content of the element
3. Aria labels or roles
4. Parent/child relationships

Provide the action with a better selector.`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        this.websocket.send(JSON.stringify(message));
    }

    async continueTask() {
        console.log('Continuing task autonomously...');
        
        const screenshot = await this.captureScreenshot();
        if (!screenshot) return;
        
        const pageInfo = await this.getPageInfo();
        const lastAction = this.actionHistory[this.actionHistory.length - 1];
        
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
                            text: `Continue with the task autonomously.

Original task: ${this.currentTask}
Current page: ${pageInfo.url}
Last successful action: ${lastAction ? JSON.stringify(lastAction) : 'none'}

Determine the next action. If complete, respond with: {"complete": true, "message": "description"}

Use only valid action types: click, type, navigate, scroll, wait, press_enter, fill_form

Respond with proper JSON format.`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        this.websocket.send(JSON.stringify(message));
    }

    async askForClarification() {
        const message = {
            clientContent: {
                turns: [{
                    role: "user",
                    parts: [{
                        text: `Your response was not in the correct JSON format.
                        
Please respond with ONLY a JSON object like this:
{
  "thinking": "your thought process",
  "action": {
    "type": "click|type|navigate|scroll|wait|press_enter",
    "selector": "element selector",
    "text": "text to type (if typing)"
  }
}

No other text, just the JSON.`
                    }]
                }],
                turnComplete: true
            }
        };

        this.websocket.send(JSON.stringify(message));
    }

    async handleProcessingError(error) {
        console.error('Processing error:', error);
        this.sendNotification('error', '❌ Failed to process AI response');
        
        // Try to recover
        await this.sleep(2000);
        await this.continueTask();
    }

    async askForUserHelp(action, error) {
        this.sendNotification('error', `❌ I'm stuck. Error: ${error}`);
        this.sendNotification('message', '🤝 Please help me by manually performing the action, then I will continue');
        
        // Wait for user intervention
        await this.sleep(5000);
        
        // Continue after user help
        await this.continueTask();
    }

    async executeJavaScriptAction(action) {
        try {
            await chrome.scripting.executeScript({
                target: { tabId: this.activeTabId },
                func: (actionData) => {
                    if (actionData.type === 'click' && actionData.selector) {
                        const el = document.querySelector(actionData.selector);
                        if (el) el.click();
                    } else if (actionData.type === 'type' && actionData.selector) {
                        const el = document.querySelector(actionData.selector);
                        if (el) {
                            el.value = actionData.text || '';
                            el.dispatchEvent(new Event('input'));
                        }
                    }
                },
                args: [action]
            });
            
            await this.continueTask();
        } catch (error) {
            console.error('JavaScript execution failed:', error);
        }
    }

    async getElementCoordinates(selector) {
        try {
            const [result] = await chrome.scripting.executeScript({
                target: { tabId: this.activeTabId },
                func: (sel) => {
                    const el = document.querySelector(sel);
                    if (el) {
                        const rect = el.getBoundingClientRect();
                        return { x: rect.left + rect.width/2, y: rect.top + rect.height/2 };
                    }
                    return null;
                },
                args: [selector]
            });
            
            return result?.result;
        } catch (error) {
            return null;
        }
    }

    async handleTabAction(action) {
        // Implementation for tab actions
        console.log('Handling tab action:', action);
        // ... (tab action implementation)
    }

    async ensureContentScript() {
        try {
            const response = await chrome.tabs.sendMessage(this.activeTabId, { action: 'PING' });
            if (response?.controller) {
                return true;
            }
        } catch (error) {
            console.log('Injecting content scripts...');
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: this.activeTabId },
                    files: ['coordinate-controller.js']
                });
                await this.sleep(500);
                return true;
            } catch (err) {
                console.error('Failed to inject scripts:', err);
                return false;
            }
        }
    }

    async captureScreenshot() {
        try {
            const tab = await chrome.tabs.get(this.activeTabId);
            if (tab.url?.startsWith('chrome://')) return null;
            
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
            return { url: tab.url, title: tab.title };
        } catch (error) {
            return { url: 'unknown', title: 'unknown' };
        }
    }

    async executeTask(task) {
        console.log('Executing task autonomously:', task);
        this.currentTask = task;
        this.sendNotification('status', '🧠 Analyzing task...');
        
        this.memoryManager.setWorkingMemory('currentTask', task);
        
        const screenshot = await this.captureScreenshot();
        if (!screenshot) {
            this.sendNotification('error', '❌ Cannot capture screenshot');
            return;
        }

        const pageInfo = await this.getPageInfo();
        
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

You must use ONLY these valid action types:
- click: Click an element
- type: Type text
- navigate: Go to URL
- scroll: Scroll page
- wait: Wait/pause
- press_enter: Press Enter key
- fill_form: Fill form with data

Respond with valid JSON only.`
                        }
                    ]
                }],
                turnComplete: true
            }
        };

        this.websocket.send(JSON.stringify(message));
    }

    getEnhancedSystemPrompt() {
        return `You are an autonomous browser automation assistant.

CRITICAL: You must ALWAYS respond with valid JSON in this exact format:
{
  "thinking": "your reasoning",
  "action": {
    "type": "VALID_ACTION_TYPE",
    "selector": "element_selector",
    "text": "text_if_needed",
    "url": "url_if_navigating"
  }
}

VALID ACTION TYPES (use ONLY these):
- click
- type
- navigate
- scroll
- wait
- press_enter
- fill_form

NEVER use any other action types like "analyze", "clear", etc.

When errors occur, adapt and try different approaches autonomously.`;
    }

    sendNotification(type, message) {
        chrome.runtime.sendMessage({
            type: 'notification',
            data: { type, message }
        }).catch(() => {});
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
const smartEngine = new SmartEngineV3Autonomous();
smartEngine.initialize().then(() => {
    console.log('✅ Smart Engine V3 Autonomous initialized - Full self-healing enabled');
}).catch(error => {
    console.error('❌ Initialization failed:', error);
});

// Handle extension icon click
chrome.action.onClicked.addListener(async (tab) => {
    try {
        await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch (error) {
        console.error('Failed to open side panel:', error);
        chrome.action.setPopup({ popup: 'popup.html' });
    }
});