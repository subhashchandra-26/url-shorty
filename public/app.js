// Load stats on page load
document.addEventListener('DOMContentLoaded', function() {
    loadStats();
    setupEventListeners();
    initializeAnimations();
});

async function loadStats() {
    try {
        const response = await fetch('/api/stats');
        const stats = await response.json();
        
        // Animate stats counting
        animateCounter('totalUrls', stats.total_urls || 0);
        animateCounter('totalClicks', stats.total_clicks || 0);
        animateCounter('uniqueVisitors', stats.total_unique_visitors || 0);
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

function animateCounter(elementId, targetValue) {
    const element = document.getElementById(elementId);
    const currentValue = parseInt(element.textContent);
    const duration = 2000; // 2 seconds
    const frameRate = 30; // 30fps
    const totalFrames = duration / (1000 / frameRate);
    const increment = (targetValue - currentValue) / totalFrames;
    let currentFrame = 0;

    function updateCounter() {
        currentFrame++;
        const newValue = Math.floor(currentValue + (increment * currentFrame));
        element.textContent = newValue.toLocaleString();
        
        if (currentFrame < totalFrames) {
            requestAnimationFrame(updateCounter);
        } else {
            element.textContent = targetValue.toLocaleString();
        }
    }

    updateCounter();
}

function setupEventListeners() {
    // Shorten button click
    const shortenBtn = document.getElementById('shortenBtn');
    shortenBtn.addEventListener('click', shortenUrl);
    
    // Copy button click
    const copyBtn = document.querySelector('.copy-btn');
    copyBtn.addEventListener('click', copyToClipboard);
    
    // Enter key press in input fields
    document.getElementById('originalUrl').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            shortenUrl();
        }
    });

    document.getElementById('customAlias').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            shortenUrl();
        }
    });

    // Input validation
    document.getElementById('customAlias').addEventListener('input', function(e) {
        validateCustomAlias(e.target.value);
    });

    // Clear inputs on focus for better UX
    document.getElementById('originalUrl').addEventListener('focus', function() {
        this.select();
    });

    document.getElementById('customAlias').addEventListener('focus', function() {
        this.select();
    });
}

function initializeAnimations() {
    // Add subtle animations to form elements
    const formElements = document.querySelectorAll('.form-group, button');
    formElements.forEach((element, index) => {
        element.style.opacity = '0';
        element.style.transform = 'translateY(20px)';
        
        setTimeout(() => {
            element.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            element.style.opacity = '1';
            element.style.transform = 'translateY(0)';
        }, index * 100);
    });

    // Animate stats cards
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'scale(0.9)';
        
        setTimeout(() => {
            card.style.transition = 'opacity 0.8s ease, transform 0.8s ease';
            card.style.opacity = '1';
            card.style.transform = 'scale(1)';
        }, 500 + (index * 200));
    });
}

function validateCustomAlias(alias) {
    if (alias.length > 0) {
        const regex = /^[a-zA-Z0-9_-]{3,20}$/;
        if (!regex.test(alias)) {
            showTemporaryMessage('Custom alias must be 3-20 characters and contain only letters, numbers, underscores, and hyphens', 'warning');
        }
    }
}

function showTemporaryMessage(message, type = 'info') {
    const tempMessage = document.createElement('div');
    tempMessage.className = `temp-message ${type}`;
    tempMessage.textContent = message;
    tempMessage.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        color: white;
        font-weight: 600;
        z-index: 1000;
        transform: translateX(100%);
        transition: transform 0.3s ease;
    `;

    if (type === 'warning') {
        tempMessage.style.background = 'linear-gradient(135deg, #ed8936 0%, #dd6b20 100%)';
    } else if (type === 'error') {
        tempMessage.style.background = 'linear-gradient(135deg, #e53e3e 0%, #c53030 100%)';
    } else {
        tempMessage.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    }

    document.body.appendChild(tempMessage);

    // Animate in
    setTimeout(() => {
        tempMessage.style.transform = 'translateX(0)';
    }, 10);

    // Animate out and remove
    setTimeout(() => {
        tempMessage.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(tempMessage);
        }, 300);
    }, 3000);
}

async function shortenUrl() {
    const originalUrl = document.getElementById('originalUrl').value.trim();
    const customAlias = document.getElementById('customAlias').value.trim();
    
    // Basic validation
    if (!originalUrl) {
        showError('Please enter a URL to shorten');
        return;
    }

    // Validate URL format
    try {
        new URL(originalUrl);
    } catch (e) {
        showError('Please enter a valid URL (include http:// or https://)');
        return;
    }

    // Hide previous messages and show loading
    hideAllMessages();
    showLoading(true);
    
    // Disable button during request
    const shortenBtn = document.getElementById('shortenBtn');
    shortenBtn.disabled = true;
    shortenBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Shortening...';

    try {
        const response = await fetch('/api/shorten', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                url: originalUrl,
                customAlias: customAlias || null
            })
        });

        const data = await response.json();

        if (response.ok) {
            // Show success with animation
            document.getElementById('shortUrl').value = data.shortUrl;
            document.getElementById('analyticsUrl').href = `/api/analytics/${data.shortId}`;
            
            // Animate result display
            const result = document.getElementById('result');
            result.style.display = 'block';
            result.style.opacity = '0';
            result.style.transform = 'translateY(20px)';
            
            setTimeout(() => {
                result.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
                result.style.opacity = '1';
                result.style.transform = 'translateY(0)';
            }, 10);

            // Show success message
            showSuccess('URL shortened successfully! 🎉');
            
            // Reload stats with animation
            loadStats();
        } else {
            // Show error with specific message
            showError(data.error || 'An error occurred while shortening the URL');
        }
    } catch (error) {
        showError('Network error. Please check your connection and try again.');
        console.error('Network error:', error);
    } finally {
        showLoading(false);
        shortenBtn.disabled = false;
        shortenBtn.innerHTML = '<i class="fas fa-magic"></i> Shorten URL';
    }
}

function hideAllMessages() {
    document.getElementById('error').style.display = 'none';
    document.getElementById('success').style.display = 'none';
    document.getElementById('result').style.display = 'none';
}

function showLoading(show) {
    const loading = document.getElementById('loading');
    if (show) {
        loading.style.display = 'block';
        loading.style.opacity = '0';
        
        setTimeout(() => {
            loading.style.transition = 'opacity 0.3s ease';
            loading.style.opacity = '1';
        }, 10);
    } else {
        loading.style.opacity = '0';
        setTimeout(() => {
            loading.style.display = 'none';
        }, 300);
    }
}

function showError(message) {
    const error = document.getElementById('error');
    error.textContent = message;
    error.style.display = 'block';
    error.style.opacity = '0';
    
    setTimeout(() => {
        error.style.transition = 'opacity 0.3s ease';
        error.style.opacity = '1';
    }, 10);
}

function showSuccess(message) {
    const success = document.getElementById('success');
    success.textContent = message;
    success.style.display = 'block';
    success.style.opacity = '0';
    
    setTimeout(() => {
        success.style.transition = 'opacity 0.3s ease';
        success.style.opacity = '1';
    }, 10);
}

function copyToClipboard() {
    const shortUrlInput = document.getElementById('shortUrl');
    const copyBtn = document.querySelector('.copy-btn');
    
    shortUrlInput.select();
    document.execCommand('copy');
    
    // Visual feedback for copying
    copyBtn.classList.add('copied');
    copyBtn.innerHTML = '<i class="fas fa-check"></i> Copied!';
    copyBtn.style.background = 'linear-gradient(135deg, #38a169 0%, #2f855a 100%)';
    
    // Show temporary success message
    showTemporaryMessage('URL copied to clipboard!', 'success');
    
    // Reset button after 2 seconds
    setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtn.innerHTML = '<i class="fas fa-copy"></i> Copy';
        copyBtn.style.background = 'linear-gradient(135deg, #48bb78 0%, #38a169 100%)';
    }, 2000);
}

// Add keyboard navigation support
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        hideAllMessages();
    }
});

// Add service worker registration for PWA capabilities (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js')
            .then(function(registration) {
                console.log('SW registered: ', registration);
            })
            .catch(function(registrationError) {
                console.log('SW registration failed: ', registrationError);
            });
    });
}

// Add offline detection
window.addEventListener('online', function() {
    showTemporaryMessage('Connection restored!', 'success');
});

window.addEventListener('offline', function() {
    showTemporaryMessage('You are offline. Some features may not work.', 'warning');
});
