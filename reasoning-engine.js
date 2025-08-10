// Advanced Reasoning Engine with CoT, ToT, and ReAct
// Implements multiple reasoning strategies for intelligent decision making

class ReasoningEngine {
    constructor() {
        this.strategies = {
            chain_of_thought: new ChainOfThoughtReasoner(),
            tree_of_thoughts: new TreeOfThoughtsReasoner(),
            react: new ReActReasoner()
        };
        this.currentStrategy = 'chain_of_thought';
        this.reasoningHistory = [];
        this.maxDepth = 5;
    }

    async reason(task, context, memoryManager) {
        console.log(`Reasoning about task: ${task}`);
        
        // Select best strategy based on task complexity
        const strategy = this.selectStrategy(task, context);
        
        // Execute reasoning
        const result = await this.strategies[strategy].reason(task, context, memoryManager);
        
        // Store reasoning trace
        this.reasoningHistory.push({
            timestamp: Date.now(),
            task,
            strategy,
            result,
            success: result.success
        });
        
        // Learn from outcome
        if (memoryManager) {
            await this.updateReasoningPatterns(memoryManager, result);
        }
        
        return result;
    }

    selectStrategy(task, context) {
        // Analyze task complexity
        const complexity = this.assessComplexity(task, context);
        
        if (complexity.requiresExploration) {
            return 'tree_of_thoughts';
        } else if (complexity.requiresInteraction) {
            return 'react';
        } else {
            return 'chain_of_thought';
        }
    }

    assessComplexity(task, context) {
        const keywords = {
            exploration: ['try', 'explore', 'find', 'discover', 'search'],
            interaction: ['fill', 'click', 'navigate', 'interact', 'submit'],
            reasoning: ['why', 'how', 'explain', 'understand', 'analyze']
        };
        
        const taskLower = task.toLowerCase();
        
        return {
            requiresExploration: keywords.exploration.some(k => taskLower.includes(k)),
            requiresInteraction: keywords.interaction.some(k => taskLower.includes(k)),
            requiresReasoning: keywords.reasoning.some(k => taskLower.includes(k)),
            complexity: task.split(' ').length > 20 ? 'high' : 'medium'
        };
    }

    async updateReasoningPatterns(memoryManager, result) {
        if (result.success) {
            await memoryManager.storeProcedure({
                name: `reasoning_${result.strategy}`,
                pattern: result.trace,
                steps: result.steps,
                successRate: 1.0,
                url: result.context?.url
            });
        }
    }
}

// Chain of Thought Reasoning
class ChainOfThoughtReasoner {
    async reason(task, context, memoryManager) {
        const thoughts = [];
        const steps = [];
        
        // Step 1: Understand the task
        thoughts.push(await this.understandTask(task, context));
        
        // Step 2: Recall relevant experiences
        if (memoryManager) {
            const memories = await memoryManager.recallSimilarEpisodes(context, 3);
            thoughts.push(this.analyzeMemories(memories));
        }
        
        // Step 3: Break down into subtasks
        const subtasks = this.decomposeTask(task, thoughts);
        
        // Step 4: Generate action plan
        for (const subtask of subtasks) {
            const step = await this.planStep(subtask, context, thoughts);
            steps.push(step);
            thoughts.push(`Planned: ${step.description}`);
        }
        
        // Step 5: Validate plan
        const validation = this.validatePlan(steps, context);
        thoughts.push(`Validation: ${validation.valid ? 'Pass' : 'Needs revision'}`);
        
        return {
            success: validation.valid,
            strategy: 'chain_of_thought',
            thoughts,
            steps,
            trace: thoughts.join(' -> '),
            confidence: validation.confidence,
            context
        };
    }

    async understandTask(task, context) {
        // Analyze task intent
        const intents = {
            navigation: ['go to', 'navigate', 'open', 'visit'],
            interaction: ['click', 'press', 'select', 'choose'],
            input: ['type', 'enter', 'fill', 'write'],
            extraction: ['get', 'find', 'extract', 'copy'],
            validation: ['check', 'verify', 'confirm', 'ensure']
        };
        
        let primaryIntent = 'unknown';
        const taskLower = task.toLowerCase();
        
        for (const [intent, keywords] of Object.entries(intents)) {
            if (keywords.some(k => taskLower.includes(k))) {
                primaryIntent = intent;
                break;
            }
        }
        
        return `Task intent: ${primaryIntent}. Current page: ${context.url || 'unknown'}`;
    }

    analyzeMemories(memories) {
        if (!memories || memories.length === 0) {
            return 'No relevant memories found';
        }
        
        const successfulMemories = memories.filter(m => m.success);
        if (successfulMemories.length > 0) {
            return `Found ${successfulMemories.length} successful similar experiences`;
        }
        
        return `Found ${memories.length} similar experiences (none successful)`;
    }

    decomposeTask(task, thoughts) {
        const subtasks = [];
        
        // Simple decomposition based on conjunctions and steps
        const parts = task.split(/\s+(?:and|then|after|before)\s+/i);
        
        parts.forEach((part, index) => {
            subtasks.push({
                id: index,
                description: part.trim(),
                dependencies: index > 0 ? [index - 1] : [],
                priority: parts.length - index
            });
        });
        
        // If no decomposition possible, treat as single task
        if (subtasks.length === 0) {
            subtasks.push({
                id: 0,
                description: task,
                dependencies: [],
                priority: 1
            });
        }
        
        return subtasks;
    }

    async planStep(subtask, context, thoughts) {
        // Generate concrete action for subtask
        const action = this.inferAction(subtask.description, context);
        
        return {
            subtaskId: subtask.id,
            description: subtask.description,
            action,
            preconditions: this.identifyPreconditions(action, context),
            expectedOutcome: this.predictOutcome(action, context)
        };
    }

    inferAction(description, context) {
        const descLower = description.toLowerCase();
        
        // Map descriptions to actions
        if (descLower.includes('click')) {
            const target = this.extractTarget(description);
            return { type: 'click', selector: target };
        } else if (descLower.includes('type') || descLower.includes('enter')) {
            const text = this.extractText(description);
            return { type: 'type', text };
        } else if (descLower.includes('navigate') || descLower.includes('go to')) {
            const url = this.extractUrl(description);
            return { type: 'navigate', url };
        } else if (descLower.includes('scroll')) {
            return { type: 'scroll', direction: descLower.includes('up') ? 'up' : 'down' };
        } else if (descLower.includes('wait')) {
            return { type: 'wait', duration: 2000 };
        }
        
        return { type: 'analyze', target: description };
    }

    extractTarget(description) {
        // Extract quoted text or element description
        const quoted = description.match(/["']([^"']+)["']/);
        if (quoted) return quoted[1];
        
        // Extract after common prepositions
        const afterPrep = description.match(/(?:on|the|button|link|field)\s+(\S+)/i);
        if (afterPrep) return afterPrep[1];
        
        return description.split(' ').slice(-1)[0];
    }

    extractText(description) {
        const quoted = description.match(/["']([^"']+)["']/);
        if (quoted) return quoted[1];
        
        const afterType = description.match(/type\s+(.+)/i);
        if (afterType) return afterType[1];
        
        return '';
    }

    extractUrl(description) {
        const urlPattern = /https?:\/\/[^\s]+/;
        const match = description.match(urlPattern);
        if (match) return match[0];
        
        const domainPattern = /(?:to\s+)?([\w-]+(?:\.[\w-]+)+)/;
        const domainMatch = description.match(domainPattern);
        if (domainMatch) return `https://${domainMatch[1]}`;
        
        return '';
    }

    identifyPreconditions(action, context) {
        const preconditions = [];
        
        if (action.type === 'click' || action.type === 'type') {
            preconditions.push('element_visible');
            preconditions.push('element_enabled');
        }
        
        if (action.type === 'navigate') {
            preconditions.push('network_available');
        }
        
        return preconditions;
    }

    predictOutcome(action, context) {
        const outcomes = {
            click: 'Element clicked, possible navigation or state change',
            type: 'Text entered into field',
            navigate: 'Page navigation to new URL',
            scroll: 'Page scrolled',
            wait: 'Waited for specified duration',
            analyze: 'Page analyzed for information'
        };
        
        return outcomes[action.type] || 'Action completed';
    }

    validatePlan(steps, context) {
        let confidence = 1.0;
        const issues = [];
        
        // Check for missing preconditions
        steps.forEach(step => {
            if (step.preconditions.includes('element_visible') && !context.screenshot) {
                confidence *= 0.8;
                issues.push('Cannot verify element visibility without screenshot');
            }
        });
        
        // Check for logical flow
        if (steps.length > 10) {
            confidence *= 0.7;
            issues.push('Plan may be too complex');
        }
        
        return {
            valid: confidence > 0.5,
            confidence,
            issues
        };
    }
}

// Tree of Thoughts Reasoning
class TreeOfThoughtsReasoner {
    async reason(task, context, memoryManager) {
        const tree = {
            root: { task, children: [], score: 0 }
        };
        
        // Generate multiple thought branches
        const branches = await this.generateBranches(task, context, memoryManager);
        
        // Explore each branch
        for (const branch of branches) {
            const explored = await this.exploreBranch(branch, context, memoryManager, 0, 3);
            tree.root.children.push(explored);
        }
        
        // Select best path
        const bestPath = this.selectBestPath(tree);
        
        return {
            success: bestPath.score > 0.5,
            strategy: 'tree_of_thoughts',
            thoughts: bestPath.thoughts,
            steps: bestPath.steps,
            trace: bestPath.trace,
            confidence: bestPath.score,
            alternatives: this.getAlternatives(tree),
            context
        };
    }

    async generateBranches(task, context, memoryManager) {
        const branches = [];
        
        // Strategy 1: Direct approach
        branches.push({
            approach: 'direct',
            thought: 'Try to complete the task directly',
            steps: [{ action: 'analyze', then: 'execute' }]
        });
        
        // Strategy 2: Exploratory approach
        branches.push({
            approach: 'exploratory',
            thought: 'Explore the page first, then act',
            steps: [{ action: 'explore', then: 'plan', finally: 'execute' }]
        });
        
        // Strategy 3: Memory-based approach
        if (memoryManager) {
            const similar = await memoryManager.recallSimilarEpisodes(context, 1);
            if (similar.length > 0) {
                branches.push({
                    approach: 'memory',
                    thought: 'Use previous successful approach',
                    steps: similar[0].action ? [similar[0].action] : []
                });
            }
        }
        
        return branches;
    }

    async exploreBranch(branch, context, memoryManager, depth, maxDepth) {
        if (depth >= maxDepth) {
            return this.evaluateBranch(branch, context);
        }
        
        const node = {
            approach: branch.approach,
            thought: branch.thought,
            children: [],
            score: 0,
            depth
        };
        
        // Generate child nodes
        for (const step of branch.steps) {
            const outcomes = await this.predictOutcomes(step, context);
            
            for (const outcome of outcomes) {
                const childBranch = {
                    approach: `${branch.approach}_${outcome.type}`,
                    thought: outcome.description,
                    steps: outcome.nextSteps
                };
                
                const child = await this.exploreBranch(childBranch, outcome.context, memoryManager, depth + 1, maxDepth);
                node.children.push(child);
            }
        }
        
        // Calculate node score
        node.score = this.calculateNodeScore(node);
        
        return node;
    }

    async predictOutcomes(step, context) {
        const outcomes = [];
        
        // Success outcome
        outcomes.push({
            type: 'success',
            probability: 0.7,
            description: `${step.action} succeeded`,
            context: { ...context, lastAction: step.action },
            nextSteps: this.getNextSteps(step.then || 'complete')
        });
        
        // Failure outcome
        outcomes.push({
            type: 'failure',
            probability: 0.3,
            description: `${step.action} failed`,
            context: { ...context, lastAction: step.action, failed: true },
            nextSteps: this.getRecoverySteps(step.action)
        });
        
        return outcomes;
    }

    getNextSteps(instruction) {
        if (instruction === 'complete') return [];
        
        return [{
            action: instruction,
            then: 'complete'
        }];
    }

    getRecoverySteps(failedAction) {
        return [{
            action: 'retry',
            originalAction: failedAction,
            then: 'complete'
        }];
    }

    evaluateBranch(branch, context) {
        // Simple evaluation based on approach
        const scores = {
            direct: 0.7,
            exploratory: 0.6,
            memory: 0.8,
            recovery: 0.5
        };
        
        return {
            approach: branch.approach,
            thought: branch.thought,
            score: scores[branch.approach] || 0.5,
            steps: branch.steps,
            children: [],
            depth: 0
        };
    }

    calculateNodeScore(node) {
        if (node.children.length === 0) {
            return node.score;
        }
        
        // Weighted average of child scores
        const childScores = node.children.map(c => c.score);
        const avgScore = childScores.reduce((a, b) => a + b, 0) / childScores.length;
        
        return avgScore * 0.8 + node.score * 0.2;
    }

    selectBestPath(tree) {
        const paths = this.getAllPaths(tree.root);
        paths.sort((a, b) => b.score - a.score);
        
        const bestPath = paths[0];
        
        return {
            score: bestPath.score,
            thoughts: bestPath.nodes.map(n => n.thought),
            steps: bestPath.nodes.flatMap(n => n.steps || []),
            trace: bestPath.nodes.map(n => n.approach).join(' -> ')
        };
    }

    getAllPaths(node, currentPath = []) {
        const paths = [];
        const newPath = [...currentPath, node];
        
        if (node.children.length === 0) {
            paths.push({
                nodes: newPath,
                score: node.score
            });
        } else {
            for (const child of node.children) {
                paths.push(...this.getAllPaths(child, newPath));
            }
        }
        
        return paths;
    }

    getAlternatives(tree) {
        const paths = this.getAllPaths(tree.root);
        return paths.slice(1, 4).map(p => ({
            approach: p.nodes.map(n => n.approach).join(' -> '),
            score: p.score
        }));
    }
}

// ReAct (Reasoning and Acting) Framework
class ReActReasoner {
    async reason(task, context, memoryManager) {
        const maxIterations = 5;
        const trace = [];
        const steps = [];
        let currentContext = context;
        let iteration = 0;
        let taskComplete = false;
        
        while (iteration < maxIterations && !taskComplete) {
            // Thought: Reason about current state
            const thought = await this.think(task, currentContext, trace, memoryManager);
            trace.push({ type: 'thought', content: thought });
            
            // Action: Decide and execute action
            const action = await this.act(thought, currentContext, memoryManager);
            trace.push({ type: 'action', content: action });
            steps.push(action);
            
            // Observation: Simulate action result
            const observation = await this.observe(action, currentContext);
            trace.push({ type: 'observation', content: observation });
            
            // Update context
            currentContext = this.updateContext(currentContext, action, observation);
            
            // Check if task is complete
            taskComplete = this.isTaskComplete(task, observation, trace);
            
            iteration++;
        }
        
        return {
            success: taskComplete,
            strategy: 'react',
            thoughts: trace.filter(t => t.type === 'thought').map(t => t.content),
            steps,
            trace: trace.map(t => `${t.type.toUpperCase()}: ${JSON.stringify(t.content)}`).join('\n'),
            confidence: taskComplete ? 0.9 : 0.4,
            iterations: iteration,
            context: currentContext
        };
    }

    async think(task, context, trace, memoryManager) {
        const thought = {
            task,
            currentUrl: context.url,
            previousActions: trace.filter(t => t.type === 'action').length,
            lastObservation: trace.length > 0 ? trace[trace.length - 1].content : null
        };
        
        // Analyze what we know
        if (trace.length === 0) {
            thought.reasoning = `Starting task: ${task}. Need to analyze current page.`;
        } else {
            const lastAction = trace.filter(t => t.type === 'action').pop();
            const lastObs = trace.filter(t => t.type === 'observation').pop();
            
            if (lastObs?.content?.success === false) {
                thought.reasoning = `Last action failed. Need to try alternative approach.`;
            } else {
                thought.reasoning = `Progress made. Continuing with task.`;
            }
        }
        
        // Check memory for helpful patterns
        if (memoryManager) {
            const procedures = await memoryManager.findApplicableProcedures(context);
            if (procedures.length > 0) {
                thought.reasoning += ` Found ${procedures.length} relevant procedures from memory.`;
                thought.suggestedProcedure = procedures[0];
            }
        }
        
        return thought;
    }

    async act(thought, context, memoryManager) {
        // Decide action based on thought
        let action;
        
        if (thought.suggestedProcedure) {
            // Use procedure from memory
            const steps = thought.suggestedProcedure.steps;
            action = steps[0]; // Take first step
        } else {
            // Generate new action
            action = this.generateAction(thought, context);
        }
        
        return action;
    }

    generateAction(thought, context) {
        const taskLower = thought.task.toLowerCase();
        
        // Generate appropriate action based on task and context
        if (thought.previousActions === 0) {
            // First action: usually analyze or navigate
            if (taskLower.includes('go to') || taskLower.includes('navigate')) {
                const url = this.extractUrl(thought.task);
                return { type: 'navigate', url };
            }
            return { type: 'analyze', target: 'page' };
        }
        
        // Subsequent actions based on task keywords
        if (taskLower.includes('click')) {
            const target = this.extractTarget(thought.task);
            return { type: 'click', selector: target };
        } else if (taskLower.includes('type') || taskLower.includes('fill')) {
            const text = this.extractText(thought.task);
            return { type: 'type', text };
        } else if (taskLower.includes('scroll')) {
            return { type: 'scroll', direction: 'down' };
        }
        
        // Default: wait and analyze
        return { type: 'wait', duration: 1000 };
    }

    async observe(action, context) {
        // Simulate observation of action result
        const observation = {
            action: action.type,
            timestamp: Date.now()
        };
        
        // Simulate different outcomes
        const random = Math.random();
        
        if (random > 0.2) {
            // Success case (80% probability)
            observation.success = true;
            
            switch (action.type) {
                case 'navigate':
                    observation.result = `Navigated to ${action.url}`;
                    observation.newUrl = action.url;
                    break;
                case 'click':
                    observation.result = `Clicked on ${action.selector}`;
                    observation.elementFound = true;
                    break;
                case 'type':
                    observation.result = `Typed text: ${action.text}`;
                    observation.textEntered = true;
                    break;
                case 'analyze':
                    observation.result = 'Page analyzed';
                    observation.elements = ['button', 'input', 'link'];
                    break;
                default:
                    observation.result = 'Action completed';
            }
        } else {
            // Failure case (20% probability)
            observation.success = false;
            observation.error = 'Element not found or action failed';
        }
        
        return observation;
    }

    updateContext(context, action, observation) {
        const newContext = { ...context };
        
        if (observation.newUrl) {
            newContext.url = observation.newUrl;
        }
        
        newContext.lastAction = action;
        newContext.lastObservation = observation;
        
        if (observation.elements) {
            newContext.availableElements = observation.elements;
        }
        
        return newContext;
    }

    isTaskComplete(task, observation, trace) {
        // Check various completion conditions
        
        // Explicit success indicators
        if (observation.result && observation.result.includes('complete')) {
            return true;
        }
        
        // Task-specific completion
        const taskLower = task.toLowerCase();
        
        if (taskLower.includes('navigate') && observation.newUrl) {
            return true;
        }
        
        if (taskLower.includes('click') && observation.elementFound) {
            return true;
        }
        
        if (taskLower.includes('type') && observation.textEntered) {
            return true;
        }
        
        // Check if we've completed all subtasks
        const requiredActions = this.extractRequiredActions(task);
        const completedActions = trace
            .filter(t => t.type === 'observation' && t.content.success)
            .map(t => t.content.action);
        
        return requiredActions.every(req => completedActions.includes(req));
    }

    extractRequiredActions(task) {
        const actions = [];
        const taskLower = task.toLowerCase();
        
        if (taskLower.includes('navigate')) actions.push('navigate');
        if (taskLower.includes('click')) actions.push('click');
        if (taskLower.includes('type')) actions.push('type');
        if (taskLower.includes('scroll')) actions.push('scroll');
        
        return actions.length > 0 ? actions : ['analyze'];
    }

    extractUrl(text) {
        const urlPattern = /https?:\/\/[^\s]+/;
        const match = text.match(urlPattern);
        return match ? match[0] : 'https://example.com';
    }

    extractTarget(text) {
        const quoted = text.match(/["']([^"']+)["']/);
        return quoted ? quoted[1] : 'button';
    }

    extractText(text) {
        const quoted = text.match(/["']([^"']+)["']/);
        return quoted ? quoted[1] : 'sample text';
    }
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ReasoningEngine;
}