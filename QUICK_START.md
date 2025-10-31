# Quick Start Guide - What to Do First

## 🔥 STEP 1: Create Firebase Project (5 minutes)

1. **Go to Firebase Console**: https://console.firebase.google.com/
2. **Click "Add Project"** (or use existing project)
3. **Enter project name**: e.g., "VisionCare"
4. **Disable Google Analytics** (optional, for simplicity)
5. **Click "Create Project"**

## 🔐 STEP 2: Enable Authentication (2 minutes)

1. In your Firebase project, click **"Authentication"** in the left menu
2. Click **"Get Started"** button
3. Click on **"Email/Password"** tab
4. **Toggle "Enable"** switch
5. Click **"Save"**

## 💾 STEP 3: Create Firestore Database (3 minutes)

1. Click **"Firestore Database"** in the left menu
2. Click **"Create Database"** button
3. Select **"Start in test mode"** (for development)
4. Choose a **location** (closest to you)
5. Click **"Enable"**

## 📋 STEP 4: Get Your Configuration Code (3 minutes)

1. Click the **⚙️ gear icon** next to "Project Overview" (top left)
2. Click **"Project Settings"**
3. Scroll down to **"Your apps"** section
4. Click the **`</>` (Web icon)**
5. Register app with nickname: "VisionCare Web"
6. **Copy the `firebaseConfig` object** - it looks like this:

```javascript
const firebaseConfig = {
    apiKey: "AIzaSyC...",
    authDomain: "yourproject.firebaseapp.com",
    projectId: "yourproject",
    storageBucket: "yourproject.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef"
};
```

## ✅ STEP 5: Update Your Code Files (5 minutes)

Open these 4 files and **replace** the placeholder config with your real config:

1. **`js/auth.js`** - Lines 4-10
2. **`js/index-auth.js`** - Lines 3-9  
3. **`js/vision.js`** - Lines 21-28
4. **`js/results.js`** - Lines 3-9

Find this code in each file:
```javascript
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    // ... etc
};
```

Replace it with the actual config you copied from Firebase.

## 🎉 STEP 6: Test It!

1. Open `index.html` in your browser
2. Click **"Login / Register"**
3. Create an account
4. Try taking a vision test

---

## 📝 What Each Step Does:

- **Step 1**: Creates your Firebase project (cloud space for your app)
- **Step 2**: Allows users to login/register with email
- **Step 3**: Creates database to store test results
- **Step 4**: Gets the connection code to link your app to Firebase
- **Step 5**: Connects your app to Firebase
- **Step 6**: Makes sure everything works!

---

## ⚠️ Important Notes:

- **Test Mode** is fine for development/testing
- For production, you'll need to update security rules (see FIREBASE_SETUP.md)
- Make sure all 4 files have the SAME Firebase config
- Keep your Firebase config private (don't share it publicly)

---

## 🆘 Troubleshooting:

**"Firebase: Error" message?**
- Check that you copied the config correctly
- Make sure all 4 files have the same config
- Check that Authentication and Firestore are enabled

**Can't register/login?**
- Make sure Authentication > Email/Password is enabled
- Check browser console for error messages

**Data not saving?**
- Make sure Firestore Database is created
- Check that you're logged in

