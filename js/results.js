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

const loadingEl = document.getElementById('loading');
const noDataEl = document.getElementById('no-data');
const testListEl = document.getElementById('test-list');
const graphContainerEl = document.getElementById('graph-container');
const userEmailEl = document.getElementById('user-email');
let progressChart = null;

// Check authentication
auth.onAuthStateChanged((user) => {
    if (!user) {
        alert('Please login to view your results.');
        window.location.href = 'auth.html';
        return;
    }
    
    userEmailEl.textContent = `Logged in as: ${user.email}`;
    loadUserResults(user.uid);
});

function loadUserResults(userId) {
    loadingEl.style.display = 'block';
    noDataEl.style.display = 'none';
    testListEl.style.display = 'none';
    graphContainerEl.style.display = 'none';

    db.collection('visionTests')
        .where('userId', '==', userId)
        .orderBy('createdAt', 'desc')
        .get()
        .then((querySnapshot) => {
            loadingEl.style.display = 'none';

            if (querySnapshot.empty) {
                noDataEl.style.display = 'block';
                return;
            }

            const tests = [];
            querySnapshot.forEach((doc) => {
                const data = doc.data();
                tests.push({
                    id: doc.id,
                    ...data,
                    dateObj: data.createdAt ? data.createdAt.toDate() : new Date(data.date)
                });
            });

            displayTests(tests);
            
            // Show graph if user has 3+ tests
            if (tests.length >= 3) {
                displayGraph(tests);
            }
        })
        .catch((error) => {
            console.error('Error loading results:', error);
            loadingEl.style.display = 'none';
            noDataEl.style.display = 'block';
            noDataEl.innerHTML = '<p>Error loading results. Please try again later.</p>';
        });
}

function displayTests(tests) {
    testListEl.innerHTML = '';
    
    tests.forEach((test) => {
        const testCard = document.createElement('div');
        testCard.className = 'test-card';
        
        const date = test.dateObj.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        
        testCard.innerHTML = `
            <div class="test-card-header">
                <span class="test-date">${date}</span>
                <span class="test-glasses">${test.wearingGlasses ? '👓 With Glasses' : '👁️ Without Glasses'}</span>
            </div>
            <div class="test-summary">
                <div class="test-metric">
                    <span class="test-metric-label">Right Eye Acuity</span>
                    <span class="test-metric-value">${test.rightEye.acuity}</span>
                </div>
                <div class="test-metric">
                    <span class="test-metric-label">Left Eye Acuity</span>
                    <span class="test-metric-value">${test.leftEye.acuity}</span>
                </div>
                <div class="test-metric">
                    <span class="test-metric-label">Right LogMAR</span>
                    <span class="test-metric-value">${test.rightEye.logmar}</span>
                </div>
                <div class="test-metric">
                    <span class="test-metric-label">Left LogMAR</span>
                    <span class="test-metric-value">${test.leftEye.logmar}</span>
                </div>
                <div class="test-metric">
                    <span class="test-metric-label">Right Attention</span>
                    <span class="test-metric-value">${test.rightEye.attention.toFixed(1)}%</span>
                </div>
                <div class="test-metric">
                    <span class="test-metric-label">Left Attention</span>
                    <span class="test-metric-value">${test.leftEye.attention.toFixed(1)}%</span>
                </div>
            </div>
        `;
        
        testCard.addEventListener('click', () => {
            // Could expand to show full details
            alert(`Test Details:\nRight Eye: ${test.rightEye.acuity} (LogMAR: ${test.rightEye.logmar})\nLeft Eye: ${test.leftEye.acuity} (LogMAR: ${test.leftEye.logmar})`);
        });
        
        testListEl.appendChild(testCard);
    });
    
    testListEl.style.display = 'grid';
}

function displayGraph(tests) {
    // Sort tests by date (oldest first for graph)
    const sortedTests = [...tests].sort((a, b) => a.dateObj - b.dateObj);
    
    // Prepare data for Chart.js
    const dates = sortedTests.map(test => {
        return test.dateObj.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric' 
        });
    });
    
    const rightLogMAR = sortedTests.map(test => test.rightEye.logmar);
    const leftLogMAR = sortedTests.map(test => test.leftEye.logmar);
    
    // Destroy existing chart if it exists
    if (progressChart) {
        progressChart.destroy();
    }
    
    const ctx = document.getElementById('progress-chart').getContext('2d');
    progressChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [
                {
                    label: 'Right Eye (LogMAR)',
                    data: rightLogMAR,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.1)',
                    tension: 0.1,
                    fill: false
                },
                {
                    label: 'Left Eye (LogMAR)',
                    data: leftLogMAR,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.1)',
                    tension: 0.1,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Visual Acuity Progress Over Time'
                },
                legend: {
                    display: true,
                    position: 'top'
                },
                tooltip: {
                    mode: 'index',
                    intersect: false
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    title: {
                        display: true,
                        text: 'LogMAR (Lower is Better)'
                    },
                    reverse: true  // Reverse Y-axis so lower LogMAR (better vision) appears higher
                },
                x: {
                    title: {
                        display: true,
                        text: 'Test Date'
                    }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            }
        }
    });
    
    graphContainerEl.style.display = 'block';
}

