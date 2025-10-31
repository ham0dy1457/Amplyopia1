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
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.firestore();

const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const userInfo = document.getElementById('user-info');
const optVisionTest = document.getElementById('opt-vision-test');
const optReport = document.getElementById('opt-report');

// Check auth state
auth.onAuthStateChanged((user) => {
    if (user) {
        // User is logged in
        loginBtn.style.display = 'none';
        logoutBtn.style.display = 'inline-block';
        userInfo.textContent = `Logged in as: ${user.email}`;
        
        // Allow access to vision test and results
        optVisionTest.disabled = false;
        optReport.disabled = false;
    } else {
        // User is not logged in
        loginBtn.style.display = 'inline-block';
        logoutBtn.style.display = 'none';
        userInfo.textContent = 'Please login to access tests';
        
        // Disable vision test and results
        optVisionTest.disabled = true;
        optReport.disabled = true;
    }
});

loginBtn.addEventListener('click', () => {
    window.location.href = 'auth.html';
});

logoutBtn.addEventListener('click', async () => {
    try {
        await auth.signOut();
        window.location.reload();
    } catch (error) {
        alert('Error signing out: ' + error.message);
    }
});

// Update routes to check auth
document.addEventListener('DOMContentLoaded', () => {
    const routes = {
        'opt-vision-test': () => {
            if (auth.currentUser) {
                window.location.href = 'vision-test.html';
            } else {
                alert('Please login first');
                window.location.href = 'auth.html';
            }
        },
        'opt-report': () => {
            if (auth.currentUser) {
                window.location.href = 'results.html';
            } else {
                alert('Please login first');
                window.location.href = 'auth.html';
            }
        }
    };
    
    Object.keys(routes).forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', routes[id]);
    });
});

// Export for use in other files
window.firebaseAuth = auth;
window.firebaseDb = db;

