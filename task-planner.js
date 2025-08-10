// Advanced Task Planner with Decomposition and Recovery
// Handles complex task planning, execution monitoring, and failure recovery

class TaskPlanner {
    constructor() {
        this.currentPlan = null;
        this.executionStack = [];
        this.completedTasks = new Set();
        this.failedTasks = new Map();
        this.taskDependencies = new Map();
        this.recoveryStrategies = new RecoveryManager();
        this.maxRetries = 3;
    }

    async planTask(taskDescription, context, memoryManager, reasoningEngine) {
        console.log(`Planning task: ${taskDescription}`);
        
        // Create task hierarchy
        const rootTask = {
            id: crypto.randomUUID(),
            description: taskDescription,
            type: 'composite',
            status: 'pending',
            context,
            subtasks: [],
            dependencies: [],
            priority: 1,
            estimatedSteps: 0
        };
        
        // Decompose task into subtasks
        const decomposed = await this.decomposeTask(rootTask, memoryManager, reasoningEngine);
        
        // Build dependency graph
        const dependencyGraph = this.buildDependencyGraph(decomposed);
        
        // Optimize execution order
        const optimizedPlan = this.optimizeExecutionOrder(dependencyGraph);
        
        // Generate recovery strategies
        this.generateRecoveryStrategies(optimizedPlan);
        
        this.currentPlan = {
            id: crypto.randomUUID(),
            rootTask,
            tasks: optimizedPlan,
            dependencyGraph,
            createdAt: Date.now(),
            status: 'ready'
        };
        
        return this.currentPlan;
    }

    async decomposeTask(task, memoryManager, reasoningEngine) {
        const subtasks = [];
        
        // Use reasoning engine to understand task
        const reasoning = await reasoningEngine.reason(task.description, task.context, memoryManager);
        
        // Extract steps from reasoning
        if (reasoning.steps && reasoning.steps.length > 0) {
            reasoning.steps.forEach((step, index) => {
                subtasks.push({
                    id: crypto.randomUUID(),
                    parentId: task.id,
                    description: step.description || `Step ${index + 1}`,
                    action: step.action,
                    type: 'atomic',
                    status: 'pending',
                    order: index,
                    dependencies: step.subtaskId > 0 ? [reasoning.steps[step.subtaskId - 1].id] : [],
                    preconditions: step.preconditions || [],
                    expectedOutcome: step.expectedOutcome,
                    retryCount: 0
                });
            });
        } else {
            // Fallback: Use pattern-based decomposition
            subtasks.push(...this.patternBasedDecomposition(task));
        }
        
        // Check memory for similar task decompositions
        if (memoryManager) {
            const similarTasks = await memoryManager.findApplicableProcedures({
                task: task.description,
                url: task.context.url
            });
            
            if (similarTasks.length > 0) {
                // Merge learned patterns with current decomposition
                this.mergeLearnedPatterns(subtasks, similarTasks[0]);
            }
        }
        
        task.subtasks = subtasks;
        task.estimatedSteps = subtasks.length;
        
        return task;
    }

    patternBasedDecomposition(task) {
        const patterns = [
            {
                pattern: /navigate.*?(?:and|then).*?click/i,
                decompose: (desc) => [
                    { action: 'navigate', description: 'Navigate to page' },
                    { action: 'wait', description: 'Wait for page load' },
                    { action: 'click', description: 'Click target element' }
                ]
            },
            {
                pattern: /fill.*?form.*?submit/i,
                decompose: (desc) => [
                    { action: 'analyze_form', description: 'Analyze form fields' },
                    { action: 'fill_form', description: 'Fill form data' },
                    { action: 'click', description: 'Submit form' },
                    { action: 'wait', description: 'Wait for response' }
                ]
            },
            {
                pattern: /search.*?for.*?click/i,
                decompose: (desc) => [
                    { action: 'type', description: 'Enter search query' },
                    { action: 'press_enter', description: 'Submit search' },
                    { action: 'wait', description: 'Wait for results' },
                    { action: 'click', description: 'Click on result' }
                ]
            }
        ];
        
        const subtasks = [];
        const desc = task.description;
        
        for (const pattern of patterns) {
            if (pattern.pattern.test(desc)) {
                const steps = pattern.decompose(desc);
                steps.forEach((step, index) => {
                    subtasks.push({
                        id: crypto.randomUUID(),
                        parentId: task.id,
                        ...step,
                        type: 'atomic',
                        status: 'pending',
                        order: index,
                        dependencies: index > 0 ? [subtasks[index - 1].id] : [],
                        retryCount: 0
                    });
                });
                break;
            }
        }
        
        // If no pattern matches, create a generic exploration task
        if (subtasks.length === 0) {
            subtasks.push({
                id: crypto.randomUUID(),
                parentId: task.id,
                action: 'analyze',
                description: 'Analyze and execute task',
                type: 'atomic',
                status: 'pending',
                order: 0,
                dependencies: [],
                retryCount: 0
            });
        }
        
        return subtasks;
    }

    mergeLearnedPatterns(subtasks, learnedProcedure) {
        // Enhance subtasks with learned optimizations
        if (learnedProcedure.steps) {
            learnedProcedure.steps.forEach(learnedStep => {
                const matchingSubtask = subtasks.find(st => 
                    st.action === learnedStep.type || 
                    st.description.includes(learnedStep.description)
                );
                
                if (matchingSubtask) {
                    // Enhance with learned details
                    if (learnedStep.selector) {
                        matchingSubtask.selector = learnedStep.selector;
                    }
                    if (learnedStep.optimization) {
                        matchingSubtask.optimization = learnedStep.optimization;
                    }
                }
            });
        }
    }

    buildDependencyGraph(task) {
        const graph = new Map();
        
        const addToGraph = (t) => {
            graph.set(t.id, {
                task: t,
                dependencies: new Set(t.dependencies || []),
                dependents: new Set()
            });
            
            if (t.subtasks) {
                t.subtasks.forEach(st => addToGraph(st));
            }
        };
        
        addToGraph(task);
        
        // Build dependent relationships
        graph.forEach((node, id) => {
            node.dependencies.forEach(depId => {
                const depNode = graph.get(depId);
                if (depNode) {
                    depNode.dependents.add(id);
                }
            });
        });
        
        return graph;
    }

    optimizeExecutionOrder(dependencyGraph) {
        const ordered = [];
        const visited = new Set();
        const visiting = new Set();
        
        // Topological sort with priority consideration
        const visit = (nodeId) => {
            if (visited.has(nodeId)) return;
            if (visiting.has(nodeId)) {
                console.warn('Circular dependency detected');
                return;
            }
            
            visiting.add(nodeId);
            const node = dependencyGraph.get(nodeId);
            
            if (node) {
                // Visit dependencies first
                node.dependencies.forEach(depId => visit(depId));
                
                ordered.push(node.task);
                visited.add(nodeId);
            }
            visiting.delete(nodeId);
        };
        
        // Start with root tasks (no dependencies)
        dependencyGraph.forEach((node, id) => {
            if (node.dependencies.size === 0) {
                visit(id);
            }
        });
        
        // Handle any unvisited nodes
        dependencyGraph.forEach((node, id) => {
            if (!visited.has(id)) {
                visit(id);
            }
        });
        
        return ordered;
    }

    generateRecoveryStrategies(tasks) {
        tasks.forEach(task => {
            const strategies = this.recoveryStrategies.getStrategiesForAction(task.action);
            task.recoveryStrategies = strategies;
        });
    }

    async executeNext() {
        if (!this.currentPlan || this.currentPlan.status === 'completed') {
            return null;
        }
        
        // Find next executable task
        const nextTask = this.findNextExecutableTask();
        
        if (!nextTask) {
            // Check if plan is complete or stuck
            if (this.isP lanComplete()) {
                this.currentPlan.status = 'completed';
                return { complete: true };
            } else {
                // Plan is stuck, need recovery
                return { stuck: true, reason: 'No executable tasks available' };
            }
        }
        
        return nextTask;
    }

    findNextExecutableTask() {
        if (!this.currentPlan) return null;
        
        for (const task of this.currentPlan.tasks) {
            if (task.status === 'pending' && this.areDependenciesMet(task)) {
                return task;
            }
        }
        
        return null;
    }

    areDependenciesMet(task) {
        if (!task.dependencies || task.dependencies.length === 0) {
            return true;
        }
        
        return task.dependencies.every(depId => 
            this.completedTasks.has(depId)
        );
    }

    async markTaskComplete(taskId, result) {
        const task = this.findTaskById(taskId);
        if (task) {
            task.status = 'completed';
            task.result = result;
            task.completedAt = Date.now();
            this.completedTasks.add(taskId);
            
            // Update dependent tasks
            this.updateDependentTasks(taskId);
        }
    }

    async markTaskFailed(taskId, error) {
        const task = this.findTaskById(taskId);
        if (task) {
            task.status = 'failed';
            task.error = error;
            task.failedAt = Date.now();
            
            if (!this.failedTasks.has(taskId)) {
                this.failedTasks.set(taskId, []);
            }
            this.failedTasks.get(taskId).push({ error, timestamp: Date.now() });
            
            // Attempt recovery
            const recovered = await this.attemptRecovery(task);
            if (!recovered) {
                // Mark dependent tasks as blocked
                this.blockDependentTasks(taskId);
            }
        }
    }

    async attemptRecovery(task) {
        if (task.retryCount >= this.maxRetries) {
            console.log(`Max retries reached for task ${task.id}`);
            return false;
        }
        
        task.retryCount++;
        
        // Try recovery strategies
        if (task.recoveryStrategies && task.recoveryStrategies.length > 0) {
            const strategy = task.recoveryStrategies[Math.min(task.retryCount - 1, task.recoveryStrategies.length - 1)];
            
            console.log(`Attempting recovery strategy: ${strategy.name}`);
            
            // Apply recovery strategy
            const recovered = await this.applyRecoveryStrategy(task, strategy);
            
            if (recovered) {
                task.status = 'pending'; // Reset to pending for retry
                return true;
            }
        }
        
        return false;
    }

    async applyRecoveryStrategy(task, strategy) {
        switch (strategy.type) {
            case 'retry':
                // Simple retry with same parameters
                await this.sleep(strategy.delay || 1000);
                return true;
                
            case 'alternative_selector':
                // Try alternative selector
                if (task.action && strategy.alternativeSelector) {
                    task.action.selector = strategy.alternativeSelector;
                    return true;
                }
                break;
                
            case 'wait_and_retry':
                // Wait longer before retry
                await this.sleep(strategy.delay || 3000);
                return true;
                
            case 'refresh_and_retry':
                // Add refresh step before retry
                this.insertTask({
                    id: crypto.randomUUID(),
                    parentId: task.parentId,
                    action: { type: 'refresh' },
                    description: 'Refresh page',
                    type: 'atomic',
                    status: 'pending',
                    order: task.order - 0.5,
                    dependencies: task.dependencies
                }, task);
                return true;
                
            case 'decompose':
                // Break task into smaller subtasks
                const subtasks = this.patternBasedDecomposition(task);
                this.replaceTask(task, subtasks);
                return true;
                
            default:
                return false;
        }
    }

    insertTask(newTask, beforeTask) {
        const index = this.currentPlan.tasks.findIndex(t => t.id === beforeTask.id);
        if (index !== -1) {
            this.currentPlan.tasks.splice(index, 0, newTask);
            // Update dependencies
            beforeTask.dependencies = [newTask.id];
        }
    }

    replaceTask(oldTask, newTasks) {
        const index = this.currentPlan.tasks.findIndex(t => t.id === oldTask.id);
        if (index !== -1) {
            // Preserve dependencies
            if (newTasks.length > 0) {
                newTasks[0].dependencies = oldTask.dependencies;
                const lastNewTask = newTasks[newTasks.length - 1];
                
                // Update tasks that depended on old task
                this.currentPlan.tasks.forEach(t => {
                    if (t.dependencies && t.dependencies.includes(oldTask.id)) {
                        t.dependencies = t.dependencies.map(d => 
                            d === oldTask.id ? lastNewTask.id : d
                        );
                    }
                });
            }
            
            this.currentPlan.tasks.splice(index, 1, ...newTasks);
        }
    }

    updateDependentTasks(completedTaskId) {
        // Update tasks that were waiting for this task
        if (this.currentPlan) {
            this.currentPlan.tasks.forEach(task => {
                if (task.dependencies && task.dependencies.includes(completedTaskId)) {
                    // Check if all dependencies are now met
                    if (this.areDependenciesMet(task) && task.status === 'blocked') {
                        task.status = 'pending';
                    }
                }
            });
        }
    }

    blockDependentTasks(failedTaskId) {
        if (this.currentPlan) {
            this.currentPlan.tasks.forEach(task => {
                if (task.dependencies && task.dependencies.includes(failedTaskId)) {
                    task.status = 'blocked';
                    task.blockedBy = failedTaskId;
                }
            });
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
        const blocked = this.currentPlan.tasks.filter(t => t.status === 'blocked').length;
        const pending = this.currentPlan.tasks.filter(t => t.status === 'pending').length;
        
        return {
            total,
            completed,
            failed,
            blocked,
            pending,
            progress: completed / total,
            canContinue: pending > 0 && failed === 0
        };
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Recovery Strategy Manager
class RecoveryManager {
    constructor() {
        this.strategies = this.initializeStrategies();
    }

    initializeStrategies() {
        return {
            click: [
                { name: 'retry', type: 'retry', delay: 500 },
                { name: 'wait_and_retry', type: 'wait_and_retry', delay: 2000 },
                { name: 'alternative_selector', type: 'alternative_selector' },
                { name: 'refresh_and_retry', type: 'refresh_and_retry' }
            ],
            type: [
                { name: 'retry', type: 'retry', delay: 500 },
                { name: 'clear_and_retry', type: 'clear_field' },
                { name: 'click_field_first', type: 'click_then_type' }
            ],
            navigate: [
                { name: 'retry', type: 'retry', delay: 1000 },
                { name: 'wait_and_retry', type: 'wait_and_retry', delay: 3000 },
                { name: 'refresh', type: 'refresh_and_retry' }
            ],
            fill_form: [
                { name: 'retry', type: 'retry', delay: 500 },
                { name: 'decompose', type: 'decompose' },
                { name: 'field_by_field', type: 'sequential_fill' }
            ],
            default: [
                { name: 'retry', type: 'retry', delay: 1000 },
                { name: 'wait_and_retry', type: 'wait_and_retry', delay: 3000 },
                { name: 'decompose', type: 'decompose' }
            ]
        };
    }

    getStrategiesForAction(action) {
        if (!action) return this.strategies.default;
        
        const actionType = typeof action === 'string' ? action : action.type;
        return this.strategies[actionType] || this.strategies.default;
    }

    addCustomStrategy(actionType, strategy) {
        if (!this.strategies[actionType]) {
            this.strategies[actionType] = [];
        }
        this.strategies[actionType].push(strategy);
    }
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TaskPlanner;
}