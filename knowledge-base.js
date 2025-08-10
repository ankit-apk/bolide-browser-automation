// Knowledge Base and Pattern Recognition System
// Stores and manages domain knowledge, patterns, and common web interactions

class KnowledgeBase {
    constructor() {
        this.patterns = new PatternLibrary();
        this.domainKnowledge = new DomainKnowledge();
        this.commonSense = new CommonSenseRules();
        this.webPatterns = new WebPatternRecognizer();
        this.initialized = false;
        this.initialize();
    }

    async initialize() {
        // Load built-in knowledge
        this.patterns.loadBuiltInPatterns();
        this.domainKnowledge.loadDomainRules();
        this.commonSense.loadRules();
        this.webPatterns.loadPatterns();
        
        // Load user-specific knowledge from storage
        await this.loadUserKnowledge();
        
        this.initialized = true;
        console.log('Knowledge base initialized');
    }

    async loadUserKnowledge() {
        try {
            const stored = await chrome.storage.local.get(['userPatterns', 'learnedRules']);
            if (stored.userPatterns) {
                this.patterns.addPatterns(stored.userPatterns);
            }
            if (stored.learnedRules) {
                this.commonSense.addRules(stored.learnedRules);
            }
        } catch (error) {
            console.error('Failed to load user knowledge:', error);
        }
    }

    async queryKnowledge(query, context) {
        const results = {
            patterns: [],
            domainInfo: [],
            commonSense: [],
            webPatterns: [],
            confidence: 0
        };
        
        // Search patterns
        results.patterns = this.patterns.findMatching(query, context);
        
        // Get domain-specific knowledge
        results.domainInfo = this.domainKnowledge.getRelevant(context.url);
        
        // Apply common sense rules
        results.commonSense = this.commonSense.apply(query, context);
        
        // Recognize web patterns
        results.webPatterns = this.webPatterns.recognize(context);
        
        // Calculate overall confidence
        results.confidence = this.calculateConfidence(results);
        
        return results;
    }

    calculateConfidence(results) {
        let confidence = 0.5; // Base confidence
        
        if (results.patterns.length > 0) confidence += 0.2;
        if (results.domainInfo.length > 0) confidence += 0.15;
        if (results.commonSense.length > 0) confidence += 0.1;
        if (results.webPatterns.length > 0) confidence += 0.05;
        
        return Math.min(1.0, confidence);
    }

    async learn(experience) {
        // Learn from successful experiences
        if (experience.success) {
            // Extract pattern
            const pattern = this.extractPattern(experience);
            if (pattern) {
                this.patterns.addPattern(pattern);
            }
            
            // Update domain knowledge
            if (experience.url) {
                this.domainKnowledge.update(experience.url, experience);
            }
            
            // Learn new rules
            const rule = this.extractRule(experience);
            if (rule) {
                this.commonSense.addRule(rule);
            }
            
            // Save learned knowledge
            await this.saveLearnedKnowledge();
        }
    }

    extractPattern(experience) {
        if (!experience.action || !experience.result) return null;
        
        return {
            id: crypto.randomUUID(),
            trigger: experience.context,
            action: experience.action,
            outcome: experience.result,
            confidence: 0.7,
            uses: 1,
            lastUsed: Date.now()
        };
    }

    extractRule(experience) {
        // Extract general rules from specific experiences
        const rule = {
            id: crypto.randomUUID(),
            condition: this.generalizeCondition(experience.context),
            action: this.generalizeAction(experience.action),
            confidence: 0.6,
            source: 'learned'
        };
        
        return rule;
    }

    generalizeCondition(context) {
        // Convert specific context to general condition
        return {
            pageType: this.identifyPageType(context.url),
            hasForm: context.hasForm,
            hasButtons: context.hasButtons
        };
    }

    generalizeAction(action) {
        // Remove specific details from action
        return {
            type: action.type,
            target: action.selector ? 'element' : null
        };
    }

    identifyPageType(url) {
        if (!url) return 'unknown';
        
        const patterns = {
            'login': /login|signin|auth/i,
            'register': /register|signup|join/i,
            'checkout': /checkout|payment|cart/i,
            'search': /search|results|query/i,
            'profile': /profile|account|settings/i,
            'article': /article|post|blog|news/i
        };
        
        for (const [type, pattern] of Object.entries(patterns)) {
            if (pattern.test(url)) return type;
        }
        
        return 'general';
    }

    async saveLearnedKnowledge() {
        try {
            await chrome.storage.local.set({
                userPatterns: this.patterns.getUserPatterns(),
                learnedRules: this.commonSense.getLearnedRules()
            });
        } catch (error) {
            console.error('Failed to save learned knowledge:', error);
        }
    }
}

// Pattern Library
class PatternLibrary {
    constructor() {
        this.patterns = new Map();
        this.categories = {
            navigation: [],
            forms: [],
            interaction: [],
            extraction: []
        };
    }

    loadBuiltInPatterns() {
        // Navigation patterns
        this.addPattern({
            id: 'nav_menu',
            name: 'Navigation menu',
            selector: ['nav', '.nav', '#navigation', '[role="navigation"]'],
            category: 'navigation',
            confidence: 0.9
        });
        
        // Form patterns
        this.addPattern({
            id: 'login_form',
            name: 'Login form',
            indicators: ['email', 'password', 'username', 'login', 'sign in'],
            fields: {
                username: ['#username', '#email', '[name="email"]', '[type="email"]'],
                password: ['#password', '[name="password"]', '[type="password"]']
            },
            submitButton: ['button[type="submit"]', '.login-button', '#login-btn'],
            category: 'forms',
            confidence: 0.85
        });
        
        this.addPattern({
            id: 'search_form',
            name: 'Search form',
            indicators: ['search', 'query', 'find'],
            fields: {
                query: ['#search', '[name="q"]', '[name="search"]', '[type="search"]']
            },
            submitButton: ['button[type="submit"]', '.search-button'],
            category: 'forms',
            confidence: 0.8
        });
        
        // Interaction patterns
        this.addPattern({
            id: 'cookie_banner',
            name: 'Cookie consent banner',
            indicators: ['cookie', 'consent', 'privacy'],
            acceptButton: ['#accept', '.accept', '[id*="accept"]', 'button:contains("Accept")'],
            category: 'interaction',
            confidence: 0.75
        });
        
        this.addPattern({
            id: 'modal_close',
            name: 'Modal close button',
            selector: ['.close', '.modal-close', '[aria-label="Close"]', 'button[class*="close"]'],
            category: 'interaction',
            confidence: 0.7
        });
        
        // E-commerce patterns
        this.addPattern({
            id: 'add_to_cart',
            name: 'Add to cart button',
            selector: ['.add-to-cart', '#add-to-cart', 'button:contains("Add to Cart")', '[class*="cart"]'],
            category: 'interaction',
            confidence: 0.8
        });
        
        this.addPattern({
            id: 'checkout',
            name: 'Checkout process',
            steps: [
                { action: 'click', target: 'cart' },
                { action: 'click', target: 'checkout' },
                { action: 'fill_form', target: 'shipping' },
                { action: 'fill_form', target: 'payment' },
                { action: 'click', target: 'place_order' }
            ],
            category: 'interaction',
            confidence: 0.75
        });
    }

    addPattern(pattern) {
        this.patterns.set(pattern.id, pattern);
        if (pattern.category && this.categories[pattern.category]) {
            this.categories[pattern.category].push(pattern.id);
        }
    }

    addPatterns(patterns) {
        patterns.forEach(p => this.addPattern(p));
    }

    findMatching(query, context) {
        const matches = [];
        
        this.patterns.forEach(pattern => {
            const score = this.calculateMatchScore(pattern, query, context);
            if (score > 0.5) {
                matches.push({ ...pattern, score });
            }
        });
        
        return matches.sort((a, b) => b.score - a.score);
    }

    calculateMatchScore(pattern, query, context) {
        let score = 0;
        const queryLower = query.toLowerCase();
        
        // Check if pattern name or indicators match query
        if (pattern.name && pattern.name.toLowerCase().includes(queryLower)) {
            score += 0.3;
        }
        
        if (pattern.indicators) {
            const matchingIndicators = pattern.indicators.filter(ind => 
                queryLower.includes(ind.toLowerCase())
            );
            score += (matchingIndicators.length / pattern.indicators.length) * 0.4;
        }
        
        // Check if pattern is relevant to current context
        if (context.url && pattern.domain) {
            if (context.url.includes(pattern.domain)) {
                score += 0.2;
            }
        }
        
        // Apply confidence factor
        score *= pattern.confidence || 1.0;
        
        return score;
    }

    getUserPatterns() {
        return Array.from(this.patterns.values()).filter(p => p.source === 'user');
    }
}

// Domain Knowledge
class DomainKnowledge {
    constructor() {
        this.domains = new Map();
        this.globalRules = [];
    }

    loadDomainRules() {
        // Amazon
        this.addDomain('amazon.com', {
            searchBox: '#twotabsearchtextbox',
            searchButton: '#nav-search-submit-button',
            addToCart: '#add-to-cart-button',
            checkout: '#sc-buy-box-ptc-button',
            signIn: '#nav-link-accountList',
            patterns: {
                productPage: /\/dp\/|\/gp\/product\//,
                cart: /\/cart/,
                checkout: /\/checkout/
            }
        });
        
        // Google
        this.addDomain('google.com', {
            searchBox: '[name="q"]',
            searchButton: '[name="btnK"]',
            luckyButton: '[name="btnI"]',
            patterns: {
                searchResults: /\/search\?/,
                maps: /\/maps/
            }
        });
        
        // GitHub
        this.addDomain('github.com', {
            searchBox: '[name="q"]',
            signIn: 'a[href="/login"]',
            newRepo: 'a[href="/new"]',
            patterns: {
                repository: /\/[\w-]+\/[\w-]+$/,
                profile: /\/[\w-]+$/,
                issues: /\/issues/
            }
        });
        
        // Generic patterns
        this.globalRules = [
            {
                pattern: /login|signin/i,
                elements: {
                    username: ['#username', '#email', '[name="username"]', '[name="email"]'],
                    password: ['#password', '[name="password"]'],
                    submit: ['button[type="submit"]', '.login-button']
                }
            },
            {
                pattern: /register|signup/i,
                elements: {
                    email: ['#email', '[name="email"]', '[type="email"]'],
                    password: ['#password', '[name="password"]'],
                    confirmPassword: ['#confirm-password', '[name="confirm_password"]'],
                    submit: ['button[type="submit"]', '.register-button']
                }
            }
        ];
    }

    addDomain(domain, knowledge) {
        this.domains.set(domain, knowledge);
    }

    getRelevant(url) {
        if (!url) return [];
        
        const urlObj = new URL(url);
        const domain = urlObj.hostname.replace('www.', '');
        
        const relevant = [];
        
        // Get domain-specific knowledge
        if (this.domains.has(domain)) {
            relevant.push({
                type: 'domain',
                domain,
                knowledge: this.domains.get(domain)
            });
        }
        
        // Apply global rules
        this.globalRules.forEach(rule => {
            if (rule.pattern.test(url)) {
                relevant.push({
                    type: 'global',
                    rule: rule
                });
            }
        });
        
        return relevant;
    }

    update(url, experience) {
        const urlObj = new URL(url);
        const domain = urlObj.hostname.replace('www.', '');
        
        if (!this.domains.has(domain)) {
            this.domains.set(domain, {});
        }
        
        const domainKnowledge = this.domains.get(domain);
        
        // Update with new knowledge
        if (experience.selector && experience.action) {
            const actionType = experience.action.type;
            if (!domainKnowledge[actionType]) {
                domainKnowledge[actionType] = [];
            }
            
            if (!domainKnowledge[actionType].includes(experience.selector)) {
                domainKnowledge[actionType].push(experience.selector);
            }
        }
    }
}

// Common Sense Rules
class CommonSenseRules {
    constructor() {
        this.rules = [];
        this.learnedRules = [];
    }

    loadRules() {
        this.rules = [
            {
                id: 'login_before_action',
                condition: (task, context) => {
                    return task.includes('buy') || task.includes('purchase') || task.includes('checkout');
                },
                advice: 'Ensure user is logged in before attempting purchase',
                priority: 1
            },
            {
                id: 'wait_after_submit',
                condition: (task, context) => {
                    return context.lastAction === 'submit' || context.lastAction === 'click';
                },
                advice: 'Wait for page to load after form submission',
                priority: 2
            },
            {
                id: 'fill_required_fields',
                condition: (task, context) => {
                    return task.includes('form') || task.includes('fill');
                },
                advice: 'Fill all required fields before submitting form',
                priority: 1
            },
            {
                id: 'handle_popups',
                condition: (task, context) => {
                    return context.hasModal || context.hasPopup;
                },
                advice: 'Close popups or modals before proceeding',
                priority: 1
            },
            {
                id: 'scroll_to_element',
                condition: (task, context) => {
                    return context.elementNotVisible;
                },
                advice: 'Scroll to make element visible before interacting',
                priority: 1
            },
            {
                id: 'accept_cookies',
                condition: (task, context) => {
                    return context.hasCookieBanner;
                },
                advice: 'Accept cookie consent if blocking interaction',
                priority: 2
            },
            {
                id: 'verify_url',
                condition: (task, context) => {
                    return task.includes('navigate') || task.includes('go to');
                },
                advice: 'Verify URL is complete and valid before navigation',
                priority: 1
            },
            {
                id: 'save_form_data',
                condition: (task, context) => {
                    return task.includes('fill') && task.includes('long');
                },
                advice: 'Save form data periodically to prevent loss',
                priority: 3
            }
        ];
    }

    apply(task, context) {
        const applicable = [];
        
        [...this.rules, ...this.learnedRules].forEach(rule => {
            if (rule.condition(task, context)) {
                applicable.push({
                    rule: rule.id,
                    advice: rule.advice,
                    priority: rule.priority || 5
                });
            }
        });
        
        return applicable.sort((a, b) => a.priority - b.priority);
    }

    addRule(rule) {
        this.learnedRules.push({
            ...rule,
            id: rule.id || crypto.randomUUID(),
            source: 'learned'
        });
    }

    addRules(rules) {
        rules.forEach(r => this.addRule(r));
    }

    getLearnedRules() {
        return this.learnedRules;
    }
}

// Web Pattern Recognizer
class WebPatternRecognizer {
    constructor() {
        this.patterns = [];
    }

    loadPatterns() {
        this.patterns = [
            {
                name: 'pagination',
                identify: (context) => {
                    const indicators = ['next', 'previous', 'page', '1', '2', '3'];
                    return indicators.some(ind => context.pageContent?.includes(ind));
                },
                handle: () => ({
                    type: 'pagination',
                    actions: ['click_next', 'select_page']
                })
            },
            {
                name: 'infinite_scroll',
                identify: (context) => {
                    return context.hasInfiniteScroll || context.scrollHeight > context.clientHeight * 2;
                },
                handle: () => ({
                    type: 'infinite_scroll',
                    actions: ['scroll_down', 'wait_for_load']
                })
            },
            {
                name: 'multi_step_form',
                identify: (context) => {
                    const indicators = ['step', 'next', 'back', 'review'];
                    return indicators.filter(ind => context.pageContent?.includes(ind)).length > 2;
                },
                handle: () => ({
                    type: 'multi_step',
                    actions: ['fill_current_step', 'click_next', 'repeat']
                })
            },
            {
                name: 'captcha',
                identify: (context) => {
                    const indicators = ['captcha', 'recaptcha', 'verify you are human'];
                    return indicators.some(ind => context.pageContent?.toLowerCase().includes(ind));
                },
                handle: () => ({
                    type: 'captcha',
                    actions: ['notify_user', 'wait_for_solve']
                })
            },
            {
                name: 'session_timeout',
                identify: (context) => {
                    const indicators = ['session expired', 'timeout', 'please login again'];
                    return indicators.some(ind => context.pageContent?.toLowerCase().includes(ind));
                },
                handle: () => ({
                    type: 'session_timeout',
                    actions: ['re_login', 'restore_context']
                })
            }
        ];
    }

    recognize(context) {
        const recognized = [];
        
        this.patterns.forEach(pattern => {
            if (pattern.identify(context)) {
                recognized.push({
                    name: pattern.name,
                    ...pattern.handle()
                });
            }
        });
        
        return recognized;
    }
}

// Export for use in extension
if (typeof module !== 'undefined' && module.exports) {
    module.exports = KnowledgeBase;
}