const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const overlay = document.getElementById('overlay');
const main = document.getElementById('main');

function closeSidebar() {
    if (!sidebar || !overlay) return;
    sidebar.classList.remove('open', 'expanded');
    if (main) main.classList.remove('sidebar-expanded');
    if (sidebarToggle) {
        sidebarToggle.setAttribute('aria-expanded', 'false');
        sidebarToggle.setAttribute('aria-label', 'Expand navigation');
    }
    overlay.classList.remove('active');
}

if (sidebarToggle && sidebar && main) {
    sidebarToggle.addEventListener('click', () => {
        const expanded = sidebar.classList.toggle('expanded');
        main.classList.toggle('sidebar-expanded', expanded);
        overlay.classList.toggle('active', expanded && window.innerWidth <= 768);
        sidebarToggle.setAttribute('aria-expanded', String(expanded));
        sidebarToggle.setAttribute('aria-label', expanded ? 'Collapse navigation' : 'Expand navigation');
    });
}

if (overlay) {
    overlay.addEventListener('click', closeSidebar);
}


document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('expanded')) {
        closeSidebar();
    }
});

const navItems = document.querySelectorAll('.nav-item[data-page]');
const pageSections = {
    dashboard: document.getElementById('page-dashboard'),
    category: document.getElementById('page-category'),
    map: document.getElementById('page-map'),
    events: document.getElementById('page-events'),
    chat: document.getElementById('page-chat'),
    feedback: document.getElementById('page-feedback'),
    ratings: document.getElementById('page-ratings'),
};
const pageTitle = document.getElementById('pageTitle');

function saveCurrentPage(pageId) {
    try {
        sessionStorage.setItem('admin_dashboard_current_page', pageId);
    } catch (err) {
        // ignore storage failures
    }
}

function restoreSavedPage() {
    try {
        const savedPage = sessionStorage.getItem('admin_dashboard_current_page');
        if (savedPage && pageSections[savedPage]) {
            return savedPage;
        }
    } catch (err) {
        // ignore storage failures
    }
    return 'dashboard';
}

function restoreSelectedRatedLandmark() {
    const placeName = new URLSearchParams(window.location.search).get('place');
    if (!placeName) return;
    const placeKey = String(placeName).trim().toLowerCase();
    if (!placeKey) return;

    window.requestAnimationFrame(() => {
        const items = document.querySelectorAll('.ratings-leaderboard-item.clickable');
        let selectedItem = null;
        items.forEach(item => {
            const name = String(item.dataset.placeName || '').trim().toLowerCase();
            const matches = name === placeKey;
            item.classList.toggle('is-selected', matches);
            if (matches) selectedItem = item;
        });
        if (selectedItem) {
            selectedItem.scrollIntoView({ block: 'center', behavior: 'smooth' });
            selectedItem.focus({ preventScroll: true });
        }
    });
}

function restoreSelectedCategoryLandmark() {
    const placeName = new URLSearchParams(window.location.search).get('place');
    if (!placeName) return;
    const placeKey = String(placeName).trim().toLowerCase();
    if (!placeKey) return;

    window.requestAnimationFrame(() => {
        const items = document.querySelectorAll('.category-landmark-item');
        let selectedItem = null;
        items.forEach(item => {
            const name = String(item.dataset.placeName || '').trim().toLowerCase();
            const matches = name === placeKey;
            item.classList.toggle('is-selected', matches);
            if (matches) selectedItem = item;
        });
        if (selectedItem) {
            selectedItem.scrollIntoView({ block: 'center', behavior: 'smooth' });
            selectedItem.focus({ preventScroll: true });
        }
    });
}

function navigateTo(pageId) {
    const target = pageSections[pageId];
    if (!target) return;

    if (main) main.classList.toggle('map-view', pageId === 'map');

    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.toggle('active', section === target);
    });

    navItems.forEach(item => item.classList.remove('active'));
    const activeNav = document.querySelector(`.nav-item[data-page="${pageId}"]`);
    if (activeNav) activeNav.classList.add('active');

    const titles = {
        dashboard: 'Dashboard',
        category: 'Landmarks',
        map: 'Map',
        events: 'Events',
        chat: 'Chat',
        feedback: 'Feedback',
        ratings: 'Landmark Ratings'
    };
    if (pageTitle) pageTitle.textContent = titles[pageId] || 'Dashboard';

    saveCurrentPage(pageId);
    const url = new URL(window.location.href);
    url.hash = '#page-' + pageId;
    if (pageId !== 'ratings' && pageId !== 'category') {
        url.searchParams.delete('place');
        url.searchParams.delete('category');
    }
    if (pageId === 'ratings') {
        url.searchParams.delete('category');
    }
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);

    if (window.innerWidth <= 768) closeSidebar();
    if (pageId === 'ratings') restoreSelectedRatedLandmark();
    if (pageId === 'category') restoreSelectedCategoryLandmark();

    if (pageId === 'map' && window.MapApp && window.MapApp.invalidate) {
        window.MapApp.invalidate();
    }
}

navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const page = item.dataset.page;
        if (page) navigateTo(page);
    });
});

const openLandmarkRatings = document.getElementById('openLandmarkRatings');
if (openLandmarkRatings) {
    openLandmarkRatings.addEventListener('click', function () {
        navigateTo('ratings');
    });
}

const hashPage = window.location.hash.replace(/^#page-/, '');
const initialPage = pageSections[hashPage] ? hashPage : restoreSavedPage();
navigateTo(initialPage);

const categoryLabels = {
    historical: 'Historical & Cultural Heritage',
    shopping: 'Shopping',
    beaches: 'Beaches & Coastal Spots',
    restaurants: 'Restaurants & Cafés',
    nightlife: 'Nightlife & Bars',
    culinary_experiences: 'Culinary Experiences',
    nature: 'Nature & Adventure',
    malls_lifestyle: 'Malls & Lifestyle Centers',
    crafts_souvenirs: 'Local Crafts & Souvenirs',
    family_recreation: 'Family & Recreation',
    relaxation_wellness: 'Relaxation & Wellness',
    hotel: 'Hotels & Resorts',
    budget_midrange: 'Budget & Mid-Range',
    alternative_lodging: 'Alternative Lodging',
    city_government: 'City & Municipal Government',
    barangay_directory: 'Barangay Directory',
    emergency_safety: 'Emergency & Safety',
    getting_around: 'Getting Around'
};
function restoreLandmarkCategory() {
    const backCategory = new URLSearchParams(window.location.search).get('category');
    if (backCategory && Object.prototype.hasOwnProperty.call(categoryLabels, backCategory)) {
        return backCategory;
    }
    try {
        const savedCategory = sessionStorage.getItem('admin_dashboard_landmark_category');
        if (savedCategory && Object.prototype.hasOwnProperty.call(categoryLabels, savedCategory)) {
            return savedCategory;
        }
    } catch (err) {
        // Ignore storage failures and use the default category.
    }
    return 'historical';
}

let selectedLandmarkCategory = restoreLandmarkCategory();
let categoryLoadId = 0;
const barangayDirectoryCountElement = document.querySelector('[data-category-count="barangay_directory"]');
let barangayDirectoryCount = barangayDirectoryCountElement
    ? Number.parseInt(barangayDirectoryCountElement.textContent, 10) || 0
    : 0;
let currentCategoryCounts = null;

function setSelectedCategory(category) {
    selectedLandmarkCategory = category;
    try {
        sessionStorage.setItem('admin_dashboard_landmark_category', category);
    } catch (err) {
        // The selected category still works for the current page if storage is unavailable.
    }
    document.querySelectorAll('.category-stat-card').forEach(card => {
        const selected = card.dataset.category === category;
        card.classList.toggle('is-selected', selected);
        card.setAttribute('aria-pressed', String(selected));
    });
}

setSelectedCategory(selectedLandmarkCategory);

function normalizeLandmarkCategory(category) {
    const normalized = String(category || '').trim().toLowerCase();
    if (normalized === 'beach') return 'beaches';
    if (normalized === 'food' || normalized === 'restaurant') return 'restaurants';
    return normalized;
}

function safeLandmarkPhoto(value) {
    const photo = String(value || '').trim();
    if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(photo)) {
        return photo;
    }

    try {
        const url = new URL(photo, window.location.href);
        if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch (error) {
        return '';
    }

    return '';
}

function renderCategoryCounts(counts) {
    currentCategoryCounts = counts;
    document.querySelectorAll('[data-category-count]').forEach(element => {
        const count = counts[element.dataset.categoryCount] || 0;
        element.textContent = count.toLocaleString();
    });

    document.querySelectorAll('[data-category-group-count]').forEach(element => {
        const categories = element.dataset.categoryGroupCount.split(',');
        const total = categories.reduce((sum, category) => sum + (counts[category] || 0), 0);
        element.textContent = `${total.toLocaleString()} listings`;
    });
}

function updateBarangayDirectoryCount(count) {
    barangayDirectoryCount = count;
    const counts = currentCategoryCounts || Object.keys(categoryLabels).reduce((result, category) => {
        const element = document.querySelector(`[data-category-count="${category}"]`);
        result[category] = element ? Number.parseInt(element.textContent, 10) || 0 : 0;
        return result;
    }, {});
    counts.barangay_directory = count;
    renderCategoryCounts(counts);
}

function updateLandmarkCategoryCounts(landmarks) {
    const counts = Object.keys(categoryLabels).reduce((result, category) => {
        result[category] = 0;
        return result;
    }, {});
    landmarks.forEach(landmark => {
        const category = normalizeLandmarkCategory(landmark.category);
        if (Object.prototype.hasOwnProperty.call(counts, category)) {
            counts[category] += 1;
        }
    });
    counts.barangay_directory = barangayDirectoryCount;
    renderCategoryCounts(counts);
}

function renderCategoryLandmarks(landmarks) {
    const list = document.getElementById('categoryLandmarkList');
    if (!list) return;
    const fallbackPhotoUrl = '../Cadiz/logo/image.png';

    const places = landmarks.filter(landmark =>
        normalizeLandmarkCategory(landmark.category) === selectedLandmarkCategory
    );
    const total = document.getElementById('categoryLandmarkTotal');
    if (total) {
        total.textContent = `${places.length} ${places.length === 1 ? 'landmark' : 'landmarks'}`;
    }
    list.replaceChildren();

    if (!places.length) {
        const emptyMessage = document.createElement('div');
        emptyMessage.className = 'category-landmark-empty';
        emptyMessage.textContent = `No ${categoryLabels[selectedLandmarkCategory]} landmarks have been added yet.`;
        list.appendChild(emptyMessage);
        return;
    }

    places.forEach(landmark => {
        const item = document.createElement('article');
        item.className = 'category-landmark-item';
        item.dataset.placeName = String(landmark.name || '').trim();
        item.tabIndex = 0;
        item.setAttribute('role', 'link');
        item.setAttribute('aria-label', `View ratings and feedback for ${landmark.name || 'this landmark'}`);
        const openLandmarkRatings = () => {
            window.location.href = 'rating_details.php?place=' + encodeURIComponent(landmark.name || '')
                + '&from=category&category=' + encodeURIComponent(selectedLandmarkCategory);
        };
        item.addEventListener('click', openLandmarkRatings);
        item.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openLandmarkRatings();
            }
        });

        const photoContainer = document.createElement('div');
        photoContainer.className = 'category-landmark-photo';
        const photoUrl = safeLandmarkPhoto(landmark.photo);
        if (photoUrl) {
            const image = document.createElement('img');
            image.src = photoUrl;
            image.alt = landmark.name ? `${landmark.name} photo` : 'Landmark photo';
            image.loading = 'lazy';
            image.addEventListener('error', () => {
                if (image.src !== new URL(fallbackPhotoUrl, window.location.href).href) {
                    image.src = fallbackPhotoUrl;
                }
            }, { once: true });
            photoContainer.appendChild(image);
        } else {
            const image = document.createElement('img');
            image.src = fallbackPhotoUrl;
            image.alt = landmark.name ? `${landmark.name} photo` : 'Landmark photo';
            image.loading = 'lazy';
            photoContainer.appendChild(image);
        }
        item.appendChild(photoContainer);

        const details = document.createElement('div');
        details.className = 'category-landmark-details';
        const titleRow = document.createElement('div');
        titleRow.className = 'category-landmark-title-row';
        const name = document.createElement('h3');
        name.textContent = landmark.name || 'Unnamed landmark';
        titleRow.appendChild(name);

        const categoryTag = document.createElement('span');
        categoryTag.className = 'category-landmark-tag';
        categoryTag.textContent = categoryLabels[selectedLandmarkCategory];
        titleRow.appendChild(categoryTag);
        details.appendChild(titleRow);

        const ratingRow = document.createElement('button');
        ratingRow.type = 'button';
        ratingRow.className = 'category-landmark-rating';
        const reviewCount = Math.max(0, Number.parseInt(landmark.reviews, 10) || 0);
        const ratingValue = Math.min(5, Math.max(0, Number(landmark.rating) || 0));
        const hasRatings = reviewCount > 0;
        const filledStars = hasRatings ? Math.floor(ratingValue) : 0;
        const hasHalfStar = hasRatings && ratingValue - filledStars >= 0.25;
        const stars = document.createElement('span');
        stars.className = 'category-landmark-stars';
        stars.setAttribute(
            'aria-label',
            hasRatings ? `${ratingValue.toFixed(1)} out of 5 stars` : 'Not rated'
        );

        for (let index = 0; index < 5; index += 1) {
            const star = document.createElement('i');
            if (index < filledStars) {
                star.className = 'fas fa-star';
            } else if (index === filledStars && hasHalfStar) {
                star.className = 'fas fa-star-half-alt';
            } else {
                star.className = 'far fa-star';
            }
            star.setAttribute('aria-hidden', 'true');
            stars.appendChild(star);
        }
        ratingRow.appendChild(stars);

        const ratingText = document.createElement('span');
        ratingText.className = 'category-landmark-rating-text';
        ratingText.textContent = hasRatings
            ? `${ratingValue.toFixed(1)} (${reviewCount} ${reviewCount === 1 ? 'rating' : 'ratings'})`
            : 'Not rated';
        ratingRow.appendChild(ratingText);

        ratingRow.disabled = false;
        ratingRow.classList.add('is-clickable');
        ratingRow.setAttribute(
            'aria-label',
            `${ratingText.textContent}. Click to see who rated this place and their feedback.`
        );
        ratingRow.addEventListener('click', event => {
            event.stopPropagation();
            openLandmarkRatings();
        });
        details.appendChild(ratingRow);

        const description = document.createElement('p');
        description.textContent = landmark.description || 'No description provided.';
        details.appendChild(description);
        item.appendChild(details);
        list.appendChild(item);
    });
}

function renderBarangayDirectory(pins) {
    const list = document.getElementById('categoryLandmarkList');
    if (!list) return;

    const total = document.getElementById('categoryLandmarkTotal');
    if (total) {
        total.textContent = `${pins.length} ${pins.length === 1 ? 'barangay' : 'barangays'}`;
    }
    list.replaceChildren();

    if (!pins.length) {
        const emptyMessage = document.createElement('div');
        emptyMessage.className = 'category-landmark-empty';
        emptyMessage.textContent = 'No barangays have been added yet.';
        list.appendChild(emptyMessage);
        return;
    }

    pins.forEach(pin => {
        const item = document.createElement('article');
        item.className = 'category-landmark-item';

        const photoContainer = document.createElement('div');
        photoContainer.className = 'category-landmark-photo';
        const photoUrl = safeLandmarkPhoto(pin.photo);
        if (photoUrl) {
            const image = document.createElement('img');
            image.src = photoUrl;
            image.alt = `Barangay ${pin.name || ''} photo`;
            image.loading = 'lazy';
            image.addEventListener('error', () => {
                photoContainer.classList.add('category-landmark-photo-empty');
                image.remove();
            }, { once: true });
            photoContainer.appendChild(image);
        } else {
            photoContainer.classList.add('category-landmark-photo-empty');
        }
        item.appendChild(photoContainer);

        const details = document.createElement('div');
        details.className = 'category-landmark-details';
        const titleRow = document.createElement('div');
        titleRow.className = 'category-landmark-title-row';
        const name = document.createElement('h3');
        name.textContent = `Barangay ${pin.name || 'Unnamed'}`;
        titleRow.appendChild(name);

        const categoryTag = document.createElement('span');
        categoryTag.className = 'category-landmark-tag';
        categoryTag.textContent = categoryLabels.barangay_directory;
        titleRow.appendChild(categoryTag);
        details.appendChild(titleRow);

        [
            ['Captain', pin.captain],
            ['Address', pin.address],
            ['Contact', pin.contact_number]
        ].forEach(([label, value]) => {
            if (!value) return;
            const detail = document.createElement('p');
            detail.textContent = `${label}: ${value}`;
            details.appendChild(detail);
        });

        item.appendChild(details);
        list.appendChild(item);
    });
}

function loadCategoryLandmarks() {
    const list = document.getElementById('categoryLandmarkList');
    if (!list) return;
    const requestId = ++categoryLoadId;
    const isBarangayDirectory = selectedLandmarkCategory === 'barangay_directory';
    list.textContent = isBarangayDirectory ? 'Loading barangays…' : 'Loading landmarks…';

    const requests = [
        fetch('../Cadiz/landmarks_api.php?action=list', { cache: 'no-store' }).then(response => {
            if (!response.ok) throw new Error('Could not load landmarks.');
            return response.json();
        })
    ];
    if (isBarangayDirectory) {
        requests.push(fetch('../Cadiz/landmarks_api.php?action=barangay_pins', {
            headers: { Accept: 'application/json' },
            cache: 'no-store'
        }).then(response => {
            if (!response.ok) throw new Error('Could not load barangays.');
            return response.json();
        }));
    }

    Promise.all(requests)
        .then(([data, barangayData]) => {
            if (!data.success || !Array.isArray(data.landmarks)) {
                throw new Error(data.message || 'Could not load landmarks.');
            }
            if (requestId !== categoryLoadId) return;
            updateLandmarkCategoryCounts(data.landmarks);
            if (isBarangayDirectory) {
                if (!barangayData.success || !Array.isArray(barangayData.pins)) {
                    throw new Error(barangayData.message || 'Could not load barangays.');
                }
                updateBarangayDirectoryCount(barangayData.pins.length);
                renderBarangayDirectory(barangayData.pins);
            } else {
                renderCategoryLandmarks(data.landmarks);
                restoreSelectedCategoryLandmark();
            }
        })
        .catch(error => {
            if (requestId !== categoryLoadId) return;
            console.error(isBarangayDirectory ? 'Error loading barangay directory:' : 'Error loading category landmarks:', error);
            list.textContent = isBarangayDirectory
                ? 'Barangays could not be loaded. Please try again.'
                : 'Landmarks could not be loaded. Please try again.';
        });
}

document.querySelectorAll('.dashboard-category-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
        const panel = document.getElementById(toggle.getAttribute('aria-controls'));
        if (!panel) return;

        const shouldExpand = toggle.getAttribute('aria-expanded') !== 'true';
        document.querySelectorAll('.dashboard-category-toggle').forEach(otherToggle => {
            const otherPanel = document.getElementById(otherToggle.getAttribute('aria-controls'));
            otherToggle.setAttribute('aria-expanded', 'false');
            if (otherPanel) otherPanel.hidden = true;
        });

        toggle.setAttribute('aria-expanded', String(shouldExpand));
        panel.hidden = !shouldExpand;
    });
});

document.querySelectorAll('.category-stat-card').forEach(card => {
    card.addEventListener('click', () => {
        setSelectedCategory(card.dataset.category);
        const categoryName = categoryLabels[selectedLandmarkCategory];
        const title = document.getElementById('categoryPageTitle');
        const description = document.getElementById('categoryPageDescription');
        if (title) title.textContent = categoryName;
        if (description) {
            description.textContent = selectedLandmarkCategory === 'barangay_directory'
                ? 'Barangays added to the directory.'
                : `Landmarks listed under ${categoryName}.`;
        }
        navigateTo('category');
        if (pageTitle) pageTitle.textContent = categoryName;
        loadCategoryLandmarks();
    });
});

const backToDashboard = document.getElementById('backToDashboard');
if (backToDashboard) {
    backToDashboard.addEventListener('click', () => navigateTo('dashboard'));
}

window.addEventListener('cadiz:landmarks-updated', event => {
    const landmarks = event.detail;
    if (!Array.isArray(landmarks)) return;
    updateLandmarkCategoryCounts(landmarks);
    if (pageSections.category && pageSections.category.classList.contains('active')) {
        if (selectedLandmarkCategory === 'barangay_directory') {
            loadCategoryLandmarks();
        } else {
            categoryLoadId += 1;
            renderCategoryLandmarks(landmarks);
        }
    }
});

if (initialPage === 'category') {
    const title = document.getElementById('categoryPageTitle');
    const description = document.getElementById('categoryPageDescription');
    if (title) title.textContent = categoryLabels[selectedLandmarkCategory];
    if (description) {
        description.textContent = selectedLandmarkCategory === 'barangay_directory'
            ? 'Barangays added to the directory.'
            : `Landmarks listed under ${categoryLabels[selectedLandmarkCategory]}.`;
    }
    if (pageTitle) pageTitle.textContent = categoryLabels[selectedLandmarkCategory];
    loadCategoryLandmarks();
}

function initDashboardDragAndDrop() {
    const cardGroups = [
        document.querySelectorAll('.stats-grid .stat-card:not(.users-stat-card):not(.category-stat-card)'),
        document.querySelectorAll('.charts-row .chart-card')
    ];

    let draggedCard = null;
    let ghostCard = null;
    let pointerOffsetX = 0;
    let pointerOffsetY = 0;
    let dragStarted = false;

    function clearDragState() {
        if (draggedCard) {
            draggedCard.classList.remove('dragging');
            draggedCard.style.visibility = '';
            draggedCard.style.opacity = '';
            draggedCard.style.transform = '';
            draggedCard.style.width = '';
            draggedCard.style.zIndex = '';
        }

        document.querySelectorAll('.dashboard-card.drag-over').forEach(item => item.classList.remove('drag-over'));

        if (ghostCard && ghostCard.parentNode) {
            ghostCard.parentNode.removeChild(ghostCard);
        }

        draggedCard = null;
        ghostCard = null;
        dragStarted = false;
    }

    function getDropTargetFromPoint(clientX, clientY) {
        const element = document.elementFromPoint(clientX, clientY);
        if (!element) return null;

        const card = element.closest('.dashboard-card');
        if (!card || card === draggedCard) return null;

        return card;
    }

    function reorderCard(targetCard) {
        if (!draggedCard || !targetCard) return;

        const parent = draggedCard.parentElement;
        const targetParent = targetCard.parentElement;
        if (!parent || !targetParent || parent !== targetParent) return;

        const cards = Array.from(parent.children);
        const fromIndex = cards.indexOf(draggedCard);
        const toIndex = cards.indexOf(targetCard);

        if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return;

        if (fromIndex < toIndex) {
            parent.insertBefore(draggedCard, targetCard.nextSibling);
        } else {
            parent.insertBefore(draggedCard, targetCard);
        }
    }

    function onPointerMove(event) {
        if (!draggedCard || !dragStarted) return;

        if (ghostCard) {
            ghostCard.style.left = `${event.clientX - pointerOffsetX}px`;
            ghostCard.style.top = `${event.clientY - pointerOffsetY}px`;
        }

        const target = getDropTargetFromPoint(event.clientX, event.clientY);
        document.querySelectorAll('.dashboard-card.drag-over').forEach(item => item.classList.remove('drag-over'));

        if (target) {
            target.classList.add('drag-over');
            if (target !== draggedCard) {
                reorderCard(target);
            }
        }
    }

    function onPointerUp() {
        if (!draggedCard) return;
        clearDragState();
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.removeEventListener('pointercancel', onPointerUp);
    }

    cardGroups.forEach(group => {
        group.forEach(card => {
            card.classList.add('dashboard-card');
            card.style.cursor = 'grab';

            card.addEventListener('pointerdown', (event) => {
                if (event.button !== 0) return;
                event.preventDefault();

                draggedCard = card;
                draggedCard.classList.add('dragging');
                draggedCard.style.width = `${draggedCard.offsetWidth}px`;
                draggedCard.style.zIndex = '20';
                draggedCard.style.opacity = '0.8';
                draggedCard.style.position = 'relative';
                draggedCard.style.visibility = 'hidden';

                ghostCard = draggedCard.cloneNode(true);
                ghostCard.classList.add('drag-ghost');
                ghostCard.style.position = 'fixed';
                ghostCard.style.left = `${event.clientX}px`;
                ghostCard.style.top = `${event.clientY}px`;
                ghostCard.style.width = `${draggedCard.offsetWidth}px`;
                ghostCard.style.pointerEvents = 'none';
                ghostCard.style.opacity = '0.9';
                ghostCard.style.transform = 'scale(1.02)';
                ghostCard.style.boxShadow = '0 16px 32px rgba(79, 70, 229, 0.18)';
                ghostCard.style.zIndex = '9999';
                ghostCard.style.cursor = 'grabbing';
                document.body.appendChild(ghostCard);

                const rect = draggedCard.getBoundingClientRect();
                pointerOffsetX = event.clientX - rect.left;
                pointerOffsetY = event.clientY - rect.top;
                dragStarted = true;

                document.addEventListener('pointermove', onPointerMove);
                document.addEventListener('pointerup', onPointerUp);
                document.addEventListener('pointercancel', onPointerUp);
            });
        });
    });
}

initDashboardDragAndDrop();

const container = document.getElementById('barChart');
if (container) {
    const analytics = window.websiteAnalytics || {};
    const barData = Array.isArray(analytics.weeklyActivity) ? analytics.weeklyActivity : [];

    container.replaceChildren();
    if (!barData.length) {
        container.textContent = 'No page views recorded yet.';
        container.style.alignItems = 'center';
        container.style.justifyContent = 'center';
    } else {
        const maxVal = Math.max(1, ...barData.map(item => Number(item.value) || 0));
        barData.forEach(item => {
            const wrapper = document.createElement('div');
            wrapper.className = 'bar-wrapper';
            const bar = document.createElement('div');
            const value = Math.max(0, Number(item.value) || 0);
            const height = value ? Math.max(12, (value / maxVal) * 140) : 4;
            bar.className = 'bar';
            bar.style.setProperty('--h', height + 'px');
            bar.style.height = height + 'px';
            bar.style.minHeight = value ? '' : '4px';
            bar.title = `${value.toLocaleString()} page views`;
            bar.setAttribute('aria-label', `${item.label}: ${value} page views`);
            const label = document.createElement('div');
            label.className = 'bar-label';
            label.textContent = item.label;
            wrapper.append(bar, label);
            container.appendChild(wrapper);
        });
    }
}

const visitorLegend = document.getElementById('visitorTypeLegend');
const doughnut = document.querySelector('.doughnut-svg');
if (visitorLegend && doughnut) {
    const visitorTypes = (window.websiteAnalytics && window.websiteAnalytics.visitorTypes) || {};
    const registered = Math.max(0, Number(visitorTypes.registered) || 0);
    const guest = Math.max(0, Number(visitorTypes.guest) || 0);
    const total = registered + guest;
    const registeredPercent = total ? Math.round((registered / total) * 100) : 0;
    doughnut.style.background = total
        ? `conic-gradient(#4f46e5 0% ${registeredPercent}%, #eef0ff ${registeredPercent}% 100%)`
        : '#eef0ff';
    visitorLegend.replaceChildren();

    [
        { label: 'Registered views', value: registered, className: '' },
        { label: 'Guest views', value: guest, className: 'gray' }
    ].forEach(item => {
        const row = document.createElement('div');
        row.className = 'item';
        const dot = document.createElement('span');
        dot.className = 'dot' + (item.className ? ` ${item.className}` : '');
        const text = document.createElement('span');
        text.textContent = `${item.label} · ${item.value.toLocaleString()} (${total ? Math.round((item.value / total) * 100) : 0}%)`;
        row.append(dot, text);
        visitorLegend.appendChild(row);
    });
}

window.addEventListener('resize', () => {
    if (window.innerWidth > 768 && sidebar && sidebar.classList.contains('open')) {
        closeSidebar();
    }
});

if (false) {
    const userListContainer = document.getElementById('userListContainer');
    const chatMessages = document.getElementById('chatMessages');
    const chatEmpty = document.getElementById('chatEmpty');
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    const chatName = document.getElementById('chatName');
    const chatEmail = document.getElementById('chatEmail');
    const chatStatus = document.getElementById('chatStatus');
    const chatAvatar = document.getElementById('chatAvatar');

    const users = [{
        id: 1,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'online',
        avatar: 'JD',
        color: '#4f46e5',
        lastMsg: 'Hey, how are you?',
        time: '10:30 AM'
    }, {
        id: 2,
        name: 'Sarah K.',
        email: 'sarah@example.com',
        status: 'online',
        avatar: 'SK',
        color: '#0f9d6b',
        lastMsg: 'Sounds good!',
        time: '9:15 AM'
    }, {
        id: 3,
        name: 'Mike R.',
        email: 'mike@example.com',
        status: 'away',
        avatar: 'MR',
        color: '#e6a020',
        lastMsg: 'I\'ll check it out.',
        time: 'Yesterday'
    }, {
        id: 4,
        name: 'Jessica W.',
        email: 'jessica@example.com',
        status: 'offline',
        avatar: 'JW',
        color: '#e54a4a',
        lastMsg: 'Thanks! See you soon.',
        time: 'Yesterday'
    }, {
        id: 5,
        name: 'Alex P.',
        email: 'alex@example.com',
        status: 'online',
        avatar: 'AP',
        color: '#7c3aed',
        lastMsg: 'Let\'s schedule a meeting.',
        time: '2 days ago'
    }];

    const messagesData = {
        1: [
            { from: 'user', text: 'Hello! How can I help you?', time: '10:00 AM' },
            { from: 'me', text: 'Hi John, I have a question about the dashboard.', time: '10:05 AM' },
            { from: 'user', text: 'Sure, what do you need to know?', time: '10:10 AM' },
            { from: 'me', text: 'How can I add a new landmark?', time: '10:15 AM' },
            { from: 'user', text: 'Just click the "Add Landmark" button on the Map page.', time: '10:20 AM' },
        ],
        2: [
            { from: 'me', text: 'Hey Sarah, are you free for a call?', time: '9:00 AM' },
            { from: 'user', text: 'Yes, I am. Let me know the time.', time: '9:05 AM' },
            { from: 'me', text: 'How about 2 PM?', time: '9:10 AM' },
            { from: 'user', text: 'Sounds good!', time: '9:15 AM' },
        ],
        3: [
            { from: 'user', text: 'I saw the new update. Looks great!', time: 'Yesterday, 4:20 PM' },
            { from: 'me', text: 'Thanks, Mike! We worked hard on it.', time: 'Yesterday, 4:25 PM' },
            { from: 'user', text: 'I\'ll check it out.', time: 'Yesterday, 4:30 PM' },
        ],
        4: [
            { from: 'me', text: 'Hi Jessica, did you get the report?', time: 'Yesterday, 11:00 AM' },
            { from: 'user', text: 'Yes, I did. Thanks! See you soon.', time: 'Yesterday, 11:15 AM' },
        ],
        5: [
            { from: 'user', text: 'Let\'s schedule a meeting for next week.', time: '2 days ago, 9:00 AM' },
            { from: 'me', text: 'Sure, what day works for you?', time: '2 days ago, 9:10 AM' },
            { from: 'user', text: 'How about Wednesday?', time: '2 days ago, 9:15 AM' },
            { from: 'me', text: 'Wednesday is perfect.', time: '2 days ago, 9:20 AM' },
        ],
    };

    let currentUserId = null;

    function renderUsers() {
        userListContainer.innerHTML = '';
        users.forEach(user => {
            const div = document.createElement('div');
            div.className = 'user-item';
            if (user.id === currentUserId) div.classList.add('active');
            div.dataset.userId = user.id;
            div.innerHTML = `
                            <div class="avatar" style="background:${user.color};">
                                ${user.avatar}
                                <span class="status-dot ${user.status}"></span>
                            </div>
                            <div class="info">
                                <span class="name">${user.name}</span>
                                <span class="last-msg">${user.lastMsg}</span>
                            </div>
                            <span class="time">${user.time}</span>
                        `;
            div.addEventListener('click', () => {
                selectUser(user.id);
            });
            userListContainer.appendChild(div);
        });
    }

    function selectUser(userId) {
        const user = users.find(u => u.id === userId);
        if (!user) return;
        currentUserId = userId;
        renderUsers();

        chatName.textContent = user.name;
        chatEmail.textContent = user.email;
        chatAvatar.textContent = user.avatar;
        chatAvatar.style.background = user.color;

        const statusMap = {
            online: 'Online',
            offline: 'Offline',
            away: 'Away'
        };
        chatStatus.textContent = statusMap[user.status] || 'Online';
        chatStatus.className = 'status-text ' + user.status;

        const messages = messagesData[userId] || [];
        chatMessages.innerHTML = '';
        chatEmpty.style.display = 'none';

        if (messages.length === 0) {
            chatMessages.innerHTML =
                `<div class="chat-empty" style="display:flex;"><i class="fas fa-comment-dots"></i><h3>No messages</h3><p>Start the conversation!</p></div>`;
            return;
        }

        messages.forEach(msg => {
            const div = document.createElement('div');
            div.className = `message ${msg.from === 'me' ? 'sent' : 'received'}`;
            div.innerHTML = `${msg.text} <span class="time">${msg.time}</span>`;
            chatMessages.appendChild(div);
        });
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function sendMessage() {
        const text = chatInput.value.trim();
        if (!text || currentUserId === null) return;
        const now = new Date();
        const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (!messagesData[currentUserId]) messagesData[currentUserId] = [];
        messagesData[currentUserId].push({ from: 'me', text: text, time: time });

        const user = users.find(u => u.id === currentUserId);
        if (user) {
            user.lastMsg = text;
            user.time = time;
        }

        chatInput.value = '';
        selectUser(currentUserId);
    }

    renderUsers();
    if (users.length > 0) {
        selectUser(users[0].id);
    }

    sendBtn.addEventListener('click', sendMessage);
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendMessage();
    });
}

(() => {
    const btnAdd = document.getElementById('btnAdd');
    const btnAddLabel = document.getElementById('btnAddLabel');
    const landmarkCount = document.getElementById('landmarkCount');
    const mapElement = document.getElementById('map');

    const modalOverlay = document.getElementById('modalOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const modalSubtitle = document.getElementById('modalSubtitle');
    const landmarkName = document.getElementById('landmarkName');
    const landmarkDesc = document.getElementById('landmarkDesc');
    const landmarkCategory = document.getElementById('landmarkCategory');
    const modalSave = document.getElementById('modalSave');
    const modalCancel = document.getElementById('modalCancel');

    const photoInput = document.getElementById('photoInput');
    const photoPreview = document.getElementById('photoPreview');
    const previewImage = document.getElementById('previewImage');
    const removePhotoBtn = document.getElementById('removePhotoBtn');
    const photoUploadArea = document.getElementById('photoUploadArea');
    const barangayEditOverlay = document.getElementById('barangayEditOverlay');
    const barangayEditForm = document.getElementById('barangayEditForm');
    const barangayEditName = document.getElementById('barangayEditName');
    const barangayEditCaptain = document.getElementById('barangayEditCaptain');
    const barangayEditAddress = document.getElementById('barangayEditAddress');
    const barangayEditContactNumber = document.getElementById('barangayEditContactNumber');
    const barangayEditPhoto = document.getElementById('barangayEditPhoto');
    const barangayEditPhotoPreview = document.getElementById('barangayEditPhotoPreview');
    const barangayEditRemovePhotoLabel = document.getElementById('barangayEditRemovePhotoLabel');
    const barangayEditRemovePhoto = document.getElementById('barangayEditRemovePhoto');
    const barangayEditMessage = document.getElementById('barangayEditMessage');
    const barangayEditCancel = document.getElementById('barangayEditCancel');
    const barangayEditSave = document.getElementById('barangayEditSave');

    const toastContainer = document.getElementById('toastContainer');

    const coordLat = document.getElementById('coordLat');
    const coordLng = document.getElementById('coordLng');

    if (!btnAdd || !btnAddLabel || !mapElement || !modalOverlay || !modalTitle || !modalSubtitle || !landmarkName || !landmarkDesc || !landmarkCategory || !modalSave || !modalCancel || !photoInput || !photoPreview || !previewImage || !removePhotoBtn || !photoUploadArea || !toastContainer || !coordLat || !coordLng || !barangayEditOverlay || !barangayEditForm || !barangayEditName || !barangayEditCaptain || !barangayEditAddress || !barangayEditContactNumber || !barangayEditPhoto || !barangayEditPhotoPreview || !barangayEditRemovePhotoLabel || !barangayEditRemovePhoto || !barangayEditMessage || !barangayEditCancel || !barangayEditSave) {
        return;
    }

    let landmarks = [];
    let selectedId = null;
    let nextId = 1;
    let pendingPosition = null;
    let editMode = false;
    let editTargetId = null;
    let isAddingMode = false;
    let tempPhotoData = null;
    let photoChanged = false;
    let photoProcessing = false;
    let photoSelectionId = 0;
    let placementModeActive = false;

    let map = null;
    let markerMap = {};
    let pendingMarker = null;
    let togglePlacementMode = null;
    let eventPlacement = null;
    let savingEventLocation = false;
    const eventMarkerMap = new Map();
    const barangayMarkerMap = new Map();
    const barangayPins = new Map();
    let editingBarangayPin = null;
    let barangayEditPhotoPreviewUrl = null;

    function generateId() { return nextId++; }

    function getLandmark(id) { return landmarks.find(l => l.id === id); }

    function showToast(message, type = 'info') {
        const container = toastContainer;
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
        toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${message}`;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(30px) scale(0.94)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 350);
        }, 3200);
    }

    function setStatus(text, type = 'idle') {
        const statusText = document.getElementById('statusText');
        const statusDot = document.querySelector('#page-map .status-badge .dot');
        if (!statusText || !statusDot) return;
        statusText.textContent = text;
        statusDot.className = `dot dot-${type}`;
    }

    function updateLandmarkCount() {
        if (landmarkCount) {
            landmarkCount.textContent = landmarks.length;
        }
        window.dispatchEvent(new CustomEvent('cadiz:landmarks-updated', { detail: landmarks }));
    }

    function updateCoordsDisplay(lat, lng) {
        if (lat !== undefined && lng !== undefined) {
            coordLat.textContent = lat.toFixed(5);
            coordLng.textContent = lng.toFixed(5);
        }
    }

    function setPendingPosition(latlng) {
        pendingPosition = L.latLng(latlng.lat, latlng.lng);
        if (pendingMarker) map.removeLayer(pendingMarker);
        pendingMarker = L.marker(pendingPosition, {
            icon: L.divIcon({
                className: 'pending-marker-icon',
                html: '<div class="pending-marker-pin"></div>',
                iconSize: [30, 30],
                iconAnchor: [15, 15]
            }),
            draggable: true,
            autoPan: true
        }).addTo(map);
        pendingMarker.on('dragend', function () {
            pendingPosition = this.getLatLng();
            updateCoordsDisplay(pendingPosition.lat, pendingPosition.lng);
            setStatus('Position adjusted. Click "Add Details" to continue.', 'pending');
        });
        if (btnAddLabel) btnAddLabel.textContent = 'Add Details';
        updateCoordsDisplay(pendingPosition.lat, pendingPosition.lng);
    }

    function createMarkerIcon() {
        return L.divIcon({
            className: 'custom-marker',
            html: `<div style="background-color:#2b6ef0; width:24px; height:24px; border-radius:50%; border:3px solid white; box-shadow: 0 2px 8px rgba(0,0,0,0.3);"></div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
            popupAnchor: [0, -16],
        });
    }

    function createEventMarker(event) {
        const dateParts = String(event.event_date || '').split('-').map(Number);
        const eventDate = dateParts.length === 3
            ? new Date(dateParts[0], dateParts[1] - 1, dateParts[2])
            : null;
        const marker = L.marker([Number(event.lat), Number(event.lng)], {
            draggable: true,
            title: event.title || 'Cadiz event',
            icon: L.divIcon({
                html: '<span class="event-map-marker" aria-hidden="true">'
                    + '<span class="event-map-marker__label">EVENT</span>'
                    + '<span class="event-map-marker__month">'
                    + (eventDate ? eventDate.toLocaleDateString(undefined, { month: 'short' }) : '')
                    + '</span><strong class="event-map-marker__day">'
                    + (eventDate ? eventDate.getDate() : '')
                    + '</strong><span class="event-map-marker__tip"></span></span>',
                iconSize: [48, 58],
                iconAnchor: [24, 54],
                className: 'event-map-marker-wrapper'
            })
        });
        const popup = document.createElement('div');
        if (event.image_url) {
            const image = document.createElement('img');
            image.className = 'popup-photo';
            image.src = event.image_url;
            image.alt = `${event.title || 'Cadiz event'} event`;
            image.loading = 'lazy';
            popup.appendChild(image);
        }
        const title = document.createElement('strong');
        title.textContent = event.title || 'Cadiz event';
        const details = document.createElement('div');
        details.style.cssText = 'margin-top:4px;font-size:12px;color:#5b677b;';
        const date = eventDate ? eventDate.toLocaleDateString() : '';
        details.textContent = [date, event.event_time ? String(event.event_time).slice(0, 5) : '', event.location || '']
            .filter(Boolean)
            .join(' · ');
        popup.append(title, details);
        if (event.description) {
            const description = document.createElement('p');
            description.className = 'popup-desc';
            description.textContent = event.description;
            popup.appendChild(description);
        }
        marker.bindPopup(popup).addTo(map);
        marker.on('dragstart', () => setStatus('Moving event: ' + (event.title || 'Cadiz event'), 'pending'));
        marker.on('dragend', () => {
            saveEventMarkerPosition(event, marker, marker.getLatLng());
        });
        return marker;
    }

    function renderEventMarkers(events) {
        eventMarkerMap.forEach(marker => map.removeLayer(marker));
        eventMarkerMap.clear();
        events.forEach(event => {
            if (event.lat === null || event.lng === null ||
                !Number.isFinite(Number(event.lat)) || !Number.isFinite(Number(event.lng))) return;
            eventMarkerMap.set(Number(event.id), createEventMarker(event));
        });
    }

    async function loadEventMarkers() {
        const response = await fetch('../Cadiz/events_api.php', { headers: { Accept: 'application/json' } });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.events)) {
            throw new Error(data.message || 'Event markers could not be loaded.');
        }
        renderEventMarkers(data.events);
    }

    function createBarangayMarker(pin) {
        const popup = document.createElement('div');
        if (pin.photo) {
            const image = document.createElement('img');
            image.className = 'barangay-popup-photo';
            image.src = pin.photo;
            image.alt = pin.name;
            image.loading = 'lazy';
            popup.appendChild(image);
        }
        const title = document.createElement('strong');
        title.className = 'barangay-popup-title';
        title.textContent = `Barangay ${pin.name || ''}`;
        const details = document.createElement('div');
        details.className = 'popup-desc';
        [
            ['Captain', pin.captain],
            ['Address', pin.address],
            ['Contact', pin.contact_number]
        ].forEach(([label, value]) => {
            if (!value) return;
            const line = document.createElement('div');
            line.textContent = `${label}: ${value}`;
            details.appendChild(line);
        });
        const coordinates = document.createElement('div');
        coordinates.className = 'popup-desc';
        coordinates.textContent = `${Number(pin.lat).toFixed(5)}, ${Number(pin.lng).toFixed(5)}`;
        const actions = document.createElement('div');
        actions.className = 'popup-actions';
        [
            { label: 'Edit', action: 'edit', icon: 'fa-pen', className: 'popup-action-edit' },
            { label: 'Delete', action: 'delete', icon: 'fa-trash', className: 'popup-action-delete' }
        ].forEach(item => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `popup-action ${item.className}`;
            button.dataset.barangayPopupAction = item.action;
            button.dataset.barangayId = String(pin.id);
            const icon = document.createElement('i');
            icon.className = `fas ${item.icon}`;
            button.append(icon, document.createTextNode(` ${item.label}`));
            actions.appendChild(button);
        });
        popup.append(title, details, coordinates, actions);

        const marker = L.circleMarker([Number(pin.lat), Number(pin.lng)], {
            radius: 9,
            color: '#ffffff',
            weight: 2,
            fillColor: '#dc2626',
            fillOpacity: 1
        }).bindPopup(popup, { maxWidth: 280, className: 'custom-popup' });
        marker.addTo(map);
        barangayMarkerMap.set(Number(pin.id), marker);
        return marker;
    }

    async function loadBarangayMarkers() {
        const response = await fetch('../Cadiz/landmarks_api.php?action=barangay_pins', {
            headers: { Accept: 'application/json' }
        });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.pins)) {
            throw new Error(data.message || 'Barangay markers could not be loaded.');
        }
        barangayMarkerMap.forEach(marker => map.removeLayer(marker));
        barangayMarkerMap.clear();
        barangayPins.clear();
        data.pins.forEach(pin => {
            barangayPins.set(Number(pin.id), pin);
            createBarangayMarker(pin);
        });
        updateBarangayDirectoryCount(data.pins.length);
    }

    function openBarangayEdit(pin) {
        editingBarangayPin = pin;
        if (barangayEditPhotoPreviewUrl) URL.revokeObjectURL(barangayEditPhotoPreviewUrl);
        barangayEditPhotoPreviewUrl = null;
        barangayEditName.value = pin.name || '';
        barangayEditCaptain.value = pin.captain || '';
        barangayEditAddress.value = pin.address || '';
        barangayEditContactNumber.value = pin.contact_number || '';
        barangayEditPhoto.value = '';
        barangayEditRemovePhoto.checked = false;
        barangayEditRemovePhotoLabel.hidden = !pin.photo;
        barangayEditPhotoPreview.src = pin.photo || '';
        barangayEditPhotoPreview.hidden = !pin.photo;
        barangayEditMessage.textContent = '';
        barangayEditSave.disabled = false;
        barangayEditOverlay.hidden = false;
        barangayEditName.focus();
    }

    function closeBarangayEdit() {
        barangayEditOverlay.hidden = true;
        editingBarangayPin = null;
        if (barangayEditPhotoPreviewUrl) URL.revokeObjectURL(barangayEditPhotoPreviewUrl);
        barangayEditPhotoPreviewUrl = null;
        barangayEditForm.reset();
        barangayEditPhotoPreview.removeAttribute('src');
        barangayEditPhotoPreview.hidden = true;
        barangayEditRemovePhotoLabel.hidden = true;
        barangayEditMessage.textContent = '';
        barangayEditSave.disabled = false;
    }

    async function saveBarangayEdit(event) {
        event.preventDefault();
        if (!editingBarangayPin || barangayEditSave.disabled) return;
        const name = barangayEditName.value.trim();
        const captain = barangayEditCaptain.value.trim();
        const address = barangayEditAddress.value.trim();
        const contactNumber = barangayEditContactNumber.value.trim();
        if (!name || name.length > 100) {
            barangayEditMessage.textContent = 'Enter a barangay name of 1 to 100 characters.';
            barangayEditName.focus();
            return;
        }
        if (!captain || captain.length > 150 || !address || address.length > 255 ||
            !contactNumber || contactNumber.length > 30) {
            barangayEditMessage.textContent = 'Enter the captain, address, and contact number within their character limits.';
            if (!captain || captain.length > 150) barangayEditCaptain.focus();
            else if (!address || address.length > 255) barangayEditAddress.focus();
            else barangayEditContactNumber.focus();
            return;
        }

        barangayEditSave.disabled = true;
        barangayEditMessage.textContent = 'Saving barangay changes…';
        try {
            const payload = {
                id: editingBarangayPin.id,
                name,
                captain,
                address,
                contact_number: contactNumber,
                lat: Number(editingBarangayPin.lat),
                lng: Number(editingBarangayPin.lng)
            };
            const selectedPhoto = barangayEditPhoto.files && barangayEditPhoto.files[0];
            if (selectedPhoto) {
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedPhoto.type)) {
                    throw new Error('Choose a JPEG, PNG, or WebP image.');
                }
                payload.photo = await compressLandmarkPhoto(selectedPhoto);
            } else if (barangayEditRemovePhoto.checked) {
                payload.photo = null;
            }

            const response = await fetch('../Cadiz/landmarks_api.php?action=update_barangay_pin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
                },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'The barangay pin could not be updated.');
            }

            const updatedPin = {
                ...editingBarangayPin,
                name,
                captain,
                address,
                contact_number: contactNumber,
                photo: data.photo || null
            };
            barangayPins.set(Number(updatedPin.id), updatedPin);
            const oldMarker = barangayMarkerMap.get(Number(updatedPin.id));
            if (oldMarker) map.removeLayer(oldMarker);
            createBarangayMarker(updatedPin);
            closeBarangayEdit();
            const savedMarker = barangayMarkerMap.get(Number(updatedPin.id));
            if (savedMarker) savedMarker.openPopup();
            showToast(`Updated barangay pin: ${name}.`, 'success');
        } catch (error) {
            console.error('Unable to update barangay pin:', error);
            barangayEditMessage.textContent = error.message || 'The barangay pin could not be updated.';
            barangayEditSave.disabled = false;
        }
    }

    async function deleteBarangayPin(pin) {
        if (!window.confirm(`Delete the barangay pin for ${pin.name}?`)) return;
        try {
            const response = await fetch('../Cadiz/landmarks_api.php?action=delete_barangay_pin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
                },
                body: JSON.stringify({ id: pin.id })
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'The barangay pin could not be deleted.');
            }
            const marker = barangayMarkerMap.get(Number(pin.id));
            if (marker) map.removeLayer(marker);
            barangayMarkerMap.delete(Number(pin.id));
            barangayPins.delete(Number(pin.id));
            updateBarangayDirectoryCount(barangayPins.size);
            showToast(`Deleted barangay pin: ${pin.name}.`, 'success');
        } catch (error) {
            console.error('Unable to delete barangay pin:', error);
            showToast(error.message || 'The barangay pin could not be deleted.', 'error');
        }
    }

    async function persistEventLocation(event, latlng) {
        const response = await fetch('../Cadiz/events_api.php', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
            },
            body: JSON.stringify({
                action: 'set_location',
                id: event.id,
                lat: latlng.lat,
                lng: latlng.lng
            })
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.message || 'The event location could not be saved.');
        }
        event.lat = latlng.lat;
        event.lng = latlng.lng;
        return data;
    }

    async function saveEventMarkerPosition(event, marker, latlng) {
        const oldLatLng = L.latLng(Number(event.lat), Number(event.lng));
        try {
            const data = await persistEventLocation(event, latlng);
            updateCoordsDisplay(latlng.lat, latlng.lng);
            setStatus('Event location saved', 'selected');
            showToast(data.message, 'success');
            window.dispatchEvent(new CustomEvent('cadiz:event-location-saved'));
        } catch (error) {
            marker.setLatLng(oldLatLng);
            console.error('Unable to move event marker:', error);
            setStatus('Event move failed — marker returned to its saved location', 'idle');
            showToast(error.message || 'The event location could not be saved.', 'error');
        }
    }

    async function saveEventLocation(latlng) {
        if (!eventPlacement || savingEventLocation) return;
        savingEventLocation = true;
        setStatus('Saving event location…', 'pending');
        try {
            const event = eventPlacement;
            const data = await persistEventLocation(event, latlng);
            const previousMarker = eventMarkerMap.get(Number(event.id));
            if (previousMarker) map.removeLayer(previousMarker);
            const marker = createEventMarker(event);
            eventMarkerMap.set(Number(event.id), marker);
            eventPlacement = null;
            map.getContainer().style.cursor = '';
            updateCoordsDisplay(latlng.lat, latlng.lng);
            setStatus('Event location saved', 'selected');
            marker.openPopup();
            showToast(data.message, 'success');
            window.dispatchEvent(new CustomEvent('cadiz:event-location-saved'));
        } catch (error) {
            console.error('Unable to save event location:', error);
            setStatus('Could not save event location — click the map to retry', 'pending');
            showToast(error.message || 'The event location could not be saved.', 'error');
        } finally {
            savingEventLocation = false;
        }
    }

    function buildPopupHTML(lm) {
        let photoHtml = '';
        if (lm.photo) {
            photoHtml = `<img src="${lm.photo}" class="popup-photo" alt="${lm.name}" />`;
        }
        const categoryLabel = lm.category ? lm.category.charAt(0).toUpperCase() + lm.category.slice(1) : 'Historical';
        return `
                        <div>
                            ${photoHtml}
                            <strong>${lm.name}</strong> <span style="font-size:11px;background:#e2e8f0;color:#4f46e5;font-weight:600;padding:2px 6px;border-radius:4px;margin-left:4px;">${categoryLabel}</span>
                            ${lm.description ? `<div class="popup-desc">${lm.description}</div>` : ''}
                            <div style="font-size:0.7rem;color:#8a95a8;margin-top:4px;font-family:monospace;">
                                ${lm.lat.toFixed(5)}, ${lm.lng.toFixed(5)}
                            </div>
                            <div class="popup-actions">
                                <button class="popup-action popup-action-edit" type="button" data-popup-action="edit" data-landmark-id="${lm.id}">
                                    <i class="fas fa-pen"></i> Edit
                                </button>
                                <button class="popup-action popup-action-delete" type="button" data-popup-action="delete" data-landmark-id="${lm.id}">
                                    <i class="fas fa-trash"></i> Delete
                                </button>
                            </div>
                        </div>
                    `;
    }

    function addMarkerForLandmark(lm) {
        const icon = createMarkerIcon();
        const marker = L.marker([lm.lat, lm.lng], { icon: icon, draggable: true })
            .addTo(map)
            .bindPopup(buildPopupHTML(lm), {
                maxWidth: 280,
                className: 'custom-popup'
            });

        marker.on('click', function (e) {
            L.DomEvent.stopPropagation(e);
            selectLandmark(lm.id);
            this.openPopup();
        });

        // ── Drag existing landmark to reposition ──────────────────────────
        marker.on('dragstart', function () {
            this.closePopup();
            setStatus(`Moving: "${lm.name}"…`, 'pending');
        });

        marker.on('drag', function () {
            const pos = this.getLatLng();
            updateCoordsDisplay(pos.lat, pos.lng);
        });

        marker.on('dragend', function () {
            const newPos = this.getLatLng();
            const oldLat = lm.lat;
            const oldLng = lm.lng;

            // Update local data
            lm.lat = newPos.lat;
            lm.lng = newPos.lng;
            updateCoordsDisplay(newPos.lat, newPos.lng);

            // Refresh popup with new coordinates
            this.setPopupContent(buildPopupHTML(lm));

            // Save to backend
            fetch('../Cadiz/landmarks_api.php?action=update', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    id: lm.id,
                    name: lm.name,
                    description: lm.description,
                    lat: newPos.lat,
                    lng: newPos.lng,
                    category: lm.category
                })
            })
            .then(function(res) { return res.json(); })
            .then(function(data) {
                if (data.success) {
                    showToast(`Moved "${lm.name}" to new position`, 'success');
                    setStatus(`Moved: "${lm.name}"`, 'selected');
                } else {
                    // Revert on failure
                    lm.lat = oldLat;
                    lm.lng = oldLng;
                    marker.setLatLng([oldLat, oldLng]);
                    marker.setPopupContent(buildPopupHTML(lm));
                    showToast('Failed to move landmark: ' + data.message, 'error');
                    setStatus('Move failed — reverted', 'idle');
                }
            })
            .catch(function(err) {
                console.error(err);
                // Revert on network error
                lm.lat = oldLat;
                lm.lng = oldLng;
                marker.setLatLng([oldLat, oldLng]);
                marker.setPopupContent(buildPopupHTML(lm));
                showToast('Network error moving landmark', 'error');
                setStatus('Move failed — reverted', 'idle');
            });

            selectLandmark(lm.id);
        });

        markerMap[lm.id] = marker;
        return marker;
    }

    function removeMarkerForLandmark(id) {
        if (markerMap[id]) {
            map.removeLayer(markerMap[id]);
            delete markerMap[id];
        }
    }

    function refreshMarkerPopup(id) {
        const marker = markerMap[id];
        if (marker) {
            const lm = getLandmark(id);
            if (lm) {
                marker.setPopupContent(buildPopupHTML(lm));
            }
        }
    }

    function syncMarkers() {
        Object.keys(markerMap).forEach(id => {
            map.removeLayer(markerMap[id]);
            delete markerMap[id];
        });
        landmarks.forEach(lm => addMarkerForLandmark(lm));
        if (pendingMarker) {
            map.removeLayer(pendingMarker);
            pendingMarker = null;
        }
        if (pendingPosition) {
            pendingMarker = L.circleMarker(pendingPosition, {
                radius: 12,
                color: '#2b6ef0',
                weight: 3,
                opacity: 0.8,
                fillColor: '#2b6ef0',
                fillOpacity: 0.25,
                className: 'pending-marker',
            }).addTo(map);
        }
    }

    function selectLandmark(id) {
        if (id === selectedId) return;
        selectedId = id;
        if (id !== null) {
            const lm = getLandmark(id);
            if (lm) {
                setStatus(`Selected: "${lm.name}"`, 'selected');
                updateCoordsDisplay(lm.lat, lm.lng);
                if (markerMap[id]) {
                    markerMap[id].openPopup();
                }
            } else {
                selectedId = null;
                setStatus('Ready', 'idle');
            }
        } else {
            setStatus('Ready', 'idle');
            map.closePopup();
        }
    }

    function deselectLandmark() {
        selectLandmark(null);
        map.closePopup();
    }

    function addLandmark(name, description, lat, lng, photo, id = null, category = 'historical', barangay = '') {
        const lm = {
            id: id !== null ? id : generateId(),
            name: name.trim() || 'Unnamed',
            description: description ? description.trim() : '',
            lat: lat,
            lng: lng,
            photo: photo || null,
            category: category,
            barangay: barangay || null
        };
        landmarks.push(lm);
        addMarkerForLandmark(lm);
        updateLandmarkCount();
        showToast(`Added "${lm.name}"`, 'success');
        return lm;
    }

    function updateLandmark(id, name, description, lat, lng, photo, category = 'historical', barangay = '') {
        const lm = getLandmark(id);
        if (!lm) { showToast('Landmark not found', 'error'); return false; }
        lm.name = name.trim() || 'Unnamed';
        lm.description = description ? description.trim() : '';
        lm.lat = lat;
        lm.lng = lng;
        lm.photo = photo || null;
        lm.category = category;
        if (barangay) lm.barangay = barangay;

        removeMarkerForLandmark(id);
        addMarkerForLandmark(lm);
        updateLandmarkCount();
        showToast(`Updated "${lm.name}"`, 'success');
        updateCoordsDisplay(lat, lng);
        return true;
    }

    function deleteLandmark(id) {
        const idx = landmarks.findIndex(l => l.id === id);
        if (idx === -1) { showToast('Landmark not found', 'error'); return false; }
        const name = landmarks[idx].name;
        
        fetch('../Cadiz/landmarks_api.php?action=delete', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ id: id })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                landmarks.splice(idx, 1);
                removeMarkerForLandmark(id);
                if (selectedId === id) {
                    selectedId = null;
                    setStatus('Ready', 'idle');
                }
                updateLandmarkCount();
                showToast(`Deleted "${name}"`, 'info');
            } else {
                showToast('Failed to delete landmark: ' + data.message, 'error');
            }
        })
        .catch(err => {
            console.error(err);
            showToast('Network error deleting landmark', 'error');
        });
        return true;
    }

    function handlePhotoSelect(file) {
        if (!file) return;
        if (!file.type || !file.type.startsWith('image/')) {
            showToast('Please select an image file', 'error');
            return;
        }

        const selectionId = ++photoSelectionId;
        photoProcessing = true;
        modalSave.disabled = true;
        showToast('Compressing photo before upload…', 'info');

        compressLandmarkPhoto(file)
            .then(function (dataUrl) {
                if (selectionId !== photoSelectionId) return;
                tempPhotoData = dataUrl;
                photoChanged = true;
                previewImage.src = dataUrl;
                photoPreview.classList.add('show');
            })
            .catch(function (err) {
                if (selectionId !== photoSelectionId) return;
                console.error('Could not compress landmark photo:', err);
                showToast(err.message || 'Could not process this photo. Try another image.', 'error');
            })
            .finally(function () {
                if (selectionId !== photoSelectionId) return;
                photoProcessing = false;
                modalSave.disabled = false;
            });
    }

    function compressLandmarkPhoto(file) {
        const maxDataUrlLength = 480 * 1024;
        const maxDimension = 1280;
        const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.42];

        return new Promise(function (resolve, reject) {
            const objectUrl = URL.createObjectURL(file);
            const image = new Image();
            image.onload = function () {
                URL.revokeObjectURL(objectUrl);
                let width = image.naturalWidth;
                let height = image.naturalHeight;
                if (!width || !height) {
                    reject(new Error('The selected image could not be read.'));
                    return;
                }

                const scale = Math.min(1, maxDimension / Math.max(width, height));
                width = Math.max(1, Math.round(width * scale));
                height = Math.max(1, Math.round(height * scale));
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                if (!context) {
                    reject(new Error('Photo compression is not supported by this browser.'));
                    return;
                }

                while (Math.max(width, height) >= 64) {
                    canvas.width = width;
                    canvas.height = height;
                    context.drawImage(image, 0, 0, width, height);

                    for (const quality of qualitySteps) {
                        const dataUrl = canvas.toDataURL('image/jpeg', quality);
                        if (dataUrl.length <= maxDataUrlLength) {
                            resolve(dataUrl);
                            return;
                        }
                    }

                    width = Math.round(width * 0.8);
                    height = Math.round(height * 0.8);
                }
                reject(new Error('Photo is still too large after compression. Please choose a smaller image.'));
            };
            image.onerror = function () {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('The selected image could not be opened.'));
            };
            image.src = objectUrl;
        });
    }

    function clearPhotoPreview() {
        photoSelectionId++;
        photoProcessing = false;
        modalSave.disabled = false;
        tempPhotoData = null;
        previewImage.src = '';
        photoPreview.classList.remove('show');
        photoInput.value = '';
    }

    function openModal(mode, landmarkData = null) {
        editMode = (mode === 'edit');
        clearPhotoPreview();
        photoChanged = false;

        if (editMode && landmarkData) {
            editTargetId = landmarkData.id;
            modalTitle.innerHTML = '<i class="fas fa-pen"></i> Edit Landmark';
            modalSubtitle.textContent = 'Update the landmark details.';
            landmarkName.value = landmarkData.name || '';
            landmarkDesc.value = landmarkData.description || '';
            landmarkCategory.value = landmarkData.category || 'historical';
            modalSave.innerHTML = '<i class="fas fa-save"></i> Update';
            setStatus(`Editing: "${landmarkData.name}"`, 'selected');
            isAddingMode = false;
            updateCoordsDisplay(landmarkData.lat, landmarkData.lng);

            if (landmarkData.photo) {
                tempPhotoData = landmarkData.photo;
                previewImage.src = landmarkData.photo;
                photoPreview.classList.add('show');
            }
        } else {
            editTargetId = null;
            modalTitle.innerHTML = '<i class="fas fa-plus-circle"></i> Add Tourist Spot';
            modalSubtitle.textContent = pendingPosition ?
                'Position set. Fill in the landmark details.' :
                'Use the map to place a pin, then add the landmark details.';
            landmarkName.value = '';
            landmarkDesc.value = '';
            landmarkCategory.value = 'historical';
            modalSave.innerHTML = '<i class="fas fa-check"></i> Save';
            isAddingMode = true;
            if (pendingPosition) {
                setStatus('Position ready — fill in details', 'added');
                updateCoordsDisplay(pendingPosition.lat, pendingPosition.lng);
            } else {
                setStatus('Choose a location on the map', 'pending');
                showToast('Choose a location on the map before entering the tourist spot details.', 'info');
            }
        }
        modalOverlay.classList.add('active');
        setTimeout(() => landmarkName.focus(), 150);
    }

    function closeModal() {
        modalOverlay.classList.remove('active');
        isAddingMode = false;
        clearPhotoPreview();
        photoChanged = false;
        if (!editMode) {
            if (pendingPosition) {
                setStatus('Position set. Click "Add Tourist Spot" to continue.', 'pending');
                updateCoordsDisplay(pendingPosition.lat, pendingPosition.lng);
            } else {
                btnAddLabel.textContent = 'Add Tourist Spot';
                setStatus('Ready', 'idle');
            }
        } else {
            if (selectedId !== null) {
                const lm = getLandmark(selectedId);
                if (lm) {
                    setStatus(`Selected: "${lm.name}"`, 'selected');
                    updateCoordsDisplay(lm.lat, lm.lng);
                }
            }
        }
        if (pendingMarker && !pendingPosition) {
            map.removeLayer(pendingMarker);
            pendingMarker = null;
        }
    }

    function handleModalSave() {
        if (photoProcessing) {
            showToast('Wait for photo compression to finish before saving.', 'info');
            return;
        }

        const name = landmarkName.value.trim();
        if (!name) {
            showToast('Enter a name for this tourist spot.', 'error');
            landmarkName.focus();
            return;
        }
        const desc = landmarkDesc.value.trim();
        const photo = tempPhotoData;
        const category = landmarkCategory.value;

        if (editMode && editTargetId !== null) {
            const lm = getLandmark(editTargetId);
            if (!lm) { showToast('Error: landmark not found', 'error'); return; }
            
            const updatePayload = {
                id: editTargetId,
                name: name,
                description: desc,
                lat: lm.lat,
                lng: lm.lng,
                category: category
            };
            if (photoChanged) updatePayload.photo = photo;

            fetch('../Cadiz/landmarks_api.php?action=update', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(updatePayload)
            })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    updateLandmark(editTargetId, name, desc, lm.lat, lm.lng, photoChanged ? data.photo : lm.photo, category);
                    closeModal();
                    selectLandmark(editTargetId);
                    setStatus(`Updated: "${name}"`, 'selected');
                    updateCoordsDisplay(lm.lat, lm.lng);
                } else {
                    showToast('Failed to update landmark: ' + data.message, 'error');
                }
            })
            .catch(err => {
                console.error(err);
                showToast('Network error updating landmark', 'error');
            });
            return;
        }

        if (!pendingPosition) {
            showToast('Choose a location on the map before adding this tourist spot.', 'error');
            return;
        }
        fetch('../Cadiz/landmarks_api.php?action=add', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                name: name,
                description: desc,
                lat: pendingPosition.lat,
                lng: pendingPosition.lng,
                photo: photo,
                category: category
            })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                const lm = addLandmark(name, desc, pendingPosition.lat, pendingPosition.lng, data.photo, data.id, category);
                pendingPosition = null;
                if (pendingMarker) {
                    map.removeLayer(pendingMarker);
                    pendingMarker = null;
                }
                closeModal();
                selectLandmark(lm.id);
                setStatus(`Added: "${lm.name}"`, 'selected');
                updateCoordsDisplay(lm.lat, lm.lng);
            } else {
                showToast('Failed to add landmark: ' + data.message, 'error');
            }
        })
        .catch(err => {
            console.error(err);
            showToast('Network error adding landmark', 'error');
        });
    }

    function initMap() {
        if (map) return;

        const cadizLat = 10.9489;
        const cadizLng = 123.3037;

        map = L.map('map', {
            zoomControl: true,
            dragging: true,
            touchZoom: true,
            doubleClickZoom: true,
            scrollWheelZoom: true,
            zoomAnimation: true,
            fadeAnimation: true,
            attributionControl: true
        }).setView([cadizLat, cadizLng], 14);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        map.dragging.enable();
        map.touchZoom.enable();
        map.doubleClickZoom.enable();
        map.scrollWheelZoom.enable();
        let _isDraggingPin = false;
        let _dragMarker = null;

        mapElement.addEventListener('click', function (event) {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const barangayActionButton = target.closest('[data-barangay-popup-action][data-barangay-id]');
            if (barangayActionButton) {
                event.preventDefault();
                event.stopPropagation();
                const pin = barangayPins.get(Number(barangayActionButton.dataset.barangayId));
                if (!pin) {
                    showToast('Barangay pin not found.', 'error');
                    return;
                }
                if (barangayActionButton.dataset.barangayPopupAction === 'edit') {
                    openBarangayEdit(pin);
                } else if (barangayActionButton.dataset.barangayPopupAction === 'delete') {
                    deleteBarangayPin(pin);
                }
                return;
            }
            const actionButton = target.closest('[data-popup-action][data-landmark-id]');
            if (!actionButton) return;

            event.preventDefault();
            event.stopPropagation();
            const landmarkId = actionButton.getAttribute('data-landmark-id');
            const lm = landmarks.find(item => String(item.id) === landmarkId);
            if (!lm) {
                showToast('Landmark not found', 'error');
                return;
            }

            if (actionButton.getAttribute('data-popup-action') === 'edit') {
                openModal('edit', lm);
            } else if (actionButton.getAttribute('data-popup-action') === 'delete') {
                deleteLandmark(lm.id);
            }
        }, true);

        map.on('moveend', function () {
            const center = map.getCenter();
            updateCoordsDisplay(center.lat, center.lng);
        });

        map.on('click', function (e) {
            const latlng = e.latlng;
            updateCoordsDisplay(latlng.lat, latlng.lng);
            if (eventPlacement) {
                saveEventLocation(latlng);
                return;
            }
            if (placementModeActive) {
                setPendingPosition(latlng);
                exitPlacementMode();
                setStatus('Position set. Click "Add Tourist Spot" to enter details.', 'pending');
                return;
            }
            deselectLandmark();
        });

        // ── Press E to toggle placement mode, then drag & drop ─────────────
        // Press E once → enter placement mode (crosshair cursor)
        // Click & drag on the map → pin follows cursor
        // Release mouse → pin drops at that position
        // Press E again or Escape → exit placement mode
        function enterPlacementMode() {
            placementModeActive = true;
            map.dragging.disable();
            map.getContainer().style.cursor = 'crosshair';
            setStatus('Drag and drop on the map to place a tourist spot', 'pending');
            showToast('Click and drag on the map, then release to place the pin.', 'info');
        }

        function exitPlacementMode() {
            placementModeActive = false;
            _isDraggingPin = false;
            map.dragging.enable();
            map.getContainer().style.cursor = '';
            // Remove drag preview marker if still present
            if (_dragMarker) {
                map.removeLayer(_dragMarker);
                _dragMarker = null;
            }
            if (!pendingPosition) btnAddLabel.textContent = 'Add Tourist Spot';
            if (!pendingPosition) {
                setStatus('Ready', 'idle');
            }
        }

        togglePlacementMode = function () {
            if (placementModeActive) {
                exitPlacementMode();
            } else {
                enterPlacementMode();
            }
        };

        document.addEventListener('keydown', function (e) {
            if (e.key === 'e' || e.key === 'E') {
                // Don't activate if typing in an input/textarea or modal is open
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
                if (e.ctrlKey || e.metaKey) return; // let Ctrl+E pass through
                if (modalOverlay.classList.contains('active')) return;

                if (placementModeActive) {
                    exitPlacementMode();
                } else {
                    enterPlacementMode();
                }
            }
        });

        // Mouse down → start dragging a preview pin
        map.getContainer().addEventListener('mousedown', function (e) {
            if (!placementModeActive) return;
            if (e.button !== 0) return;
            if (modalOverlay.classList.contains('active')) return;

            e.preventDefault();
            e.stopPropagation();
            _isDraggingPin = true;

            const rect = map.getContainer().getBoundingClientRect();
            const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
            const latlng = map.containerPointToLatLng(point);

            // Create a preview marker that follows the cursor
            if (_dragMarker) map.removeLayer(_dragMarker);
            _dragMarker = L.marker(latlng, {
                icon: L.divIcon({
                    className: 'pending-marker-icon',
                    html: '<div class="pending-marker-pin" style="opacity:0.7;"></div>',
                    iconSize: [30, 30],
                    iconAnchor: [15, 15]
                }),
                interactive: false
            }).addTo(map);

            map.getContainer().style.cursor = 'grabbing';
            setStatus('Dragging… release to drop the pin', 'pending');
        });

        // Mouse move → update preview marker position while dragging
        map.getContainer().addEventListener('mousemove', function (e) {
            if (!_isDraggingPin || !_dragMarker) return;

            const rect = map.getContainer().getBoundingClientRect();
            const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
            const latlng = map.containerPointToLatLng(point);
            _dragMarker.setLatLng(latlng);
            updateCoordsDisplay(latlng.lat, latlng.lng);
        });

        // Mouse up → drop the pin at release position
        map.getContainer().addEventListener('mouseup', function (e) {
            if (!_isDraggingPin) return;
            if (e.button !== 0) return;

            _isDraggingPin = false;

            const rect = map.getContainer().getBoundingClientRect();
            const point = L.point(e.clientX - rect.left, e.clientY - rect.top);
            const latlng = map.containerPointToLatLng(point);

            // Remove preview marker
            if (_dragMarker) {
                map.removeLayer(_dragMarker);
                _dragMarker = null;
            }

            // Place the actual draggable pending marker
            setPendingPosition(latlng);
            isAddingMode = false;

            // Exit placement mode
            exitPlacementMode();

            setStatus('Pin dropped! Drag to adjust, then click "Add Details".', 'pending');
            showToast('Pin dropped! Drag to fine-tune, then click Add Details', 'info');

            // Pulse animation feedback
            if (pendingMarker) {
                const el = pendingMarker.getElement && pendingMarker.getElement();
                if (el) {
                    el.style.transition = 'transform 0.2s ease';
                    el.style.transform = 'scale(1.4)';
                    setTimeout(function () { el.style.transform = 'scale(1)'; }, 200);
                }
            }
        });

        updateCoordsDisplay(cadizLat, cadizLng);

        syncMarkers();

        window.MapApp = window.MapApp || {};
        window.MapApp.map = map;
    }

    btnAdd.addEventListener('click', function () {
        window.location.href = 'map.php';
    });

    modalCancel.addEventListener('click', closeModal);
    modalSave.addEventListener('click', handleModalSave);
    barangayEditForm.addEventListener('submit', saveBarangayEdit);
    barangayEditCancel.addEventListener('click', closeBarangayEdit);
    barangayEditOverlay.addEventListener('click', event => {
        if (event.target === barangayEditOverlay) closeBarangayEdit();
    });
    barangayEditPhoto.addEventListener('change', function () {
        const file = barangayEditPhoto.files && barangayEditPhoto.files[0];
        if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            barangayEditMessage.textContent = 'Choose a JPEG, PNG, or WebP image.';
            barangayEditPhoto.value = '';
            return;
        }
        barangayEditRemovePhoto.checked = false;
        if (barangayEditPhotoPreviewUrl) URL.revokeObjectURL(barangayEditPhotoPreviewUrl);
        barangayEditPhotoPreviewUrl = URL.createObjectURL(file);
        barangayEditPhotoPreview.src = barangayEditPhotoPreviewUrl;
        barangayEditPhotoPreview.hidden = false;
    });
    barangayEditRemovePhoto.addEventListener('change', function () {
        if (barangayEditRemovePhoto.checked) {
            barangayEditPhoto.value = '';
            barangayEditPhotoPreview.removeAttribute('src');
            barangayEditPhotoPreview.hidden = true;
        } else if (editingBarangayPin && editingBarangayPin.photo) {
            barangayEditPhotoPreview.src = editingBarangayPin.photo;
            barangayEditPhotoPreview.hidden = false;
        }
    });
    modalOverlay.addEventListener('click', function (e) {
        if (e.target === modalOverlay) closeModal();
    });

    photoInput.addEventListener('change', function (e) {
        if (this.files && this.files[0]) {
            handlePhotoSelect(this.files[0]);
        }
    });

    photoUploadArea.addEventListener('click', function (e) {
        if (e.target.closest('.remove-photo')) return;
        photoInput.click();
    });

    removePhotoBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        clearPhotoPreview();
        photoChanged = true;
    });

    photoUploadArea.addEventListener('dragover', function (e) {
        e.preventDefault();
        this.style.borderColor = '#2b6ef0';
        this.style.background = '#f0f4ff';
    });

    photoUploadArea.addEventListener('dragleave', function (e) {
        e.preventDefault();
        this.style.borderColor = '#d1d9e6';
        this.style.background = '#fafbfc';
    });

    photoUploadArea.addEventListener('drop', function (e) {
        e.preventDefault();
        this.style.borderColor = '#d1d9e6';
        this.style.background = '#fafbfc';
        const files = e.dataTransfer.files;
        if (files && files[0] && files[0].type.startsWith('image/')) {
            handlePhotoSelect(files[0]);
            const dt = new DataTransfer();
            dt.items.add(files[0]);
            photoInput.files = dt.files;
        } else {
            showToast('Please drop an image file', 'error');
        }
    });

    document.querySelectorAll('#landmarkName, #landmarkDesc').forEach(el => {
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' && e.target === landmarkName) {
                e.preventDefault();
                landmarkDesc.focus();
            }
            if (e.key === 'Enter' && e.target === landmarkDesc) {
                e.preventDefault();
                modalSave.click();
            }
        });
    });

    document.addEventListener('keydown', function (e) {
        const ctrl = e.ctrlKey || e.metaKey;
        if (e.key === 'Escape') {
            if (modalOverlay.classList.contains('active')) {
                closeModal();
            } else {
                if (placementModeActive && togglePlacementMode) {
                    togglePlacementMode();
                }
                deselectLandmark();
                pendingPosition = null;
                if (pendingMarker) {
                    map.removeLayer(pendingMarker);
                    pendingMarker = null;
                }
                btnAddLabel.textContent = 'Add Tourist Spot';
                setStatus('Ready', 'idle');
            }
            return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && !modalOverlay.classList.contains('active') &&
            selectedId !== null) {
            const lm = getLandmark(selectedId);
            if (lm) {
                deleteLandmark(selectedId);
            }
        }
        if (ctrl && e.key === 'a') {
            e.preventDefault();
            if (btnAdd) btnAdd.click();
        }
        if (ctrl && e.key === 'e' && selectedId !== null) {
            const lm = getLandmark(selectedId);
            if (lm) {
                e.preventDefault();
                openModal('edit', lm);
            }
        }
    });

    function loadLandmarks() {
        fetch('../Cadiz/landmarks_api.php?action=list', { cache: 'no-store' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    landmarks = data.landmarks;
                    
                    // Determine nextId
                    nextId = 1;
                    landmarks.forEach(lm => {
                        if (lm.id >= nextId) nextId = lm.id + 1;
                    });
                    
                    syncMarkers();
                    if (landmarks.length > 0) {
                        selectLandmark(landmarks[0].id);
                    } else {
                        selectLandmark(null);
                    }
                    setStatus('Ready — click map or use buttons', 'idle');
                    updateLandmarkCount();
                } else {
                    showToast('Failed to load landmarks: ' + data.message, 'error');
                }
            })
            .catch(err => {
                console.error(err);
                showToast('Network error loading landmarks', 'error');
            });
    }

    window.MapApp = window.MapApp || {};
    window.MapApp.invalidate = function () {
        if (this.map) {
            setTimeout(() => this.map.invalidateSize(), 150);
        }
    };
    window.MapApp.beginEventPlacement = function (event) {
        eventPlacement = event;
        navigateTo('map');
        this.invalidate();
        map.getContainer().style.cursor = 'crosshair';
        setStatus('Click the map to mark: ' + event.title, 'pending');
        showToast('Click the map where "' + event.title + '" will take place.', 'info');
    };
    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape' || !eventPlacement || savingEventLocation) return;
        const hadLocation = eventPlacement.lat !== null && eventPlacement.lng !== null;
        eventPlacement = null;
        map.getContainer().style.cursor = '';
        setStatus(hadLocation ? 'Event marker unchanged' : 'Event saved without a map location', 'idle');
        showToast("Map placement canceled. Use the event calendar's Place on map button to try again.", 'info');
    });
    window.MapApp.refreshEventMarkers = function () {
        loadEventMarkers().catch(error => {
            console.error('Unable to refresh event markers:', error);
            showToast('Event markers could not be refreshed.', 'error');
        });
    };

    initMap();
    loadLandmarks();
    loadEventMarkers().catch(error => {
        console.error('Unable to load event markers:', error);
        showToast('Event markers could not be loaded.', 'error');
    });
    loadBarangayMarkers().catch(error => {
        console.error('Unable to load barangay markers:', error);
        showToast('Barangay markers could not be loaded.', 'error');
    });
    window.setInterval(() => {
        if (document.hidden) return;
        loadLandmarks();
        loadEventMarkers().catch(error => console.error('Unable to refresh event markers:', error));
        loadBarangayMarkers().catch(error => console.error('Unable to refresh barangay markers:', error));
    }, 30000);

    window.__map = { landmarks, map, markerMap, pendingPosition, addLandmark, deleteLandmark, selectLandmark, loadLandmarks };
})();

(function () {
    const calendar = document.getElementById('eventsCalendar');
    const form = document.getElementById('eventCreateForm');
    if (!calendar || !form) return;

    const eventsUrl = '../Cadiz/events_api.php';
    const monthLabel = document.getElementById('calendarMonthLabel');
    const selectedDateLabel = document.getElementById('selectedEventDate');
    const selectedDateEvents = document.getElementById('selectedDateEvents');
    const dateInput = document.getElementById('eventDate');
    const imageInput = document.getElementById('eventImage');
    const imagePreview = document.getElementById('eventImagePreview');
    const removeImageInput = document.getElementById('eventRemoveImage');
    const removeImageLabel = document.getElementById('eventRemoveImageLabel');
    const formMessage = document.getElementById('eventFormMessage');
    const saveButton = document.getElementById('saveEventButton');
    const cancelEditButton = document.getElementById('cancelEventEditButton');
    const csrfToken = window.adminEventsConfig && window.adminEventsConfig.csrfToken;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    let selectedDate = toDateKey(today);
    let events = [];
    let savingEvent = false;
    let imagePreviewUrl = null;
    let editingEventId = null;

    function toDateKey(date) {
        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')
        ].join('-');
    }

    function parseDate(dateKey) {
        const parts = dateKey.split('-').map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function eventsForDate(dateKey) {
        return events.filter(event => event.event_date === dateKey);
    }

    function formatDate(dateKey, options) {
        return parseDate(dateKey).toLocaleDateString(undefined, options);
    }

    function renderCalendar() {
        if (monthLabel) {
            monthLabel.textContent = currentMonth.toLocaleDateString(undefined, {
                month: 'long',
                year: 'numeric'
            });
        }
        calendar.replaceChildren();
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(label => {
            const weekday = document.createElement('span');
            weekday.className = 'calendar-weekday';
            weekday.textContent = label;
            calendar.appendChild(weekday);
        });

        const firstWeekday = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
        const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
        for (let blank = 0; blank < firstWeekday; blank += 1) {
            const spacer = document.createElement('span');
            spacer.className = 'calendar-day-spacer';
            calendar.appendChild(spacer);
        }

        for (let day = 1; day <= daysInMonth; day += 1) {
            const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
            const dateKey = toDateKey(date);
            const matchingEvents = eventsForDate(dateKey);
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'calendar-day';
            button.textContent = String(day);
            button.setAttribute('aria-label', formatDate(dateKey, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric'
            }));
            if (dateKey === toDateKey(today)) button.classList.add('is-today');
            if (dateKey === selectedDate) button.classList.add('is-selected');
            if (matchingEvents.length) {
                button.classList.add('has-event');
                const eventNames = matchingEvents.map(event => event.title).join(', ');
                button.title = `${eventNames} — select to view details`;
                button.setAttribute('aria-label', `${button.getAttribute('aria-label')}: ${eventNames}`);
            }
            button.disabled = date < today;
            button.addEventListener('click', () => selectDate(dateKey));
            calendar.appendChild(button);
        }
    }

    function renderSelectedDateEvents() {
        if (!selectedDateEvents || !selectedDateLabel) return;
        selectedDateLabel.textContent = formatDate(selectedDate, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric'
        });
        selectedDateEvents.replaceChildren();
        const matchingEvents = eventsForDate(selectedDate);
        if (!matchingEvents.length) {
            selectedDateEvents.textContent = 'No events scheduled for this date yet.';
            return;
        }

        matchingEvents.forEach(event => {
            const card = document.createElement('article');
            card.className = 'calendar-event-item';
            const title = document.createElement('strong');
            title.textContent = event.title;
            card.appendChild(title);
            if (event.image_url) {
                const image = document.createElement('img');
                image.className = 'calendar-event-image';
                image.src = event.image_url;
                image.alt = `${event.title} event`;
                image.loading = 'lazy';
                card.appendChild(image);
            }
            if (event.event_time || event.location) {
                const meta = document.createElement('span');
                meta.className = 'calendar-event-meta';
                const time = event.event_time ? event.event_time.slice(0, 5) : '';
                meta.textContent = [time, event.location].filter(Boolean).join(' · ');
                card.appendChild(meta);
            }
            if (event.description) {
                const description = document.createElement('p');
                description.textContent = event.description;
                card.appendChild(description);
            }
            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'calendar-event-edit';
            editButton.textContent = 'Edit';
            editButton.addEventListener('click', () => editEvent(event));
            const removeButton = document.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'calendar-event-remove';
            removeButton.textContent = 'Delete';
            removeButton.setAttribute('aria-label', `Remove ${event.title}`);
            removeButton.addEventListener('click', () => deleteEvent(event.id));
            const mapButton = document.createElement('button');
            mapButton.type = 'button';
            mapButton.className = 'calendar-event-map';
            mapButton.textContent = event.lat !== null && event.lng !== null ? 'Move marker' : 'Place on map';
            mapButton.addEventListener('click', () => {
                if (!window.MapApp || !window.MapApp.beginEventPlacement) {
                    formMessage.textContent = 'The map is unavailable. Refresh the page and try again.';
                    return;
                }
                window.MapApp.beginEventPlacement(event);
            });
            const actions = document.createElement('div');
            actions.className = 'calendar-event-actions';
            actions.append(editButton, removeButton, mapButton);
            card.appendChild(actions);
            selectedDateEvents.appendChild(card);
        });
    }

    function selectDate(dateKey) {
        selectedDate = dateKey;
        dateInput.value = dateKey;
        formMessage.textContent = '';
        renderCalendar();
        renderSelectedDateEvents();
    }

    async function requestEvents() {
        const response = await fetch(eventsUrl, { headers: { Accept: 'application/json' } });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.events)) {
            throw new Error(data.message || 'Upcoming events could not be loaded.');
        }
        events = data.events;
        renderCalendar();
        renderSelectedDateEvents();
        if (window.MapApp && window.MapApp.refreshEventMarkers) {
            window.MapApp.refreshEventMarkers();
        }
    }

    async function sendEventRequest(payload) {
        const response = await fetch(eventsUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-Token': csrfToken || ''
            },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.message || 'The event request failed.');
        }
        return data;
    }

    async function deleteEvent(id) {
        if (!window.confirm('Remove this event from Cadiz Go?')) return;
        try {
            const data = await sendEventRequest({ action: 'delete', id });
            if (editingEventId === id) resetEventForm();
            await requestEvents();
            formMessage.textContent = data.message;
        } catch (error) {
            formMessage.textContent = error.message;
        }
    }

    window.addEventListener('cadiz:event-location-saved', () => {
        requestEvents().catch(error => {
            console.error('Unable to refresh events after saving a location:', error);
            formMessage.textContent = 'The map marker was saved, but the event list could not be refreshed.';
        });
    });

    document.getElementById('calendarPreviousMonth').addEventListener('click', () => {
        currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
        renderCalendar();
    });
    document.getElementById('calendarNextMonth').addEventListener('click', () => {
        currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1);
        renderCalendar();
    });
    dateInput.min = toDateKey(today);
    dateInput.value = selectedDate;
    dateInput.addEventListener('change', () => {
        if (!dateInput.value) return;
        const chosenDate = parseDate(dateInput.value);
        currentMonth = new Date(chosenDate.getFullYear(), chosenDate.getMonth(), 1);
        selectDate(dateInput.value);
    });
    imageInput.addEventListener('change', () => {
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        const imageFile = imageInput.files && imageInput.files[0];
        if (imageFile) removeImageInput.checked = false;
        if (!imageFile) {
            imagePreviewUrl = null;
            if (!editingEventId || !removeImageInput.checked) {
                imagePreview.removeAttribute('src');
                imagePreview.hidden = true;
            }
        } else {
            imagePreviewUrl = URL.createObjectURL(imageFile);
            imagePreview.src = imagePreviewUrl;
            imagePreview.hidden = false;
        }
    });

    removeImageInput.addEventListener('change', () => {
        if (removeImageInput.checked && !imageInput.files.length) {
            imagePreview.removeAttribute('src');
            imagePreview.hidden = true;
        } else if (!removeImageInput.checked && editingEventId) {
            const currentEvent = events.find(event => event.id === editingEventId);
            if (currentEvent && currentEvent.image_url && !imageInput.files.length) {
                imagePreview.src = currentEvent.image_url;
                imagePreview.hidden = false;
            }
        }
    });

    function editEvent(event) {
        resetEventForm();
        editingEventId = event.id;
        form.elements.title.value = event.title || '';
        form.elements.event_date.value = event.event_date;
        form.elements.event_time.value = event.event_time ? event.event_time.slice(0, 5) : '';
        form.elements.location.value = event.location || '';
        form.elements.description.value = event.description || '';
        if (event.image_url) {
            imagePreview.src = event.image_url;
            imagePreview.hidden = false;
            removeImageLabel.hidden = false;
        }
        saveButton.textContent = 'Update event';
        cancelEditButton.hidden = false;
        formMessage.textContent = `Editing "${event.title}".`;
        form.elements.title.focus();
    }

    function resetEventForm() {
        form.reset();
        editingEventId = null;
        if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
        imagePreviewUrl = null;
        imagePreview.removeAttribute('src');
        imagePreview.hidden = true;
        removeImageLabel.hidden = true;
        removeImageInput.checked = false;
        saveButton.textContent = 'Add event';
        cancelEditButton.hidden = true;
        dateInput.value = selectedDate;
    }

    async function saveEvent() {
        if (savingEvent || !form.reportValidity()) return;
        formMessage.textContent = '';
        savingEvent = true;
        saveButton.disabled = true;
        try {
            const formData = new FormData(form);
            const wasEditing = editingEventId !== null;
            formData.set('action', wasEditing ? 'update' : 'create');
            if (wasEditing) formData.set('id', String(editingEventId));
            const response = await fetch(eventsUrl, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-Token': csrfToken || ''
                },
                body: formData
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'The event request failed.');
            }
            if (wasEditing) {
                selectedDate = formData.get('event_date');
                const updatedDate = parseDate(selectedDate);
                currentMonth = new Date(updatedDate.getFullYear(), updatedDate.getMonth(), 1);
                resetEventForm();
                formMessage.textContent = data.message;
                await requestEvents();
                return;
            }
            const newEvent = {
                id: data.id,
                title: formData.get('title'),
                image_url: data.image_url,
                lat: null,
                lng: null
            };
            resetEventForm();
            dateInput.value = selectedDate;
            formMessage.textContent = 'Event added. Click the map to place its marker.';
            if (!window.MapApp || !window.MapApp.beginEventPlacement) {
                formMessage.textContent = 'Event added, but the map is unavailable. Use the event list to place its marker later.';
                requestEvents().catch(error => {
                    console.error('Unable to refresh events after adding an event:', error);
                });
                return;
            }
            window.MapApp.beginEventPlacement(newEvent);
            requestEvents().catch(error => {
                console.error('Unable to refresh events after adding an event:', error);
            });
        } catch (error) {
            formMessage.textContent = error.message;
        } finally {
            savingEvent = false;
            saveButton.disabled = false;
        }
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        saveEvent();
    });
    cancelEditButton.addEventListener('click', () => {
        resetEventForm();
        formMessage.textContent = 'Event edit canceled.';
    });

    renderCalendar();
    requestEvents().catch(error => {
        console.error('Unable to load upcoming events:', error);
        selectedDateEvents.textContent = 'Events could not be loaded. Please refresh the page.';
    });
    window.setInterval(() => {
        requestEvents().catch(error => {
            console.error('Unable to refresh upcoming events:', error);
        });
    }, 60 * 1000);
})();

    (function () {
        const recentBody = document.getElementById('recentFeedbackBody');
        const allBody = document.getElementById('allFeedbackBody');
        const totalElement = document.getElementById('feedbackTotal');
        const averageElement = document.getElementById('feedbackAverage');
        const actionMessage = document.getElementById('feedbackActionMessage');
        const leaderboard = document.getElementById('ratingsLeaderboard');
        const leaderboardSummary = document.getElementById('ratingsLeaderboardSummary');
        const landmarkGrid = document.getElementById('feedbackLandmarkGrid');

        if (!allBody && !recentBody && !leaderboard && !landmarkGrid) return;

        if (leaderboard) {
            leaderboard.addEventListener('click', event => {
                const item = event.target.closest('.ratings-leaderboard-item.clickable');
                if (!item || !leaderboard.contains(item)) return;
                const placeName = item.dataset.placeName || item.querySelector('.ratings-leaderboard-name')?.textContent.trim() || '';
                window.location.href = 'rating_details.php?place=' + encodeURIComponent(placeName) + '&from=ratings';
            });
            leaderboard.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                const item = event.target.closest('.ratings-leaderboard-item.clickable');
                if (!item || !leaderboard.contains(item)) return;
                event.preventDefault();
                item.click();
            });
        }

        if (landmarkGrid) {
            landmarkGrid.addEventListener('click', event => {
                const card = event.target.closest('.feedback-landmark-card.clickable');
                if (!card || !landmarkGrid.contains(card) || card.classList.contains('is-opening')) return;
                card.classList.add('is-opening');
                card.setAttribute('aria-busy', 'true');
                window.setTimeout(() => {
                    window.location.href = 'rating_details.php?place=' + encodeURIComponent(card.dataset.placeName || '') + '&from=feedback';
                }, 180);
            });
            landmarkGrid.addEventListener('keydown', event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                const card = event.target.closest('.feedback-landmark-card.clickable');
                if (!card || !landmarkGrid.contains(card)) return;
                event.preventDefault();
                card.click();
            });
        }

        function renderLeaderboard(entries) {
            if (!leaderboard) return;
            leaderboard.replaceChildren();
            if (!entries.length) {
                const empty = document.createElement('li');
                empty.className = 'ratings-leaderboard-empty';
                empty.textContent = 'No landmark ratings yet.';
                leaderboard.appendChild(empty);
                if (leaderboardSummary) leaderboardSummary.textContent = 'No landmark has received ratings yet.';
                return;
            }

            function renderRatedLandmarks(entries) {
                if (!landmarkGrid) return;
                landmarkGrid.replaceChildren();
                if (!entries.length) {
                    const empty = document.createElement('div');
                    empty.className = 'feedback-landmark-empty';
                    empty.textContent = 'No landmarks have ratings yet.';
                    landmarkGrid.appendChild(empty);
                    return;
                }

                entries.forEach(entry => {
                    const card = document.createElement('article');
                    card.className = 'feedback-landmark-card clickable';
                    card.dataset.placeName = String(entry.name || '').trim();
                    card.tabIndex = 0;
                    card.setAttribute('role', 'button');
                    card.setAttribute('aria-label', `See ratings for ${entry.name || 'this landmark'}`);

                    const imageContainer = document.createElement('div');
                    imageContainer.className = 'feedback-landmark-image';
                    const fallbackPhotoUrl = '../Cadiz/logo/image.png';
                    const photoUrl = safeLandmarkPhoto(entry.photo);
                    if (photoUrl) {
                        const image = document.createElement('img');
                        image.src = photoUrl;
                        image.alt = `${entry.name || 'Landmark'} photo`;
                        image.loading = 'lazy';
                        image.addEventListener('error', () => {
                            if (image.src !== new URL(fallbackPhotoUrl, window.location.href).href) {
                                image.src = fallbackPhotoUrl;
                            }
                        }, { once: true });
                        imageContainer.appendChild(image);
                    } else {
                        const image = document.createElement('img');
                        image.src = fallbackPhotoUrl;
                        image.alt = `${entry.name || 'Landmark'} photo`;
                        image.loading = 'lazy';
                        imageContainer.appendChild(image);
                    }

                    const details = document.createElement('div');
                    details.className = 'feedback-landmark-details';
                    const name = document.createElement('strong');
                    name.textContent = entry.name || 'Unnamed landmark';
                    const stars = document.createElement('div');
                    stars.className = 'feedback-landmark-stars';
                    const average = Math.max(0, Math.min(5, Number(entry.average_rating) || 0));
                    stars.setAttribute('aria-label', `${average.toFixed(1)} out of 5 stars`);
                    const filledStars = Math.floor(average);
                    for (let i = 1; i <= 5; i += 1) {
                        const star = document.createElement('i');
                        star.className = (i <= filledStars ? 'fas' : 'far') + ' fa-star';
                        stars.appendChild(star);
                    }
                    const count = Number(entry.rating_count) || 0;
                    const summary = document.createElement('span');
                    summary.textContent = `${average.toFixed(1)} · ${count.toLocaleString()} ${count === 1 ? 'rating' : 'ratings'}`;
                    details.append(name, stars, summary);
                    card.append(imageContainer, details);
                    landmarkGrid.appendChild(card);
                });
            }

            const leader = entries[0];
            const leaderCount = Number(leader.rating_count) || 0;
            if (leaderboardSummary) {
                leaderboardSummary.textContent = (leader.name || 'Unnamed landmark') + ' has the most ratings: '
                    + leaderCount.toLocaleString() + (leaderCount === 1 ? ' rating.' : ' ratings.');
            }

            entries.forEach((entry, index) => {
                const item = document.createElement('li');
                item.className = 'ratings-leaderboard-item clickable' + (index === 0 ? ' is-leader' : '');
                item.dataset.placeName = String(entry.name || '').trim();
                item.tabIndex = 0;
                item.setAttribute('role', 'button');
                item.setAttribute('aria-label', `See users who rated ${entry.name || 'this landmark'}`);

                const rank = document.createElement('span');
                rank.className = 'ratings-leaderboard-rank';
                rank.textContent = String(index + 1);

                const details = document.createElement('div');
                details.className = 'ratings-leaderboard-details';

                const name = document.createElement('strong');
                name.className = 'ratings-leaderboard-name';
                name.textContent = entry.name || 'Unnamed landmark';
                if (index === 0) {
                    const leaderBadge = document.createElement('span');
                    leaderBadge.className = 'ratings-leaderboard-badge';
                    leaderBadge.textContent = 'Most rated';
                    name.append(' ', leaderBadge);
                }

                const average = Math.max(0, Math.min(5, Number(entry.average_rating) || 0));
                const rating = document.createElement('span');
                rating.className = 'ratings-leaderboard-average';
                rating.textContent = '★ ' + average.toFixed(1) + ' average';

                const count = document.createElement('span');
                count.className = 'ratings-leaderboard-count';
                const ratingCount = Number(entry.rating_count) || 0;
                count.textContent = ratingCount.toLocaleString() + (ratingCount === 1 ? ' rating' : ' ratings');

                details.append(name, rating);
                item.append(rank, details, count);
                leaderboard.appendChild(item);
            });
        }

        function createFeedbackRow(entry) {
            const row = document.createElement('tr');
            const userCell = document.createElement('td');
            const userName = document.createElement('strong');
            userName.textContent = entry.display_name || entry.user_name || 'Anonymous';
            userCell.appendChild(userName);
            if (entry.username) {
                const username = document.createElement('div');
                username.style.cssText = 'color:#7b879a;font-size:12px;margin-top:2px;';
                username.textContent = entry.username;
                userCell.appendChild(username);
            }

            const placeCell = document.createElement('td');
            const place = document.createElement('span');
            place.style.cssText = 'font-size:13px;font-weight:600;color:#4f46e5;background:#eef0ff;padding:4px 10px;border-radius:12px;white-space:nowrap;';
            place.textContent = entry.place_name || 'General Feedback';
            placeCell.appendChild(place);

            const commentCell = document.createElement('td');
            commentCell.textContent = entry.comment || '';

            const ratingCell = document.createElement('td');
            const stars = document.createElement('span');
            stars.className = 'stars';
            const rating = Math.max(0, Math.min(5, Number(entry.rating) || 0));
            for (let i = 1; i <= 5; i += 1) {
                const star = document.createElement('i');
                star.className = i <= rating ? 'fas fa-star star-filled' : 'far fa-star star-empty';
                star.style.cssText = 'margin-right:2px;color:' + (i <= rating ? '#ffc107' : '#ccc');
                stars.appendChild(star);
            }
            ratingCell.appendChild(stars);

            const dateCell = document.createElement('td');
            dateCell.textContent = entry.date_label || '';

            const actionCell = document.createElement('td');
            const deleteButton = document.createElement('button');
            deleteButton.type = 'button';
            deleteButton.className = 'feedback-delete-button';
            deleteButton.dataset.feedbackId = String(entry.id);
            deleteButton.textContent = 'Delete';
            deleteButton.style.cssText = 'border:0;border-radius:6px;padding:7px 10px;background:#fee2e2;color:#b91c1c;cursor:pointer;';
            actionCell.appendChild(deleteButton);

            [userCell, placeCell, commentCell, ratingCell, dateCell, actionCell].forEach(cell => {
                cell.style.padding = '12px 16px';
                row.appendChild(cell);
            });
            return row;
        }

        function renderFeedbackRows(body, feedback) {
            body.replaceChildren();
            if (feedback.length === 0) {
                const row = document.createElement('tr');
                const cell = document.createElement('td');
                cell.colSpan = body === allBody ? 6 : 5;
                cell.textContent = 'No feedback submitted yet.';
                cell.style.cssText = 'text-align:center;color:#8a95a8;padding:20px;';
                row.appendChild(cell);
                body.appendChild(row);
                return;
            }
            feedback.forEach(entry => body.appendChild(createFeedbackRow(entry)));
        }

        async function refreshFeedback() {
            const response = await fetch('feedback_api.php', { headers: { Accept: 'application/json' } });
            const data = await response.json();
            if (!response.ok || !data.success || !Array.isArray(data.feedback) || !Array.isArray(data.leaderboard)) {
                throw new Error(data.message || 'Feedback refresh failed.');
            }
            if (allBody) {
                renderFeedbackRows(allBody, data.feedback);
            }
            if (recentBody) {
                renderFeedbackRows(recentBody, data.feedback.slice(0, 4));
            }
            renderLeaderboard(data.leaderboard);
            renderRatedLandmarks(data.leaderboard);
            if (window.location.hash === '#page-ratings') restoreSelectedRatedLandmark();
            if (totalElement) totalElement.textContent = Number(data.total).toLocaleString();
            if (averageElement) averageElement.textContent = Number(data.average).toFixed(1);
        }

        if (allBody) {
            allBody.addEventListener('click', async event => {
                const button = event.target.closest('.feedback-delete-button');
                if (!button || !allBody.contains(button)) return;
                if (!window.confirm('Delete this feedback permanently?')) return;

                button.disabled = true;
                if (actionMessage) actionMessage.textContent = '';
                try {
                    const response = await fetch('feedback_api.php', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Accept: 'application/json',
                            'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
                        },
                        body: JSON.stringify({ action: 'delete', id: Number(button.dataset.feedbackId) })
                    });
                    const data = await response.json();
                    if (!response.ok || !data.success) {
                        throw new Error(data.message || 'Feedback could not be deleted.');
                    }
                    try {
                        await refreshFeedback();
                        if (actionMessage) actionMessage.textContent = data.message;
                    } catch (refreshError) {
                        console.error('Feedback was deleted, but the list could not be refreshed:', refreshError);
                        if (actionMessage) actionMessage.textContent = 'Feedback was deleted, but the list could not be refreshed.';
                    }
                } catch (error) {
                    if (actionMessage) actionMessage.textContent = error.message || 'Feedback could not be deleted.';
                    button.disabled = false;
                }
            });
        }

        refreshFeedback().catch(error => console.error(error));
        window.setInterval(() => refreshFeedback().catch(error => console.error(error)), 15000);
    })();

(function () {
    let liveLandmarksFingerprint = '';
    let liveUsersFingerprint = '';

    async function refreshLiveDashboard() {
        if (document.hidden) return;
        try {
            const [landmarkResponse, userResponse] = await Promise.all([
                fetch('../Cadiz/landmarks_api.php?action=list', {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store'
                }),
                fetch('users_api.php', {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store'
                })
            ]);
            const landmarkData = await landmarkResponse.json();
            const userData = await userResponse.json();

            if (landmarkResponse.ok && landmarkData.success && Array.isArray(landmarkData.landmarks)) {
                const fingerprint = JSON.stringify(landmarkData.landmarks.map(item => [
                    item.id, item.name, item.category, item.rating, item.reviews, item.photo
                ]));
                if (fingerprint !== liveLandmarksFingerprint) {
                    liveLandmarksFingerprint = fingerprint;
                    const countElement = document.getElementById('landmarkCount');
                    if (countElement) countElement.textContent = Number(landmarkData.landmarks.length).toLocaleString();
                    window.dispatchEvent(new CustomEvent('cadiz:landmarks-updated', {
                        detail: landmarkData.landmarks
                    }));
                }
            }

            if (userResponse.ok && userData.success) {
                if (liveUsersFingerprint && liveUsersFingerprint !== userData.fingerprint) {
                    window.location.reload();
                    return;
                }
                liveUsersFingerprint = userData.fingerprint;
                const countElement = document.getElementById('liveUserCount');
                if (countElement) countElement.textContent = Number(userData.count).toLocaleString();
            }
        } catch (error) {
            console.error('Unable to refresh live dashboard data:', error);
        }
    }

    refreshLiveDashboard();
    window.setInterval(refreshLiveDashboard, 15000);
})();
