// JazzCash Payment Debug Utility
// Use this to test and debug JazzCash payment flows

export function enableJazzCashDebug() {
  if (typeof window !== 'undefined') {
    // Browser environment
    localStorage.setItem('JAZZCASH_DEBUG', 'true');
    console.log('🔧 JazzCash debug mode enabled in browser');
  }
  
  if (typeof process !== 'undefined' && process.env) {
    // Node.js environment
    process.env.JAZZCASH_DEBUG = 'true';
    console.log('🔧 JazzCash debug mode enabled in Node.js');
  }
}

export function disableJazzCashDebug() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('JAZZCASH_DEBUG');
    console.log('🔧 JazzCash debug mode disabled in browser');
  }
  
  if (typeof process !== 'undefined' && process.env) {
    process.env.JAZZCASH_DEBUG = 'false';
    console.log('🔧 JazzCash debug mode disabled in Node.js');
  }
}

export function logJazzCashConfig() {
  console.log('🔍 JazzCash Configuration Status:');
  console.log({
    JAZZCASH_PP_MERCHANT_ID: !!process.env.JAZZCASH_PP_MERCHANT_ID,
    JAZZCASH_PP_PASSWORD: !!process.env.JAZZCASH_PP_PASSWORD,
    JAZZCASH_INTEGRITY_SALT: !!process.env.JAZZCASH_INTEGRITY_SALT,
    JAZZCASH_RETURN_URL: process.env.JAZZCASH_RETURN_URL,
    JAZZCASH_IPN_URL: process.env.JAZZCASH_IPN_URL,
    JAZZCASH_API_URL: process.env.JAZZCASH_API_URL,
    JAZZCASH_DEBUG: process.env.JAZZCASH_DEBUG
  });
}

export async function testJazzCashPayment(testData = {}) {
  const defaultTestData = {
    amount: 500, // 5 PKR
    mobileNumber: "03001234567",
    description: "Test Payment - MedCrossing",
    billReference: `TEST-${Date.now()}`,
    email: "test@medcrossing.com",
    cnic: "3520234567891" // Valid test CNIC for JazzCash sandbox
  };

  const paymentData = { ...defaultTestData, ...testData };
  
  console.log('🧪 Testing JazzCash Payment with data:', paymentData);
  
  try {
    const response = await fetch('/api/create-payment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(paymentData),
    });

    const result = await response.json();
    console.log('📥 JazzCash API Response:', result);
    
    if (!response.ok) {
      console.error('❌ Payment failed:', result.error);
      return { success: false, error: result.error, data: result };
    }
    
    console.log('✅ Payment initiated successfully');
    return { success: true, data: result };
  } catch (error) {
    console.error('❌ Payment test failed:', error);
    return { success: false, error: error.message };
  }
}

// Auto-enable debug mode if we're in development
if (typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
  enableJazzCashDebug();
}

// Make functions available in browser console for testing
if (typeof window !== 'undefined') {
  window.jazzcashDebug = {
    enable: enableJazzCashDebug,
    disable: disableJazzCashDebug,
    logConfig: logJazzCashConfig,
    testPayment: testJazzCashPayment
  };
  
  console.log('🔧 JazzCash debug utilities available at window.jazzcashDebug');
  console.log('   - jazzcashDebug.enable() - Enable debug logging');
  console.log('   - jazzcashDebug.disable() - Disable debug logging');
  console.log('   - jazzcashDebug.logConfig() - Show configuration status');
  console.log('   - jazzcashDebug.testPayment() - Test payment with default data');
}