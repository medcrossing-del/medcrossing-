// "use client";

// export const checkAuthentication = () => {
//   if (typeof window === 'undefined') {
//     return { isAuthenticated: false, userData: null, userType: null };
//   }

//   try {
//     const userData = localStorage.getItem('userData');
//     const firebaseUser = localStorage.getItem('firebaseUser');

//     if (!userData || !firebaseUser) {
//       return { isAuthenticated: false, userData: null, userType: null };
//     }

//     const parsedUserData = JSON.parse(userData);
//     const parsedFirebaseUser = JSON.parse(firebaseUser);

//     // Check if user data is valid
//     if (!parsedUserData.email || !parsedUserData.userType) {
//       return { isAuthenticated: false, userData: null, userType: null };
//     }

//     // Check if Firebase user exists and is valid
//     if (!parsedFirebaseUser.uid || !parsedFirebaseUser.email) {
//       return { isAuthenticated: false, userData: null, userType: null };
//     }

//     // Check if emails match (case insensitive)
//     if (parsedUserData.email.toLowerCase() !== parsedFirebaseUser.email.toLowerCase()) {
//       return { isAuthenticated: false, userData: null, userType: null };
//     }

//     return { 
//       isAuthenticated: true, 
//       userData: parsedUserData, 
//       userType: parsedUserData.userType,
//       firebaseUser: parsedFirebaseUser
//     };
//   } catch (error) {
//     console.error('Authentication check failed:', error);
//     return { isAuthenticated: false, userData: null, userType: null };
//   }
// };

// export const requireAuth = (requiredUserType = null) => {
//   const auth = checkAuthentication();

//   if (!auth.isAuthenticated) {
//     return { authorized: false, reason: 'NOT_AUTHENTICATED' };
//   }

//   if (requiredUserType && auth.userType !== requiredUserType) {
//     return { authorized: false, reason: 'WRONG_USER_TYPE', currentUserType: auth.userType };
//   }

//   return { authorized: true, userData: auth.userData, userType: auth.userType };
// };

// export const redirectToLogin = (userType = 'patient') => {
//   // Clear any existing user data
//   if (typeof window !== 'undefined') {
//     localStorage.removeItem('userData');
//     localStorage.removeItem('firebaseUser');
//     localStorage.removeItem('medcrossing_notifications');
//     localStorage.removeItem('consultationRequest');

//     // Clear browser history to prevent forward button access
//     window.history.replaceState(null, null, '/login');

//     // Redirect based on user type
//     if (userType === 'doctor') {
//       window.location.href = '/login?type=doctor';
//     } else {
//       window.location.href = '/login';
//     }
//   }
// };

// export const redirectToHome = () => {
//   if (typeof window !== 'undefined') {
//     window.location.href = '/';
//   }
// };


"use client";

export const checkAuthentication = () => {
  if (typeof window === 'undefined') {
    return { isAuthenticated: false, userData: null, userType: null };
  }

  try {
    const userDataRaw = localStorage.getItem('userData');

    // `userData` is written by every login/signup path (email, Google, Apple)
    // and is the only thing we should treat as the source of truth. It is
    // what determines *what* the app renders (name, userType, profile info),
    // so if it's missing there truly is no session to restore.
    if (!userDataRaw) {
      return { isAuthenticated: false, userData: null, userType: null };
    }

    const parsedUserData = JSON.parse(userDataRaw);

    // Check if user data is valid
    if (!parsedUserData || !parsedUserData.email || !parsedUserData.userType) {
      return { isAuthenticated: false, userData: null, userType: null };
    }

    // `firebaseUser` is a secondary cache used only to cross-check the Firebase
    // uid/email. It used to be a HARD requirement — if it was ever missing,
    // malformed, or briefly out of sync with `userData` (e.g. written a tick
    // apart, cleared by another tab, evicted by the browser under storage
    // pressure), the previous code treated the whole session as invalid and
    // immediately wiped `userData` too, forcing a full re-login.
    //
    // That "AND both keys must perfectly match or nuke everything" logic is
    // what caused users to get bounced back to login/signup on an ordinary
    // page refresh even though they were still legitimately signed in. We
    // now self-heal `firebaseUser` from `userData` instead of failing.
    let parsedFirebaseUser = null;
    const firebaseUserRaw = localStorage.getItem('firebaseUser');

    if (firebaseUserRaw) {
      try {
        parsedFirebaseUser = JSON.parse(firebaseUserRaw);
      } catch (parseError) {
        parsedFirebaseUser = null;
      }
    }

    const emailsMatch =
      parsedFirebaseUser?.email &&
      parsedFirebaseUser.email.toLowerCase() === parsedUserData.email.toLowerCase();

    if (!parsedFirebaseUser?.uid || !emailsMatch) {
      const healedFirebaseUser = {
        uid: parsedUserData.uid || parsedFirebaseUser?.uid || null,
        email: parsedUserData.email,
      };

      try {
        localStorage.setItem('firebaseUser', JSON.stringify(healedFirebaseUser));
      } catch (storageError) {
        // Non-fatal (e.g. storage quota) — proceed with the in-memory value.
      }

      parsedFirebaseUser = healedFirebaseUser;
    }

    return {
      isAuthenticated: true,
      userData: parsedUserData,
      userType: parsedUserData.userType,
      firebaseUser: parsedFirebaseUser,
    };
  } catch (error) {
    console.error('Authentication check failed:', error);
    return { isAuthenticated: false, userData: null, userType: null };
  }
};

export const requireAuth = (requiredUserType = null) => {
  const auth = checkAuthentication();

  if (!auth.isAuthenticated) {
    return { authorized: false, reason: 'NOT_AUTHENTICATED' };
  }

  if (requiredUserType && auth.userType !== requiredUserType) {
    return { authorized: false, reason: 'WRONG_USER_TYPE', currentUserType: auth.userType };
  }

  if (requiredUserType === 'doctor') {
    const applicationStatus = auth.userData.applicationStatus || 'approved';
    if (applicationStatus === 'pending' || applicationStatus === 'rejected') {
      return {
        authorized: false,
        reason: applicationStatus === 'pending' ? 'APPLICATION_PENDING' : 'APPLICATION_REJECTED',
        userData: auth.userData,
        userType: auth.userType,
      };
    }
  }

  return { authorized: true, userData: auth.userData, userType: auth.userType };
};

export const redirectToLogin = (userType = 'patient') => {
  // Clear any existing user data
  if (typeof window !== 'undefined') {
    localStorage.removeItem('userData');
    localStorage.removeItem('firebaseUser');
    localStorage.removeItem('medcrossing_notifications');
    localStorage.removeItem('consultationRequest');

    // Clear browser history to prevent forward button access
    window.history.replaceState(null, null, '/login');

    // Redirect based on user type
    if (userType === 'doctor') {
      window.location.href = '/login?type=doctor';
    } else {
      window.location.href = '/login';
    }
  }
};

export const redirectToHome = () => {
  if (typeof window !== 'undefined') {
    window.location.href = '/';
  }
};