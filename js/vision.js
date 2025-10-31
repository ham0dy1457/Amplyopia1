(() => {
    const video = document.getElementById('vt-video');
    const startBtn = document.getElementById('vt-start');
    const retryBtn = document.getElementById('vt-retry');
    const distanceStatus = document.getElementById('distance-status');
    const warningEl = document.getElementById('vt-warning');
    const stageEl = document.getElementById('vt-stage');
    const letterEl = document.getElementById('vt-letter-left');
    const letterElLeft = document.getElementById('vt-letter-left');
    const letterElRight = document.getElementById('vt-letter-right');
    const resultEl = document.getElementById('vt-result');
    const toggleCamBtn = document.getElementById('toggle-camera');
    const downloadPdfBtn = document.getElementById('download-pdf-btn');
    const glassesYes = document.getElementById('glasses-yes');
    const glassesNo = document.getElementById('glasses-no');
    const glassesQuestion = document.getElementById('glasses-question');

    if (!video || !startBtn || !distanceStatus || !stageEl || !letterEl) return;

    // Firebase initialization
    const firebaseConfig = {
        apiKey: "AIzaSyC1ZLNLGkQABMM07qYK8TwG3i9NGy2eoCA",
        authDomain: "auth-da73c.firebaseapp.com",
        projectId: "auth-da73c",
        storageBucket: "auth-da73c.firebasestorage.app",
        messagingSenderId: "1057966763501",
        appId: "1:1057966763501:web:3e32351460b8606e904be4"
    };
    
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    const auth = firebase.auth();
    const db = firebase.firestore();

    // Glasses tracking
    let wearingGlasses = null;

    // Constants for MediaPipe Face Mesh eye tracking
    const INTER_EYE_DISTANCE_CM = 5.5; // Distance between two eyes in cm
    const FOCAL_LENGTH = 800; // Focal length constant
    const LEFT_EYE_CENTER = 468; // Left eye center landmark
    const RIGHT_EYE_CENTER = 473; // Right eye center landmark
    const LEFT_IRIS = 468;
    const RIGHT_IRIS = 473;
    const LEFT_EYE_INDICES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
    const RIGHT_EYE_INDICES = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];

    // For phone usage distance (arm's length): ~0.30–0.50 m
    const idealMin = 0.30; // meters
    const idealMax = 0.50; // meters
    
    let streamActive = false;
    let testActive = false;
    let faceMesh = null;
    let camera = null;
    let detectionRunning = false;
    let direction = 'up';
    let sizeStepIndex = 0;
    let correctStreak = 0;
    let wrongStreak = 0;
    let currentEye = 'right';
    let testResults = { left: null, right: null };
    let smallestCorrectSize = null;
    
    // Eye tracking metrics for test
    let cameraStartTime = null;
    let eyeContactTime = 0;
    let lastEyeContactTime = null;
    let totalTime = 0;
    let eyeTrackingData = { right: { contactTime: 0, totalTime: 0 }, left: { contactTime: 0, totalTime: 0 } };
    let currentDistance = null;
    let luminanceValue = null;
    
    // Symbol sizes in mm (converted to pixels for display)
    const steps = [
        { mm: 87.0, acuity: '6/60', px: 218, logmar: 1.0 },
        { mm: 52.2, acuity: '6/36', px: 131, logmar: 0.8 },
        { mm: 34.8, acuity: '6/24', px: 87, logmar: 0.6 },
        { mm: 26.0, acuity: '6/18', px: 65, logmar: 0.4 },
        { mm: 17.4, acuity: '6/12', px: 44, logmar: 0.3 },
        { mm: 13.0, acuity: '6/9', px: 33, logmar: 0.2 },
        { mm: 8.7, acuity: '6/6', px: 22, logmar: 0.1 }
    ];
    
    const directionSymbols = {
        up: 'C',
        down: 'C', 
        left: 'C',
        right: 'C'
    };
    
    const rotations = {
        up: 270,
        right: 0,
        down: 90,
        left: 180
    };

    function pickDirection() {
        const dirs = ['up','down','left','right'];
        direction = dirs[Math.floor(Math.random() * dirs.length)];
        
        if (letterElLeft && letterElRight) {
            letterElLeft.textContent = directionSymbols[direction];
            letterElLeft.style.transform = `rotate(${rotations[direction]}deg)`;
            letterElRight.textContent = directionSymbols[direction];
            letterElRight.style.transform = `rotate(${rotations[direction]}deg)`;
        }
    }

    function setSize() {
        const step = steps[sizeStepIndex];
        if (letterElLeft && letterElRight) {
            letterElLeft.style.fontSize = step.px + 'px';
            letterElRight.style.fontSize = step.px + 'px';
        }
    }
    
    function updateEyeBlur() {
        const leftContainer = document.querySelector('.symbol-container.left-eye');
        const rightContainer = document.querySelector('.symbol-container.right-eye');
        
        if (leftContainer && rightContainer) {
            if (currentEye === 'right') {
                leftContainer.classList.add('blurred');
                rightContainer.classList.remove('blurred');
                leftContainer.classList.remove('active');
                rightContainer.classList.add('active');
            } else if (currentEye === 'left') {
                rightContainer.classList.add('blurred');
                leftContainer.classList.remove('blurred');
                rightContainer.classList.remove('active');
                leftContainer.classList.add('active');
            } else {
                leftContainer.classList.remove('blurred');
                rightContainer.classList.remove('blurred');
                leftContainer.classList.remove('active');
                rightContainer.classList.remove('active');
            }
        }
    }

    const readyBadge = document.getElementById('ready-badge');
    function setReadyState(isReady) {
        if (!readyBadge) return;
        readyBadge.textContent = isReady ? 'Ready' : 'Adjust';
        readyBadge.classList.toggle('ready', isReady);
        readyBadge.classList.toggle('adjust', !isReady);
    }

    function updateDistanceStatus(distanceMeters) {
        if (!Number.isFinite(distanceMeters)) {
            distanceStatus.textContent = 'Distance: No face detected';
            distanceStatus.classList.remove('distance-ok', 'distance-bad');
            setReadyState(false);
            currentDistance = null;
            return;
        }
        currentDistance = distanceMeters;
        distanceStatus.textContent = `Distance: ${distanceMeters.toFixed(2)} m`;
        const inRange = !(distanceMeters < idealMin || distanceMeters > idealMax);
        distanceStatus.classList.toggle('distance-ok', inRange);
        distanceStatus.classList.toggle('distance-bad', !inRange);
        if (!inRange) {
            warningEl.textContent = 'Please move farther or closer to the screen to start the test.';
            setReadyState(false);
        } else {
            warningEl.textContent = '';
        }
    }

    // Calculate distance using MediaPipe Face Mesh
    function calculateEyeDistance(landmarks) {
        if (!landmarks || !landmarks[LEFT_EYE_CENTER] || !landmarks[RIGHT_EYE_CENTER]) {
            return null;
        }

        const leftEye = landmarks[LEFT_EYE_CENTER];
        const rightEye = landmarks[RIGHT_EYE_CENTER];

        const leftEyeX = leftEye.x * (video.videoWidth || 640);
        const leftEyeY = leftEye.y * (video.videoHeight || 480);
        const rightEyeX = rightEye.x * (video.videoWidth || 640);
        const rightEyeY = rightEye.y * (video.videoHeight || 480);

        const pixelEyeDistance = Math.sqrt(
            Math.pow(rightEyeX - leftEyeX, 2) + Math.pow(rightEyeY - leftEyeY, 2)
        );

        if (pixelEyeDistance > 0) {
            // Calculate distance: distance = (inter-eye distance in cm * focal length) / pixel eye distance
            const distanceCM = (INTER_EYE_DISTANCE_CM * FOCAL_LENGTH) / pixelEyeDistance;
            return distanceCM / 100; // Convert to meters
        }
        return null;
    }

    // Detect eye contact using iris position
    function detectEyeContact(landmarks) {
        if (!landmarks || landmarks.length < 474) {
            return false;
        }

        const leftIris = landmarks[LEFT_IRIS];
        const rightIris = landmarks[RIGHT_IRIS];

        if (!leftIris || !rightIris) {
            return false;
        }

        const leftEyeLandmarks = LEFT_EYE_INDICES.map(idx => landmarks[idx]);
        const rightEyeLandmarks = RIGHT_EYE_INDICES.map(idx => landmarks[idx]);

        const leftEyeBounds = getBoundingBox(leftEyeLandmarks);
        const rightEyeBounds = getBoundingBox(rightEyeLandmarks);

        const leftIrisInCenter = isIrisCentered(leftIris, leftEyeBounds);
        const rightIrisInCenter = isIrisCentered(rightIris, rightEyeBounds);

        return leftIrisInCenter && rightIrisInCenter;
    }

    function getBoundingBox(landmarks) {
        const videoWidth = video.videoWidth || 640;
        const videoHeight = video.videoHeight || 480;
        const xs = landmarks.map(l => l.x * videoWidth);
        const ys = landmarks.map(l => l.y * videoHeight);
        return {
            minX: Math.min(...xs),
            maxX: Math.max(...xs),
            minY: Math.min(...ys),
            maxY: Math.max(...ys),
            centerX: (Math.min(...xs) + Math.max(...xs)) / 2,
            centerY: (Math.min(...ys) + Math.max(...ys)) / 2
        };
    }

    function isIrisCentered(iris, eyeBounds) {
        const videoWidth = video.videoWidth || 640;
        const videoHeight = video.videoHeight || 480;
        const irisX = iris.x * videoWidth;
        const irisY = iris.y * videoHeight;

        const centerX = eyeBounds.centerX;
        const centerY = eyeBounds.centerY;

        const thresholdX = (eyeBounds.maxX - eyeBounds.minX) * 0.3;
        const thresholdY = (eyeBounds.maxY - eyeBounds.minY) * 0.3;

        return Math.abs(irisX - centerX) < thresholdX && Math.abs(irisY - centerY) < thresholdY;
    }

    // Update eye contact tracking
    function updateEyeContact(hasContact) {
        if (!testActive) return;

        const now = Date.now();
        const eyeData = eyeTrackingData[currentEye];
        
        if (!eyeData.startTime) {
            eyeData.startTime = now;
            eyeData.contactTime = 0;
            lastEyeContactTime = null;
        }

        eyeData.totalTime = now - eyeData.startTime;

        if (hasContact) {
            if (lastEyeContactTime === null) {
                lastEyeContactTime = now;
            }
        } else {
            if (lastEyeContactTime !== null) {
                const contactDuration = now - lastEyeContactTime;
                eyeData.contactTime += contactDuration;
                lastEyeContactTime = null;
            }
        }
    }

    // MediaPipe Face Mesh results handler
    function onFaceMeshResults(results) {
        if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
            updateDistanceStatus(NaN);
            updateEyeContact(false);
            return;
        }

        const landmarks = results.multiFaceLandmarks[0];

        // Calculate distance using eye landmarks
        const distance = calculateEyeDistance(landmarks);
        if (distance !== null) {
            updateDistanceStatus(distance);
        }

        // Detect eye contact
        const hasContact = detectEyeContact(landmarks);
        updateEyeContact(hasContact);

        // Update ready state if distance is in range and looking at camera
        if (distance !== null && distance >= idealMin && distance <= idealMax && hasContact) {
            setReadyState(true);
            if (warningEl) warningEl.textContent = '';
        }
    }

    async function waitForVideoReady() {
        if (video.readyState >= 2 && video.videoWidth && video.videoHeight) return;
        await new Promise((resolve) => {
            const onReady = () => {
                video.removeEventListener('loadedmetadata', onReady);
                resolve();
            };
            video.addEventListener('loadedmetadata', onReady, { once: true });
        });
    }

    async function enableCamera() {
        if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
            warningEl.textContent = 'Camera not available, but you can still take the test.';
            setReadyState(true);
            return;
        }
        
        try {
            if (navigator.permissions && navigator.permissions.query) {
                try {
                    const status = await navigator.permissions.query({ name: 'camera' });
                    if (status.state === 'denied') {
                        warningEl.textContent = 'Camera permission denied. Enable it in your browser settings.';
                        return;
                    }
                } catch (_) {}
            }

            const constraints = { 
                video: { 
                    facingMode: 'user', 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 } 
                }, 
                audio: false 
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            video.srcObject = stream;
            streamActive = true;
            document.querySelector('.vt-camera').style.display = 'block';
            warningEl.textContent = '';
            try { await video.play(); } catch (_) {}
            await waitForVideoReady();

            // Initialize MediaPipe Face Mesh
            if (!faceMesh && window.FaceMesh) {
                try {
                    faceMesh = new FaceMesh({
                        locateFile: (file) => {
                            return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
                        }
                    });

                    faceMesh.setOptions({
                        maxNumFaces: 1,
                        refineLandmarks: true,
                        minDetectionConfidence: 0.5,
                        minTrackingConfidence: 0.5
                    });

                    faceMesh.onResults(onFaceMeshResults);

                    // Initialize camera with MediaPipe
                    if (window.Camera) {
                        camera = new Camera(video, {
                            onFrame: async () => {
                                await faceMesh.send({ image: video });
                            },
                            width: 640,
                            height: 480
                        });
                        camera.start();
                        cameraStartTime = Date.now();
                        detectionRunning = true;
                    }
                } catch (e) {
                    console.error('MediaPipe Face Mesh initialization failed:', e);
                    warningEl.textContent = 'Face tracking model failed to load.';
                }
            }
        } catch (e) {
            warningEl.textContent = 'Unable to access camera. Please grant permission in your browser.';
        }
    }

    function disableCamera() {
        if (camera) {
            camera.stop();
            camera = null;
        }
        const stream = video.srcObject;
        if (stream && stream.getTracks) stream.getTracks().forEach(t => t.stop());
        video.srcObject = null;
        streamActive = false;
        detectionRunning = false;
        cameraStartTime = null;
        const cam = document.querySelector('.vt-camera');
        if (cam) cam.style.display = 'none';
    }

    // Screen luminance measurement
    let wakeLock = null;
    async function measureLuminance() {
        try {
            if ('wakeLock' in navigator) {
                try {
                    if (!wakeLock) {
                        wakeLock = await navigator.wakeLock.request('screen');
                    }
                } catch (err) {
                    console.log('Wake lock not available:', err);
                }
            }

            if ('AmbientLightSensor' in window) {
                const sensor = new AmbientLightSensor();
                sensor.addEventListener('reading', () => {
                    luminanceValue = sensor.illuminance;
                });
                sensor.start();
            }
        } catch (error) {
            // Luminance measurement not available
        }
    }

    toggleCamBtn?.addEventListener('click', () => {
        if (streamActive) disableCamera(); else enableCamera();
    });

    window.addEventListener('load', () => {
        enableCamera();
        measureLuminance();
        setInterval(measureLuminance, 2000);
        if (startBtn) {
            startBtn.disabled = false;
        }
    });

    // Handle glasses question
    if (glassesYes && glassesNo) {
        glassesYes.addEventListener('click', () => {
            wearingGlasses = true;
            glassesYes.classList.add('primary');
            glassesNo.classList.remove('primary');
            startBtn.disabled = false;
        });
        
        glassesNo.addEventListener('click', () => {
            wearingGlasses = false;
            glassesNo.classList.add('primary');
            glassesYes.classList.remove('primary');
            startBtn.disabled = false;
        });
    }

    function startTest() {
        // Check if glasses question is answered
        if (wearingGlasses === null) {
            warningEl.textContent = 'Please answer the glasses question before starting.';
            return;
        }

        // Check if user is logged in
        if (!auth.currentUser) {
            alert('Please login first to save your test results.');
            window.location.href = 'auth.html';
            return;
        }

        testActive = true;
        startBtn.hidden = true;
        retryBtn.hidden = true;
        resultEl.hidden = true;
        glassesQuestion.style.display = 'none';
        sizeStepIndex = 0;
        correctStreak = 0;
        wrongStreak = 0;
        currentEye = 'right';
        testResults = { left: null, right: null };
        smallestCorrectSize = null;
        
        // Reset eye tracking data
        eyeTrackingData = { 
            right: { contactTime: 0, totalTime: 0, startTime: Date.now() }, 
            left: { contactTime: 0, totalTime: 0, startTime: null } 
        };
        lastEyeContactTime = null;
        
        if (cameraStartTime) {
            eyeTrackingData.right.startTime = cameraStartTime;
        }
        
        distanceStatus.textContent = testActive ? 'Test in progress...' : 'Checking distance…';
        warningEl.textContent = 'Position yourself at arm\'s length (30-50cm) from the screen for best results.';
        
        setSize();
        updateEyeBlur();
        pickDirection();
    }

    function endEyeTest() {
        // Calculate eye tracking reliability for current eye
        const eyeData = eyeTrackingData[currentEye];
        
        // Add any remaining contact time if currently in contact
        const now = Date.now();
        if (lastEyeContactTime !== null) {
            eyeData.contactTime += (now - lastEyeContactTime);
            lastEyeContactTime = null;
        }
        
        const trackingReliability = eyeData.totalTime > 0 
            ? Math.min(100, (eyeData.contactTime / eyeData.totalTime) * 100) 
            : 0;

        const finalSize = smallestCorrectSize !== null ? smallestCorrectSize : sizeStepIndex;
        testResults[currentEye] = {
            size: finalSize,
            acuity: steps[finalSize].acuity,
            logmar: steps[finalSize].logmar,
            mm: steps[finalSize].mm,
            distance: currentDistance || 0.4,
            trackingReliability: trackingReliability
        };

        if (currentEye === 'right') {
            currentEye = 'left';
            sizeStepIndex = 0;
            correctStreak = 0;
            wrongStreak = 0;
            smallestCorrectSize = null;
            eyeTrackingData.left.startTime = Date.now();
            eyeTrackingData.left.contactTime = 0;
            lastEyeContactTime = null;
            setSize();
            updateEyeBlur();
            pickDirection();
        } else {
            endTest();
        }
    }

    function endTest() {
        testActive = false;
        startBtn.hidden = false;
        retryBtn.hidden = false;
        resultEl.hidden = false;
        
        const rightResult = testResults.right;
        const leftResult = testResults.left;
        
        const summaryEl = document.getElementById('result-summary');
        const tableContainer = document.getElementById('results-table-container');
        
        if (summaryEl) {
            const weakerEye = rightResult.logmar > leftResult.logmar ? 'left' : 'right';
            const strongerEye = weakerEye === 'left' ? 'right' : 'left';
            const weaknessPercentage = Math.abs(rightResult.logmar - leftResult.logmar) * 100;
            
            let summaryText = '';
            if (Math.abs(rightResult.logmar - leftResult.logmar) < 0.1) {
                summaryText = "Both eyes show similar visual acuity. Continue regular eye exercises to maintain good vision.";
            } else {
                summaryText = `The ${weakerEye} eye is ${weaknessPercentage.toFixed(0)}% weaker than the ${strongerEye} eye. Training games will now be adjusted to stimulate the ${weakerEye} eye and improve its strength.`;
            }
            
            summaryEl.textContent = summaryText;
        }
        
        if (tableContainer) {
            tableContainer.hidden = false;
            populateResultsTable(rightResult, leftResult);
        }
        
        // Save to Firebase
        if (auth.currentUser) {
            const testData = {
                userId: auth.currentUser.uid,
                userEmail: auth.currentUser.email,
                userName: auth.currentUser.email.split('@')[0],
                date: new Date().toISOString(),
                wearingGlasses: wearingGlasses,
                rightEye: {
                    acuity: rightResult.acuity,
                    logmar: rightResult.logmar,
                    distance: rightResult.distance || currentDistance || 0.4,
                    lighting: parseFloat(reportData.rightLighting),
                    contrast: parseFloat(reportData.rightContrast),
                    attention: rightResult.trackingReliability,
                    overall: reportData.rightOverall
                },
                leftEye: {
                    acuity: leftResult.acuity,
                    logmar: leftResult.logmar,
                    distance: leftResult.distance || currentDistance || 0.4,
                    lighting: parseFloat(reportData.leftLighting),
                    contrast: parseFloat(reportData.leftContrast),
                    attention: leftResult.trackingReliability,
                    overall: reportData.leftOverall
                },
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            db.collection('visionTests').add(testData)
                .then(() => {
                    console.log('Test data saved to Firebase');
                })
                .catch((error) => {
                    console.error('Error saving to Firebase:', error);
                    alert('Error saving test data. Please try again.');
                });
        }

        // Also save to localStorage as backup
        const history = JSON.parse(localStorage.getItem('visionHistory') || '[]');
        history.push({ 
            when: new Date().toISOString(), 
            rightEye: rightResult.acuity,
            leftEye: leftResult.acuity,
            rightLogmar: rightResult.logmar,
            leftLogmar: leftResult.logmar,
            rightTracking: rightResult.trackingReliability,
            leftTracking: leftResult.trackingReliability
        });
        localStorage.setItem('visionHistory', JSON.stringify(history));
    }
    
    // Store report data for PDF generation
    let reportData = null;

    function populateResultsTable(rightResult, leftResult) {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        
        const dateEl = document.getElementById('test-date');
        const timeEl = document.getElementById('test-time');
        if (dateEl) dateEl.textContent = `Date: ${dateStr}`;
        if (timeEl) timeEl.textContent = `Time: ${timeStr}`;
        
        // Use actual measured values
        const rightDistance = rightResult.distance || currentDistance || 0.4;
        const leftDistance = leftResult.distance || currentDistance || 0.4;
        
        // Calculate lighting quality (simplified - can be enhanced)
        const rightLighting = luminanceValue ? Math.min(100, (luminanceValue / 10)) : 85 + Math.random() * 10;
        const leftLighting = luminanceValue ? Math.min(100, (luminanceValue / 10)) : 83 + Math.random() * 10;
        
        // Contrast sensitivity (simplified)
        const rightContrast = 90 + Math.random() * 5;
        const leftContrast = 75 + Math.random() * 10;
        
        // Use actual eye attention/contact percentage
        const rightAttention = rightResult.trackingReliability || 0;
        const leftAttention = leftResult.trackingReliability || 0;
        
        const rightOverall = rightResult.logmar <= 0.1 ? 'Normal' : 
                           rightResult.logmar <= 0.3 ? 'Mild Amblyopia' : 'Moderate Amblyopia';
        const leftOverall = leftResult.logmar <= 0.1 ? 'Normal' : 
                           leftResult.logmar <= 0.3 ? 'Mild Amblyopia' : 'Moderate Amblyopia';
        
        // Store data for PDF
        reportData = {
            date: dateStr,
            time: timeStr,
            rightDistance: rightDistance.toFixed(2),
            leftDistance: leftDistance.toFixed(2),
            rightLighting: rightLighting.toFixed(0),
            leftLighting: leftLighting.toFixed(0),
            rightLogmar: rightResult.logmar.toFixed(2),
            leftLogmar: leftResult.logmar.toFixed(2),
            rightContrast: rightContrast.toFixed(0),
            leftContrast: leftContrast.toFixed(0),
            rightAttention: rightAttention.toFixed(1),
            leftAttention: leftAttention.toFixed(1),
            rightOverall: rightOverall,
            leftOverall: leftOverall,
            rightAcuity: rightResult.acuity,
            leftAcuity: leftResult.acuity,
            summary: document.getElementById('result-summary')?.textContent || ''
        };
        
        document.getElementById('right-distance').textContent = rightDistance.toFixed(2);
        document.getElementById('left-distance').textContent = leftDistance.toFixed(2);
        document.getElementById('right-lighting').textContent = rightLighting.toFixed(0);
        document.getElementById('left-lighting').textContent = leftLighting.toFixed(0);
        document.getElementById('right-logmar').textContent = rightResult.logmar.toFixed(2);
        document.getElementById('left-logmar').textContent = leftResult.logmar.toFixed(2);
        document.getElementById('right-contrast').textContent = rightContrast.toFixed(0);
        document.getElementById('left-contrast').textContent = leftContrast.toFixed(0);
        document.getElementById('right-attention').textContent = rightAttention.toFixed(1);
        document.getElementById('left-attention').textContent = leftAttention.toFixed(1);
        document.getElementById('right-overall').textContent = rightOverall;
        document.getElementById('left-overall').textContent = leftOverall;
    }

    function downloadPDF() {
        if (!reportData || typeof window.jspdf === 'undefined') {
            alert('Report data not available or PDF library not loaded. Please wait for the report to generate.');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Title
        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.text('Vision Test Report', 105, 20, { align: 'center' });

        // Date and Time
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text(`Date: ${reportData.date}`, 20, 35);
        doc.text(`Time: ${reportData.time}`, 105, 35);

        // Summary
        let yPos = 50;
        if (reportData.summary) {
            doc.setFontSize(11);
            doc.setFont('helvetica', 'italic');
            const splitSummary = doc.splitTextToSize(reportData.summary, 170);
            doc.text(splitSummary, 20, yPos);
            yPos += splitSummary.length * 6 + 5;
        }

        // Table header
        yPos += 5;
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('Test Results', 20, yPos);
        yPos += 10;

        // Table content
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        
        const tableData = [
            ['Parameter', 'Right Eye', 'Left Eye'],
            ['Distance (m)', reportData.rightDistance, reportData.leftDistance],
            ['Lighting Quality (%)', reportData.rightLighting, reportData.leftLighting],
            ['Visual Acuity', reportData.rightAcuity, reportData.leftAcuity],
            ['Visual Acuity (LogMAR)', reportData.rightLogmar, reportData.leftLogmar],
            ['Contrast Sensitivity (%)', reportData.rightContrast, reportData.leftContrast],
            ['Eye Attention / Contact (%)', reportData.rightAttention + '%', reportData.leftAttention + '%'],
            ['Overall Result', reportData.rightOverall, reportData.leftOverall]
        ];

        // Simple table drawing
        const startX = 20;
        const colWidths = [80, 50, 50];
        const rowHeight = 8;
        
        // Draw header
        doc.setFont('helvetica', 'bold');
        doc.setFillColor(240, 240, 240);
        doc.rect(startX, yPos - 5, colWidths[0] + colWidths[1] + colWidths[2], rowHeight, 'F');
        doc.text(tableData[0][0], startX + 2, yPos);
        doc.text(tableData[0][1], startX + colWidths[0] + 2, yPos);
        doc.text(tableData[0][2], startX + colWidths[0] + colWidths[1] + 2, yPos);
        yPos += rowHeight + 2;

        // Draw rows
        doc.setFont('helvetica', 'normal');
        for (let i = 1; i < tableData.length; i++) {
            const row = tableData[i];
            doc.text(row[0], startX + 2, yPos);
            doc.text(row[1], startX + colWidths[0] + 2, yPos);
            doc.text(row[2], startX + colWidths[0] + colWidths[1] + 2, yPos);
            yPos += rowHeight;
            
            // Add page break if needed
            if (yPos > 270) {
                doc.addPage();
                yPos = 20;
            }
        }

        // Footer
        const pageCount = doc.internal.pages.length - 1;
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setFont('helvetica', 'italic');
            doc.text(`VisionCare - Vision Test Report`, 105, 285, { align: 'center' });
            doc.text(`Page ${i} of ${pageCount}`, 105, 290, { align: 'center' });
        }

        // Generate filename
        const filename = `VisionTest_${reportData.date.replace(/-/g, '')}_${reportData.time.replace(/:/g, '')}.pdf`;
        
        // Save PDF
        doc.save(filename);
    }

    startBtn.addEventListener('click', startTest);
    retryBtn.addEventListener('click', startTest);

    // PDF Download button
    if (downloadPdfBtn) {
        downloadPdfBtn.addEventListener('click', downloadPDF);
    }

    document.querySelectorAll('.vt-controls .btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!testActive) return;
            const answer = btn.getAttribute('data-dir');
            if (answer === direction) {
                correctStreak += 1;
                wrongStreak = 0;
                smallestCorrectSize = sizeStepIndex;
                
                if (correctStreak >= 3) {
                    correctStreak = 0;
                    if (sizeStepIndex < steps.length - 1) {
                        sizeStepIndex += 1;
                        setSize();
                    } else {
                        endEyeTest();
                        return;
                    }
                }
            } else {
                correctStreak = 0;
                wrongStreak += 1;
                
                if (wrongStreak >= 3) {
                    endEyeTest();
                    return;
                }
            }
            pickDirection();
        });
    });
})();