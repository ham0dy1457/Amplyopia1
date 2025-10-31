// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyC1ZLNLGkQABMM07qYK8TwG3i9NGy2eoCA",
    authDomain: "auth-da73c.firebaseapp.com",
    projectId: "auth-da73c",
    storageBucket: "auth-da73c.firebasestorage.app",
    messagingSenderId: "1057966763501",
    appId: "1:1057966763501:web:3e32351460b8606e904be4"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Auth state
let isLoginMode = true;

const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const toggleAuth = document.getElementById('toggle-auth');
const toggleText = document.getElementById('toggle-text');
const authMessage = document.getElementById('auth-message');

function showMessage(message, isError = true) {
    authMessage.textContent = message;
    authMessage.className = isError ? 'error-message' : 'success-message';
    authMessage.style.display = 'block';
}

function hideMessage() {
    authMessage.style.display = 'none';
}

function toggleMode() {
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? 'Login' : 'Register';
    authSubmitBtn.textContent = isLoginMode ? 'Login' : 'Register';
    toggleText.textContent = isLoginMode ? "Don't have an account? " : 'Already have an account? ';
    toggleAuth.textContent = isLoginMode ? 'Register' : 'Login';
    hideMessage();
}

toggleAuth.addEventListener('click', toggleMode);

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMessage();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    try {
        if (isLoginMode) {
            // Login
            await auth.signInWithEmailAndPassword(email, password);
            showMessage('Login successful! Redirecting...', false);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        } else {
            // Register
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // Create user document in Firestore
            await db.collection('users').doc(user.uid).set({
                email: email,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                name: email.split('@')[0] // Use email prefix as default name
            });
            
            showMessage('Registration successful! Redirecting...', false);
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        }
    } catch (error) {
        showMessage(error.message);
    }
});

// Check if user is already logged in
auth.onAuthStateChanged((user) => {
    if (user && window.location.pathname.includes('auth.html')) {
        // User is logged in, redirect to index
        window.location.href = 'index.html';
    }
});

// Export for use in other files
window.firebaseAuth = auth;
window.firebaseDb = db;

