// Smart Browser Automation Engine V3 - Integrated Full Intelligence Suite
// All components in a single file for browser extension compatibility

// ============================================
// MEMORY MANAGER
// ============================================
class MemoryManager {
    constructor() {
        this.dbName = 'AIAgentMemory';
        this.dbVersion = 1;
        this.db = null;
        this.vectorCache = new Map();
    }

    async initializeDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                console.log('Memory database initialized');
                resolve();
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                if (!db.objectStoreNames.contains('episodic')) {
                    const episodicStore = db.createObjectStore('episodic', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    episodicStore.createIndex('timestamp', 'timestamp');
                    episodicStore.createIndex('url', 'url');
                    episodicStore.createIndex('taskId', 'taskId');
                }
                
                if (!db.objectStoreNames.contains('semantic')) {
                    const semanticStore = db.createObjectStore('semantic', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    semanticStore.createIndex('category', 'category');
                    semanticStore.createIndex('domain', 'domain');
                }
                
                if (!db.objectStoreNames.contains('procedural')) {
                    const proceduralStore = db.createObjectStore('procedural', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    proceduralStore.createIndex('pattern', 'pattern');
                    proceduralStore.createIndex('successRate', 'successRate');
                }
                
                if (!db.objectStoreNames.contains('working')) {
                    db.createObjectStore('working', { keyPath: 'key' });
                }
            };
        });
    }

    async storeEpisode(episode) {
        if (!this.db) return null;
        
        const transaction = this.db.transaction(['episodic'], 'readwrite');
        const store = transaction.objectStore('episodic');
        
        const episodeData = {
            timestamp: Date.now(),
            taskId: episode.taskId || crypto.randomUUID(),
            url: episode.url,
            action: episode.action,
            result: episode.result,
            success: episode.success,
            context: episode.context,
            embedding: await this.generateEmbedding(JSON.stringify(episode))
        };
        
        store.add(episodeData);
        await this.pruneEpisodes();
        
        return episodeData.taskId;
    }

    async recallSimilarEpisodes(currentContext, limit = 5) {
        if (!this.db) return [];
        
        const transaction = this.db.transaction(['episodic'], 'readonly');
        const store = transaction.objectStore('episodic');
        const allEpisodes = await this.getAll(store);
        
        const currentEmbedding = await this.generateEmbedding(JSON.stringify(currentContext));
        const scoredEpisodes = allEpisodes.map(episode => ({
            ...episode,
            similarity: this.cosineSimilarity(currentEmbedding, episode.embedding || [])
        }));
        
        return scoredEpisodes
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, limit);
    }

    async storeProcedure(procedure) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['procedural'], 'readwrite');
        const store = transaction.objectStore('procedural');
        
        const procedureData = {
            name: procedure.name,
            pattern: procedure.pattern,
            steps: procedure.steps,
            successRate: procedure.successRate || 0,
            executionCount: 0,
            lastUsed: Date.now(),
            embedding: await this.generateEmbedding(JSON.stringify(procedure.steps))
        };
        
        store.add(procedureData);
    }

    async findApplicableProcedures(context) {
        if (!this.db) return [];
        
        const transaction = this.db.transaction(['procedural'], 'readonly');
        const store = transaction.objectStore('procedural');
        const procedures = await this.getAll(store);
        
        const contextEmbedding = await this.generateEmbedding(JSON.stringify(context));
        
        return procedures
            .map(proc => ({
                ...proc,
                relevance: this.cosineSimilarity(contextEmbedding, proc.embedding || [])
            }))
            .filter(p => p.relevance > 0.6)
            .sort((a, b) => b.successRate - a.successRate);
    }

    async setWorkingMemory(key, value) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['working'], 'readwrite');
        const store = transaction.objectStore('working');
        store.put({ key, value, timestamp: Date.now() });
    }

    async getWorkingMemory(key) {
        if (!this.db) return null;
        
        const transaction = this.db.transaction(['working'], 'readonly');
        const store = transaction.objectStore('working');
        const result = await this.get(store, key);
        return result ? result.value : null;
    }

    async getWorkingContext() {
        if (!this.db) return {};
        
        const transaction = this.db.transaction(['working'], 'readonly');
        const store = transaction.objectStore('working');
        const all = await this.getAll(store);
        
        const context = {};
        all.forEach(item => {
            context[item.key] = item.value;
        });
        
        return context;
    }

    async consolidateMemories() {
        console.log('Consolidating memories...');
        // Simplified consolidation for browser environment
    }

    async generateEmbedding(text) {
        const embedding = new Array(128).fill(0);
        const words = text.toLowerCase().split(/\s+/);
        
        words.forEach(word => {
            for (let i = 0; i < word.length; i++) {
                const charCode = word.charCodeAt(i);
                embedding[charCode % 128] += 1;
            }
        });
        
        const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
        if (magnitude > 0) {
            for (let i = 0; i < embedding.length; i++) {
                embedding[i] /= magnitude;
            }
        }
        
        return embedding;
    }

    cosineSimilarity(vec1, vec2) {
        if (!vec1 || !vec2 || vec1.length !== vec2.length) return 0;
        
        let dotProduct = 0;
        for (let i = 0; i < vec1.length; i++) {
            dotProduct += vec1[i] * vec2[i];
        }
        
        return dotProduct;
    }

    async pruneEpisodes(maxCount = 1000) {
        if (!this.db) return;
        
        const transaction = this.db.transaction(['episodic'], 'readwrite');
        const store = transaction.objectStore('episodic');
        const count = await this.count(store);
        
        if (count > maxCount) {
            const index = store.index('timestamp');
            const toDelete = count - maxCount;
            let deleted = 0;
            
            index.openCursor().onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && deleted < toDelete) {
                    cursor.delete();
                    deleted++;
                    cursor.continue();
                }
            };
        }
    }

    async getMemoryStats() {
        if (!this.db) return { episodic: 0, semantic: 0, procedural: 0, working: 0 };
        
        const stats = {
            episodic: 0,
            semantic: 0,
            procedural: 0,
            working: 0
        };
        
        try {
            const transaction = this.db.transaction(['episodic', 'semantic', 'procedural', 'working'], 'readonly');
            stats.episodic = await this.count(transaction.objectStore('episodic'));
            stats.semantic = await this.count(transaction.objectStore('semantic'));
            stats.procedural = await this.count(transaction.objectStore('procedural'));
            stats.working = await this.count(transaction.objectStore('working'));
        } catch (error) {
            console.error('Error getting memory stats:', error);
        }
        
        return stats;
    }

    getAll(store) {
        return new Promise((resolve) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => resolve([]);
        });
    }

    get(store, key) {
        return new Promise((resolve) => {
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        });
    }

    count(store) {
        return new Promise((resolve) => {
            const request = store.count();
            request.onsuccess = () => resolve(request.result || 0);
            request.onerror = () => resolve(0);
        });
    }
}

// ============================================
// REASONING ENGINE
// ============================================
class ChainOfThoughtReasoner {
    async reason(task, context, memoryManager) {
        const thoughts = [];
        const steps = [];
        
        thoughts.push(`Understanding task: ${task}`);
        
        if (memoryManager) {
            const memories = await memoryManager.recallSimilarEpisodes(context, 3);
            thoughts.push(`Found ${memories.length} similar experiences`);
        }
        
        const subtasks = this.decomposeTask(task);
        
        for (const subtask of subtasks) {
            const step = this.planStep(subtask, context);
            steps.push(step);
            thoughts.push(`Planned: ${step.description}`);
        }
        
        return {
            success: true,
            strategy: 'chain_of_thought',
            thoughts,
            steps,
            confidence: 0.7
        };
    }

    decomposeTask(task) {
        const parts = task.split(/\s+(?:and|then|after|before)\s+/i);
        
        return parts.map((part, index) => ({
            id: index,
            description: part.trim(),
            dependencies: index > 0 ? [index - 1] : []
        }));
    }

    planStep(subtask, context) {
        return {
            subtaskId: subtask.id,
            description: subtask.description,
            action: this.inferAction(subtask.description),
            expectedOutcome: 'Action completed'
        };
    }

    inferAction(description) {
        const descLower = description.toLowerCase();
        
        if (descLower.includes('click')) {
            return { type: 'click', selector: this.extractTarget(description) };
        } else if (descLower.includes('type') || descLower.includes('enter')) {
            return { type: 'type', text: this.extractText(description) };
        } else if (descLower.includes('navigate') || descLower.includes('go to')) {
            return { type: 'navigate', url: this.extractUrl(description) };
        }
        
        return { type: 'analyze', target: description };
    }

    extractTarget(description) {
        const quoted = description.match(/["']([^"']+)["']/);
        if (quoted) return quoted[1];
        return description.split(' ').slice(-1)[0];
    }

    extractText(description) {
        const quoted = description.match(/["']([^"']+)["']/);
        return quoted ? quoted[1] : '';
    }

    extractUrl(description) {
        const urlPattern = /https?:\/\/[^\s]+/;
        const match = description.match(urlPattern);
        return match ? match[0] : '';
    }
}

class ReasoningEngine {
    constructor() {
        this.strategies = {
            chain_of_thought: new ChainOfThoughtReasoner()
        };
        this.currentStrategy = 'chain_of_thought';
    }

    async reason(task, context, memoryManager) {
        console.log(`Reasoning about task: ${task}`);
        const strategy = this.selectStrategy(task);
        const result = await this.strategies[strategy].reason(task, context, memoryManager);
        return result;
    }

    selectStrategy(task) {
        // Simplified strategy selection
        return 'chain_of_thought';
    }
}

// ============================================
// TASK PLANNER
// ============================================
class TaskPlanner {
    constructor() {
        this.currentPlan = null;
        this.completedTasks = new Set();
        this.failedTasks = new Map();
    }

    async planTask(taskDescription, context, memoryManager, reasoningEngine) {
        console.log(`Planning task: ${taskDescription}`);
        
        const rootTask = {
            id: crypto.randomUUID(),
            description: taskDescription,
            type: 'composite',
            status: 'pending',
            context,
            subtasks: []
        };
        
        const reasoning = await reasoningEngine.reason(taskDescription, context, memoryManager);
        
        const tasks = reasoning.steps.map((step, index) => ({
            id: crypto.randomUUID(),
            description: step.description || `Step ${index + 1}`,
            action: step.action,
            type: 'atomic',
            status: 'pending',
            order: index
        }));
        
        this.currentPlan = {
            id: crypto.randomUUID(),
            rootTask,
            tasks,
            createdAt: Date.now(),
            status: 'ready'
        };
        
        return this.currentPlan;
    }

    async executeNext() {
        if (!this.currentPlan || this.currentPlan.status === 'completed') {
            return null;
        }
        
        const nextTask = this.findNextExecutableTask();
        
        if (!nextTask) {
            if (this.isPlanComplete()) {
                this.currentPlan.status = 'completed';
                return { complete: true };
            }
            return { stuck: true, reason: 'No executable tasks' };
        }
        
        return nextTask;
    }

    findNextExecutableTask() {
        if (!this.currentPlan) return null;
        
        for (const task of this.currentPlan.tasks) {
            if (task.status === 'pending') {
                return task;
            }
        }
        
        return null;
    }

    async markTaskComplete(taskId, result) {
        const task = this.findTaskById(taskId);
        if (task) {
            task.status = 'completed';
            task.result = result;
            this.completedTasks.add(taskId);
        }
    }

    async markTaskFailed(taskId, error) {
        const task = this.findTaskById(taskId);
        if (task) {
            task.status = 'failed';
            task.error = error;
            this.failedTasks.set(taskId, error);
        }
    }

    findTaskById(taskId) {
        if (!this.currentPlan) return null;
        return this.currentPlan.tasks.find(t => t.id === taskId);
    }

    isPlanComplete() {
        if (!this.currentPlan) return true;
        return this.currentPlan.tasks.every(task => 
            task.status === 'completed' || task.status === 'skipped'
        );
    }

    getPlanStatus() {
        if (!this.currentPlan) return null;
        
        const total = this.currentPlan.tasks.length;
        const completed = this.currentPlan.tasks.filter(t => t.status === 'completed').length;
        const failed = this.currentPlan.tasks.filter(t => t.status === 'failed').length;
        const pending = this.currentPlan.tasks.filter(t => t.status === 'pending').length;
        
        return {
            total,
            completed,
            failed,
            pending,
            progress: total > 0 ? completed / total : 0
        };
    }
}

// ============================================
// KNOWLEDGE BASE
// ============================================
class KnowledgeBase {
    constructor() {
        this.patterns = new Map();
        this.domainKnowledge = new Map();
        this.commonSenseRules = [];
        this.initialize();
    }

    async initialize() {
        this.loadBuiltInPatterns();
        this.loadDomainRules();
        this.loadCommonSenseRules();
        console.log('Knowledge base initialized');
    }

    loadBuiltInPatterns() {
        this.patterns.set('login_form', {
            name: 'Login form',
            indicators: ['email', 'password', 'username', 'login'],
            confidence: 0.85
        });
        
        this.patterns.set('search_form', {
            name: 'Search form',
            indicators: ['search', 'query', 'find'],
            confidence: 0.8
        });
    }

    loadDomainRules() {
        this.domainKnowledge.set('amazon.com', {
            searchBox: '#twotabsearchtextbox',
            searchButton: '#nav-search-submit-button',
            addToCart: '#add-to-cart-button'
        });
        
        this.domainKnowledge.set('google.com', {
            searchBox: '[name="q"]',
            searchButton: '[name="btnK"]'
        });
    }

    loadCommonSenseRules() {
        this.commonSenseRules = [
            {
                condition: (task) => task.includes('buy') || task.includes('purchase'),
                advice: 'Ensure user is logged in before purchase'
            },
            {
                condition: (task) => task.includes('form'),
                advice: 'Fill all required fields before submitting'
            }
        ];
    }

    async queryKnowledge(query, context) {
        const results = {
            patterns: [],
            domainInfo: [],
            commonSense: [],
            confidence: 0.5
        };
        
        // Get domain knowledge
        if (context.url) {
            try {
                const urlObj = new URL(context.url);
                const domain = urlObj.hostname.replace('www.', '');
                if (this.domainKnowledge.has(domain)) {
                    results.domainInfo.push(this.domainKnowledge.get(domain));
                    results.confidence += 0.2;
                }
            } catch (e) {
                // Invalid URL
            }
        }
        
        // Apply common sense rules
        this.commonSenseRules.forEach(rule => {
            if (rule.condition(query)) {
                results.commonSense.push({ advice: rule.advice });
            }
        });
        
        return results;
    }

    async learn(experience) {
        // Simplified learning
        console.log('Learning from experience:', experience.success);
    }
}

// ============================================
// MAIN SMART ENGINE V3
// ============================================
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
        
        // Metrics
        this.metrics = {
            tasksCompleted: 0,
            tasksFailed: 0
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
                    await this.executeIntelligentTask(request.data.task);
                    sendResponse({ success: true });
                    break;

                case 'GET_MEMORY_STATS':
                    const stats = await this.memoryManager.getMemoryStats();
                    sendResponse({ success: true, stats });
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

    startMemoryConsolidation() {
        setInterval(async () => {
            console.log('Consolidating memories...');
            await this.memoryManager.consolidateMemories();
        }, 300000); // Every 5 minutes
    }

    async startAutomation(tabId, task) {
        console.log('Starting intelligent automation for tab:', tabId);
        this.activeTabId = tabId;
        
        if (!this.apiKey) {
            this.sendNotification('error', '❌ Please enter your API key first');
            return false;
        }
        
        const connected = await this.connectToGemini();
        if (!connected) {
            this.sendNotification('error', '❌ Connection failed');
            return false;
        }
        
        if (task && task !== 'Ready to help. What would you like me to do?') {
            await this.executeIntelligentTask(task);
        }
        
        return true;
    }

    async executeIntelligentTask(taskDescription) {
        console.log('🧠 Executing intelligent task:', taskDescription);
        this.currentTask = taskDescription;
        
        try {
            // Gather context
            const context = await this.gatherContext();
            
            // Query knowledge base
            const knowledge = await this.knowledgeBase.queryKnowledge(taskDescription, context);
            
            // Recall memories
            const memories = await this.memoryManager.recallSimilarEpisodes(context, 5);
            
            // Create plan
            const plan = await this.taskPlanner.planTask(
                taskDescription,
                context,
                this.memoryManager,
                this.reasoningEngine
            );
            
            this.currentPlan = plan;
            
            // Execute plan
            await this.executePlan(plan, context);
            
        } catch (error) {
            console.error('Task execution error:', error);
            this.sendNotification('error', `❌ Error: ${error.message}`);
        }
    }

    async gatherContext() {
        const tab = await chrome.tabs.get(this.activeTabId);
        const screenshot = await this.captureScreenshot();
        
        return {
            url: tab.url,
            title: tab.title,
            screenshot,
            timestamp: Date.now(),
            sessionId: this.sessionId
        };
    }

    async executePlan(plan, context) {
        console.log('📋 Executing plan with', plan.tasks.length, 'tasks');
        
        for (const task of plan.tasks) {
            const result = await this.executeTaskWithAI(task, context);
            
            if (result.success) {
                await this.taskPlanner.markTaskComplete(task.id, result);
                
                // Store successful episode
                await this.memoryManager.storeEpisode({
                    taskId: task.id,
                    url: context.url,
                    action: task.action,
                    result: result,
                    success: true,
                    context: context
                });
            } else {
                await this.taskPlanner.markTaskFailed(task.id, result.error);
            }
            
            await this.sleep(1000);
        }
        
        const status = this.taskPlanner.getPlanStatus();
        if (status && status.progress === 1) {
            this.sendNotification('success', '✅ Task completed successfully!');
            this.metrics.tasksCompleted++;
        }
    }

    async executeTaskWithAI(task, context) {
        console.log('Executing task with AI:', task);
        
        // Ensure content script is injected
        await this.ensureContentScript();
        
        const screenshot = await this.captureScreenshot();
        if (!screenshot) {
            return { success: false, error: 'Cannot capture screenshot' };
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
                            text: `Task: ${task.description || 'Execute action'}
Action to perform: ${JSON.stringify(task.action)}

Current page: ${pageInfo.url}
Page title: ${pageInfo.title}

Instructions:
1. Look at the screenshot carefully
2. Execute the specified action
3. Return ONE action at a time

Respond in this JSON format:
{
  "thinking": "Brief explanation of what you see and what you're going to do",
  "action": {
    "type": "${task.action?.type || 'click'}",
    "selector": "CSS selector or element description",
    "text": "text to type (for type action)",
    "url": "URL (for navigate action)"
  },
  "complete": false
}`
                        }
                    ]
                }],
                turnComplete: true
            }
        };
        
        this.websocket.send(JSON.stringify(message));
        
        // Actually wait for and process the AI response
        return await this.waitForAIResponse(task);
    }
    
    async waitForAIResponse(task) {
        return new Promise((resolve) => {
            let messageBuffer = '';
            const timeout = setTimeout(() => {
                console.error('AI response timeout');
                resolve({ success: false, error: 'AI response timeout' });
            }, 30000);
            
            const messageHandler = async (event) => {
                try {
                    let data;
                    if (event.data instanceof Blob) {
                        const text = await event.data.text();
                        data = JSON.parse(text);
                    } else {
                        data = JSON.parse(event.data);
                    }
                    
                    // Accumulate message parts
                    if (data.serverContent?.modelTurn?.parts) {
                        for (const part of data.serverContent.modelTurn.parts) {
                            if (part.text) {
                                messageBuffer += part.text;
                            }
                        }
                    }
                    
                    // Process complete message
                    if (data.serverContent?.turnComplete) {
                        clearTimeout(timeout);
                        this.websocket.removeEventListener('message', messageHandler);
                        
                        // Parse AI response
                        try {
                            const jsonMatch = messageBuffer.match(/\{[\s\S]*\}/);
                            if (jsonMatch) {
                                const response = JSON.parse(jsonMatch[0]);
                                console.log('AI response:', response);
                                
                                // Show thinking
                                if (response.thinking) {
                                    this.sendNotification('message', `🤔 ${response.thinking}`);
                                }
                                
                                // Execute the actual action
                                if (response.action) {
                                    const result = await this.executeAction(response.action);
                                    resolve({
                                        success: result.success,
                                        thinking: response.thinking,
                                        action: response.action,
                                        result: result
                                    });
                                } else {
                                    resolve({ success: false, error: 'No action in response' });
                                }
                            } else {
                                console.error('No JSON in response:', messageBuffer);
                                resolve({ success: false, error: 'Invalid response format' });
                            }
                        } catch (error) {
                            console.error('Error parsing response:', error);
                            resolve({ success: false, error: error.message });
                        }
                        
                        messageBuffer = '';
                    }
                } catch (error) {
                    console.error('Message handling error:', error);
                }
            };
            
            this.websocket.addEventListener('message', messageHandler);
        });
    }
    
    async executeAction(action) {
        console.log('Executing action:', action);
        
        try {
            // Handle tab actions
            if (action.type === 'switch_tab' || action.type === 'new_tab' || action.type === 'close_tab') {
                return await this.handleTabAction(action);
            }
            
            // Handle navigation
            if (action.type === 'navigate') {
                await chrome.tabs.update(this.activeTabId, { url: action.url });
                await this.sleep(3000); // Wait for navigation
                this.sendNotification('action', `✅ Navigated to ${action.url}`);
                return { success: true };
            }
            
            // Handle wait
            if (action.type === 'wait') {
                await this.sleep(action.duration || 2000);
                return { success: true };
            }
            
            // Send action to content script for DOM manipulation
            const response = await chrome.tabs.sendMessage(this.activeTabId, {
                action: 'EXECUTE_ACTION',
                data: action
            });
            
            if (response && response.success) {
                this.sendNotification('action', `✅ ${action.type}: ${action.selector || ''}`);
                await this.sleep(1500); // Wait for action to complete
                return { success: true, response };
            } else {
                const error = response?.error || 'Action failed';
                this.sendNotification('error', `❌ Failed: ${error}`);
                return { success: false, error };
            }
            
        } catch (error) {
            console.error('Action execution error:', error);
            return { success: false, error: error.message };
        }
    }
    
    async handleTabAction(action) {
        try {
            if (action.type === 'new_tab') {
                const tab = await chrome.tabs.create({
                    url: action.url || 'about:blank',
                    active: true
                });
                this.activeTabId = tab.id;
                await this.sleep(2000);
                return { success: true };
            }
            
            if (action.type === 'switch_tab') {
                const tabs = await chrome.tabs.query({ currentWindow: true });
                let targetTab = tabs.find(t => 
                    t.title?.toLowerCase().includes(action.title?.toLowerCase() || '')
                );
                
                if (targetTab) {
                    await chrome.tabs.update(targetTab.id, { active: true });
                    this.activeTabId = targetTab.id;
                    return { success: true };
                }
                
                return { success: false, error: 'Tab not found' };
            }
            
            if (action.type === 'close_tab') {
                await chrome.tabs.remove(this.activeTabId);
                const remaining = await chrome.tabs.query({ currentWindow: true, active: true });
                if (remaining.length > 0) {
                    this.activeTabId = remaining[0].id;
                }
                return { success: true };
            }
            
            return { success: false, error: 'Unknown tab action' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    async ensureContentScript() {
        try {
            // Try to ping content script
            const response = await chrome.tabs.sendMessage(this.activeTabId, { action: 'PING' });
            if (response?.controller) {
                return true;
            }
        } catch (error) {
            // Need to inject scripts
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

    async connectToGemini() {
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
                                    text: this.getSystemPrompt()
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

    getSystemPrompt() {
        return `You are an advanced browser automation assistant with full intelligence.
You have memory, reasoning, planning, and learning capabilities.
Always think step by step and explain your reasoning.`;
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
}

// Initialize V3 Engine
const smartEngine = new SmartEngineV3();
smartEngine.initialize().then(() => {
    console.log('✅ Smart Engine V3 Integrated initialized');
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