// JazzCash Debug Helper
// Simple diagnostic functions to help debug variable initialization issues

export function debugJazzCashEnvironment() {
  try {
    
    // Check if we're in browser or server
    const isServer = typeof window === 'undefined';
    
    // Check Node.js version if server
    if (isServer && typeof process !== 'undefined') {
    }
    
    // Test basic crypto availability
    if (isServer) {
      try {
        const crypto = require('crypto');
        const testHash = crypto.createHash('md5').update('test').digest('hex');
      } catch (cryptoError) {
        console.error("[JazzCash Debug] ❌ Crypto error:", cryptoError.message);
      }
    }
    
    // Test basic function availability
    try {
      const testDate = new Date();
      
      const testString = "12345".replace(/[^0-9]/g, '');
      
      const testArray = ['a', 'b', 'c'].filter(x => x !== 'b');
    } catch (basicError) {
      console.error("[JazzCash Debug] ❌ Basic function error:", basicError.message);
    }
    
    return true;
  } catch (error) {
    console.error("[JazzCash Debug] ❌ Environment check failed:", error.message);
    return false;
  }
}

export function testBasicJazzCashFunctions() {
  try {
    
    // Test formatCNIC with minimal logic
    const testCnic = "345678";
    const cleanedCnic = String(testCnic).replace(/[^0-9]/g, '');
    
    // Test date formatting
    const testDate = new Date();
    const yyyy = testDate.getUTCFullYear();
    const mm = `${testDate.getUTCMonth() + 1}`.padStart(2, "0");
    const dd = `${testDate.getUTCDate()}`.padStart(2, "0");
    const formatted = `${yyyy}${mm}${dd}`;
    
    // Test amount normalization
    const testAmount = 28;
    const normalized = Math.round(testAmount * 100).toString().padStart(12, "0");
    
    return true;
  } catch (error) {
    console.error("[JazzCash Debug] ❌ Basic function test failed:", error.message);
    console.error("[JazzCash Debug] ❌ Stack:", error.stack);
    return false;
  }
}