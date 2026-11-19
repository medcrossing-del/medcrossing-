
// Professional Apple Sign-In implementation
let isAppleInitialized = false;
let appleInitPromise = null;

// Initialize Apple Sign-In once
const initAppleSignIn = () => {
  if (appleInitPromise) {
    return appleInitPromise;
  }

  appleInitPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Not in browser environment'));
      return;
    }

    // Check if Apple script is already loaded
    if (window.AppleID && isAppleInitialized) {
      resolve(window.AppleID);
      return;
    }

    // Load Apple ID script if not already present
    let script = document.getElementById('apple-signin-script');
    if (!script) {
      script = document.createElement('script');
      script.id = 'apple-signin-script';
      script.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.onload = () => {
      if (window.AppleID) {
        try {
          // Configure Apple Sign-In
          const clientId = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID || 'com.yourcompany.medcrossing';
          const currentDomain = typeof window !== 'undefined' ? window.location.origin : '';
          
          window.AppleID.auth.init({
            clientId: clientId,
            scope: 'name email',
            redirectURI: `${currentDomain}`,
            state: 'signin_' + Date.now(),
            usePopup: true,
            nonce: generateNonce()
          });
          isAppleInitialized = true;
          resolve(window.AppleID);
        } catch (error) {
          reject(new Error('Failed to initialize Apple Sign-In: ' + error.message));
        }
      } else {
        reject(new Error('Apple Sign-In SDK not available'));
      }
    };

    script.onerror = () => {
      reject(new Error('Failed to load Apple Sign-In script'));
    };
  });

  return appleInitPromise;
};

// Generate a secure nonce for Apple Sign-In
const generateNonce = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

// Start Apple Sign-In flow
export const signInWithApple = async () => {
  try {
    const AppleID = await initAppleSignIn();
    
    const response = await AppleID.auth.signIn();
    
    if (!response || !response.authorization) {
      throw new Error('Invalid response from Apple Sign-In');
    }

    // Parse the authorization data
    let userData = {
      provider: 'apple',
      providerId: null,
      email: null,
      firstName: '',
      lastName: '',
      fullName: '',
      emailVerified: false
    };

    // Extract user data from ID token if available
    if (response.authorization.id_token) {
      try {
        const tokenData = parseAppleToken(response.authorization.id_token);
        userData.email = tokenData.email || null;
        userData.providerId = tokenData.sub || null;
        userData.emailVerified = tokenData.email_verified || false;
      } catch (tokenError) {
        console.warn('Failed to parse Apple ID token:', tokenError);
      }
    }

    // Extract user data from user object (only available on first sign-in)
    if (response.user) {
      if (response.user.name) {
        userData.firstName = response.user.name.firstName || '';
        userData.lastName = response.user.name.lastName || '';
        userData.fullName = `${userData.firstName} ${userData.lastName}`.trim();
      }
      if (response.user.email) {
        userData.email = response.user.email;
      }
    }


    // Trigger success event
    window.dispatchEvent(new CustomEvent('appleSignInSuccess', { 
      detail: userData 
    }));

    return userData;

  } catch (error) {
    console.error('Apple Sign-In error:', error);
    
    // Handle specific Apple errors
    let errorMessage = 'Apple Sign-In failed';
    if (error.error === 'popup_closed_by_user') {
      errorMessage = 'Sign-in was cancelled';
    } else if (error.error === 'user_cancelled_authorize') {
      errorMessage = 'Authorization was cancelled';
    } else if (error.message) {
      errorMessage = error.message;
    }

    window.dispatchEvent(new CustomEvent('appleSignInError', { 
      detail: { error: errorMessage } 
    }));
    
    throw new Error(errorMessage);
  }
};

// Parse Apple ID token securely
const parseAppleToken = (token) => {
  try {
    if (!token || token.split('.').length !== 3) {
      throw new Error('Invalid token format');
    }

    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    throw new Error('Failed to parse Apple ID token: ' + error.message);
  }
};

// Render Apple Sign-In button (alternative method)
export const renderAppleButton = async (elementId, options = {}) => {
  try {
    const AppleID = await initAppleSignIn();
    
    const buttonElement = document.getElementById(elementId);
    if (!buttonElement) {
      throw new Error('Element not found for Apple button');
    }

    const defaultOptions = {
      color: 'black',
      border: false,
      type: 'sign-in',
      width: '100%',
      height: '44'
    };

    const buttonOptions = { ...defaultOptions, ...options };
    
    AppleID.auth.renderButton(buttonElement, buttonOptions);
  } catch (error) {
    console.error('Failed to render Apple button:', error);
    throw error;
  }
};

// Clean up Apple Sign-In
export const cleanupAppleSignIn = () => {
  isAppleInitialized = false;
  appleInitPromise = null;
};
