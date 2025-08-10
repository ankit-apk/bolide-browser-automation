// Advanced Form Intelligence Module V2 - Smart form analysis, learning, and filling
// Uses AI to understand forms, learn patterns, and fill them intelligently

console.log('Advanced Form Intelligence V2 module loaded');

class FormIntelligenceV2 {
    constructor() {
        this.formPatterns = new Map();
        this.fieldMappings = new Map();
        this.learnedData = {};
        this.confidence = {};
        this.initialize();
    }

    async initialize() {
        // Load learned patterns from storage
        try {
            const stored = await chrome.storage.local.get(['formPatterns', 'fieldMappings', 'learnedData']);
            if (stored.formPatterns) {
                this.formPatterns = new Map(stored.formPatterns);
            }
            if (stored.fieldMappings) {
                this.fieldMappings = new Map(stored.fieldMappings);
            }
            if (stored.learnedData) {
                this.learnedData = stored.learnedData;
            }
        } catch (error) {
            console.log('No stored form data found');
        }
    }

    // Enhanced form analysis with ML-like pattern recognition
    analyzeFormsAdvanced() {
        const forms = document.querySelectorAll('form');
        const analysis = {
            forms: [],
            pageContext: this.analyzePageContext(),
            formTypes: [],
            recommendations: []
        };
        
        forms.forEach((form, index) => {
            const formAnalysis = this.analyzeForm(form, index);
            analysis.forms.push(formAnalysis);
            analysis.formTypes.push(formAnalysis.predictedType);
            
            // Generate recommendations
            const recommendation = this.generateRecommendation(formAnalysis);
            analysis.recommendations.push(recommendation);
        });
        
        // Learn from this analysis
        this.learnFromAnalysis(analysis);
        
        return analysis;
    }

    analyzeForm(form, index) {
        const fields = [];
        const inputs = form.querySelectorAll('input, select, textarea, button');
        const formSignature = this.generateFormSignature(form);
        
        inputs.forEach(input => {
            const fieldAnalysis = this.analyzeField(input);
            fields.push(fieldAnalysis);
        });
        
        // Predict form type based on fields
        const predictedType = this.predictFormType(fields);
        
        // Check if we've seen this form before
        const knownPattern = this.formPatterns.get(formSignature);
        
        return {
            index,
            signature: formSignature,
            action: form.action,
            method: form.method,
            fields,
            predictedType,
            confidence: this.calculateFormConfidence(fields),
            knownPattern,
            validationRules: this.extractValidationRules(form),
            submitStrategy: this.determineSubmitStrategy(form)
        };
    }

    analyzeField(input) {
        const analysis = {
            element: input,
            type: input.type || 'text',
            name: input.name,
            id: input.id,
            className: input.className,
            placeholder: input.placeholder,
            required: input.required,
            value: input.value,
            label: this.findLabel(input),
            ariaLabel: input.getAttribute('aria-label'),
            dataAttributes: this.getDataAttributes(input),
            validationPattern: input.pattern,
            minLength: input.minLength,
            maxLength: input.maxLength,
            autoComplete: input.autocomplete,
            purpose: this.detectFieldPurposeAdvanced(input),
            contextClues: this.getContextClues(input),
            confidence: 0
        };
        
        // Calculate field confidence
        analysis.confidence = this.calculateFieldConfidence(analysis);
        
        return analysis;
    }

    detectFieldPurposeAdvanced(input) {
        // Gather all text clues
        const clues = {
            name: (input.name || '').toLowerCase(),
            id: (input.id || '').toLowerCase(),
            className: (input.className || '').toLowerCase(),
            placeholder: (input.placeholder || '').toLowerCase(),
            label: this.findLabel(input).toLowerCase(),
            ariaLabel: (input.getAttribute('aria-label') || '').toLowerCase(),
            autocomplete: (input.autocomplete || '').toLowerCase(),
            type: input.type
        };
        
        // Check autocomplete attribute first (most reliable)
        if (clues.autocomplete) {
            const autocompleteMap = {
                'email': 'email',
                'username': 'username',
                'new-password': 'password',
                'current-password': 'password',
                'given-name': 'firstName',
                'family-name': 'lastName',
                'name': 'fullName',
                'tel': 'phone',
                'street-address': 'address',
                'postal-code': 'zipCode',
                'country': 'country',
                'cc-number': 'creditCard',
                'cc-exp': 'expiryDate',
                'cc-csc': 'cvv'
            };
            
            if (autocompleteMap[clues.autocomplete]) {
                return autocompleteMap[clues.autocomplete];
            }
        }
        
        // Advanced pattern matching with weighted scoring
        const patterns = [
            { purpose: 'email', regex: /email|e-mail|mail|correo|courriel/i, weight: 10 },
            { purpose: 'password', regex: /password|pass|pwd|senha|contraseña/i, weight: 10 },
            { purpose: 'confirmPassword', regex: /confirm.*pass|retype.*pass|pass.*again/i, weight: 9 },
            { purpose: 'username', regex: /username|user.?name|login|usuario/i, weight: 8 },
            { purpose: 'firstName', regex: /first.?name|fname|given.?name|prenom/i, weight: 8 },
            { purpose: 'lastName', regex: /last.?name|lname|surname|family.?name|apellido/i, weight: 8 },
            { purpose: 'fullName', regex: /full.?name|your.?name|nombre.?completo/i, weight: 7 },
            { purpose: 'phone', regex: /phone|mobile|cell|tel|telefono/i, weight: 7 },
            { purpose: 'address', regex: /address|street|addr|direccion/i, weight: 6 },
            { purpose: 'city', regex: /city|town|ciudad/i, weight: 6 },
            { purpose: 'state', regex: /state|province|estado/i, weight: 6 },
            { purpose: 'zipCode', regex: /zip|postal|code/i, weight: 6 },
            { purpose: 'country', regex: /country|nation|pais/i, weight: 6 },
            { purpose: 'creditCard', regex: /card.?number|credit.?card|cc.?num/i, weight: 9 },
            { purpose: 'cvv', regex: /cvv|cvc|security.?code/i, weight: 9 },
            { purpose: 'expiryDate', regex: /exp|expir|validity/i, weight: 8 },
            { purpose: 'search', regex: /search|query|find|buscar|recherche/i, weight: 5 },
            { purpose: 'comment', regex: /comment|message|feedback|comentario/i, weight: 4 },
            { purpose: 'website', regex: /website|url|site|web/i, weight: 4 },
            { purpose: 'company', regex: /company|organization|empresa/i, weight: 4 },
            { purpose: 'jobTitle', regex: /title|position|role|cargo/i, weight: 4 }
        ];
        
        // Score each pattern
        const scores = {};
        const combinedText = Object.values(clues).join(' ');
        
        patterns.forEach(pattern => {
            if (pattern.regex.test(combinedText)) {
                scores[pattern.purpose] = (scores[pattern.purpose] || 0) + pattern.weight;
            }
        });
        
        // Type-specific boosts
        if (clues.type === 'email') scores.email = (scores.email || 0) + 15;
        if (clues.type === 'password') scores.password = (scores.password || 0) + 15;
        if (clues.type === 'tel') scores.phone = (scores.phone || 0) + 10;
        if (clues.type === 'search') scores.search = (scores.search || 0) + 10;
        
        // Find highest scoring purpose
        let maxScore = 0;
        let detectedPurpose = 'unknown';
        
        for (const [purpose, score] of Object.entries(scores)) {
            if (score > maxScore) {
                maxScore = score;
                detectedPurpose = purpose;
            }
        }
        
        // Store confidence for this detection
        this.confidence[`${input.name || input.id}`] = maxScore / 15; // Normalize to 0-1
        
        return detectedPurpose;
    }

    predictFormType(fields) {
        const purposeCounts = {};
        fields.forEach(field => {
            purposeCounts[field.purpose] = (purposeCounts[field.purpose] || 0) + 1;
        });
        
        // Form type detection rules
        if (purposeCounts.email && purposeCounts.password && !purposeCounts.confirmPassword) {
            return 'login';
        }
        if (purposeCounts.email && purposeCounts.password && purposeCounts.confirmPassword) {
            return 'registration';
        }
        if (purposeCounts.creditCard || purposeCounts.cvv) {
            return 'payment';
        }
        if (purposeCounts.search) {
            return 'search';
        }
        if (purposeCounts.email && (purposeCounts.firstName || purposeCounts.fullName)) {
            return 'contact';
        }
        if (purposeCounts.address || purposeCounts.city || purposeCounts.zipCode) {
            return 'shipping';
        }
        if (purposeCounts.comment || purposeCounts.message) {
            return 'feedback';
        }
        if (purposeCounts.email && !purposeCounts.password) {
            return 'newsletter';
        }
        
        return 'generic';
    }

    generateFormSignature(form) {
        // Create unique signature for form recognition
        const fields = form.querySelectorAll('input, select, textarea');
        const fieldSignatures = Array.from(fields).map(f => 
            `${f.type}:${f.name}:${f.id}`
        ).sort();
        
        return btoa(fieldSignatures.join('|')).substring(0, 20);
    }

    getContextClues(input) {
        const clues = [];
        
        // Check surrounding text
        const parent = input.parentElement;
        if (parent) {
            const text = parent.textContent.substring(0, 100);
            clues.push(text);
        }
        
        // Check form heading
        const form = input.closest('form');
        if (form) {
            const heading = form.querySelector('h1, h2, h3, legend');
            if (heading) {
                clues.push(heading.textContent);
            }
        }
        
        return clues;
    }

    calculateFieldConfidence(analysis) {
        let confidence = 0.5; // Base confidence
        
        // Boost confidence based on clues
        if (analysis.autoComplete) confidence += 0.2;
        if (analysis.label) confidence += 0.1;
        if (analysis.ariaLabel) confidence += 0.1;
        if (analysis.purpose !== 'unknown') confidence += 0.1;
        if (analysis.validationPattern) confidence += 0.05;
        
        return Math.min(1.0, confidence);
    }

    calculateFormConfidence(fields) {
        if (fields.length === 0) return 0;
        
        const avgConfidence = fields.reduce((sum, field) => 
            sum + field.confidence, 0) / fields.length;
        
        return avgConfidence;
    }

    extractValidationRules(form) {
        const rules = {};
        const inputs = form.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            const fieldRules = {};
            
            if (input.required) fieldRules.required = true;
            if (input.pattern) fieldRules.pattern = input.pattern;
            if (input.minLength) fieldRules.minLength = input.minLength;
            if (input.maxLength) fieldRules.maxLength = input.maxLength;
            if (input.min) fieldRules.min = input.min;
            if (input.max) fieldRules.max = input.max;
            
            if (Object.keys(fieldRules).length > 0) {
                rules[input.name || input.id] = fieldRules;
            }
        });
        
        return rules;
    }

    determineSubmitStrategy(form) {
        // Find submit elements
        const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
        const buttons = form.querySelectorAll('button:not([type="button"])');
        
        if (submitButton) {
            return {
                type: 'button',
                element: submitButton,
                method: 'click'
            };
        }
        
        if (buttons.length === 1) {
            return {
                type: 'button',
                element: buttons[0],
                method: 'click'
            };
        }
        
        // Check for AJAX forms
        const hasAjaxIndicators = form.hasAttribute('data-ajax') || 
                                 form.className.includes('ajax');
        
        if (hasAjaxIndicators) {
            return {
                type: 'ajax',
                method: 'event'
            };
        }
        
        return {
            type: 'form',
            method: 'submit'
        };
    }

    generateRecommendation(formAnalysis) {
        const recommendations = [];
        
        // Check for missing common fields
        const purposes = formAnalysis.fields.map(f => f.purpose);
        
        if (formAnalysis.predictedType === 'login') {
            if (!purposes.includes('email') && !purposes.includes('username')) {
                recommendations.push('Missing username/email field');
            }
            if (!purposes.includes('password')) {
                recommendations.push('Missing password field');
            }
        }
        
        // Check validation
        const requiredFields = formAnalysis.fields.filter(f => f.required);
        if (requiredFields.length === 0 && formAnalysis.predictedType !== 'search') {
            recommendations.push('No required fields detected');
        }
        
        // Confidence check
        if (formAnalysis.confidence < 0.6) {
            recommendations.push('Low confidence in form analysis');
        }
        
        return {
            formType: formAnalysis.predictedType,
            confidence: formAnalysis.confidence,
            suggestions: recommendations,
            fillStrategy: this.suggestFillStrategy(formAnalysis)
        };
    }

    suggestFillStrategy(formAnalysis) {
        const strategy = {
            order: [],
            timing: 'immediate',
            validation: 'after-each'
        };
        
        // Determine fill order based on form type
        if (formAnalysis.predictedType === 'registration') {
            strategy.order = ['email', 'password', 'confirmPassword', 'firstName', 'lastName'];
            strategy.timing = 'sequential';
            strategy.validation = 'after-all';
        } else if (formAnalysis.predictedType === 'login') {
            strategy.order = ['email', 'username', 'password'];
            strategy.timing = 'immediate';
        } else if (formAnalysis.predictedType === 'payment') {
            strategy.order = ['creditCard', 'expiryDate', 'cvv', 'name', 'address'];
            strategy.timing = 'careful';
            strategy.validation = 'after-each';
        }
        
        return strategy;
    }

    learnFromAnalysis(analysis) {
        // Store form patterns for future recognition
        analysis.forms.forEach(form => {
            if (form.confidence > 0.7) {
                this.formPatterns.set(form.signature, {
                    type: form.predictedType,
                    fields: form.fields.map(f => ({
                        purpose: f.purpose,
                        name: f.name,
                        id: f.id
                    })),
                    learned: Date.now()
                });
            }
        });
        
        // Save learned patterns
        this.saveLearnedData();
    }

    async saveLearnedData() {
        try {
            await chrome.storage.local.set({
                formPatterns: Array.from(this.formPatterns.entries()),
                fieldMappings: Array.from(this.fieldMappings.entries()),
                learnedData: this.learnedData
            });
        } catch (error) {
            console.error('Failed to save learned form data:', error);
        }
    }

    analyzePageContext() {
        const context = {
            url: window.location.href,
            title: document.title,
            domain: window.location.hostname,
            language: document.documentElement.lang || 'en',
            isSecure: window.location.protocol === 'https:',
            hasCSRFToken: !!document.querySelector('meta[name="csrf-token"]'),
            formCount: document.querySelectorAll('form').length
        };
        
        // Detect page type from URL and content
        const urlLower = context.url.toLowerCase();
        const titleLower = context.title.toLowerCase();
        
        if (/login|signin|auth/.test(urlLower) || /login|sign in/.test(titleLower)) {
            context.pageType = 'login';
        } else if (/register|signup|join/.test(urlLower) || /register|sign up/.test(titleLower)) {
            context.pageType = 'registration';
        } else if (/checkout|payment|cart/.test(urlLower)) {
            context.pageType = 'checkout';
        } else if (/search|results/.test(urlLower)) {
            context.pageType = 'search';
        } else if (/contact|support/.test(urlLower)) {
            context.pageType = 'contact';
        }
        
        return context;
    }

    findLabel(input) {
        // Enhanced label finding
        
        // Method 1: Associated label
        if (input.id) {
            const label = document.querySelector(`label[for="${input.id}"]`);
            if (label) return label.textContent.trim();
        }
        
        // Method 2: Parent label
        const parentLabel = input.closest('label');
        if (parentLabel) {
            // Remove the input's own text from label
            const labelText = parentLabel.textContent.replace(input.value, '').trim();
            return labelText;
        }
        
        // Method 3: Previous sibling
        let prev = input.previousElementSibling;
        if (prev) {
            if (prev.tagName === 'LABEL') return prev.textContent.trim();
            if (prev.tagName === 'SPAN' || prev.tagName === 'DIV') {
                return prev.textContent.trim();
            }
        }
        
        // Method 4: Parent container text
        const parent = input.parentElement;
        if (parent) {
            const text = Array.from(parent.childNodes)
                .filter(node => node.nodeType === Node.TEXT_NODE)
                .map(node => node.textContent.trim())
                .join(' ');
            if (text && text.length < 50) return text;
        }
        
        // Method 5: Placeholder as fallback
        if (input.placeholder) return input.placeholder;
        
        return '';
    }

    getDataAttributes(input) {
        const dataAttrs = {};
        Array.from(input.attributes).forEach(attr => {
            if (attr.name.startsWith('data-')) {
                dataAttrs[attr.name] = attr.value;
            }
        });
        return dataAttrs;
    }

    // Smart form filling with learning
    async fillFormIntelligent(formData) {
        console.log('Intelligent form filling with data:', formData);
        
        const analysis = this.analyzeFormsAdvanced();
        let totalFilled = 0;
        
        for (const formAnalysis of analysis.forms) {
            const strategy = formAnalysis.recommendations?.fillStrategy || {};
            const filled = await this.fillFormWithStrategy(formAnalysis, formData, strategy);
            totalFilled += filled;
            
            // Learn from this filling experience
            this.learnFromFilling(formAnalysis, formData, filled > 0);
        }
        
        return {
            success: totalFilled > 0,
            filledCount: totalFilled,
            analysis
        };
    }

    async fillFormWithStrategy(formAnalysis, formData, strategy) {
        let filledCount = 0;
        const timing = strategy.timing || 'immediate';
        
        // Sort fields by strategy order
        let sortedFields = formAnalysis.fields;
        if (strategy.order && strategy.order.length > 0) {
            sortedFields = formAnalysis.fields.sort((a, b) => {
                const aIndex = strategy.order.indexOf(a.purpose);
                const bIndex = strategy.order.indexOf(b.purpose);
                if (aIndex === -1) return 1;
                if (bIndex === -1) return -1;
                return aIndex - bIndex;
            });
        }
        
        for (const field of sortedFields) {
            if (field.purpose === 'unknown') continue;
            
            const value = this.getValueForField(field, formData);
            if (value !== null) {
                const filled = await this.fillFieldIntelligent(field.element, value, timing);
                if (filled) {
                    filledCount++;
                    
                    // Validate after each field if specified
                    if (strategy.validation === 'after-each') {
                        await this.validateField(field.element);
                    }
                }
            }
        }
        
        // Validate all fields if specified
        if (strategy.validation === 'after-all' && filledCount > 0) {
            await this.validateForm(formAnalysis);
        }
        
        return filledCount;
    }

    getValueForField(field, formData) {
        // Direct mapping
        if (formData[field.purpose]) {
            return formData[field.purpose];
        }
        
        // Check alternative names
        const alternativeNames = {
            'email': ['mail', 'emailAddress', 'e-mail'],
            'fullName': ['name', 'full_name'],
            'firstName': ['fname', 'first_name', 'givenName'],
            'lastName': ['lname', 'last_name', 'surname'],
            'phone': ['telephone', 'mobile', 'phoneNumber'],
            'address': ['street', 'streetAddress', 'address1'],
            'zipCode': ['zip', 'postalCode', 'postal_code'],
            'creditCard': ['cardNumber', 'card_number', 'cc']
        };
        
        if (alternativeNames[field.purpose]) {
            for (const altName of alternativeNames[field.purpose]) {
                if (formData[altName]) {
                    return formData[altName];
                }
            }
        }
        
        // Check generic data
        if (formData.genericData && formData.genericData[field.purpose]) {
            return formData.genericData[field.purpose];
        }
        
        // Generate appropriate test data if in test mode
        if (formData.testMode) {
            return this.generateTestData(field.purpose);
        }
        
        return null;
    }

    generateTestData(purpose) {
        const testData = {
            'email': 'test@example.com',
            'password': 'Test123!@#',
            'confirmPassword': 'Test123!@#',
            'firstName': 'John',
            'lastName': 'Doe',
            'fullName': 'John Doe',
            'phone': '555-123-4567',
            'address': '123 Test St',
            'city': 'Test City',
            'state': 'CA',
            'zipCode': '12345',
            'country': 'United States',
            'username': 'testuser123',
            'company': 'Test Company',
            'website': 'https://example.com',
            'jobTitle': 'Tester'
        };
        
        return testData[purpose] || '';
    }

    async fillFieldIntelligent(input, value, timing = 'immediate') {
        try {
            // Focus the field
            input.focus();
            
            // Clear existing value
            if (input.value) {
                input.select();
                await this.simulateKeyPress(input, 'Delete');
            }
            
            if (input.type === 'checkbox' || input.type === 'radio') {
                input.checked = !!value;
                input.dispatchEvent(new Event('change', { bubbles: true }));
            } else if (input.tagName === 'SELECT') {
                // Smart select option matching
                const options = Array.from(input.options);
                const matched = options.find(opt => 
                    opt.value === value || 
                    opt.textContent.trim().toLowerCase() === value.toLowerCase()
                );
                
                if (matched) {
                    input.value = matched.value;
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                }
            } else {
                // Simulate human typing based on timing strategy
                if (timing === 'careful' || timing === 'sequential') {
                    await this.simulateTyping(input, value);
                } else {
                    input.value = value;
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                    input.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
            
            // Blur to trigger validation
            input.blur();
            
            return true;
        } catch (error) {
            console.error('Error filling field:', error);
            return false;
        }
    }

    async simulateTyping(input, text) {
        for (const char of text) {
            input.value += char;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await this.sleep(50 + Math.random() * 100); // Random delay for human-like typing
        }
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }

    async simulateKeyPress(input, key) {
        const keyEvent = new KeyboardEvent('keydown', { key, bubbles: true });
        input.dispatchEvent(keyEvent);
        await this.sleep(10);
        input.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
    }

    async validateField(input) {
        // Trigger field validation
        input.dispatchEvent(new Event('blur', { bubbles: true }));
        await this.sleep(100);
        
        // Check for validation errors
        const isValid = input.validity ? input.validity.valid : true;
        const errorMessage = input.validationMessage;
        
        if (!isValid) {
            console.warn(`Validation failed for ${input.name}: ${errorMessage}`);
        }
        
        return isValid;
    }

    async validateForm(formAnalysis) {
        // Validate all required fields
        const requiredFields = formAnalysis.fields.filter(f => f.required);
        let allValid = true;
        
        for (const field of requiredFields) {
            const isValid = await this.validateField(field.element);
            if (!isValid) allValid = false;
        }
        
        return allValid;
    }

    learnFromFilling(formAnalysis, formData, success) {
        if (success) {
            // Store successful field mappings
            formAnalysis.fields.forEach(field => {
                if (field.purpose !== 'unknown' && formData[field.purpose]) {
                    const key = `${window.location.hostname}_${field.name || field.id}`;
                    this.fieldMappings.set(key, {
                        purpose: field.purpose,
                        confidence: field.confidence,
                        lastUsed: Date.now()
                    });
                }
            });
            
            // Update form pattern confidence
            if (this.formPatterns.has(formAnalysis.signature)) {
                const pattern = this.formPatterns.get(formAnalysis.signature);
                pattern.successCount = (pattern.successCount || 0) + 1;
                pattern.lastSuccess = Date.now();
            }
            
            this.saveLearnedData();
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Smart form submission
    async submitFormIntelligent(formIndex = 0) {
        const analysis = this.analyzeFormsAdvanced();
        if (formIndex >= analysis.forms.length) {
            return { success: false, error: 'Form not found' };
        }
        
        const formAnalysis = analysis.forms[formIndex];
        const strategy = formAnalysis.submitStrategy;
        
        console.log('Submitting form with strategy:', strategy);
        
        try {
            if (strategy.type === 'button' && strategy.element) {
                // Validate before submission
                const isValid = await this.validateForm(formAnalysis);
                if (!isValid) {
                    console.warn('Form validation failed, attempting submission anyway');
                }
                
                strategy.element.click();
                return { success: true, method: 'button-click' };
            } else if (strategy.type === 'form') {
                const form = document.querySelectorAll('form')[formIndex];
                form.submit();
                return { success: true, method: 'form-submit' };
            } else if (strategy.type === 'ajax') {
                // Trigger submit event for AJAX forms
                const form = document.querySelectorAll('form')[formIndex];
                form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                return { success: true, method: 'ajax-submit' };
            }
            
            return { success: false, error: 'No submit strategy found' };
        } catch (error) {
            console.error('Form submission error:', error);
            return { success: false, error: error.message };
        }
    }
}

// Initialize form intelligence
const formIntelligence = new FormIntelligenceV2();

// Enhanced message listener
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    (async () => {
        try {
            switch (request.action) {
                case 'ANALYZE_FORMS':
                    const analysis = formIntelligence.analyzeFormsAdvanced();
                    sendResponse({ success: true, analysis });
                    break;
                    
                case 'FILL_FORM_SMART':
                    const fillResult = await formIntelligence.fillFormIntelligent(request.data);
                    sendResponse(fillResult);
                    break;
                    
                case 'SUBMIT_FORM':
                    const submitResult = await formIntelligence.submitFormIntelligent(request.formIndex || 0);
                    sendResponse(submitResult);
                    break;
                    
                case 'GET_PAGE_STRUCTURE':
                    const structure = {
                        forms: formIntelligence.analyzeFormsAdvanced(),
                        context: formIntelligence.analyzePageContext()
                    };
                    sendResponse({ success: true, data: structure });
                    break;
                    
                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    })();
    
    return true; // Keep channel open for async response
});