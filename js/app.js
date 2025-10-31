document.addEventListener('DOMContentLoaded', () => {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    // Mobile landing option handlers
    const routes = {
        'opt-lazy-eye': () => alert('Lazy Eye selected'),
        'opt-vision-test': () => { window.location.href = 'vision-test.html'; },
        'opt-guidelines': () => { window.location.href = 'guidelines.html'; },
        'opt-report': () => { 
            // Check if user is logged in
            if (window.firebaseAuth && window.firebaseAuth.currentUser) {
                window.location.href = 'results.html';
            } else {
                alert('Please login first to view your results.');
                window.location.href = 'auth.html';
            }
        }
    };
    Object.keys(routes).forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', routes[id]);
    });

    // Back button on secondary pages
    const backBtn = document.getElementById('back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            if (window.history.length > 1) {
                window.history.back();
            } else {
                window.location.href = 'index.html';
            }
        });
    }

    // Remove old demo form behavior if form isn't present
});

