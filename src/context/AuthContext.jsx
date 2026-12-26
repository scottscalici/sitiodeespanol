import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import { app, db } from '../firebase';

const auth = getAuth(app);
const AuthContext = createContext();

// This is the hook we use in other files (like WorkoutEngine) to get the user
export function useAuth() {
  return useContext(AuthContext);
}

// The oldest accounts have no `uid` stored in their own doc. Pages check
// `userData.uid` before saving and silently skip the save without it, so it's
// always filled in from the doc's real id.
// It's read from the server only: offline, a plain getDoc() can answer with nothing but
// an autosave waiting to be sent, and the page would think the student starts from zero.
const profileFrom = (docSnap) => ({ ...docSnap.data(), uid: docSnap.id });

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userData, setUserData] = useState(null); // Stores their Firestore profile (role, points, etc.)
  const [loading, setLoading] = useState(true);

// 1. REGISTER FUNCTION
const register = async (email, password, firstName, lastName, course, section) => {
  const userCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );
  const user = userCredential.user;

  // Auto-assign admin role to you
  const assignedRole =
    email.toLowerCase() === 'scott.scalici@uticak12.org'
      ? 'admin'
      : 'student';

  const userProfile = {
    uid: user.uid,
    email: user.email,
    firstName: firstName,
    lastName: lastName,
    role: assignedRole,
    course: course || 's2',   // e.g., 's2' or 's4'
    section: section || 'NA', // e.g., '4A' or '3B'
    highest_pod_reached: 0,
    current_path_points: 0,
    created_at: new Date().toISOString(),
  };

  await setDoc(doc(db, 'users', user.uid), userProfile);
  setUserData(userProfile);
  return user;
};

  // 2. LOGIN FUNCTION
  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  // 3. LOGOUT FUNCTION
  const logout = () => {
    return signOut(auth);
  };

  // 4. PASSWORD RESET
  const resetPassword = (email) => {
    return sendPasswordResetEmail(auth, email);
  };

  // Lets a page pull a fresh copy right after it knows it just wrote points/
  // chests/etc., instead of waiting for the next 30s poll.
  const refreshUserData = async () => {
    if (!currentUser) return;
    try {
      const docSnap = await getDocFromServer(doc(db, 'users', currentUser.uid));
      if (docSnap.exists()) setUserData(profileFrom(docSnap));
    } catch (error) {
      console.error('Error refreshing user profile:', error);
    }
  };

  // 5. MASTER LISTENER (Fires every time the app loads or user logs in/out)
  useEffect(() => {
    let intervalId = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (intervalId) clearInterval(intervalId);

      if (user) {
        const docRef = doc(db, 'users', user.uid);
        const fetchUserData = async () => {
          try {
            const docSnap = await getDocFromServer(docRef);
            if (docSnap.exists()) setUserData(profileFrom(docSnap));
          } catch (error) {
            console.error('Error fetching user profile:', error);
          }
        };

        fetchUserData().finally(() => setLoading(false));

        // Points/streak/chests are written very often (pointsHelper.js's
        // awardPoints runs on nearly every point-earning action, for every
        // student) — a live onSnapshot here used to bill a read for every
        // single one of those writes, anywhere in the app. Polling on a
        // fixed interval instead (only while the tab is actually visible)
        // keeps the points/streak pill close to real time at a small,
        // predictable cost instead of an unbounded one.
        intervalId = setInterval(() => {
          if (document.visibilityState === 'visible') fetchUserData();
        }, 30000);
      } else {
        setUserData(null);
        setLoading(false);
      }
    });

    return () => {
      if (intervalId) clearInterval(intervalId);
      unsubscribeAuth();
    };
  }, []);

  const value = {
    currentUser,
    userData,
    login,
    register,
    logout,
    resetPassword,
    refreshUserData,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
