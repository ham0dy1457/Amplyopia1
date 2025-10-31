# Firebase Setup Instructions

> **🚀 NEW USER?** Start with `QUICK_START.md` for a simpler step-by-step guide!

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add Project" or select an existing project
3. Follow the setup wizard

## Step 2: Enable Authentication

1. In Firebase Console, go to **Authentication**
2. Click **Get Started**
3. Enable **Email/Password** authentication:
   - Click on "Email/Password"
   - Toggle "Enable" and click "Save"

## Step 3: Create Firestore Database

1. In Firebase Console, go to **Firestore Database**
2. Click **Create Database**
3. Start in **Test Mode** (for development)
4. Choose a location closest to your users
5. Click **Enable**

## Step 4: Get Your Firebase Configuration

1. In Firebase Console, click the gear icon ⚙️ next to "Project Overview"
2. Click **Project Settings**
3. Scroll down to "Your apps" section
4. Click the **</>** (Web) icon
5. Register your app with a nickname (e.g., "VisionCare Web")
6. Copy the **firebaseConfig** object

## Step 5: Update Configuration in Your Files

Replace `YOUR_API_KEY`, `YOUR_PROJECT_ID`, etc. in the following files:

1. **js/auth.js** (line ~4-10)
2. **js/index-auth.js** (line ~3-9)
3. **js/vision.js** (line ~21-28)
4. **js/results.js** (line ~3-9)

### Example Configuration:

```javascript
const firebaseConfig = {
    apiKey: "AIzaSyC...",
    authDomain: "visioncare-12345.firebaseapp.com",
    projectId: "visioncare-12345",
    storageBucket: "visioncare-12345.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abcdef123456"
};
```

## Step 6: Set Firestore Security Rules (Important!)

1. Go to **Firestore Database** > **Rules**
2. Update the rules to:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own data
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Vision tests - users can only read/write their own tests
    match /visionTests/{testId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
      allow create: if request.auth != null && 
        request.resource.data.userId == request.auth.uid;
    }
  }
}
```

3. Click **Publish**

## Step 7: Test Your Setup

1. Run your application
2. Try to register a new account
3. Take a vision test
4. Check Firebase Console to see if data is saved:
   - **Authentication** should show your user
   - **Firestore** should show collections: `users` and `visionTests`

## Troubleshooting

- **"Firebase: Error (auth/network-request-failed)"**: Check your internet connection
- **"Missing or insufficient permissions"**: Check Firestore security rules
- **"Firebase App named '[DEFAULT]' already exists"**: This is normal if Firebase is initialized multiple times (the code handles this)

## Production Deployment

Before deploying to production:
1. Update Firestore security rules for production use
2. Enable additional security features in Firebase Console
3. Consider enabling Firebase Analytics
4. Set up proper backup and monitoring

