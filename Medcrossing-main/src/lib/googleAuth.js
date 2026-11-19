import { getAuth, signInWithPopup, GoogleAuthProvider } from "firebase/auth";

const auth = getAuth();
const provider = new GoogleAuthProvider();

// Configure Google provider
provider.addScope('email');
provider.addScope('profile');

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, provider);

    // This gives you a Google Access Token. You can use it to access the Google API.
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential.accessToken;

    // The signed-in user info.
    const user = result.user;

    // Prepare user data for our application
    const userData = {
      email: user.email,
      firstName: user.displayName?.split(' ')[0] || '',
      lastName: user.displayName?.split(' ')[1] || '',
      fullName: user.displayName || '',
      profilePicture: user.photoURL || '',
      provider: 'google',
      providerId: user.uid,
      emailVerified: user.emailVerified || false
    };


    // Dispatch success event
    window.dispatchEvent(new CustomEvent('googleSignInSuccess', { 
      detail: userData 
    }));

    return userData;

  } catch (error) {
    console.error('Google Sign-In error:', error);

    // Handle Errors here.
    const errorCode = error.code;
    const errorMessage = error.message;
    // The email of the user's account used.
    const email = error.customData?.email;
    // The AuthCredential type that was used.
    const credential = GoogleAuthProvider.credentialFromError(error);

    let userFriendlyMessage = 'Google sign-in failed';
    if (errorCode === 'auth/popup-closed-by-user') {
      userFriendlyMessage = 'Sign-in was cancelled';
    } else if (errorCode === 'auth/popup-blocked') {
      userFriendlyMessage = 'Popup was blocked by browser';
    } else if (errorMessage) {
      userFriendlyMessage = errorMessage;
    }

    window.dispatchEvent(new CustomEvent('googleSignInError', { 
      detail: { error: userFriendlyMessage } 
    }));

    throw new Error(userFriendlyMessage);
  }
};

// Clean up function (simplified)
export const cleanupGoogleSignIn = () => {
  // No cleanup needed for Firebase signInWithPopup
};