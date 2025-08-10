// Advanced Memory Management System for AI Browser Agent
// All storage is local using IndexedDB and chrome.storage - no backend required

class MemoryManager {
    constructor() {
        this.dbName = 'AIAgentMemory';
        this.dbVersion = 1;
        this.db = null;
        this.vectorCache = new Map();
        this.initializeDB();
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
                
                // Episodic Memory Store
                if (!db.objectStoreNames.contains('episodic')) {
                    const episodicStore = db.createObjectStore('episodic', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    episodicStore.createIndex('timestamp', 'timestamp');
                    episodicStore.createIndex('url', 'url');
                    episodicStore.createIndex('taskId', 'taskId');
                    episodicStore.createIndex('success', 'success');
                }
                
                // Semantic Memory Store
                if (!db.objectStoreNames.contains('semantic')) {
                    const semanticStore = db.createObjectStore('semantic', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    semanticStore.createIndex('category', 'category');
                    semanticStore.createIndex('domain', 'domain');
                    semanticStore.createIndex('confidence', 'confidence');
                }
                
                // Procedural Memory Store
                if (!db.objectStoreNames.contains('procedural')) {
                    const proceduralStore = db.createObjectStore('procedural', { 
                        keyPath: 'id', 
                        autoIncrement: true 
                    });
                    proceduralStore.createIndex('pattern', 'pattern');
                    proceduralStore.createIndex('successRate', 'successRate');
                    proceduralStore.createIndex('domain', 'domain');
                }
                
                // Working Memory Store
                if (!db.objectStoreNames.contains('working')) {
                    db.createObjectStore('working', { keyPath: 'key' });
                }
            };
        });
    }

    // Episodic Memory Functions
    async storeEpisode(episode) {
        const transaction = this.db.transaction(['episodic'], 'readwrite');
        const store = transaction.objectStore('episodic');
        
        const episodeData = {
            timestamp: Date.now(),
            taskId: episode.taskId || crypto.randomUUID(),
            url: episode.url,
            action: episode.action,
            selector: episode.selector,
            result: episode.result,
            success: episode.success,
            screenshot: episode.screenshot,
            pageState: episode.pageState,
            context: episode.context,
            embedding: await this.generateEmbedding(JSON.stringify(episode))
        };
        
        store.add(episodeData);
        
        // Keep only last 1000 episodes to manage storage
        await this.pruneEpisodes();
        
        return episodeData.taskId;
    }

    async recallSimilarEpisodes(currentContext, limit = 5) {
        const transaction = this.db.transaction(['episodic'], 'readonly');
        const store = transaction.objectStore('episodic');
        const allEpisodes = await this.getAll(store);
        
        // Calculate similarity scores
        const currentEmbedding = await this.generateEmbedding(JSON.stringify(currentContext));
        const scoredEpisodes = allEpisodes.map(episode => ({
            ...episode,
            similarity: this.cosineSimilarity(currentEmbedding, episode.embedding || [])
        }));
        
        // Sort by similarity and return top matches
        return scoredEpisodes
            .sort((a, b) => b.similarity - a.similarity)
            .slice(0, limit);
    }

    async getRecentEpisodes(url, limit = 10) {
        const transaction = this.db.transaction(['episodic'], 'readonly');
        const store = transaction.objectStore('episodic');
        const index = store.index('url');
        
        return new Promise((resolve) => {
            const episodes = [];
            const request = index.openCursor(IDBKeyRange.only(url), 'prev');
            
            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor && episodes.length < limit) {
                    episodes.push(cursor.value);
                    cursor.continue();
                } else {
                    resolve(episodes);
                }
            };
        });
    }

    // Semantic Memory Functions
    async storeFact(fact) {
        const transaction = this.db.transaction(['semantic'], 'readwrite');
        const store = transaction.objectStore('semantic');
        
        const factData = {
            fact: fact.fact,
            category: fact.category,
            domain: new URL(fact.url || 'http://unknown').hostname,
            confidence: fact.confidence || 1.0,
            source: fact.source,
            timestamp: Date.now(),
            references: fact.references || [],
            embedding: await this.generateEmbedding(fact.fact)
        };
        
        // Check for duplicates
        const existing = await this.findSimilarFact(factData.fact);
        if (!existing) {
            store.add(factData);
        } else {
            // Update confidence if fact is reinforced
            existing.confidence = Math.min(1.0, existing.confidence + 0.1);
            existing.references.push(fact.source);
            store.put(existing);
        }
    }

    async queryFacts(query, domain = null) {
        const transaction = this.db.transaction(['semantic'], 'readonly');
        const store = transaction.objectStore('semantic');
        let facts = await this.getAll(store);
        
        if (domain) {
            facts = facts.filter(f => f.domain === domain);
        }
        
        const queryEmbedding = await this.generateEmbedding(query);
        const relevantFacts = facts.map(fact => ({
            ...fact,
            relevance: this.cosineSimilarity(queryEmbedding, fact.embedding || [])
        }));
        
        return relevantFacts
            .filter(f => f.relevance > 0.5)
            .sort((a, b) => b.relevance - a.relevance);
    }

    // Procedural Memory Functions
    async storeProcedure(procedure) {
        const transaction = this.db.transaction(['procedural'], 'readwrite');
        const store = transaction.objectStore('procedural');
        
        const procedureData = {
            name: procedure.name,
            pattern: procedure.pattern,
            domain: new URL(procedure.url || 'http://unknown').hostname,
            steps: procedure.steps,
            preconditions: procedure.preconditions || [],
            postconditions: procedure.postconditions || [],
            successRate: procedure.successRate || 0,
            executionCount: 0,
            lastUsed: Date.now(),
            embedding: await this.generateEmbedding(JSON.stringify(procedure.steps))
        };
        
        store.add(procedureData);
    }

    async findApplicableProcedures(context) {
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

    async updateProcedureSuccess(procedureId, success) {
        const transaction = this.db.transaction(['procedural'], 'readwrite');
        const store = transaction.objectStore('procedural');
        const procedure = await this.get(store, procedureId);
        
        if (procedure) {
            procedure.executionCount++;
            const oldRate = procedure.successRate;
            procedure.successRate = (oldRate * (procedure.executionCount - 1) + (success ? 1 : 0)) / procedure.executionCount;
            procedure.lastUsed = Date.now();
            store.put(procedure);
        }
    }

    // Working Memory Functions
    async setWorkingMemory(key, value) {
        const transaction = this.db.transaction(['working'], 'readwrite');
        const store = transaction.objectStore('working');
        store.put({ key, value, timestamp: Date.now() });
    }

    async getWorkingMemory(key) {
        const transaction = this.db.transaction(['working'], 'readonly');
        const store = transaction.objectStore('working');
        const result = await this.get(store, key);
        return result ? result.value : null;
    }

    async clearWorkingMemory() {
        const transaction = this.db.transaction(['working'], 'readwrite');
        const store = transaction.objectStore('working');
        store.clear();
    }

    async getWorkingContext() {
        const transaction = this.db.transaction(['working'], 'readonly');
        const store = transaction.objectStore('working');
        const all = await this.getAll(store);
        
        const context = {};
        all.forEach(item => {
            context[item.key] = item.value;
        });
        
        return context;
    }

    // Memory Consolidation and Learning
    async consolidateMemories() {
        console.log('Consolidating memories...');
        
        // Extract patterns from episodic memories
        const episodes = await this.getAllEpisodes();
        const patterns = this.extractPatterns(episodes);
        
        // Convert successful patterns to procedures
        for (const pattern of patterns) {
            if (pattern.successRate > 0.7) {
                await this.storeProcedure({
                    name: pattern.name,
                    pattern: pattern.signature,
                    steps: pattern.steps,
                    successRate: pattern.successRate,
                    url: pattern.domain
                });
            }
        }
        
        // Extract facts from successful interactions
        const facts = this.extractFacts(episodes);
        for (const fact of facts) {
            await this.storeFact(fact);
        }
    }

    extractPatterns(episodes) {
        const patterns = new Map();
        
        episodes.forEach(episode => {
            if (episode.success) {
                const signature = `${episode.action.type}:${episode.url}`;
                if (!patterns.has(signature)) {
                    patterns.set(signature, {
                        name: signature,
                        signature,
                        steps: [],
                        count: 0,
                        successes: 0,
                        domain: new URL(episode.url).hostname
                    });
                }
                
                const pattern = patterns.get(signature);
                pattern.steps.push(episode.action);
                pattern.count++;
                pattern.successes += episode.success ? 1 : 0;
                pattern.successRate = pattern.successes / pattern.count;
            }
        });
        
        return Array.from(patterns.values());
    }

    extractFacts(episodes) {
        const facts = [];
        
        episodes.forEach(episode => {
            if (episode.pageState && episode.success) {
                // Extract form field patterns
                if (episode.action.type === 'fill_form') {
                    facts.push({
                        fact: `Form at ${episode.url} has fields: ${Object.keys(episode.action.data).join(', ')}`,
                        category: 'form_structure',
                        url: episode.url,
                        confidence: 0.8,
                        source: episode.taskId
                    });
                }
                
                // Extract navigation patterns
                if (episode.action.type === 'click' && episode.result?.navigated) {
                    facts.push({
                        fact: `Clicking "${episode.action.selector}" navigates from ${episode.url} to ${episode.result.newUrl}`,
                        category: 'navigation',
                        url: episode.url,
                        confidence: 0.9,
                        source: episode.taskId
                    });
                }
            }
        });
        
        return facts;
    }

    // Vector Embedding Functions (Simple implementation)
    async generateEmbedding(text) {
        // Simple embedding using character frequency and hash
        // In production, you'd use a proper embedding model
        const embedding = new Array(128).fill(0);
        const words = text.toLowerCase().split(/\s+/);
        
        words.forEach(word => {
            for (let i = 0; i < word.length; i++) {
                const charCode = word.charCodeAt(i);
                embedding[charCode % 128] += 1;
            }
        });
        
        // Normalize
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

    // Utility Functions
    async pruneEpisodes(maxCount = 1000) {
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

    async findSimilarFact(factText) {
        const facts = await this.queryFacts(factText);
        return facts.find(f => f.relevance > 0.9);
    }

    async getAllEpisodes() {
        const transaction = this.db.transaction(['episodic'], 'readonly');
        const store = transaction.objectStore('episodic');
        return this.getAll(store);
    }

    // Helper functions for IndexedDB operations
    getAll(store) {
        return new Promise((resolve) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
        });
    }

    get(store, key) {
        return new Promise((resolve) => {
            const request = store.get(key);
            request.onsuccess = () => resolve(request.result);
        });
    }

    count(store) {
        return new Promise((resolve) => {
            const request = store.count();
            request.onsuccess = () => resolve(request.result);
        });
    }

    // Memory Statistics
    async getMemoryStats() {
        const stats = {
            episodic: 0,
            semantic: 0,
            procedural: 0,
            working: 0
        };
        
        const transaction = this.db.transaction(['episodic', 'semantic', 'procedural', 'working'], 'readonly');
        
        stats.episodic = await this.count(transaction.objectStore('episodic'));
        stats.semantic = await this.count(transaction.objectStore('semantic'));
        stats.procedural = await this.count(transaction.objectStore('procedural'));
        stats.working = await this.count(transaction.objectStore('working'));
        
        return stats;
    }
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = MemoryManager;
}