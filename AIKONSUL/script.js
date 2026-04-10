// Smooth scroll untuk navigation links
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

// Button interactions
document.querySelectorAll('.hero-button, .cta-button, .nav-button').forEach(button => {
    button.addEventListener('click', function () {
        console.log('Button clicked:', this.textContent);
    });
});

// Intersection Observer untuk animasi saat scroll
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -100px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe sections (Excluding Hero for instant premium visibility)
document.querySelectorAll('.info-section, .partner, #layanan').forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'all 0.6s ease';
    observer.observe(el);
});

// Navbar scroll handling
const navbar = document.querySelector('.navbar');
if (navbar) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

// Carousel logic removed for Team Grid transition

// Parallax effect untuk hero section
window.addEventListener('scroll', () => {
    const scrolled = window.pageYOffset;
    const heroContent = document.querySelector('.hero-content');
    if (heroContent) {
        heroContent.style.transform = `translateY(${scrolled * 0.3}px)`;
    }
});

// Add loading animation
window.addEventListener('load', () => {
    document.body.style.opacity = '1';
});

document.body.style.opacity = '0';
document.body.style.transition = 'opacity 0.5s ease';

// Mobile menu toggle logic
const navHamburger = document.getElementById('navHamburger');
const navMobile = document.getElementById('navMobile');
const navClose = document.getElementById('navClose');

if (navHamburger && navMobile) {
    navHamburger.addEventListener('click', () => {
        if (navMobile.classList.contains('open')) {
            closeMobileNav();
        } else {
            navMobile.classList.add('open');
            navHamburger.classList.add('active'); // Add active state for X animation
            document.body.style.overflow = 'hidden'; // Prevent scrolling when menu is open
        }
    });

    if (navClose) {
        navClose.addEventListener('click', closeMobileNav);
    }
}

function closeMobileNav() {
    if (navMobile) {
        navMobile.classList.remove('open');
        if (navHamburger) navHamburger.classList.remove('active'); // Reset hamburger icon
        document.body.style.overflow = 'auto'; // Restore scrolling
    }
}

// Smooth scroll behavior
document.documentElement.style.scrollBehavior = 'smooth';

// Horizontal scroll functionality for Partner section
const partnerContent = document.querySelector('.partner-body-content');
if (partnerContent) {
    let isDown = false;
    let startX;
    let scrollLeft;

    partnerContent.addEventListener('mousedown', (e) => {
        isDown = true;
        partnerContent.style.cursor = 'grabbing';
        startX = e.pageX - partnerContent.offsetLeft;
        scrollLeft = partnerContent.scrollLeft;
    });

    partnerContent.addEventListener('mouseleave', () => {
        isDown = false;
        partnerContent.style.cursor = 'grab';
    });

    partnerContent.addEventListener('mouseup', () => {
        isDown = false;
        partnerContent.style.cursor = 'grab';
    });

    partnerContent.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - partnerContent.offsetLeft;
        const walk = (x - startX) * 2;
        partnerContent.scrollLeft = scrollLeft - walk;
    });

    // Set cursor style
    partnerContent.style.cursor = 'grab';

    // Hide scroll indicator when scrolled
    partnerContent.addEventListener('scroll', () => {
        const scrollIndicator = document.querySelector('.scroll-indicator');
        if (scrollIndicator) {
            if (partnerContent.scrollLeft > 50) {
                scrollIndicator.style.opacity = '0';
            } else {
                scrollIndicator.style.opacity = '0.6';
            }
        }
    });
}

// 3D Carousel logic removed for Team Grid transition

// --- Smooth Typing Animation (Hero Section) — loops every 60s ---
document.addEventListener('DOMContentLoaded', () => {
    const textYellow = "Otak Digital untuk ";
    const textBlue = "UMKM";
    const yellowEl = document.getElementById('type-yellow');
    const blueEl = document.getElementById('type-blue');
    const cursor = document.querySelector('.typing-cursor');

    if (!yellowEl || !blueEl) return;

    function runTypingAnimation() {
        // Reset
        yellowEl.textContent = '';
        blueEl.textContent = '';
        if (cursor) {
            cursor.style.opacity = '1';
            cursor.style.display = 'inline';
        }

        let index = 0;

        function type() {
            if (index < textYellow.length) {
                yellowEl.textContent += textYellow.charAt(index);
                index++;
                setTimeout(type, 75);
            } else if (index < textYellow.length + textBlue.length) {
                blueEl.textContent += textBlue.charAt(index - textYellow.length);
                index++;
                setTimeout(type, 110);
            } else {
                // Hold then fade out cursor
                setTimeout(() => {
                    if (cursor) {
                        cursor.style.transition = 'opacity 1s ease';
                        cursor.style.opacity = '0';
                        setTimeout(() => {
                            if (cursor) cursor.style.display = 'none';
                        }, 1000);
                    }
                }, 3000);
            }
        }

        type();
    }

    // Run on page load after short delay
    setTimeout(runTypingAnimation, 800);

    // Repeat every 30 seconds
    setInterval(() => {
        runTypingAnimation();
    }, 30000);
});
