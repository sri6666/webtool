// Analytics tracking
const analytics = {
    events: [],

    track: function(eventName, properties = {}) {
        const event = {
            name: eventName,
            properties: properties,
            timestamp: new Date().toISOString(),
            url: window.location.href,
            userAgent: navigator.userAgent
        };

        this.events.push(event);

        // Log to console in development
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
            console.log('📊 Analytics Event:', event);
        }

        // Send to analytics endpoint (implement in production)
        // fetch('/api/analytics', {
        //     method: 'POST',
        //     headers: { 'Content-Type': 'application/json' },
        //     body: JSON.stringify(event)
        // });
    }
};

// Track page view on load
window.addEventListener('DOMContentLoaded', function() {
    analytics.track('lp_view', {
        referrer: document.referrer,
        path: window.location.pathname
    });
});

// Global tracking function
function trackEvent(eventName, context = '') {
    analytics.track(eventName, {
        context: context,
        element: event.target?.tagName,
        text: event.target?.textContent?.trim().substring(0, 50)
    });

    // Redirect to sign up page for CTA clicks
    if (eventName === 'cta_get_started_click') {
        setTimeout(() => {
            window.location.href = '/signup?source=' + context;
        }, 100);
    }

    if (eventName === 'view_api_click') {
        setTimeout(() => {
            window.location.href = '/docs/api';
        }, 100);
    }
}

// Mobile menu toggle
function toggleMobileMenu() {
    const mobileMenu = document.getElementById('mobileMenu');
    mobileMenu.classList.toggle('active');

    analytics.track('mobile_menu_toggle', {
        action: mobileMenu.classList.contains('active') ? 'open' : 'close'
    });
}

// Code tabs
function switchCodeTab(lang) {
    // Hide all code blocks
    document.querySelectorAll('.code-block').forEach(block => {
        block.classList.add('hidden');
    });

    // Remove active class from all tabs
    document.querySelectorAll('.code-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    // Show selected code block
    document.getElementById('code-' + lang).classList.remove('hidden');

    // Add active class to clicked tab
    event.target.classList.add('active');

    analytics.track('code_tab_switch', {
        language: lang
    });
}

// FAQ toggle
function toggleFaq(button, answerId) {
    const answer = document.getElementById('faq-' + answerId);
    const isActive = answer.classList.contains('active');

    // Close all FAQ items
    document.querySelectorAll('.faq-answer').forEach(item => {
        item.classList.remove('active');
    });

    document.querySelectorAll('.faq-question').forEach(item => {
        item.classList.remove('active');
    });

    // Toggle current item
    if (!isActive) {
        answer.classList.add('active');
        button.classList.add('active');

        analytics.track('faq_expand', {
            item: answerId,
            question: button.textContent.trim()
        });
    }
}

// Track scroll depth
let maxScrollDepth = 0;
const scrollMilestones = [25, 50, 75, 100];
const trackedMilestones = new Set();

window.addEventListener('scroll', function() {
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight - windowHeight;
    const scrolled = window.scrollY;
    const scrollPercent = Math.round((scrolled / documentHeight) * 100);

    maxScrollDepth = Math.max(maxScrollDepth, scrollPercent);

    // Track scroll milestones
    scrollMilestones.forEach(milestone => {
        if (scrollPercent >= milestone && !trackedMilestones.has(milestone)) {
            trackedMilestones.add(milestone);
            analytics.track('scroll_depth', {
                depth: milestone + '%'
            });
        }
    });
});

// Track time on page
let pageLoadTime = Date.now();
window.addEventListener('beforeunload', function() {
    const timeOnPage = Math.round((Date.now() - pageLoadTime) / 1000);
    analytics.track('page_exit', {
        timeOnPage: timeOnPage + 's',
        maxScrollDepth: maxScrollDepth + '%'
    });
});

// Track link clicks
document.addEventListener('click', function(e) {
    const link = e.target.closest('a');
    if (link) {
        const href = link.getAttribute('href');
        const text = link.textContent.trim();

        // Track external links
        if (href && (href.startsWith('http://') || href.startsWith('https://')) && !href.includes(window.location.hostname)) {
            analytics.track('external_link_click', {
                url: href,
                text: text
            });
        }

        // Track internal navigation
        if (href && href.startsWith('#')) {
            analytics.track('anchor_link_click', {
                anchor: href,
                text: text
            });
        }
    }
});

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Track form submissions (if any)
document.querySelectorAll('form').forEach(form => {
    form.addEventListener('submit', function(e) {
        analytics.track('form_submit', {
            formId: this.id,
            formAction: this.action
        });
    });
});

// Track video plays (if any videos are added)
document.querySelectorAll('video').forEach(video => {
    video.addEventListener('play', function() {
        analytics.track('video_play', {
            videoSrc: this.src,
            currentTime: this.currentTime
        });
    });
});

// Intersection Observer for section views
const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const sectionId = entry.target.id || entry.target.className;
            analytics.track('section_view', {
                section: sectionId
            });
        }
    });
}, {
    threshold: 0.5
});

// Observe main sections
document.querySelectorAll('section').forEach(section => {
    sectionObserver.observe(section);
});

// Demo runner (placeholder)
function runDemo() {
    analytics.track('demo_run', {
        timestamp: new Date().toISOString()
    });

    alert('Demo will launch here. Connect to your API sandbox for live testing!');
}

// Newsletter signup (if implemented)
function subscribeNewsletter(email) {
    analytics.track('newsletter_subscribe', {
        email: email.substring(0, email.indexOf('@')) + '@***' // Privacy
    });

    // Send to backend
    // fetch('/api/newsletter/subscribe', {
    //     method: 'POST',
    //     headers: { 'Content-Type': 'application/json' },
    //     body: JSON.stringify({ email })
    // });
}

// Error tracking
window.addEventListener('error', function(e) {
    analytics.track('js_error', {
        message: e.message,
        filename: e.filename,
        lineno: e.lineno,
        colno: e.colno
    });
});

// Performance monitoring
window.addEventListener('load', function() {
    setTimeout(function() {
        if (window.performance && window.performance.timing) {
            const perfData = window.performance.timing;
            const pageLoadTime = perfData.loadEventEnd - perfData.navigationStart;

            analytics.track('page_performance', {
                loadTime: pageLoadTime + 'ms',
                domContentLoaded: (perfData.domContentLoadedEventEnd - perfData.navigationStart) + 'ms',
                timeToFirstByte: (perfData.responseStart - perfData.navigationStart) + 'ms'
            });
        }
    }, 0);
});

console.log('🚀 Voice & Document AI - Landing page loaded');
console.log('📊 Analytics tracking enabled. Events:', analytics.events);
