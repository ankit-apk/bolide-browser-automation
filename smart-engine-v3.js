// Smart Browser Automation Engine V3 - Full Intelligence Suite
// Complete autonomous agent with memory, reasoning, planning, and learning

// Import all modules (in browser extension context, these are loaded as separate scripts)
// Order matters for dependencies
const modules = [
    'memory-manager.js',
    'reasoning-engine.js', 
    'task-planner.js',
    'knowledge-base.js'
];

class SmartEngineV3 {
    constructor() {
        // Core components
        this.apiKey = null;
        this.websocket = null;
        this.isConnected = false;
        this.activeTabId = null;
        
        // Intelligence modules
        this.memoryManager = null;
        this.reasoningEngine = null;
        this.taskPlanner = null;
        this.knowledgeBase = null;
        
        // Execution state
        this.currentTask = null;
        this.currentPlan = null;
        this.executionContext = {};
        this.sessionId = crypto.randomUUID();
        
        // Performance tracking
        this.metrics = {
            tasksCompleted: 0,
            tasksFailed: 0,
            averageSteps: 0,
            learningEvents: 0
        };
        
        // Configuration
        this.config = {
            maxRetries: 3,
            learningEnabled: true,
            memoryConsolidationInterval: 300000, // 5 minutes
            confidenceThreshold: 0.7
        };
    }

    async initialize() {
        console.log('🚀 Initializing Smart Engine V3 with Full Intelligence');
        
        try {
            // Initialize intelligence modules
            await this.initializeIntelligence();
            
            // Setup side panel
            await this.setupSidePanel();
            
            // Setup message handling
            this.setupMessageHandling();
            
            // Load API key
            await this.loadApiKey();
            
            // Start memory consolidation
            this.startMemoryConsolidation();
            
            // Load previous session context if exists
            await this.loadSessionContext();
            
            console.log('✅ Smart Engine V3 fully initialized');
        } catch (error) {
            console.error('Initialization error:', error);
        }
    }

    async initializeIntelligence() {
        console.log('Initializing intelligence modules...');
        
        // Initialize memory manager
        this.memoryManager = new MemoryManager();
        await this.memoryManager.initializeDB();
        
        // Initialize reasoning engine
        this.reasoningEngine = new ReasoningEngine();
        
        // Initialize task planner
        this.taskPlanner = new TaskPlanner();
        
        // Initialize knowledge base
        this.knowledgeBase = new KnowledgeBase();
        await this.knowledgeBase.initialize();
        
        console.log('✅ All intelligence modules initialized');
    }

    async setupSidePanel() {
        try {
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
    }

    setupMessageHandling() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true;
        });
    }

    async handleMessage(request, sender, sendResponse) {
        console.log('📨 Message received:', request.action);
        
        try {
            switch (request.action) {
                case 'SET_API_KEY':
                    await this.setApiKey(request.data.apiKey);
                    sendResponse({ success: true });
                    break;

                case 'START_AUTOMATION':
                    const result = await this.startAutomation(request.data.tabId, request.data.task);
                    sendResponse({ success: result });
                    break;

                case 'EXECUTE_TASK':
                    await this.executeIntelligentTask(request.data.task);
                    sendResponse({ success: true });
                    break;

                case 'GET_MEMORY_STATS':
                    const stats = await this.memoryManager.getMemoryStats();
                    sendResponse({ success: true, stats });
                    break;

                case 'GET_PLAN_STATUS':
                    const status = this.taskPlanner.getPlanStatus();
                    sendResponse({ success: true, status });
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

    async loadApiKey() {
        const result = await chrome.storage.local.get(['geminiApiKey']);
        if (result.geminiApiKey) {
            this.apiKey = result.geminiApiKey;
            console.log('API key loaded');
        }
    }

    async setApiKey(apiKey) {
        this.apiKey = apiKey;
        await chrome.storage.local.set({ geminiApiKey: apiKey });
        this.sendNotification('message', '✅ API key saved');
    }

    async loadSessionContext() {
        try {
            const context = await this.memoryManager.getWorkingContext();
            if (context && Object.keys(context).length > 0) {
                this.executionContext = context;
                console.log('Previous session context loaded');
            }
        } catch (error) {
            console.error('Failed to load session context:', error);
        }
    }

    startMemoryConsolidation() {
        setInterval(async () => {
            if (this.config.learningEnabled) {
                console.log('Consolidating memories...');
                await this.memoryManager.consolidateMemories();
                this.metrics.learningEvents++;
            }
        }, this.config.memoryConsolidationInterval);
    }

    async startAutomation(tabId, task) {
        console.log('Starting intelligent automation for tab:', tabId);
        this.activeTabId = tabId;
        
        // Check API key
        if (!this.apiKey) {
            this.sendNotification('error', '❌ Please enter your API key first');
            return false;
        }
        
        // Connect to AI
        const connected = await this.connectToGemini();
        if (!connected) {
            this.sendNotification('error', '❌ Connection failed');
            return false;
        }
        
        // Execute task with full intelligence
        if (task && task !== 'Ready to help. What would you like me to do?') {
            await this.executeIntelligentTask(task);
        }
        
        return true;
    }

    async executeIntelligentTask(taskDescription) {
        console.log('🧠 Executing intelligent task:', taskDescription);
        this.currentTask = taskDescription;
        
        try {
            // Step 1: Understand context
            const context = await this.gatherContext();
            
            // Step 2: Query knowledge base
            const knowledge = await this.knowledgeBase.queryKnowledge(taskDescription, context);
            
            // Step 3: Recall relevant memories
            const memories = await this.memoryManager.recallSimilarEpisodes(context, 5);
            
            // Step 4: Reason about the task
            const reasoning = await this.reasoningEngine.reason(
                taskDescription, 
                { ...context, knowledge, memories },
                this.memoryManager
            );
            
            // Step 5: Create execution plan
            const plan = await this.taskPlanner.planTask(
                taskDescription,
                context,
                this.memoryManager,
                this.reasoningEngine
            );
            
            this.currentPlan = plan;
            
            // Step 6: Execute plan with monitoring
            await this.executePlan(plan, context);
            
        } catch (error) {
            console.error('Task execution error:', error);
            this.sendNotification('error', `❌ Error: ${error.message}`);
            
            // Store failure for learning
            await this.recordFailure(taskDescription, context, error);
        }
    }

    async gatherContext() {
        const tab = await chrome.tabs.get(this.activeTabId);
        const screenshot = await this.captureScreenshot();
        const pageInfo = await this.getPageInfo();
        
        // Get page structure
        let pageStructure = {};
        try {
            await this.ensureContentScript();
            const response = await chrome.tabs.sendMessage(this.activeTabId, {
                action: 'GET_PAGE_STRUCTURE'
            });
            pageStructure = response.data || {};
        } catch (error) {
            console.warn('Could not get page structure:', error);
        }
        
        return {
            url: tab.url,
            title: tab.title,
            screenshot,
            pageInfo,
            pageStructure,
            timestamp: Date.now(),
            sessionId: this.sessionId,
            previousContext: this.executionContext
        };
    }

    async executePlan(plan, initialContext) {
        console.log('📋 Executing plan with', plan.tasks.length, 'tasks');
        let context = initialContext;
        
        while (true) {
            // Get next task from planner
            const nextTask = await this.taskPlanner.executeNext();
            
            if (!nextTask) {
                const status = this.taskPlanner.getPlanStatus();
                if (status && status.progress === 1) {
                    this.sendNotification('success', '✅ Task completed successfully!');
                    await this.recordSuccess(plan, context);
                    break;
                } else {
                    this.sendNotification('error', '❌ No more executable tasks');
                    break;
                }
            }
            
            if (nextTask.complete) {
                this.sendNotification('success', '✅ All tasks completed!');
                await this.recordSuccess(plan, context);
                break;
            }
            
            if (nextTask.stuck) {
                console.log('Plan is stuck:', nextTask.reason);
                // Try to recover
                const recovered = await this.attemptPlanRecovery(plan, context);
                if (!recovered) {
                    this.sendNotification('error', '❌ Plan execution stuck');
                    break;
                }
                continue;
            }
            
            // Execute the task
            const result = await this.executeTaskWithIntelligence(nextTask, context);
            
            if (result.success) {
                await this.taskPlanner.markTaskComplete(nextTask.id, result);
                context = result.newContext || context;
                
                // Store successful episode
                await this.memoryManager.storeEpisode({
                    taskId: nextTask.id,
                    url: context.url,
                    action: nextTask.action,
                    selector: nextTask.selector,
                    result: result,
                    success: true,
                    screenshot: context.screenshot,
                    pageState: context.pageStructure,
                    context: context
                });
            } else {
                await this.taskPlanner.markTaskFailed(nextTask.id, result.error);
                
                // Store failed episode for learning
                await this.memoryManager.storeEpisode({
                    taskId: nextTask.id,
                    url: context.url,
                    action: nextTask.action,
                    selector: nextTask.selector,
                    result: result,
                    success: false,
                    error: result.error,
                    screenshot: context.screenshot,
                    pageState: context.pageStructure,
                    context: context
                });
            }
            
            // Update working memory
            await this.memoryManager.setWorkingMemory('lastTask', nextTask);
            await this.memoryManager.setWorkingMemory('lastResult', result);
            
            // Brief pause between actions
            await this.sleep(1000);
        }
    }

    async executeTaskWithIntelligence(task, context) {
        console.log('Executing task with intelligence:', task.description || task.action);
        
        try {
            // Check if we have a learned procedure for this
            const procedures = await this.memoryManager.findApplicableProcedures({
                task: task.description,
                action: task.action,
                url: context.url
            });
            
            if (procedures.length > 0 && procedures[0].successRate > this.config.confidenceThreshold) {
                console.log('Using learned procedure with success rate:', procedures[0].successRate);
                return await this.executeProcedure(procedures[0], context);
            }
            
            // Use AI to execute the action
            return await this.executeActionWithAI(task, context);
            
        } catch (error) {
            console.error('Task execution error:', error);
            return { success: false, error: error.message };
        }
    }

    async executeProcedure(procedure, context) {
        console.log('Executing learned procedure:', procedure.name);
        
        for (const step of procedure.steps) {
            const result = await this.executeAction(step);
            if (!result.success) {
                return result;
            }
            await this.sleep(500);
        }
        
        // Update procedure success rate
        await this.memoryManager.updateProcedureSuccess(procedure.id, true);
        
        return { success: true, procedure: procedure.name };
    }

    async executeActionWithAI(task, context) {
        // Get screenshot for visual understanding
        const screenshot = await this.captureScreenshot();
        if (!screenshot) {
            return { success: false, error: 'Cannot capture screenshot' };
        }
        
        // Get page info
        const pageInfo = await this.getPageInfo();
        
        // Prepare enhanced prompt with intelligence
        const enhancedPrompt = await this.createEnhancedPrompt(task, context, pageInfo);
        
        // Send to AI with reasoning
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
                            text: enhancedPrompt
                        }
                    ]
                }],
                turnComplete: true
            }
        };
        
        // Store the task in working memory
        await this.memoryManager.setWorkingMemory('currentAction', task);
        
        this.websocket.send(JSON.stringify(message));
        
        // Wait for response
        return await this.waitForAIResponse();
    }

    async createEnhancedPrompt(task, context, pageInfo) {
        // Get relevant knowledge
        const knowledge = await this.knowledgeBase.queryKnowledge(
            task.description || JSON.stringify(task.action),
            context
        );
        
        // Get common sense advice
        const commonSense = knowledge.commonSense.map(cs => cs.advice).join('\n');
        
        // Get relevant patterns
        const patterns = knowledge.patterns.map(p => 
            `Pattern: ${p.name} (confidence: ${p.confidence})`
        ).join('\n');
        
        return `Task: ${task.description || 'Execute action'}
Action: ${JSON.stringify(task.action)}

Current page: ${pageInfo.url}
Page title: ${pageInfo.title}

Relevant Knowledge:
${patterns}

Common Sense Rules:
${commonSense}

Previous context: ${JSON.stringify(context.previousContext || {})}

Instructions:
1. Look at the screenshot carefully
2. Apply the knowledge and common sense rules
3. Execute the specified action
4. Return the result in the standard format

Respond with:
{
  "thinking": "Your reasoning process",
  "action": ${JSON.stringify(task.action)},
  "executed": true/false,
  "result": "What happened"
}`;
    }

    async waitForAIResponse() {
        return new Promise((resolve) => {
            const timeout = setTimeout(() => {
                resolve({ success: false, error: 'AI response timeout' });
            }, 30000);
            
            const originalHandler = this.websocket.onmessage;
            
            this.websocket.onmessage = async (event) => {
                try {
                    let data;
                    if (event.data instanceof Blob) {
                        const text = await event.data.text();
                        data = JSON.parse(text);
                    } else {
                        data = JSON.parse(event.data);
                    }
                    
                    if (data.serverContent?.turnComplete) {
                        clearTimeout(timeout);
                        this.websocket.onmessage = originalHandler;
                        
                        // Process the response
                        const result = await this.processAIResponse(data);
                        resolve(result);
                    }
                } catch (error) {
                    console.error('Error processing AI response:', error);
                }
            };
        });
    }

    async processAIResponse(data) {
        try {
            let responseText = '';
            
            if (data.serverContent?.modelTurn?.parts) {
                for (const part of data.serverContent.modelTurn.parts) {
                    if (part.text) {
                        responseText += part.text;
                    }
                }
            }
            
            // Extract JSON from response
            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const response = JSON.parse(jsonMatch[0]);
                
                if (response.executed) {
                    // Execute the action
                    const actionResult = await this.executeAction(response.action);
                    
                    return {
                        success: actionResult.success,
                        thinking: response.thinking,
                        result: response.result,
                        actionResult
                    };
                }
            }
            
            return { success: false, error: 'Invalid AI response format' };
            
        } catch (error) {
            console.error('Error processing AI response:', error);
            return { success: false, error: error.message };
        }
    }

    async executeAction(action) {
        console.log('Executing action:', action);
        
        try {
            // Handle special actions
            if (action.type === 'switch_tab' || action.type === 'new_tab' || action.type === 'close_tab') {
                return await this.handleTabAction(action);
            }
            
            // Ensure content script
            await this.ensureContentScript();
            
            // Send to content script
            const response = await chrome.tabs.sendMessage(this.activeTabId, {
                action: 'EXECUTE_ACTION',
                data: action
            });
            
            if (response.success) {
                this.sendNotification('action', `✅ ${action.type}: ${action.selector || action.url || ''}`);
                await this.sleep(1500);
                return { success: true, response };
            } else {
                this.sendNotification('error', `❌ Failed: ${response.error}`);
                return { success: false, error: response.error };
            }
            
        } catch (error) {
            console.error('Action execution error:', error);
            return { success: false, error: error.message };
        }
    }

    async handleTabAction(action) {
        // Implementation similar to V2 but with error handling
        try {
            switch (action.type) {
                case 'switch_tab':
                    return await this.switchTab(action);
                case 'new_tab':
                    return await this.createNewTab(action);
                case 'close_tab':
                    return await this.closeTab(action);
                default:
                    return { success: false, error: 'Unknown tab action' };
            }
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    async attemptPlanRecovery(plan, context) {
        console.log('Attempting plan recovery...');
        
        // Try to find alternative approach using reasoning
        const alternativeReasoning = await this.reasoningEngine.reason(
            this.currentTask + ' (recovery needed)',
            { ...context, failedPlan: plan },
            this.memoryManager
        );
        
        if (alternativeReasoning.success && alternativeReasoning.confidence > 0.5) {
            // Create new plan based on alternative reasoning
            const recoveryPlan = await this.taskPlanner.planTask(
                this.currentTask,
                context,
                this.memoryManager,
                this.reasoningEngine
            );
            
            this.currentPlan = recoveryPlan;
            return true;
        }
        
        return false;
    }

    async recordSuccess(plan, context) {
        // Store successful procedure
        await this.memoryManager.storeProcedure({
            name: `Success: ${this.currentTask}`,
            pattern: this.currentTask,
            steps: plan.tasks.map(t => t.action),
            url: context.url,
            successRate: 1.0
        });
        
        // Learn from success
        await this.knowledgeBase.learn({
            success: true,
            task: this.currentTask,
            url: context.url,
            action: plan,
            result: 'completed',
            context
        });
        
        // Update metrics
        this.metrics.tasksCompleted++;
        this.metrics.averageSteps = 
            (this.metrics.averageSteps * (this.metrics.tasksCompleted - 1) + plan.tasks.length) / 
            this.metrics.tasksCompleted;
    }

    async recordFailure(task, context, error) {
        // Store failure for learning
        await this.memoryManager.storeEpisode({
            taskId: crypto.randomUUID(),
            url: context.url,
            action: { type: 'failed_task', description: task },
            result: { error: error.message },
            success: false,
            context
        });
        
        // Update metrics
        this.metrics.tasksFailed++;
    }

    async connectToGemini() {
        // Similar to V2 but with enhanced system prompt
        if (!this.apiKey) return false;
        
        return new Promise((resolve) => {
            try {
                const wsUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${this.apiKey}`;
                this.websocket = new WebSocket(wsUrl);
                
                const timeout = setTimeout(() => {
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
                            clearTimeout(timeout);
                            this.isConnected = true;
                            this.sendNotification('status', '✅ AI Connected (V3 Intelligence)');
                            resolve(true);
                        }
                    } catch (error) {
                        console.error('Message handling error:', error);
                    }
                };
                
                this.websocket.onerror = () => {
                    clearTimeout(timeout);
                    this.isConnected = false;
                    resolve(false);
                };
                
            } catch (error) {
                console.error('Connection error:', error);
                resolve(false);
            }
        });
    }

    getEnhancedSystemPrompt() {
        return `You are an advanced browser automation assistant with full intelligence capabilities.

CAPABILITIES:
- Memory: You can recall past experiences and learn from them
- Reasoning: You use chain-of-thought, tree-of-thoughts, and ReAct frameworks
- Planning: You can decompose complex tasks and handle failures
- Knowledge: You have access to web patterns and common sense rules
- Learning: You improve from each interaction

Your responses should include:
1. "thinking": Your detailed reasoning process
2. "action": The specific action to take
3. "confidence": Your confidence level (0-1)
4. "alternatives": Other approaches you considered

Always think step by step and explain your reasoning.`;
    }

    async ensureContentScript() {
        try {
            const response = await chrome.tabs.sendMessage(this.activeTabId, { action: 'PING' });
            if (response?.controller === 'coordinate') {
                return true;
            }
        } catch (error) {
            // Inject scripts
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
            if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('devtools://')) {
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

    async switchTab(action) {
        // Similar to V2 implementation
        const tabs = await chrome.tabs.query({ currentWindow: true });
        let targetTab = null;
        
        if (action.index !== undefined) {
            targetTab = tabs[action.index];
        } else if (action.title) {
            targetTab = tabs.find(tab => 
                tab.title.toLowerCase().includes(action.title.toLowerCase())
            );
        }
        
        if (targetTab) {
            await chrome.tabs.update(targetTab.id, { active: true });
            this.activeTabId = targetTab.id;
            await this.sleep(500);
            return { success: true };
        }
        
        return { success: false, error: 'Tab not found' };
    }

    async createNewTab(action) {
        const tab = await chrome.tabs.create({
            url: action.url || 'about:blank',
            active: true
        });
        
        this.activeTabId = tab.id;
        await this.sleep(2000);
        return { success: true };
    }

    async closeTab(action) {
        const tabs = await chrome.tabs.query({ currentWindow: true });
        
        if (tabs.length <= 1) {
            return { success: false, error: 'Cannot close last tab' };
        }
        
        await chrome.tabs.remove(action.tabId || this.activeTabId);
        
        const remaining = await chrome.tabs.query({ currentWindow: true, active: true });
        if (remaining.length > 0) {
            this.activeTabId = remaining[0].id;
        }
        
        return { success: true };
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
        this.currentTask = null;
        this.currentPlan = null;
        this.sendNotification('status', '🛑 Stopped');
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Public API for querying intelligence
    async getIntelligenceStatus() {
        const memoryStats = await this.memoryManager.getMemoryStats();
        const planStatus = this.taskPlanner.getPlanStatus();
        
        return {
            memory: memoryStats,
            plan: planStatus,
            metrics: this.metrics,
            sessionId: this.sessionId,
            isConnected: this.isConnected,
            learningEnabled: this.config.learningEnabled
        };
    }
}

// Initialize V3 Engine
const smartEngine = new SmartEngineV3();
smartEngine.initialize().then(() => {
    console.log('✅ Smart Engine V3 with Full Intelligence initialized');
}).catch(error => {
    console.error('❌ V3 Initialization failed:', error);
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