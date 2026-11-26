(() => {
    'use strict';

    const nav = document.getElementById('nav-bar');
    const updateNavPadding = () => {
        if (!nav) return;
        const bottom = Number.parseFloat(getComputedStyle(nav).bottom) || 12;
        const padding = nav.offsetHeight + bottom + 12;
        document.documentElement.style.setProperty('--nav-pad', `${Math.ceil(padding)}px`);
    };

    window.addEventListener('resize', updateNavPadding);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', updateNavPadding);
    if (nav && typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(updateNavPadding);
        observer.observe(nav);
    }
    updateNavPadding();

    const resumeSection = document.getElementById('resume-section');
    const resumeTypewriter = document.getElementById('resume-typewriter');
    const resumeGarden = document.getElementById('resume-garden');
    if (resumeSection) {
        try {
            const hasWriting = Boolean(localStorage.getItem('calm-typewriter-draft'));
            const hasGarden = Boolean(localStorage.getItem('calm-garden-draft'));
            if (resumeTypewriter) resumeTypewriter.hidden = !hasWriting;
            if (resumeGarden) resumeGarden.hidden = !hasGarden;
            resumeSection.hidden = !(hasWriting || hasGarden);
        } catch (_) {
            resumeSection.hidden = true;
        }
    }

    const filters = [...document.querySelectorAll('[data-game-filter]')];
    const cards = [...document.querySelectorAll('.game-card[data-category]')];
    const status = document.getElementById('filter-status');
    if (!filters.length || !cards.length) return;

    filters.forEach((button) => {
        button.addEventListener('click', () => {
            const filter = button.dataset.gameFilter;
            let visible = 0;
            filters.forEach((item) => {
                const active = item === button;
                item.classList.toggle('active', active);
                item.setAttribute('aria-pressed', String(active));
            });

            cards.forEach((card) => {
                const categories = card.dataset.category.split(/\s+/);
                const show = filter === 'all' || categories.includes(filter);
                card.hidden = !show;
                if (show) visible++;
            });

            if (status) {
                status.textContent = filter === 'all'
                    ? `Showing all ${visible} toys.`
                    : `Showing ${visible} ${filter} ${visible === 1 ? 'toy' : 'toys'}.`;
            }
        });
    });
})();
