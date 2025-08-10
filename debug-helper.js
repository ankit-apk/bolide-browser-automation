// Debug Helper - Logs all Gemini responses to help identify issues
// Add this temporarily to smart-engine-v3-fixed.js processResponse method

function debugGeminiResponse(responseText) {
    console.group('🔍 GEMINI RESPONSE DEBUG');
    console.log('Raw response:', responseText);
    
    try {
        // Try to extract JSON
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            console.log('Parsed JSON:', parsed);
            
            if (parsed.action) {
                console.log('Action object:', parsed.action);
                console.log('Action type:', parsed.action.type);
                console.log('Action properties:', Object.keys(parsed.action));
                
                // Check for common issues
                if (!parsed.action.type) {
                    console.error('❌ ACTION MISSING TYPE!');
                }
                
                const validTypes = ['click', 'type', 'navigate', 'scroll', 'wait', 
                                  'press_enter', 'hover', 'fill_form', 'analyze_form',
                                  'switch_tab', 'new_tab', 'close_tab'];
                
                if (parsed.action.type && !validTypes.includes(parsed.action.type)) {
                    console.error(`❌ INVALID ACTION TYPE: "${parsed.action.type}"`);
                    console.log('Valid types are:', validTypes.join(', '));
                }
            } else {
                console.log('No action in response');
            }
        } else {
            console.log('No JSON found in response');
        }
    } catch (error) {
        console.error('Failed to parse response:', error);
    }
    
    console.groupEnd();
}

// Usage: Add this line at the start of processResponse method:
// debugGeminiResponse(responseText);