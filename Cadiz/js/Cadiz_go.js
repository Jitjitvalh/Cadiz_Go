(function () {
    var logoutChannel = null;
    if ('BroadcastChannel' in window) {
        logoutChannel = new BroadcastChannel('cadizgo-session');
        logoutChannel.addEventListener('message', function (event) {
            if (event.data === 'logged-out') {
                window.location.replace('Index.php');
            }
        });
    }

    document.querySelectorAll('a[href="logout.php"]').forEach(function (link) {
        link.addEventListener('click', function (event) {
            event.preventDefault();

            link.setAttribute('aria-disabled', 'true');
            link.textContent = 'Logging out...';

            fetch('logout.php', {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Accept': 'application/json' }
            })
                .then(function (response) {
                    if (!response.ok) throw new Error('Logout failed.');
                    return response.json();
                })
                .then(function (data) {
                    if (!data.success) throw new Error('Logout failed.');
                    if (logoutChannel) logoutChannel.postMessage('logged-out');
                    window.location.replace('Index.php');
                })
                .catch(function () {
                    window.location.replace('logout.php');
                });
        });
    });

    window.addEventListener('pageshow', function (event) {
        if (event.persisted) window.location.replace(location.href);
    });

    var configElement = document.getElementById('cadizgo-config');
    if (!configElement) {
        throw new Error('CADIZGO page configuration is missing.');
    }
    Object.assign(window, JSON.parse(configElement.textContent));

    var toast = document.getElementById('toastMsg'), toastTimer = null;
    function showToast(msg, duration) {
        toast.textContent = msg;
        toast.setAttribute('role', 'status');
        toast.style.opacity = '1';
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toast.style.opacity = '0'; }, duration || 2500);
    }

    var editProfileModal = document.getElementById('editProfileModal');
    var editProfileButton = document.getElementById('editProfileButton');
    var editProfileCancel = document.getElementById('editProfileCancel');
    var editProfileForm = document.getElementById('editProfileForm');
    var profileImageInput = document.getElementById('profileImageInput');
    var profileEditAvatar = document.getElementById('profileEditAvatar');
    var profileAvatar = document.getElementById('profileAvatar');

    function closeEditProfile() {
        if (editProfileModal) editProfileModal.classList.remove('active');
    }

    if (editProfileButton && editProfileModal) {
        editProfileButton.addEventListener('click', function () {
            var name = document.getElementById('profileName');
            var initial = name ? name.textContent.trim().charAt(0).toUpperCase() : 'A';
            profileEditAvatar.textContent = initial;
            profileEditAvatar.style.backgroundImage = profileAvatar ? profileAvatar.style.backgroundImage : '';
            if (profileEditAvatar.style.backgroundImage) profileEditAvatar.textContent = '';
            editProfileModal.classList.add('active');
        });
    }
    if (editProfileCancel) editProfileCancel.addEventListener('click', closeEditProfile);
    if (editProfileModal) {
        editProfileModal.addEventListener('click', function (event) {
            if (event.target === editProfileModal) closeEditProfile();
        });
    }
    if (profileImageInput) {
        profileImageInput.addEventListener('change', function () {
            var file = profileImageInput.files && profileImageInput.files[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
                showToast('The photo must be 2 MB or smaller.');
                profileImageInput.value = '';
                return;
            }
            var reader = new FileReader();
            reader.onload = function (event) {
                profileEditAvatar.style.backgroundImage = 'url("' + event.target.result + '")';
                profileEditAvatar.textContent = '';
            };
            reader.readAsDataURL(file);
        });
    }
    if (editProfileForm) {
        editProfileForm.addEventListener('submit', function (event) {
            event.preventDefault();
            var submitButton = document.getElementById('editProfileSubmit');
            submitButton.disabled = true;
            submitButton.textContent = 'Saving...';
            fetch('update_profile.php', {
                method: 'POST',
                body: new FormData(editProfileForm),
                headers: { 'Accept': 'application/json' }
            })
                .then(function (response) { return response.json(); })
                .then(function (data) {
                    if (!data.success) {
                        showToast(data.message || 'Could not update profile.');
                        return;
                    }
                    document.getElementById('profileName').textContent = data.full_name;
                    document.getElementById('profileLocation').textContent = data.address;
                    var drawerName = document.querySelector('.drawer-user');
                    if (drawerName) drawerName.textContent = data.full_name;
                    if (data.profile_image) {
                        var imageUrl = '../' + data.profile_image.replace(/^\/+/, '');
                        profileAvatar.style.backgroundImage = 'url("' + imageUrl + '")';
                        profileAvatar.textContent = '';
                    } else {
                        profileAvatar.textContent = data.full_name.trim().charAt(0).toUpperCase();
                    }
                    closeEditProfile();
                    showToast('Profile updated.');
                })
                .catch(function () {
                    showToast('Network error updating profile.');
                })
                .finally(function () {
                    submitButton.disabled = false;
                    submitButton.textContent = 'Save changes';
                });
        });
    }
    function loadUpcomingEvents() {
        var list = document.getElementById('upcomingEventsList');
        if (!list) return;
        fetch('events_api.php', { headers: { Accept: 'application/json' } })
            .then(function (response) {
                if (!response.ok) throw new Error('Could not load events.');
                return response.json();
            })
            .then(function (data) {
                if (!data.success || !Array.isArray(data.events)) {
                    throw new Error(data.message || 'The event response was invalid.');
                }
                list.replaceChildren();
                var upcoming = data.events.slice(0, 6);
                if (!upcoming.length) {
                    var empty = document.createElement('p');
                    empty.className = 'upcoming-events-empty';
                    empty.textContent = 'No upcoming events have been announced yet.';
                    list.appendChild(empty);
                    return;
                }
                upcoming.forEach(function (event) {
                    var item = document.createElement('article');
                    item.className = 'upcoming-event-card';
                    var dateParts = String(event.event_date || '').split('-').map(Number);
                    var date = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
                    var dateBadge = document.createElement('div');
                    dateBadge.className = 'upcoming-event-date';
                    var month = document.createElement('span');
                    month.textContent = date.toLocaleDateString(undefined, { month: 'short' });
                    var day = document.createElement('strong');
                    day.textContent = String(date.getDate());
                    dateBadge.append(month, day);

                    var details = document.createElement('div');
                    details.className = 'upcoming-event-details';
                    var eventImage = null;
                    if (event.image_url) {
                        eventImage = document.createElement('img');
                        eventImage.className = 'upcoming-event-image';
                        eventImage.src = event.image_url;
                        eventImage.alt = (event.title || 'Cadiz event') + ' event';
                        eventImage.loading = 'lazy';
                    }
                    var title = document.createElement('h3');
                    title.textContent = event.title || 'Cadiz event';
                    details.appendChild(title);
                    var metaParts = [date.toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric'
                    })];
                    if (event.event_time) {
                        var timeParts = event.event_time.split(':').map(Number);
                        var eventDateTime = new Date(2000, 0, 1, timeParts[0], timeParts[1]);
                        metaParts.push(eventDateTime.toLocaleTimeString(undefined, {
                            hour: 'numeric',
                            minute: '2-digit'
                        }));
                    }
                    if (event.location) metaParts.push(event.location);
                    var meta = document.createElement('span');
                    meta.className = 'upcoming-event-meta';
                    meta.textContent = metaParts.join(' · ');
                    details.appendChild(meta);
                    if (event.description) {
                        var description = document.createElement('p');
                        description.textContent = event.description;
                        details.appendChild(description);
                    }
                    var eventLat = Number(event.lat);
                    var eventLng = Number(event.lng);
                    if (event.lat !== null && event.lat !== '' && event.lng !== null && event.lng !== ''
                        && Number.isFinite(eventLat) && Number.isFinite(eventLng)
                        && eventLat >= -90 && eventLat <= 90 && eventLng >= -180 && eventLng <= 180) {
                        var routeButton = document.createElement('button');
                        routeButton.type = 'button';
                        routeButton.className = 'btn-go-map mt-2';
                        routeButton.textContent = 'Show route to event';
                        routeButton.setAttribute('aria-label', 'Show route to ' + (event.title || 'Cadiz event'));
                        routeButton.addEventListener('click', function () {
                            switchScreen('map');
                            setTimeout(function () {
                                navigateToDest(eventLat, eventLng, event.title || 'Cadiz event');
                            }, 200);
                        });
                        details.appendChild(routeButton);
                    }
                    item.appendChild(dateBadge);
                    if (eventImage) item.appendChild(eventImage);
                    item.appendChild(details);
                    list.appendChild(item);
                });
            })
            .catch(function (error) {
                console.error('Unable to load Cadiz Go events:', error);
                list.replaceChildren();
                var message = document.createElement('p');
                message.className = 'upcoming-events-empty';
                message.textContent = 'Events are temporarily unavailable.';
                list.appendChild(message);
            });
    }
    loadUpcomingEvents();
    window.setInterval(loadUpcomingEvents, 30 * 1000);
    function ratingLabel(p) {
        if (!p || !p.rating || p.rating <= 0) return 'No ratings yet';
        var filled = Math.round(p.rating);
        var stars = Array(5).fill('☆');
        for (var i = 0; i < filled; i++) stars[i] = '★';
        return stars.join('');
    }

    // ── Places hidden from the guide ──
    // These come from the landmarks database (landmarks_api.php), not from
    // this file, so they're filtered out here rather than deleted server-side.
    var HIDDEN_PLACE_NAMES = ['patag beach', 'aluyan beach', 'san diego cathedral', 'hilantagaan island view'];
    function isHiddenPlace(name) {
        var n = (name || '').trim().toLowerCase();
        return HIDDEN_PLACE_NAMES.indexOf(n) !== -1;
    }
    function filterHiddenLandmarks(landmarks) {
        return (landmarks || []).filter(function (lm) { return !isHiddenPlace(lm.name); });
    }
    var drawer = document.getElementById('navDrawer'), scrim = document.getElementById('navScrim');
    function setDrawer(open) {
        if (!drawer) return;
        drawer.classList.toggle('open', open);
        scrim.classList.toggle('open', open);
        drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
        document.querySelectorAll('.menu-toggle').forEach(function (b) {
            b.setAttribute('aria-expanded', open ? 'true' : 'false');
            b.classList.toggle('active', open);
        });
        if (open) { var first = drawer.querySelector('.drawer-item'); if (first) first.focus(); }
    }
    document.querySelectorAll('.menu-toggle').forEach(function (b) { b.addEventListener('click', function () { setDrawer(!drawer.classList.contains('open')); }); });
    if (scrim) scrim.addEventListener('click', function () { setDrawer(false); });
    var screens = {
        home: document.getElementById('home-screen'),
        map: document.getElementById('map-screen'),
        profile: document.getElementById('profile-screen'),
        category: document.getElementById('category-screen')
    };
    function switchScreen(id) {
        Object.values(screens).forEach(function (s) {
            if (s) { s.classList.add('hidden'); s.classList.remove('active'); }
        });
        if (id === 'home') loadPopularAttractions();
        if (id !== 'map') {
            stopLiveGPS();
            if (map) map.getContainer().style.cursor = '';
        }
        if (screens[id]) {
            screens[id].classList.remove('hidden');
            setTimeout(function () { screens[id].classList.add('active'); }, 20);
            if (id === 'map') {
                initMap();
                setTimeout(function () {
                    if (!screens.map || !screens.map.classList.contains('active')) return;
                    if (map) map.invalidateSize();
                    startLiveGPS();
                }, 350);
                setTimeout(function () {
                    if (!screens.map || !screens.map.classList.contains('active')) return;
                    if (map) map.invalidateSize({ pan: false });
                }, 900);
            }
        }
        try { sessionStorage.setItem('cadizgo_current_screen', id); } catch (e) {}
        setDrawer(false);
        document.querySelectorAll('.drawer-item').forEach(function (n) {
            n.classList.toggle('active', n.dataset.screen === id);
        });
    }
    function restoreSavedScreen() {
        try {
            var savedScreen = sessionStorage.getItem('cadizgo_current_screen');
            if (savedScreen && screens[savedScreen]) {
                switchScreen(savedScreen);
                return;
            }
        } catch (e) {}
        switchScreen('home');
    }
    document.querySelectorAll('.drawer-item').forEach(function (btn) {
        btn.addEventListener('click', function () {
            switchScreen(btn.dataset.screen);
            if (btn.dataset.scrollTarget) {
                setTimeout(function () {
                    var target = document.getElementById(btn.dataset.scrollTarget);
                    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 100);
            }
        });
    });
    document.getElementById('back-to-home')?.addEventListener('click', function () { switchScreen('home'); });
    document.getElementById('back-from-category')?.addEventListener('click', function () { switchScreen('home'); });
    document.getElementById('seeAllMap')?.addEventListener('click', function (e) { e.preventDefault(); switchScreen('map'); });
    document.getElementById('openUpcomingEvents')?.addEventListener('click', function () {
        var target = document.getElementById('upcomingEvents');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.getElementById('notification-btn')?.addEventListener('click', function () { showToast('View your device location on the map.'); });
    document.getElementById('voiceMock')?.addEventListener('click', function () {
        var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Recognition) { showToast('Voice search is not supported by this browser.'); return; }
        var input = document.getElementById('homeSearch');
        var recognition = new Recognition();
        recognition.lang = 'en-PH';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        showToast('Listening... say a place name.');
        recognition.onresult = function (event) {
            var text = event.results[0][0].transcript.replace(/[.?!]+$/, '').trim();
            if (!text) return;
            input.value = text;
            input.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', bubbles: true }));
        };
        recognition.onerror = function (event) {
            showToast(event.error === 'not-allowed' ? 'Microphone permission is blocked.' : 'Could not hear you. Try again.');
        };
        try { recognition.start(); } catch (err) { }
    });
    document.getElementById('homeSearch').addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            var q = e.target.value.toLowerCase();
            showToast('Search for "' + q + '" — view on map');
            switchScreen('map');
        }
    });

    var attractionsMap = {};
    var currentModalId = null;
    var imageModal = document.getElementById('imageModal');
    function isEmergencyCategory(category) {
        return ['emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety', 'historical', 'heritage', 'cultural', 'culture', 'historical & cultural heritage']
            .indexOf(String(category || '').trim().toLowerCase()) !== -1;
    }

    function showImageModal(id) {
        var p = attractionsMap[id];
        if (!p) return;
        var image = document.getElementById('modalImage');
        if (image) {
            var imageUrl = safeLandmarkImage(p.image);
            image.replaceChildren();
            if (imageUrl) {
                var modalPhoto = document.createElement('img');
                modalPhoto.src = imageUrl;
                modalPhoto.alt = p.name || 'Landmark';
                modalPhoto.addEventListener('load', function () {
                    image.style.display = 'block';
                });
                modalPhoto.addEventListener('error', function () {
                    image.replaceChildren();
                    image.style.display = 'none';
                });
                image.appendChild(modalPhoto);
                image.style.display = 'none';
            } else {
                image.style.display = 'none';
            }
        }
        document.getElementById('modalTitle').textContent = p.name;
        document.getElementById('modalStars').textContent = ratingLabel(p);
        document.getElementById('modalStars').style.display = isEmergencyCategory(p.category) ? 'none' : '';
        var modalRating = Number(p.rating);
        var modalReviews = Number.parseInt(p.reviews, 10) || 0;
        var modalHasRatings = Number.isFinite(modalRating) && modalRating > 0 && modalReviews > 0;
        var modalRatingSummary = document.getElementById('modalRatingSummary');
        modalRatingSummary.textContent = modalHasRatings
            ? modalRating.toFixed(1) + '/5 · ' + modalReviews + (modalReviews === 1 ? ' rating' : ' ratings')
            : '';
        modalRatingSummary.style.display = isEmergencyCategory(p.category) || !modalHasRatings ? 'none' : '';
        document.getElementById('modalRateBtn').style.display = isEmergencyCategory(p.category) ? 'none' : '';
        document.getElementById('modalDesc').innerText = p.desc;
        document.getElementById('modalDistance').textContent = p.distance + ' from Cadiz City Plaza';
        currentModalId = id;
        imageModal.classList.add('active');
    }
    document.getElementById('closeImageModal')?.addEventListener('click', function () { imageModal?.classList.remove('active'); });
    imageModal?.addEventListener('click', function (e) { if (e.target === imageModal) imageModal?.classList.remove('active'); });

    var map = null;
    var userLatLng = { lat: 10.9504, lng: 123.3081 };
    window.__cadizgoUserLatLng = userLatLng;
    var gpsDotMarker = null;
    var gpsAccuracyCircle = null;
    var gpsWatchId = null;
    var gpsLocated = false;
    var followGpsLocation = false;
    var previousGpsPosition = null;
    var acceptedGpsPosition = null;
    try {
        localStorage.removeItem('cadizgo_manual_device_location_' + String(window.userId || 'device'));
    } catch (error) {
        console.warn('Could not clear the removed manual device location:', error);
    }
    var gpsStatusBar = document.getElementById('gpsStatusBar');
    var gpsStatusText = document.getElementById('gpsStatusText');
    var gpsStatusTimer = null;
    var headingListenerAttached = false;

    var activeRouting = null, currentAnimatedLine = null, fullRouteCoordinates = [];
    var routeDisplayCoordinates = [];
    var routeLineStartsAtAbelarde = false;
    var activeRouteInstructions = [];
    var remainingRouteDistance = null;
    var nextDistanceAnnouncement = 0;
    var destinationAddress = '';
    var destinationAddressCoordinates = '';
    var destinationAddressRequest = 0;
    var spokenRouteInstructions = Object.create(null);
    var speechSupportWarningShown = false;
    var activeRouteDestination = null;
    var activeRouteName = 'Destination';
    var lastRoutedStart = null;
    var lastRouteRequestAt = 0;
    var routeUpdateTimer = null;
    var routeUpdateInterval = 8000;
    var roadClosures = [];
    var roadClosurePollTimer = null;
    var routeAvoidanceSide = 1;
    var routeAvoidanceRetries = 0;
    var routeAvoidanceRadius = 120;
    var roadClosureAvoidanceDistance = 40;
    function enableMapDrag() {
        if (map && map.dragging) {
            map.dragging.enable();
        }
    }
    function stopAnimation() {
        if (currentAnimatedLine && map) {
            map.removeLayer(currentAnimatedLine);
            currentAnimatedLine = null;
        }
    }

    function updateRemainingRouteLine(position) {
        if (!map || !activeRouteDestination) return;
        var destinationDistance = map.distance(
            L.latLng(position.lat, position.lng),
            activeRouteDestination
        );
        if (destinationDistance <= 35) {
            stopAnimation();
            clearSavedRouteState();
            showToast('You have arrived at ' + activeRouteName + '.');
            speakRouteMessage('You have arrived at ' + activeRouteName
                + (destinationAddress ? ', ' + destinationAddress : '') + '.');
            clearRoute(true, true);
            return;
        }

        var lineCoordinates = fullRouteCoordinates;
        if (lineCoordinates.length < 2) return;

        var nearestIndex = 0;
        var nearestDistance = Infinity;
        for (var index = 0; index < lineCoordinates.length; index++) {
            var distance = map.distance(position, lineCoordinates[index]);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIndex = index;
            }
        }

        var remainingCoordinates = [lineCoordinates[nearestIndex]];
        if (nearestIndex < lineCoordinates.length - 1) {
            for (var i = nearestIndex + 1; i < lineCoordinates.length; i++) {
                remainingCoordinates.push(lineCoordinates[i]);
            }
        } else {
            remainingCoordinates.push(lineCoordinates[lineCoordinates.length - 1]);
        }

        if (remainingCoordinates.length > 1) {
            stopAnimation();
            currentAnimatedLine = createRoutePolyline(remainingCoordinates);
        } else {
            stopAnimation();
        }
    }

    function createRoutePolyline(coords) {
        if (!coords || coords.length < 2) return null;

        var glowLine = L.polyline(coords, {
            color: '#0043a8',
            weight: 10,
            opacity: 0.7,
            lineCap: 'round',
            lineJoin: 'round',
            pane: 'routePane',
            interactive: false,
            className: 'animated-route-glow'
        });

        var mainLine = L.polyline(coords, {
            color: '#1d4ed8',
            weight: 6,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
            pane: 'routePane',
            interactive: false
        });

        var dashLine = L.polyline(coords, {
            color: '#38bdf8',
            weight: 4,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
            pane: 'routePane',
            interactive: false,
            className: 'animated-route-flow'
        });

        var coreLine = L.polyline(coords, {
            color: '#ffffff',
            weight: 2,
            opacity: 0.9,
            lineCap: 'round',
            lineJoin: 'round',
            pane: 'routePane',
            interactive: false,
            className: 'animated-route-core'
        });

        return L.featureGroup([glowLine, mainLine, dashLine, coreLine]).addTo(map);
    }
    var activeRouteStateKey = 'cadizgo_active_route_state';
    function saveRouteState(start, dest, name) {
        try {
            sessionStorage.setItem(activeRouteStateKey, JSON.stringify({
                start: { lat: Number(start.lat), lng: Number(start.lng) },
                dest: { lat: Number(dest.lat), lng: Number(dest.lng) },
                name: String(name || 'Destination')
            }));
        } catch (err) { }
    }
    function clearSavedRouteState() {
        try { sessionStorage.removeItem(activeRouteStateKey); } catch (err) { }
    }
    function setClearRouteButtonVisible(visible) {
        var button = document.getElementById('clear-route-btn');
        if (button) button.style.display = visible ? 'block' : 'none';
    }
    function restoreSavedRouteState() {
        if (!map) return;
        try {
            var raw = sessionStorage.getItem(activeRouteStateKey);
            if (!raw) return;
            var state = JSON.parse(raw);
            if (!state || !state.start || !state.dest) return;
            if (Number.isFinite(state.start.lat) && Number.isFinite(state.start.lng)
                && Number.isFinite(state.dest.lat) && Number.isFinite(state.dest.lng)) {
                showAnimatedRoute(state.start, state.dest, state.name || 'Destination');
            }
        } catch (err) { }
    }
    function clearRoute(silent, keepSpeech) {
        clearTimeout(routeUpdateTimer);
        routeUpdateTimer = null;
        activeRouteDestination = null;
        lastRoutedStart = null;
        fullRouteCoordinates = [];
        routeDisplayCoordinates = [];
        routeLineStartsAtAbelarde = false;
        activeRouteInstructions = [];
        remainingRouteDistance = null;
        nextDistanceAnnouncement = 0;
        destinationAddress = '';
        destinationAddressCoordinates = '';
        destinationAddressRequest += 1;
        spokenRouteInstructions = Object.create(null);
        if (!keepSpeech && window.speechSynthesis) window.speechSynthesis.cancel();
        if (activeRouting && map) { map.removeControl(activeRouting); activeRouting = null; }
        stopAnimation();
        clearSavedRouteState();
        enableMapDrag();
        setClearRouteButtonVisible(false);
        if (!silent) showToast('Route cleared.');
    }
    function speakRouteMessage(message) {
        if (!message) return;
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
            if (!speechSupportWarningShown) {
                showToast('Spoken directions are not supported by this browser.');
                speechSupportWarningShown = true;
            }
            return;
        }
        var utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = 'en-US';
        utterance.rate = 1;
        window.speechSynthesis.speak(utterance);
    }
    function formatRouteDistance(distance) {
        if (!Number.isFinite(distance) || distance < 0) return '';
        if (distance < 1000) return Math.max(10, Math.round(distance / 10) * 10) + ' meters';
        return (distance / 1000).toFixed(1) + ' kilometers';
    }
    function getRemainingRouteDistance(position) {
        if (!map || fullRouteCoordinates.length < 2) return null;
        var nearestIndex = 0;
        var nearestDistance = Infinity;
        fullRouteCoordinates.forEach(function (coordinate, index) {
            var distance = map.distance(position, coordinate);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIndex = index;
            }
        });
        var remaining = nearestDistance;
        for (var i = nearestIndex; i < fullRouteCoordinates.length - 1; i++) {
            remaining += map.distance(fullRouteCoordinates[i], fullRouteCoordinates[i + 1]);
        }
        return remaining;
    }
    function updateRemainingDistanceGuidance(position) {
        remainingRouteDistance = getRemainingRouteDistance(position);
        if (!Number.isFinite(remainingRouteDistance)) return;
        if (!nextDistanceAnnouncement || remainingRouteDistance > nextDistanceAnnouncement) return;
        speakRouteMessage('You have about ' + formatRouteDistance(remainingRouteDistance) + ' remaining.');
        if (nextDistanceAnnouncement > 1000) {
            nextDistanceAnnouncement -= 1000;
        } else if (nextDistanceAnnouncement === 1000) {
            nextDistanceAnnouncement = 500;
        } else if (nextDistanceAnnouncement === 500) {
            nextDistanceAnnouncement = 250;
        } else {
            nextDistanceAnnouncement = 0;
        }
    }
    function resolveDestinationAddress(destination) {
        var coordinateKey = Number(destination.lat).toFixed(5) + ',' + Number(destination.lng).toFixed(5);
        if (coordinateKey === destinationAddressCoordinates) return Promise.resolve(destinationAddress);
        destinationAddressCoordinates = coordinateKey;
        var requestId = ++destinationAddressRequest;
        destinationAddress = '';
        return fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat='
            + encodeURIComponent(destination.lat) + '&lon='
            + encodeURIComponent(destination.lng) + '&zoom=18')
            .then(function (response) {
                if (!response.ok) throw new Error('Address lookup failed (' + response.status + ').');
                return response.json();
            })
            .then(function (geo) {
                if (requestId !== destinationAddressRequest || !activeRouteDestination) return '';
                var address = geo && geo.address ? geo.address : {};
                var addressParts = [
                    [address.house_number, address.road].filter(Boolean).join(' '),
                    address.neighbourhood || address.suburb || address.quarter,
                    address.city || address.town || address.village,
                    address.state
                ].filter(Boolean);
                destinationAddress = addressParts.length
                    ? addressParts.join(', ')
                    : (geo && geo.display_name ? geo.display_name.split(',').slice(0, 4).join(',').trim() : '');
                return destinationAddress;
            })
            .catch(function (error) {
                if (requestId !== destinationAddressRequest) return '';
                console.warn('Could not resolve destination address:', error);
                return '';
            });
    }
    function updateSpokenRouteGuidance(position) {
        if (!fullRouteCoordinates.length || !map) return;
        updateRemainingDistanceGuidance(position);
        if (!activeRouteInstructions.length) return;
        var nearestIndex = 0;
        var nearestDistance = Infinity;
        fullRouteCoordinates.forEach(function (coordinate, index) {
            var distance = map.distance(position, coordinate);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIndex = index;
            }
        });

        var nextInstruction = null;
        for (var i = 0; i < activeRouteInstructions.length; i++) {
            var instruction = activeRouteInstructions[i];
            var coordinateIndex = Number(instruction.index);
            if (!instruction.text || !Number.isFinite(coordinateIndex) || coordinateIndex < nearestIndex) continue;
            nextInstruction = instruction;
            break;
        }
        if (!nextInstruction) return;

        var instructionCoordinate = fullRouteCoordinates[Number(nextInstruction.index)];
        if (!instructionCoordinate) return;
        var distanceToInstruction = map.distance(position, instructionCoordinate);
        var instructionKey = String(nextInstruction.text) + '|'
            + instructionCoordinate.lat.toFixed(5) + ',' + instructionCoordinate.lng.toFixed(5);
        var remainingText = Number.isFinite(remainingRouteDistance)
            ? ' You have about ' + formatRouteDistance(remainingRouteDistance) + ' remaining.' : '';
        if (distanceToInstruction <= 60 && !spokenRouteInstructions[instructionKey + '|turn']) {
            spokenRouteInstructions[instructionKey + '|turn'] = true;
            speakRouteMessage(nextInstruction.text + remainingText);
        } else if (distanceToInstruction <= 350 && distanceToInstruction > 60
            && !spokenRouteInstructions[instructionKey + '|approach']) {
            spokenRouteInstructions[instructionKey + '|approach'] = true;
            speakRouteMessage('In about ' + Math.max(50, Math.round(distanceToInstruction / 50) * 50)
                + ' meters, ' + nextInstruction.text + remainingText);
        }
    }
    function getStreetCorridorWaypoints(start, dest) {
        var points = [
            { lat: 10.9549557, lng: 123.3092706, name: 'Abelarde Street' },
            { lat: 10.9553319, lng: 123.3102734, name: 'Mabini Street' },
            { lat: 10.9552992, lng: 123.3106047, name: 'Juan Luna Street' },
            { lat: 10.9557743, lng: 123.3105137, name: 'Cadiz City Hall' },
            { lat: 10.9535440, lng: 123.2971046, name: 'Villena Street West' },
            { lat: 10.9549077, lng: 123.3046768, name: 'Villena Street Center' },
            { lat: 10.9530708, lng: 123.3092663, name: 'Villena Street East' },
            { lat: 10.9501625, lng: 123.3140702, name: 'Cabahug Street' }
        ];
        var startLat = Number(start.lat);
        var startLng = Number(start.lng);
        var destLat = Number(dest.lat);
        var destLng = Number(dest.lng);

        if (![startLat, startLng, destLat, destLng].every(Number.isFinite)) return [];

        var minLat = Math.min(startLat, destLat);
        var maxLat = Math.max(startLat, destLat);
        var minLng = Math.min(startLng, destLng);
        var maxLng = Math.max(startLng, destLng);

        if (minLat < 10.9480 || maxLat > 10.9580
            || minLng < 123.2930 || maxLng > 123.3200) return [];

        var cityHall = { lat: 10.9557743, lng: 123.3105137 };
        var hallLatDelta = destLat - cityHall.lat;
        var hallLngDelta = destLng - cityHall.lng;
        var destinationNearCityHall = Math.sqrt(hallLatDelta * hallLatDelta + hallLngDelta * hallLngDelta) < 0.0045;

        var inRange = points.filter(function (point) {
            var isCityHallPoint = point.name === 'Abelarde Street'
                || point.name === 'Mabini Street'
                || point.name === 'Juan Luna Street'
                || point.name === 'Cadiz City Hall';
            if (isCityHallPoint && !destinationNearCityHall) return false;
            return point.lat >= minLat - 0.0015 && point.lat <= maxLat + 0.0015
                && point.lng >= minLng - 0.0015 && point.lng <= maxLng + 0.0015;
        });

        var latDelta = destLat - startLat;
        var lngDelta = destLng - startLng;
        var denominator = latDelta * latDelta + lngDelta * lngDelta;
        return inRange.sort(function (a, b) {
            var aProgress = denominator
                ? ((a.lat - startLat) * latDelta + (a.lng - startLng) * lngDelta) / denominator : 0;
            var bProgress = denominator
                ? ((b.lat - startLat) * latDelta + (b.lng - startLng) * lngDelta) / denominator : 0;
            return aProgress - bProgress;
        }).map(function (point) {
            return L.latLng(point.lat, point.lng);
        });
    }
    function getRoadClosureDetours(start, dest) {
        var latitudeScale = 111320;
        var longitudeScale = latitudeScale * Math.cos(((Number(start.lat) + Number(dest.lat)) / 2) * Math.PI / 180);
        var dx = (Number(dest.lng) - Number(start.lng)) * longitudeScale;
        var dy = (Number(dest.lat) - Number(start.lat)) * latitudeScale;
        var routeLength = Math.sqrt(dx * dx + dy * dy);
        if (!routeLength) return [];
        var alongX = dx / routeLength;
        var alongY = dy / routeLength;
        var sideX = -alongY * routeAvoidanceSide;
        var sideY = alongX * routeAvoidanceSide;
        var detours = [];

        roadClosures.forEach(function (closure) {
            var closureDx = (Number(closure.lng) - Number(start.lng)) * longitudeScale;
            var closureDy = (Number(closure.lat) - Number(start.lat)) * latitudeScale;
            var alongRoute = closureDx * alongX + closureDy * alongY;
            var acrossRoute = Math.abs(closureDx * alongY - closureDy * alongX);
            if (acrossRoute > 350) return;

            function addDetour(offset) {
                var pointX = closureDx + alongX * offset + sideX * routeAvoidanceRadius;
                var pointY = closureDy + alongY * offset + sideY * routeAvoidanceRadius;
                detours.push(L.latLng(
                    Number(start.lat) + pointY / latitudeScale,
                    Number(start.lng) + pointX / longitudeScale
                ));
            }

            if (alongRoute < 100) {
                addDetour(180);
            } else if (alongRoute > routeLength - 100) {
                addDetour(-180);
            } else {
                [-180, 180].forEach(addDetour);
            }
        });
        return detours;
    }
    function isCityHallDestination(dest) {
        var latitude = Number(dest.lat);
        var longitude = Number(dest.lng);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;

        var cityHallLatitude = 10.9557743;
        var cityHallLongitude = 123.3105137;
        var latitudeScale = 111320;
        var longitudeScale = latitudeScale * Math.cos(latitude * Math.PI / 180);
        var dx = (longitude - cityHallLongitude) * longitudeScale;
        var dy = (latitude - cityHallLatitude) * latitudeScale;
        return Math.sqrt(dx * dx + dy * dy) <= 100;
    }
    function getAbelardeStreetCoordinates() {
        return [
            [10.9510878, 123.3074421],
            [10.9521310, 123.3078975],
            [10.9524746, 123.3080585],
            [10.9527872, 123.3082050],
            [10.9533624, 123.3084511],
            [10.9543784, 123.3090075],
            [10.9550038, 123.3092925],
            [10.9556429, 123.3095836],
            [10.9565754, 123.3100388]
        ];
    }
    function getFirstAbelardeRouteIndex(coordinates) {
        var latitudeScale = 111320;
        var referenceLatitude = 10.955;
        var referenceLongitude = 123.309;
        var longitudeScale = latitudeScale * Math.cos(referenceLatitude * Math.PI / 180);
        var street = getAbelardeStreetCoordinates().map(function (coordinate) {
            return {
                x: (coordinate[1] - referenceLongitude) * longitudeScale,
                y: (coordinate[0] - referenceLatitude) * latitudeScale
            };
        });

        for (var i = 0; i < coordinates.length; i++) {
            var point = {
                x: (Number(coordinates[i].lng) - referenceLongitude) * longitudeScale,
                y: (Number(coordinates[i].lat) - referenceLatitude) * latitudeScale
            };
            for (var j = 1; j < street.length; j++) {
                var roadStart = street[j - 1];
                var roadEnd = street[j];
                var roadX = roadEnd.x - roadStart.x;
                var roadY = roadEnd.y - roadStart.y;
                var roadLengthSquared = roadX * roadX + roadY * roadY;
                if (!roadLengthSquared) continue;

                var progress = Math.max(0, Math.min(1,
                    ((point.x - roadStart.x) * roadX + (point.y - roadStart.y) * roadY)
                        / roadLengthSquared
                ));
                var distanceX = point.x - (roadStart.x + progress * roadX);
                var distanceY = point.y - (roadStart.y + progress * roadY);
                if (Math.sqrt(distanceX * distanceX + distanceY * distanceY) <= 20) return i;
            }
        }
        return -1;
    }
    function getAbelardeDisplayCoordinates(start, dest) {
        var latitudeScale = 111320;
        var referenceLatitude = 10.955;
        var referenceLongitude = 123.309;
        var longitudeScale = latitudeScale * Math.cos(referenceLatitude * Math.PI / 180);
        var street = getAbelardeStreetCoordinates();
        var distances = [0];

        for (var i = 1; i < street.length; i++) {
            var dx = (street[i][1] - street[i - 1][1]) * longitudeScale;
            var dy = (street[i][0] - street[i - 1][0]) * latitudeScale;
            distances.push(distances[i - 1] + Math.sqrt(dx * dx + dy * dy));
        }

        function projectToStreet(point) {
            var pointLat = Number(point.lat);
            var pointLng = Number(point.lng);
            if (!Number.isFinite(pointLat) || !Number.isFinite(pointLng)) return null;

            var pointX = (pointLng - referenceLongitude) * longitudeScale;
            var pointY = (pointLat - referenceLatitude) * latitudeScale;
            var nearest = null;

            for (var segment = 1; segment < street.length; segment++) {
                var startX = (street[segment - 1][1] - referenceLongitude) * longitudeScale;
                var startY = (street[segment - 1][0] - referenceLatitude) * latitudeScale;
                var endX = (street[segment][1] - referenceLongitude) * longitudeScale;
                var endY = (street[segment][0] - referenceLatitude) * latitudeScale;
                var roadX = endX - startX;
                var roadY = endY - startY;
                var roadLengthSquared = roadX * roadX + roadY * roadY;
                if (!roadLengthSquared) continue;

                var progress = Math.max(0, Math.min(1,
                    ((pointX - startX) * roadX + (pointY - startY) * roadY)
                        / roadLengthSquared
                ));
                var snappedX = startX + progress * roadX;
                var snappedY = startY + progress * roadY;
                var distanceX = pointX - snappedX;
                var distanceY = pointY - snappedY;
                var distance = Math.sqrt(distanceX * distanceX + distanceY * distanceY);
                if (!nearest || distance < nearest.distance) {
                    nearest = {
                        distance: distance,
                        progressAlongStreet: distances[segment - 1]
                            + progress * (distances[segment] - distances[segment - 1]),
                        coordinate: L.latLng(
                            referenceLatitude + snappedY / latitudeScale,
                            referenceLongitude + snappedX / longitudeScale
                        )
                    };
                }
            }
            return nearest;
        }

        var startProjection = projectToStreet(start);
        var destinationProjection = projectToStreet(dest);
        if (!startProjection || !destinationProjection
            || startProjection.distance > 30 || destinationProjection.distance > 160) return null;

        var startProgress = startProjection.progressAlongStreet;
        var destinationProgress = destinationProjection.progressAlongStreet;
        var ascending = destinationProgress >= startProgress;
        var route = [startProjection.coordinate];
        var streetPoints = street.map(function (coordinate, index) {
            return { progress: distances[index], coordinate: L.latLng(coordinate[0], coordinate[1]) };
        }).filter(function (point) {
            return point.progress > Math.min(startProgress, destinationProgress) + 1
                && point.progress < Math.max(startProgress, destinationProgress) - 1;
        });
        if (!ascending) streetPoints.reverse();
        streetPoints.forEach(function (point) {
            route.push(point.coordinate);
        });
        // Keep the displayed route on Abelarde when the destination is off the street.
        route.push(destinationProjection.distance <= 20
            ? L.latLng(Number(dest.lat), Number(dest.lng))
            : destinationProjection.coordinate);
        return route;
    }
    function getPreferredStreetWaypoints(start, dest) {
        var points = [
            { lat: 10.9549557, lng: 123.3092706, name: 'Abelarde Street' },
            { lat: 10.9538866, lng: 123.3088242, name: 'Grace Pharmacy' },
            { lat: 10.9553319, lng: 123.3102734, name: 'Mabini Street' },
            { lat: 10.9553222, lng: 123.3084517, name: 'Magsaysay Street' },
            { lat: 10.9547657, lng: 123.3112726, name: 'Lopez Jaena Street' }
        ];
        var startLat = Number(start.lat);
        var startLng = Number(start.lng);
        var destLat = Number(dest.lat);
        var destLng = Number(dest.lng);
        if (![startLat, startLng, destLat, destLng].every(Number.isFinite)) return [];

        var latitudeScale = 111320;
        var minLat = Math.min(startLat, destLat);
        var maxLat = Math.max(startLat, destLat);
        var minLng = Math.min(startLng, destLng);
        var maxLng = Math.max(startLng, destLng);
        var insideCadizRoutingArea = minLat >= 10.9480 && maxLat <= 10.9580
            && minLng >= 123.2930 && maxLng <= 123.3200;

        if (insideCadizRoutingArea && startLat < 10.9545 && startLng < 123.3093
            && destLat > 10.9545 && destLng >= 123.3093 && destLng <= 123.3150) {
            var corridorWaypoints = [
                { lat: 10.9530708, lng: 123.3092663 },
                { lat: 10.9538866, lng: 123.3088242 },
                { lat: 10.9549557, lng: 123.3092706 }
            ];
            if (isCityHallDestination(dest)) {
                corridorWaypoints.push({ lat: 10.9556429, lng: 123.3095836 });
                corridorWaypoints.push({ lat: 10.9553319, lng: 123.3102734 });
            }
            return corridorWaypoints.filter(function (point) {
                return !roadClosures.some(function (closure) {
                    var dx = (point.lng - Number(closure.lng)) * latitudeScale
                        * Math.cos(Number(closure.lat) * Math.PI / 180);
                    var dy = (point.lat - Number(closure.lat)) * latitudeScale;
                    return Math.sqrt(dx * dx + dy * dy) < roadClosureAvoidanceDistance;
                });
            }).map(function (point) {
                return L.latLng(point.lat, point.lng);
            });
        }

        if (isCityHallDestination(dest)) {
            return [
                { lat: 10.9549077, lng: 123.3046768 },
                { lat: 10.9533620, lng: 123.3084517 },
                { lat: 10.9538866, lng: 123.3088242 },
                { lat: 10.9549557, lng: 123.3092706 },
                { lat: 10.9556429, lng: 123.3095836 }
            ].filter(function (point) {
                return !roadClosures.some(function (closure) {
                    var dx = (point.lng - Number(closure.lng)) * latitudeScale
                        * Math.cos(Number(closure.lat) * Math.PI / 180);
                    var dy = (point.lat - Number(closure.lat)) * latitudeScale;
                    return Math.sqrt(dx * dx + dy * dy) < roadClosureAvoidanceDistance;
                });
            }).map(function (point) {
                return L.latLng(point.lat, point.lng);
            });
        }

        if (!insideCadizRoutingArea) return [];

        var longitudeScale = latitudeScale * Math.cos(destLat * Math.PI / 180);
        var destDx = (destLng - startLng) * longitudeScale;
        var destDy = (destLat - startLat) * latitudeScale;
        var routeLengthSquared = destDx * destDx + destDy * destDy;
        var candidates = points.filter(function (point) {
            if (point.lat < minLat - 0.0025 || point.lat > maxLat + 0.0025
                || point.lng < minLng - 0.0025 || point.lng > maxLng + 0.0025) return false;
            var pointDx = (point.lng - startLng) * longitudeScale;
            var pointDy = (point.lat - startLat) * latitudeScale;
            var progress = routeLengthSquared
                ? (pointDx * destDx + pointDy * destDy) / routeLengthSquared : 0;
            if (progress < 0 || progress > 1) return false;
            return !roadClosures.some(function (closure) {
                var dx = (point.lng - Number(closure.lng)) * latitudeScale
                    * Math.cos(Number(closure.lat) * Math.PI / 180);
                var dy = (point.lat - Number(closure.lat)) * latitudeScale;
                return Math.sqrt(dx * dx + dy * dy) < roadClosureAvoidanceDistance;
            });
        });
        var abelardeWaypoint = candidates.find(function (point) {
            return point.name === 'Abelarde Street';
        });
        if (abelardeWaypoint) {
            var corridorWaypoints = [abelardeWaypoint];
            var gracePharmacyWaypoint = candidates.find(function (point) {
                return point.name === 'Grace Pharmacy';
            });
            if (gracePharmacyWaypoint) corridorWaypoints.push(gracePharmacyWaypoint);
            return corridorWaypoints.sort(function (a, b) {
                var aDx = (a.lng - startLng) * longitudeScale;
                var aDy = (a.lat - startLat) * latitudeScale;
                var bDx = (b.lng - startLng) * longitudeScale;
                var bDy = (b.lat - startLat) * latitudeScale;
                var aProgress = routeLengthSquared
                    ? (aDx * destDx + aDy * destDy) / routeLengthSquared : 0;
                var bProgress = routeLengthSquared
                    ? (bDx * destDx + bDy * destDy) / routeLengthSquared : 0;
                return aProgress - bProgress;
            }).map(function (point) {
                return L.latLng(point.lat, point.lng);
            });
        }
        candidates.sort(function (a, b) {
            var aDistance = Math.pow((a.lat - destLat) * latitudeScale, 2)
                + Math.pow((a.lng - destLng) * longitudeScale, 2);
            var bDistance = Math.pow((b.lat - destLat) * latitudeScale, 2)
                + Math.pow((b.lng - destLng) * longitudeScale, 2);
            return aDistance - bDistance;
        });
        return candidates.length ? [L.latLng(candidates[0].lat, candidates[0].lng)] : [];
    }
    function getRouteWaypoints(start, dest, includeClosureDetours) {
        var closureDetours = includeClosureDetours ? getRoadClosureDetours(start, dest) : [];
        var preferredWaypoints = getPreferredStreetWaypoints(start, dest);
        var intermediates = preferredWaypoints.concat(closureDetours);
        var startLat = Number(start.lat);
        var startLng = Number(start.lng);
        var latDelta = Number(dest.lat) - startLat;
        var lngDelta = Number(dest.lng) - startLng;
        var denominator = latDelta * latDelta + lngDelta * lngDelta;
        function compareProgress(a, b) {
            var aProgress = denominator
                ? ((a.lat - startLat) * latDelta + (a.lng - startLng) * lngDelta) / denominator : 0;
            var bProgress = denominator
                ? ((b.lat - startLat) * latDelta + (b.lng - startLng) * lngDelta) / denominator : 0;
            return aProgress - bProgress;
        }

        if (isCityHallDestination(dest)) {
            var beforeCorridor = [];
            var afterCorridor = [];
            closureDetours.forEach(function (point) {
                var progress = denominator
                    ? ((point.lat - startLat) * latDelta + (point.lng - startLng) * lngDelta) / denominator
                    : 0;
                (progress < 0.5 ? beforeCorridor : afterCorridor).push(point);
            });
            beforeCorridor.sort(compareProgress);
            afterCorridor.sort(compareProgress);
            intermediates = beforeCorridor.concat(preferredWaypoints, afterCorridor);
        } else {
            intermediates.sort(compareProgress);
        }
        return [L.latLng(start.lat, start.lng)].concat(intermediates, [L.latLng(dest.lat, dest.lng)]);
    }
    function routeTouchesJuanLuna(coordinates) {
        if (!Array.isArray(coordinates) || coordinates.length < 2) return false;
        var latitudeScale = 111320;
        var referenceLatitude = 10.955;
        var longitudeScale = latitudeScale * Math.cos(referenceLatitude * Math.PI / 180);
        var roadStart = {
            x: (123.3102734 - 123.309) * longitudeScale,
            y: (10.9553319 - referenceLatitude) * latitudeScale
        };
        var roadEnd = {
            x: (123.3106047 - 123.309) * longitudeScale,
            y: (10.9552992 - referenceLatitude) * latitudeScale
        };
        var roadX = roadEnd.x - roadStart.x;
        var roadY = roadEnd.y - roadStart.y;
        var roadLengthSquared = roadX * roadX + roadY * roadY;

        for (var i = 1; i < coordinates.length; i++) {
            var previous = coordinates[i - 1];
            var current = coordinates[i];
            for (var segment = 0; segment < 2; segment++) {
                var segmentStart = segment === 0 ? previous : roadStart;
                var segmentEnd = segment === 0 ? current : roadEnd;
                var startX = segment === 0
                    ? (Number(previous.lng) - 123.309) * longitudeScale
                    : roadStart.x;
                var startY = segment === 0
                    ? (Number(previous.lat) - referenceLatitude) * latitudeScale
                    : roadStart.y;
                var endX = segment === 0
                    ? (Number(current.lng) - 123.309) * longitudeScale
                    : roadEnd.x;
                var endY = segment === 0
                    ? (Number(current.lat) - referenceLatitude) * latitudeScale
                    : roadEnd.y;
                var routeX = endX - startX;
                var routeY = endY - startY;
                var routeLengthSquared = routeX * routeX + routeY * routeY;
                if (!routeLengthSquared || !roadLengthSquared) continue;

                var cross = routeX * roadY - routeY * roadX;
                var differenceX = roadStart.x - startX;
                var differenceY = roadStart.y - startY;
                if (Math.abs(cross) < 0.0001) continue;
                var t = (differenceX * roadY - differenceY * roadX) / cross;
                var u = (differenceX * routeY - differenceY * routeX) / cross;
                if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
            }
        }

        for (var j = 0; j < coordinates.length; j++) {
            var pointX = (Number(coordinates[j].lng) - 123.309) * longitudeScale;
            var pointY = (Number(coordinates[j].lat) - referenceLatitude) * latitudeScale;
            var progress = Math.max(0, Math.min(1,
                ((pointX - roadStart.x) * roadX + (pointY - roadStart.y) * roadY)
                    / roadLengthSquared
            ));
            var nearestX = roadStart.x + progress * roadX;
            var nearestY = roadStart.y + progress * roadY;
            if (Math.sqrt(Math.pow(pointX - nearestX, 2) + Math.pow(pointY - nearestY, 2)) <= 18) {
                return true;
            }
        }
        return false;
    }
    function routeTouchesRoadClosure(coordinates) {
        return roadClosures.some(function (closure) {
            var latitudeScale = 111320;
            var longitudeScale = latitudeScale * Math.cos(Number(closure.lat) * Math.PI / 180);
            var points = coordinates.map(function (coordinate) {
                return {
                    x: (Number(coordinate.lng) - Number(closure.lng)) * longitudeScale,
                    y: (Number(coordinate.lat) - Number(closure.lat)) * latitudeScale
                };
            });
            var startsInsideClosure = points.length
                && Math.sqrt(points[0].x * points[0].x + points[0].y * points[0].y)
                    < roadClosureAvoidanceDistance;
            var exitedStartingClosure = !startsInsideClosure;
            for (var i = 1; i < points.length; i++) {
                var previous = points[i - 1];
                var current = points[i];
                var dx = current.x - previous.x;
                var dy = current.y - previous.y;
                var lengthSquared = dx * dx + dy * dy;
                var progress = lengthSquared
                    ? Math.max(0, Math.min(1, -(previous.x * dx + previous.y * dy) / lengthSquared))
                    : 0;
                var nearestX = previous.x + progress * dx;
                var nearestY = previous.y + progress * dy;
                if (!exitedStartingClosure) {
                    if (Math.sqrt(current.x * current.x + current.y * current.y)
                        >= roadClosureAvoidanceDistance) {
                        exitedStartingClosure = true;
                    }
                    continue;
                }
                if (Math.sqrt(nearestX * nearestX + nearestY * nearestY)
                    < roadClosureAvoidanceDistance) return true;
            }
            return false;
        });
    }
    function refreshRouteForClosures() {
        if (!activeRouting || !activeRouteDestination || !userLatLng) return;
        routeAvoidanceRetries = 0;
        routeAvoidanceSide = 1;
        routeAvoidanceRadius = 120;
        var latestPosition = L.latLng(userLatLng.lat, userLatLng.lng);
        lastRoutedStart = latestPosition;
        lastRouteRequestAt = Date.now();
        activeRouting.setWaypoints(getRouteWaypoints(latestPosition, activeRouteDestination));
    }
    function loadRoadClosures() {
        fetch('road_closures_api.php', { headers: { Accept: 'application/json' } })
            .then(function (response) {
                if (!response.ok) throw new Error('Could not load road closures (' + response.status + ').');
                return response.json();
            })
            .then(function (data) {
                if (!data.success || !Array.isArray(data.closures)) {
                    throw new Error(data.message || 'The road closure response was invalid.');
                }
                var nextClosures = data.closures.filter(function (closure) {
                    return Number.isFinite(Number(closure.lat)) && Number.isFinite(Number(closure.lng));
                });
                var changed = JSON.stringify(nextClosures) !== JSON.stringify(roadClosures);
                if (!changed) return;
                roadClosures = nextClosures;
                refreshRouteForClosures();
            })
            .catch(function (error) {
                console.error('Error loading road closures:', error);
            });
    }
    function showAnimatedRoute(start, dest, name) {
        if (!map) { initMap(); setTimeout(function () { showAnimatedRoute(start, dest, name); }, 200); return; }
        clearRoute(true, true);
        activeRouteDestination = L.latLng(dest.lat, dest.lng);
        activeRouteName = String(name || 'Destination');
        if (!L.Routing || !L.Routing.control || !L.Routing.osrmv1) {
            showToast('Road routing is unavailable. A street route cannot be shown right now.');
            setClearRouteButtonVisible(false);
            return;
        }
        routeAvoidanceRetries = 0;
        routeAvoidanceSide = 1;
        routeAvoidanceRadius = 120;
        var initialWaypoints = getRouteWaypoints(start, dest);
        var hasShownRoute = false;
        activeRouting = L.Routing.control({
            waypoints: initialWaypoints,
            router: L.Routing.osrmv1({
                serviceUrl: 'https://router.project-osrm.org/route/v1',
                profile: 'driving',
                alternatives: true,
                steps: true
            }),
            routeWhileDragging: true,
            lineOptions: { styles: [{ color: 'transparent', weight: 0 }] },
            show: false,
            addWaypoints: false,
            fitSelectedRoutes: false,
            draggableWaypoints: true,
            createMarker: function(index, waypoint, waypointCount) {
                if (index !== waypointCount - 1) return null;
                return L.marker(waypoint.latLng);
            }
        });
        var routingControl = activeRouting;
        activeRouting.on('routesfound', function (e) {
            if (routingControl !== activeRouting) return;
            var routes = e.routes || [];
            var openRoutes = routes.filter(function (candidate) {
                return candidate && candidate.coordinates
                    && !routeTouchesRoadClosure(candidate.coordinates);
            });
            var route = openRoutes.reduce(function (shortest, candidate) {
                if (!candidate.summary || !Number.isFinite(candidate.summary.totalDistance)) return shortest;
                return !shortest || candidate.summary.totalDistance < shortest.summary.totalDistance
                    ? candidate : shortest;
            }, null);
            var waypoints = routingControl.getWaypoints();
            if (route) {
                stopAnimation();
                var latlngs = route.coordinates.map(function (c) { return L.latLng(c.lat, c.lng); });
                var routeStart = waypoints[0].latLng;
                var routeDest = waypoints[waypoints.length - 1].latLng;
                activeRouteDestination = routeDest;
                fullRouteCoordinates = latlngs;
                updateRemainingRouteLine(userLatLng);
                activeRouteInstructions = Array.isArray(route.instructions) ? route.instructions : [];
                remainingRouteDistance = route.summary.totalDistance;
                if (!hasShownRoute) {
                    nextDistanceAnnouncement = remainingRouteDistance > 1000
                        ? Math.floor((remainingRouteDistance - 1) / 1000) * 1000 : 500;
                }
                var addressLookup = resolveDestinationAddress(routeDest);
                lastRoutedStart = routeStart;
                saveRouteState(routeStart, routeDest, activeRouteName);
                setClearRouteButtonVisible(true);
                if (!hasShownRoute) {
                    var routeMessage = 'Route to ' + activeRouteName + ': ' + (route.summary.totalDistance / 1000).toFixed(1) + ' km';
                    showToast(routeMessage);
                    var firstInstruction = activeRouteInstructions.find(function (instruction) {
                        return instruction && instruction.text;
                    });
                    var routeRoads = [];
                    activeRouteInstructions.forEach(function (instruction) {
                        var road = instruction && instruction.road ? String(instruction.road).trim() : '';
                        if (road && routeRoads.indexOf(road) === -1) routeRoads.push(road);
                    });
                    var routeDistanceText = formatRouteDistance(route.summary.totalDistance);
                    var announcedRouteDest = routeDest;
                    Promise.race([
                        addressLookup,
                        new Promise(function (resolve) { setTimeout(function () { resolve(''); }, 4000); })
                    ]).then(function (addr) {
                        if (activeRouteDestination !== announcedRouteDest) return;
                        addr = addr || destinationAddress;
                        speakRouteMessage('Route to ' + activeRouteName
                            + (addr ? ', address: ' + addr : '') + '. '
                            + 'The distance is about ' + routeDistanceText + '.'
                            + (routeRoads.length ? ' Your route goes through ' + routeRoads.slice(0, 4).join(', then ') + '.' : '')
                            + (firstInstruction ? ' First, ' + firstInstruction.text + '.' : ''));
                    });
                    hasShownRoute = true;
                }
                updateSpokenRouteGuidance(L.latLng(userLatLng.lat, userLatLng.lng));
            } else if (routeAvoidanceRetries < 7) {
                routeAvoidanceRetries += 1;
                var detourRadii = [120, 180, 300, 500, 800, 1200, 1800];
                routeAvoidanceRadius = detourRadii[Math.min(routeAvoidanceRetries - 1, detourRadii.length - 1)];
                routeAvoidanceSide = routeAvoidanceRetries % 2 === 1 ? 1 : -1;
                routingControl.setWaypoints(getRouteWaypoints(
                    waypoints[0].latLng,
                    waypoints[waypoints.length - 1].latLng,
                    true
                ));
            } else {
                stopAnimation();
                clearSavedRouteState();
                lastRoutedStart = waypoints[0] && waypoints[0].latLng ? waypoints[0].latLng : lastRoutedStart;
                setClearRouteButtonVisible(false);
                showToast('No road route to ' + activeRouteName);
            }
        });
        activeRouting.on('routingerror', function () {
            if (routingControl !== activeRouting) return;
            if (hasShownRoute) {
                showToast('Route update failed. The previous route remains displayed.');
            } else {
                showToast('Cannot calculate route to ' + activeRouteName);
                setClearRouteButtonVisible(false);
                enableMapDrag();
            }
        });
        lastRoutedStart = L.latLng(start.lat, start.lng);
        lastRouteRequestAt = Date.now();
        activeRouting.addTo(map);
    }
    function updateActiveRouteForPosition(accuracy) {
        if (!activeRouting || !activeRouteDestination || !lastRoutedStart || !map) return;

        var currentPosition = L.latLng(userLatLng.lat, userLatLng.lng);
        updateRemainingRouteLine(userLatLng);
        if (!activeRouting || !activeRouteDestination) return;
        updateSpokenRouteGuidance(currentPosition);
        var movementThreshold = Math.max(50, Number.isFinite(accuracy) ? Math.min(accuracy, 100) : 50);
        if (map.distance(lastRoutedStart, currentPosition) < movementThreshold || routeUpdateTimer) return;

        function refreshRoute() {
            routeUpdateTimer = null;
            if (!activeRouting || !activeRouteDestination || !lastRoutedStart) return;

            var latestPosition = L.latLng(userLatLng.lat, userLatLng.lng);
            if (map.distance(lastRoutedStart, latestPosition) < movementThreshold) return;

            var wait = routeUpdateInterval - (Date.now() - lastRouteRequestAt);
            if (wait > 0) {
                routeUpdateTimer = setTimeout(refreshRoute, wait);
                return;
            }

            lastRoutedStart = latestPosition;
            lastRouteRequestAt = Date.now();
            routeAvoidanceRetries = 0;
            routeAvoidanceSide = 1;
            routeAvoidanceRadius = 120;
            activeRouting.setWaypoints(getRouteWaypoints(latestPosition, activeRouteDestination));
        }

        routeUpdateTimer = setTimeout(refreshRoute, 1500);
    }
    function navigateToDest(lat, lng, name) {
        if (!map) { initMap(); setTimeout(function () { navigateToDest(lat, lng, name); }, 200); return; }
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        speakRouteMessage('Finding a route to ' + String(name || 'your destination') + '.');
        showAnimatedRoute(userLatLng, { lat: lat, lng: lng }, name);
    }
    window.navigateToDest = navigateToDest;

    /* ── GPS Blue Dot (Google Maps style) ─────────────────────────────── */
    function showGpsStatus(msg, autohide, isError) {
        if (!gpsStatusBar) return;
        if (gpsStatusText) gpsStatusText.textContent = msg;
        gpsStatusBar.classList.toggle('gps-status-error', Boolean(isError));
        gpsStatusBar.style.display = 'block';
        clearTimeout(gpsStatusTimer);
        if (autohide) {
            gpsStatusTimer = setTimeout(function () {
                gpsStatusBar.style.display = 'none';
            }, 5000);
        }
    }

    function getLocationPermissionMessage() {
        if (!window.isSecureContext) {
            return 'Location requires HTTPS when deployed. HTTP works only on localhost on this same device; opening XAMPP from a phone over Wi-Fi requires HTTPS.';
        }
        if (/android/i.test(navigator.userAgent)) {
            return 'Turn on Location in Android settings. In Chrome, open this site’s permissions and allow Location, then tap Locate again.';
        }
        if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
            return 'Turn on Location Services in iPhone Settings. In Settings > Safari > Location, allow this site, then tap Locate again.';
        }
        return 'On a Windows PC, turn on Settings > Privacy & security > Location and allow Location for this site in your browser. PCs without built-in GPS may only provide an approximate Wi-Fi or network location; a GPS receiver or phone is needed for more precise live positioning.';
    }

    function updateGpsHeading(headingDeg) {
        if (typeof headingDeg !== 'number' || !Number.isFinite(headingDeg)) return;
        var normalizedHeading = ((headingDeg % 360) + 360) % 360;
        window.__currentDeviceHeading = normalizedHeading;
        var arrowEl = document.getElementById('gpsDirectionArrow');
        if (arrowEl) {
            arrowEl.style.transform = 'rotate(' + normalizedHeading + 'deg)';
            arrowEl.style.display = 'block';
        }
    }

    function getMovementHeading(previous, current, accuracy) {
        if (!previous) return null;
        var toRadians = Math.PI / 180;
        var lat1 = previous.lat * toRadians;
        var lat2 = current.lat * toRadians;
        var deltaLat = (current.lat - previous.lat) * toRadians;
        var deltaLng = (current.lng - previous.lng) * toRadians;
        var distance = 6371000 * 2 * Math.atan2(
            Math.sqrt(Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2)
                + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2)),
            Math.sqrt(1 - (Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2)
                + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2)))
        );
        var minimumMovement = Number.isFinite(accuracy) ? Math.max(3, Math.min(accuracy * 0.25, 15)) : 5;
        if (!Number.isFinite(distance) || distance < minimumMovement) return null;

        var y = Math.sin(deltaLng) * Math.cos(lat2);
        var x = Math.cos(lat1) * Math.sin(lat2)
            - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
        return (Math.atan2(y, x) / toRadians + 360) % 360;
    }

    function attachDeviceHeadingListener() {
        if (headingListenerAttached) return;
        headingListenerAttached = true;

        function handleDeviceOrientation(event) {
            var heading = null;
            if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
                heading = event.webkitCompassHeading;
            } else if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
                heading = 360 - event.alpha;
            }
            if (heading !== null) updateGpsHeading(heading);
        }

        if ('ondeviceorientationabsolute' in window) {
            window.addEventListener('deviceorientationabsolute', handleDeviceOrientation, true);
        } else if ('ondeviceorientation' in window) {
            window.addEventListener('deviceorientation', handleDeviceOrientation, true);
        }
    }

    function enableDeviceHeading() {
        var orientationApi = window.DeviceOrientationEvent;
        if (orientationApi && typeof orientationApi.requestPermission === 'function') {
            orientationApi.requestPermission().then(function (permission) {
                if (permission === 'granted') {
                    attachDeviceHeadingListener();
                } else {
                    showToast('Location works, but allow motion access to show the direction arrow.');
                }
            }).catch(function (error) {
                console.error('Could not enable device compass:', error);
                showToast('Could not enable the direction arrow. Location can still be shown.');
            });
            return;
        }
        attachDeviceHeadingListener();
    }

    function placeGpsDot(latlng, accuracy) {
        if (!map) return;
        var ll = L.latLng(latlng);

        if (typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy > 0 && accuracy < 50000) {
            if (gpsAccuracyCircle) {
                gpsAccuracyCircle.setLatLng(ll).setRadius(accuracy);
            } else {
                gpsAccuracyCircle = L.circle(ll, {
                    radius: accuracy,
                    color: '#4285f4',
                    fillColor: '#4285f4',
                    fillOpacity: 0.10,
                    weight: 1.5,
                    opacity: 0.5
                }).addTo(map);
            }
        } else if (gpsAccuracyCircle) {
            map.removeLayer(gpsAccuracyCircle);
            gpsAccuracyCircle = null;
        }

        var currentDeviceHeading = window.__currentDeviceHeading;
        if (typeof currentDeviceHeading !== 'number' || !Number.isFinite(currentDeviceHeading)) {
            currentDeviceHeading = null;
        }

        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device', os: 'Mobile' }));
        var dotHtml = '<div class="gps-dot-wrapper" title="' + escapeHtml(dev.name) + '">'
            + '<div class="gps-direction-arrow" id="gpsDirectionArrow"'
            + (currentDeviceHeading !== null ? ' style="transform:rotate(' + Math.round(currentDeviceHeading) + 'deg);display:block;"' : '')
            + '></div>'
            + '<div class="gps-accuracy-ring"></div>'
            + '<div class="gps-dot-halo"></div>'
            + '<div class="gps-dot-core"></div>'
            + '<div class="gps-dot-device-badge"></div>'
            + '</div>';

        if (!gpsDotMarker) {
            gpsDotMarker = L.marker(ll, {
                icon: L.divIcon({
                    html: dotHtml,
                    iconSize: [52, 52],
                    iconAnchor: [26, 26],
                    className: ''
                }),
                zIndexOffset: 2000
            }).addTo(map);
        } else {
            gpsDotMarker.setLatLng(ll);
        }

        updateGpsHeading(currentDeviceHeading);

        var coordEl = document.getElementById('coordText');
        if (coordEl) {
            coordEl.textContent = ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5);
        }

        var userNameStr = (window.userFullName && window.userFullName !== 'Guest') ? window.userFullName : 'Traveler';
        var defaultArea = ll.lat.toFixed(5) + ', ' + ll.lng.toFixed(5);

        var popupHtml = '<div class="gps-device-popup text-center p-2" style="min-width:210px;">'
            + '<div class="d-flex align-items-center justify-content-center gap-2 mb-1" style="font-weight:700;font-size:0.95rem;color:#1a5fb4;">'
            + '<span>' + escapeHtml(dev.name) + '</span>'
            + '</div>'
            + '<div class="small text-muted mb-1">' + userNameStr + '</div>'
            + '<div class="small text-dark fw-bold mb-2" id="gpsAreaDisplay"><span id="gpsAreaText">' + defaultArea + '</span></div>'
            + '<div class="badge badge-light border text-dark mb-2 py-1 px-2 d-inline-block" style="font-weight:500;">'
            + 'Accuracy: ' + (accuracy ? Math.round(accuracy) + ' m' : 'GPS Active')
            + '</div>'
            + '<div><button onclick="window.__cadizRecenterUser()" class="btn btn-sm btn-primary w-100 mt-1">Centre on my position</button></div>'
            + '</div>';

        gpsDotMarker.bindPopup(popupHtml);

        fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + ll.lat + '&lon=' + ll.lng + '&zoom=16')
            .then(function (r) { return r.json(); })
            .then(function (geo) {
                if (geo && geo.display_name) {
                    var parts = geo.display_name.split(',');
                    var areaStr = parts.slice(0, 3).join(',').trim();
                    var el = document.getElementById('gpsAreaText');
                    if (el) el.textContent = areaStr;
                }
            })
            .catch(function (err) { });
    }

    window.__cadizRecenterUser = function () {
        if (map && userLatLng) {
            map.flyTo([userLatLng.lat, userLatLng.lng], 17.5, { animate: true, duration: 1.0 });
            if (gpsDotMarker) gpsDotMarker.openPopup();
        }
    };

    // ── Battery & Dead Device Location Tracking ──────────────────────────────
    var deviceBatteryLevel = (typeof window.lastBatteryLevel !== 'undefined' && window.lastBatteryLevel !== null) ? window.lastBatteryLevel : null;
    var deviceBatteryStatus = 'online';

    function initBatteryMonitor() {
        if ('getBattery' in navigator) {
            navigator.getBattery().then(function (battery) {
                function updateBatteryInfo() {
                    var levelPct = Math.round(battery.level * 100);
                    deviceBatteryLevel = levelPct;
                    window.__deviceBatteryLevel = levelPct;

                    if (!battery.charging && levelPct <= 15) {
                        deviceBatteryStatus = 'low_battery';
                    } else if (!battery.charging && levelPct <= 5) {
                        deviceBatteryStatus = 'critical_battery';
                    } else {
                        deviceBatteryStatus = battery.charging ? 'charging' : 'online';
                    }

                    var statusEl = document.getElementById('gpsStatusText');
                    if (statusEl && gpsLocated) {
                        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
                        statusEl.textContent = dev.name + ' located (' + levelPct + '%)';
                    }

                    if (levelPct <= 5 && gpsLocated && userLatLng) {
                        sendLocationToServer(userLatLng.lat, userLatLng.lng, null, levelPct, 'critical_battery');
                    }
                }

                updateBatteryInfo();
                battery.addEventListener('levelchange', updateBatteryInfo);
                battery.addEventListener('chargingchange', updateBatteryInfo);
            }).catch(function (err) { });
        }
    }
    initBatteryMonitor();

    // ── Save the latest location to the signed-in user's account ──
    function saveLastPingBeforeUnload() {
        if (!gpsLocated || !userLatLng) return;
        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
        var bat = deviceBatteryLevel;
        var stat = (bat !== null && bat <= 10) ? 'low_battery' : 'offline';

        var payloadStr = JSON.stringify({
            action: 'update',
            lat: userLatLng.lat,
            lng: userLatLng.lng,
            accuracy: null,
            device_info: dev.name + (dev.os ? ' (' + dev.os + ')' : ''),
            device_type: dev.type,
            device_model: dev.model,
            os_version: dev.os,
            browser_name: dev.browser,
            battery_level: bat,
            status: stat
        });

        try {
            if (navigator.sendBeacon) {
                var blob = new Blob([payloadStr], { type: 'application/json' });
                navigator.sendBeacon('tracker_location.php?action=update', blob);
            } else {
                fetch('tracker_location.php?action=update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: payloadStr,
                    keepalive: true
                });
            }
        } catch (e) { }
    }
    window.addEventListener('beforeunload', saveLastPingBeforeUnload);
    window.addEventListener('pagehide', saveLastPingBeforeUnload);
    window.addEventListener('offline', function () {
        showToast('Device offline — saving last known location');
        saveLastPingBeforeUnload();
    });

    // ── Background Location Broadcasting (every 15s to server) ──────────
    var locationBroadcastInterval = null;
    var locationBroadcastActive = false;

    function sendLocationToServer(lat, lng, accuracy, batLevel, statusStr) {
        var loggedIn = (typeof window.isLoggedIn !== 'undefined') ? window.isLoggedIn : false;
        if (!loggedIn) return;

        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
        var deviceInfo = (typeof window.__deviceInfo !== 'undefined') ? window.__deviceInfo : dev.name;
        var bat = (batLevel !== undefined && batLevel !== null) ? batLevel : deviceBatteryLevel;
        var stat = statusStr || deviceBatteryStatus || 'online';

        // Cache last ping locally for instant recovery if offline
        try {
            localStorage.setItem('cadizgo_last_known_ping', JSON.stringify({
                user_id: window.userId || null,
                lat: lat,
                lng: lng,
                accuracy: accuracy,
                battery_level: bat,
                status: stat,
                timestamp: new Date().toISOString(),
                device: deviceInfo,
                device_type: dev.type,
                device_model: dev.model
            }));
        } catch (e) { }

        fetch('tracker_location.php?action=update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'update',
                lat: lat,
                lng: lng,
                accuracy: accuracy || null,
                device_info: String(deviceInfo).substring(0, 200),
                device_type: dev.type,
                device_model: dev.model,
                os_version: dev.os,
                browser_name: dev.browser,
                battery_level: bat,
                status: stat
            })
        })
            .then(function (r) {
                if (!r.ok) {
                    var error = new Error('Location save failed (' + r.status + ')');
                    error.status = r.status;
                    throw error;
                }
                return r.json();
            })
            .then(function (data) {
                if (!data.success) throw new Error(data.message || 'Location save failed');
            })
            .catch(function (err) {
                console.error('Could not save device location:', err);
                showGpsStatus('GPS is active, but the last location could not be saved.', true);
            });
    }

    function startLocationBroadcast(lat, lng, accuracy) {
        var loggedIn = (typeof window.isLoggedIn !== 'undefined') ? window.isLoggedIn : false;
        if (!locationBroadcastActive && loggedIn) {
            sendLocationToServer(lat, lng, accuracy);
            locationBroadcastInterval = setInterval(function () {
                sendLocationToServer(userLatLng.lat, userLatLng.lng, null);
            }, 15000);
            locationBroadcastActive = true;
        }
    }

    function stopLocationBroadcast() {
        if (locationBroadcastInterval) {
            clearInterval(locationBroadcastInterval);
            locationBroadcastInterval = null;
        }
        locationBroadcastActive = false;
    }

    window.__updateMapUserLocation = function (lat, lng, accuracy) {
        userLatLng.lat = lat;
        userLatLng.lng = lng;
        window.__cadizgoUserLatLng.lat = lat;
        window.__cadizgoUserLatLng.lng = lng;
        if (map) {
            placeGpsDot([lat, lng], accuracy || 50);
        }
        startLocationBroadcast(lat, lng, accuracy);
    };

    function startLiveGPS() {
        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
        if (!('geolocation' in navigator)) {
            var message = window.isSecureContext === false
                ? 'Location requires HTTPS when deployed. HTTP works only on localhost on this same device; opening XAMPP from a phone over Wi-Fi requires HTTPS.'
                : 'This browser does not provide GPS location services.';
            showGpsStatus(message, false, true);
            showToast(message);
            return;
        }
        if (gpsWatchId !== null) return;
        showGpsStatus('Acquiring ' + dev.name + ' location…');

        function updateFromPosition(pos) {
            updatePositionOnMap(pos, false);
        }

        var fallbackLocationRequested = false;
        function requestApproximateLocation() {
            if (fallbackLocationRequested) return true;
            if (!navigator.geolocation) return false;
            fallbackLocationRequested = true;
            showGpsStatus('Trying network-assisted location…');
            navigator.geolocation.getCurrentPosition(
                updateFromPosition,
                function (err) {
                    console.warn('Approximate location error:', err.message);
                    var message = err.code === 1
                        ? getLocationPermissionMessage()
                        : 'GPS could not get a position. Check device Location and precise location settings, then tap Locate again.';
                    showGpsStatus(message, false, true);
                    showToast(message);
                },
                { enableHighAccuracy: false, maximumAge: 30000, timeout: 20000 }
            );
            return true;
        }

        gpsWatchId = navigator.geolocation.watchPosition(
            updateFromPosition,
            function (err) {
                console.warn('GPS error:', err.message);
                if ((err.code === 2 || err.code === 3) && requestApproximateLocation()) return;
                var message = 'Could not get ' + dev.name + ' GPS location.';
                if (err.code === 1) {
                    message = getLocationPermissionMessage();
                } else if (!window.isSecureContext) {
                    message = 'Location requires HTTPS when deployed. HTTP works only on localhost on this same device; opening XAMPP from a phone over Wi-Fi requires HTTPS.';
                } else if (err.code === 3) {
                    message = 'GPS timed out. Keep device Location on, allow precise location, and tap Locate to retry.';
                } else if (err.code === 2) {
                    message = 'GPS position is unavailable. Check device Location and precise location settings, then tap Locate again.';
                }
                showGpsStatus(message, false, true);
                showToast(message);
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
        );
    }

    function stopLiveGPS() {
        if (gpsWatchId !== null && navigator.geolocation) {
            navigator.geolocation.clearWatch(gpsWatchId);
            gpsWatchId = null;
        }
        stopLocationBroadcast();
    }

    function updatePositionOnMap(pos, centerMap) {
        var lat = pos.coords.latitude;
        var lng = pos.coords.longitude;
        var accuracy = pos.coords.accuracy;
        var heading = pos.coords.heading;
        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));

        if (!Number.isFinite(lat) || !Number.isFinite(lng)
            || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            showGpsStatus('The browser returned an invalid location. Please try Locate again.', true, true);
            return;
        }
        if (!Number.isFinite(accuracy) || accuracy < 0) accuracy = null;

        if (acceptedGpsPosition) {
            var jumpDistance = map
                ? map.distance(L.latLng(acceptedGpsPosition.lat, acceptedGpsPosition.lng), L.latLng(lat, lng))
                : 0;
            if (jumpDistance > 5000 && accuracy !== null && accuracy > 100) {
                showGpsStatus('Ignoring an unlikely location jump (' + (jumpDistance / 1000).toFixed(1) + ' km).', true, true);
                return;
            }
        }
        acceptedGpsPosition = { lat: lat, lng: lng };

        var currentPosition = { lat: lat, lng: lng };
        if (typeof heading === 'number' && Number.isFinite(heading) && heading >= 0) {
            updateGpsHeading(heading);
        } else {
            var movementHeading = getMovementHeading(previousGpsPosition, currentPosition, accuracy);
            if (movementHeading !== null) updateGpsHeading(movementHeading);
        }
        previousGpsPosition = currentPosition;

        userLatLng.lat = lat;
        userLatLng.lng = lng;
        window.__cadizgoUserLatLng.lat = lat;
        window.__cadizgoUserLatLng.lng = lng;
        startLocationBroadcast(lat, lng, accuracy);

        if (!map) return;
        placeGpsDot([lat, lng], accuracy);
        updateActiveRouteForPosition(accuracy);
        if (centerMap || !gpsLocated) {
            var accuracyZoom = Number.isFinite(accuracy) && accuracy > 0
                ? Math.max(10, Math.min(17.5, 17.5 - Math.log2(Math.max(1, accuracy / 25))))
                : 14;
            map.flyTo([lat, lng], accuracyZoom, { animate: true, duration: 1.2 });
            if (gpsDotMarker) gpsDotMarker.openPopup();
        } else if (followGpsLocation) {
            map.panTo([lat, lng], { animate: true, duration: 0.5 });
        }

        var accuracyMessage = accuracy === null
            ? 'Located ' + dev.name + ' · GPS accuracy unavailable'
            : accuracy >= 1000
            ? 'Approximate location · ' + (accuracy / 1000).toFixed(1) + ' km accuracy'
            : 'Located ' + dev.name + ' · ' + Math.round(accuracy) + ' m accuracy';
        showGpsStatus(accuracyMessage, true);
        if (!gpsLocated || centerMap) {
            showToast(accuracy >= 1000 ? 'Approximate device location found.' : dev.name + ' located on the map.');
        }
        gpsLocated = true;
        startLiveGPS();
    }

    function getUserLocation() {
        if (!map) return;
        followGpsLocation = true;
        var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));

        if (!navigator.geolocation) {
            var message = window.isSecureContext === false
                ? 'Location requires HTTPS when deployed. HTTP works only on localhost on this same device; opening XAMPP from a phone over Wi-Fi requires HTTPS.'
                : 'This browser does not provide GPS location services.';
            showGpsStatus(message, false, true);
            showToast(message);
            return;
        }

        showGpsStatus('Refreshing ' + dev.name + ' location…');
        function showLocationError(err) {
            console.warn('Could not get device location:', err.message);
            var message = 'Could not get ' + dev.name + ' location.';
            if (err.code === 1) {
                message = getLocationPermissionMessage();
            } else if (!window.isSecureContext) {
                message = 'Location requires HTTPS when deployed. HTTP works only on localhost on this same device; opening XAMPP from a phone over Wi-Fi requires HTTPS.';
            } else if (err.code === 3) {
                message = 'Location request timed out. Check device location settings and try again.';
            } else if (err.code === 2) {
                message = 'Location is unavailable. Check device location settings and try again.';
            }
            showGpsStatus(message, false, true);
            showToast(message);
        }

        navigator.geolocation.getCurrentPosition(
            function (pos) {
                updatePositionOnMap(pos, true);
            },
            function (err) {
                if (err.code === 2 || err.code === 3) {
                    showGpsStatus('GPS is taking too long; trying approximate location…');
                    navigator.geolocation.getCurrentPosition(
                        function (pos) {
                            updatePositionOnMap(pos, true);
                        },
                        showLocationError,
                        { enableHighAccuracy: false, maximumAge: 0, timeout: 25000 }
                    );
                    return;
                }
                showLocationError(err);
            },
            { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 }
        );
    }

    function initMap() {
        if (map) return;
        if (typeof L === 'undefined') {
            showGpsStatus('Map could not load because Leaflet is unavailable. Check your internet connection.', false, true);
            showToast('Map is temporarily unavailable.');
            return;
        }
        map = L.map('map', {
            zoomControl: false,
            dragging: true,
            touchZoom: true,
            doubleClickZoom: true,
            scrollWheelZoom: true,
            zoomAnimation: true,
            fadeAnimation: true,
            attributionControl: true
        }).setView([10.9504, 123.3081], 13);
        map.createPane('routePane');
        map.getPane('routePane').style.zIndex = '350';
        map.getPane('routePane').style.pointerEvents = 'none';
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);
        map.dragging.enable();
        map.touchZoom.enable();
        map.doubleClickZoom.enable();
        map.scrollWheelZoom.enable();
        window.addEventListener('resize', function () {
            if (map) map.invalidateSize({ pan: false });
        });

        var coordTextEl = document.getElementById('coordText');
        function updateCoordDisplay() {
            var c = map.getCenter();
            if (coordTextEl) coordTextEl.textContent = c.lat.toFixed(5) + ', ' + c.lng.toFixed(5);
        }
        map.on('move', updateCoordDisplay);
        updateCoordDisplay();
        loadRoadClosures();
        if (!roadClosurePollTimer) {
            roadClosurePollTimer = window.setInterval(function () {
                if (!document.hidden && map) loadRoadClosures();
            }, 30000);
        }
        map.on('dragstart', function () {
            followGpsLocation = false;
        });

        // Default zoom control removed in favor of custom buttons

        var zoomInBtn = document.getElementById('zoom-in');
        if (zoomInBtn) {
            zoomInBtn.addEventListener('click', function () {
                map.zoomIn();
            });
        }

        var zoomOutBtn = document.getElementById('zoom-out');
        if (zoomOutBtn) {
            zoomOutBtn.addEventListener('click', function () {
                map.zoomOut();
            });
        }

        map.on('click', function (e) {
            var lat = e.latlng.lat, lng = e.latlng.lng;
            showToast(lat.toFixed(5) + ', ' + lng.toFixed(5));
        });

        var locateBtn = document.getElementById('locate-me');
        if (locateBtn) {
            locateBtn.addEventListener('click', function () {
                map.getContainer().style.cursor = '';
                enableDeviceHeading();
                getUserLocation();
            });
        }

        // ── Dead / Disconnected Device Tracking Handler ─────────────────
        var deadDeviceMarker = null;

        function showDeadDeviceMarkerOnMap(lat, lng, batLevel, timeStr, devName, addressStr) {
            if (!map) return;
            if (deadDeviceMarker) { map.removeLayer(deadDeviceMarker); deadDeviceMarker = null; }

            var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
            var dName = devName || dev.name;
            var batText = (batLevel !== null && batLevel !== undefined) ? (Math.round(batLevel) + '% Battery') : 'Powered off';

            var deadHtml = '<div class="dead-device-marker-pin" title="Last Known Position of ' + dName + '">'
                + '<div class="dead-device-pulse-ring"></div>'
                + '<div class="dead-device-pin-core">'
                + ''
                + '</div>'
                + '<div class="dead-device-badge">Last seen</div>'
                + '</div>';

            deadDeviceMarker = L.marker([lat, lng], {
                icon: L.divIcon({
                    html: deadHtml,
                    iconSize: [48, 48],
                    iconAnchor: [24, 24],
                    className: ''
                }),
                zIndexOffset: 1900
            }).addTo(map);

            var popupHtml = '<div class="dead-device-popup text-center p-2" style="min-width:220px;">'
                + '<div class="fw-bold text-danger mb-1" style="font-size:0.95rem;">'
                + 'Last known position'
                + '</div>'
                + '<div class="small fw-semibold text-dark mb-1">' + dName + '</div>'
                + '<div class="badge badge-danger mb-2 py-1 px-2">' + batText + '</div>'
                + '<div class="small text-muted mb-1">' + (timeStr || 'Last Active') + '</div>'
                + '<div class="small text-dark fw-bold mb-2">' + (addressStr || (lat.toFixed(4) + ', ' + lng.toFixed(4))) + '</div>'
                + '<div><button onclick="window.navigateToDest(' + lat + ',' + lng + ',\'Last Spot of ' + dName.replace(/'/g, "\\'") + '\')" class="btn btn-sm btn-outline-danger w-100 mt-1">Show route to last position</button></div>'
                + '</div>';

            deadDeviceMarker.bindPopup(popupHtml);
            map.flyTo([lat, lng], 17, { animate: true, duration: 1.2 });
            setTimeout(function () { if (deadDeviceMarker) deadDeviceMarker.openPopup(); }, 1200);
        }

        function locateDeadDevice() {
            var dev = (window.getDeviceDetails ? window.getDeviceDetails() : (window.__cadizDeviceDetails || { name: 'Device' }));
            var modal = document.getElementById('deadDeviceModal');
            showToast('Fetching last known location…');

            function readLocalLocation() {
                try {
                    var local = localStorage.getItem('cadizgo_last_known_ping');
                    var location = local ? JSON.parse(local) : null;
                    return location
                        && Number(location.user_id) === Number(window.userId)
                        && ['Android', 'iOS'].indexOf(location.device_type) !== -1
                        ? location : null;
                } catch (err) {
                    console.warn('Could not read saved device location:', err);
                    return null;
                }
            }

            function hasValidCoordinates(location) {
                var lat = Number(location && location.lat);
                var lng = Number(location && location.lng);
                return Number.isFinite(lat) && Number.isFinite(lng)
                    && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
            }

            function showLastKnownLocation(locData) {
                if (!hasValidCoordinates(locData)) {
                    showToast('No saved phone location yet. Open CADIZGO on the phone, open Map, and allow Location access.');
                    return;
                }

                var lat = Number(locData.lat);
                var lng = Number(locData.lng);
                var phoneName = locData.device_info || locData.device_model || locData.device || 'Mobile phone';
                var bat = locData.battery_level !== null && locData.battery_level !== undefined
                    ? Math.round(locData.battery_level) + '%' : 'Unknown';
                var timeStr = locData.created_at || locData.timestamp || 'Time unavailable';

                var nameEl = document.getElementById('deadDeviceName');
                if (nameEl) nameEl.textContent = phoneName;
                var batEl = document.getElementById('deadDeviceBattery');
                if (batEl) batEl.textContent = bat;
                var timeEl = document.getElementById('deadDeviceTime');
                if (timeEl) timeEl.textContent = timeStr;
                var coordsEl = document.getElementById('deadDeviceCoords');
                if (coordsEl) coordsEl.textContent = lat.toFixed(5) + ', ' + lng.toFixed(5);

                var coordsAddress = lat.toFixed(4) + ', ' + lng.toFixed(4);
                var addressEl = document.getElementById('deadDeviceAddress');
                if (addressEl) addressEl.textContent = coordsAddress;
                window.__currentDeadDeviceSpot = { lat: lat, lng: lng, bat: locData.battery_level, time: timeStr, name: phoneName, addr: coordsAddress };
                if (modal) modal.classList.add('active');

                fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + lat + '&lon=' + lng + '&zoom=16')
                    .then(function (r) { return r.json(); })
                    .then(function (geo) {
                        if (geo && geo.display_name) {
                            var addr = geo.display_name.split(',').slice(0, 3).join(', ');
                            if (addressEl) addressEl.textContent = addr;
                            window.__currentDeadDeviceSpot.addr = addr;
                        }
                    })
                    .catch(function (err) {
                        console.warn('Could not resolve last known location address:', err);
                    });
            }

            fetch('tracker_location.php?action=get_last_known_location')
                .then(function (r) {
                    if (!r.ok) throw new Error('Location request failed (' + r.status + ')');
                    return r.json();
                })
                .then(function (res) {
                    var locData = res.success && res.location ? res.location : readLocalLocation();
                    if (!res.success || !res.location) {
                        showToast('No current server location. Checking this phone’s locally saved location.');
                    }
                    showLastKnownLocation(locData);
                })
                .catch(function (err) {
                    console.warn('Could not fetch last known location:', err);
                    var locData = readLocalLocation();
                    if (hasValidCoordinates(locData)) {
                        showToast('Server unavailable. Showing the saved phone location; it may be out of date.');
                    } else {
                        showToast('Could not fetch the phone location. Confirm the phone is online, signed in, and has Location permission.');
                    }
                    showLastKnownLocation(locData);
                });
        }

        var locateDeadBtn = document.getElementById('locate-dead-device');
        if (locateDeadBtn) {
            locateDeadBtn.addEventListener('click', function () {
                locateDeadDevice();
            });
        }

        var closeDeadModalBtn = document.getElementById('closeDeadDeviceModal');
        if (closeDeadModalBtn) {
            closeDeadModalBtn.addEventListener('click', function () {
                document.getElementById('deadDeviceModal')?.classList.remove('active');
            });
        }

        var focusDeadBtn = document.getElementById('focusDeadDeviceBtn');
        if (focusDeadBtn) {
            focusDeadBtn.addEventListener('click', function () {
                document.getElementById('deadDeviceModal')?.classList.remove('active');
                if (window.__currentDeadDeviceSpot) {
                    var spot = window.__currentDeadDeviceSpot;
                    showDeadDeviceMarkerOnMap(spot.lat, spot.lng, spot.bat, spot.time, spot.name, spot.addr);
                    showToast('Map centred on the last known location.');
                }
            });
        }
        document.getElementById('map-layers').addEventListener('click', function () {
            showToast('Allow Location on the phone and keep CADIZGO open on its Map. Deployed sites need HTTPS; http://localhost works only on the same device.');
        });

        // ── Clear Route Button ──
        var clearRouteBtn = document.getElementById('clear-route-btn');
        if (clearRouteBtn) {
            clearRouteBtn.addEventListener('click', function () {
                clearRoute();
                clearRouteBtn.style.display = 'none';
            });
        }
        // Load landmark markers from DB
        var typeColors = {
            historical: '#ea4335',
            beach: '#3aa0ff',
            beaches: '#3aa0ff',
            nature: '#2dc26b',
            food: '#9a5cf6',
            restaurants: '#9a5cf6',
            nightlife: '#9a5cf6',
            culinary_experiences: '#9a5cf6',
            malls_lifestyle: '#ffb020',
            crafts_souvenirs: '#ffb020',
            family_recreation: '#ffb020',
            relaxation_wellness: '#ffb020',
            budget_midrange: '#2dc26b',
            alternative_lodging: '#2dc26b',
            city_government: '#1a5fb4',
            barangay_directory: '#1a5fb4',
            emergency_safety: '#ea4335',
            getting_around: '#3aa0ff',
            shopping: '#ffb020',
            hotel: '#2dc26b'
        };
        var typeIcons = {
            historical: '<path d="M3 21h18M5 18h14M6 18V9m4 9V9m4 9V9m4 9V9M3 7l9-4 9 4v2H3V7Z"/>',
            beach: '<path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2m-18 6c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
            beaches: '<path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2m-18 6c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/>',
            nature: '<path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 10-6 8-16ZM6 18c3-4 6-6 11-9"/>',
            food: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11m10-18v18m0-18c-2 2-3 4-3 7h3"/>',
            restaurants: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11m10-18v18m0-18c-2 2-3 4-3 7h3"/>',
            nightlife: '<path d="M9 3h6m-5 0v7l-4 8a2 2 0 0 0 2 3h8a2 2 0 0 0 2-3l-4-8V3m-7 12h10"/>',
            culinary_experiences: '<path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11m10-18v18m0-18c-2 2-3 4-3 7h3"/>',
            malls_lifestyle: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M8 9h1m6 0h1"/>',
            crafts_souvenirs: '<path d="M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 17l9 5 9-5"/>',
            family_recreation: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7a4 4 0 0 1 0 8m2 3a4 4 0 0 1 4 4v2"/>',
            relaxation_wellness: '<path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z"/>',
            budget_midrange: '<path d="M3 7h18v13H3zM3 10h18M7 16h4m6-5v4"/>',
            alternative_lodging: '<path d="M3 21h18M5 21V9l7-6 7 6v12M9 21v-6h6v6"/>',
            city_government: '<path d="M3 21h18M5 18h14M6 18V9m4 9V9m4 9V9m4 9V9M3 7l9-4 9 4v2H3V7Z"/>',
            barangay_directory: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7h4m-2-2v4m-2 9h4m-2-2v4"/>',
            emergency_safety: '<path d="m12 3 10 18H2L12 3Zm0 6v5m0 3h.01"/>',
            getting_around: '<path d="M3 17 10 10l4 4 7-8M15 6h6v6"/>',
            shopping: '<path d="M5 8h14l1 13H4L5 8Zm4 0a3 3 0 0 1 6 0"/>',
            hotel: '<path d="M4 21V4h16v17M2 21h20M8 8h2m4 0h2M8 12h2m4 0h2m-8 9v-4h4v4"/>'
        };

        function createCategoryMarkerIcon(category, color) {
            var icon = typeIcons[category] || typeIcons.historical;
            return L.divIcon({
                html: '<div class="landmark-marker"><span class="landmark-marker__icon" style="background:' + color + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg></span></div>',
                iconSize: [30, 30],
                iconAnchor: [15, 15],
                popupAnchor: [0, -18],
                className: 'landmark-marker-wrapper'
            });
        }

        var locationBounds = L.latLngBounds();
        var pendingLocationRequests = 3;
        function finishLocationRequest() {
            pendingLocationRequests -= 1;
            if (pendingLocationRequests === 0 && locationBounds.isValid()) {
                map.fitBounds(locationBounds, { padding: [36, 36], maxZoom: 13 });
            }
        }

        fetch('landmarks_api.php?action=list')
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (data.success) {
                    filterHiddenLandmarks(data.landmarks).forEach(function (p) {
                        var lat = Number(p.lat);
                        var lng = Number(p.lng);
                        if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
                            lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
                        var category = String(p.category || '').toLowerCase();
                        var col = typeColors[category] || '#1a5fb4';
                        var photoUrl = safeLandmarkImage(p.photo);

                        var marker = L.marker([lat, lng], {
                            title: p.name || 'Landmark',
                            icon: createCategoryMarkerIcon(category, col)
                        }).addTo(map);

                        var photoHtml = photoUrl
                            ? '<img class="landmark-popup-photo" src="' + escapeHtml(photoUrl) + '" alt="' + escapeHtml(p.name) + '" loading="lazy">'
                            : '';
                        var rating = Number(p.rating);
                        var reviews = Number.parseInt(p.reviews, 10) || 0;
                        var ratingHtml = isEmergencyCategory(p.category) ? '' : (rating > 0
                            ? '<div class="map-landmark-rating" aria-label="Rated ' + rating.toFixed(1) + ' out of 5"><span class="stars">' + ratingLabel(p) + '</span><span>' + rating.toFixed(1) + '/5</span><span class="map-landmark-reviews">(' + reviews + ' ' + (reviews === 1 ? 'review' : 'reviews') + ')</span></div>'
                            : '<div class="map-landmark-rating">' + ratingLabel(p) + '</div>');
                        marker.bindPopup('<div class="text-center">' + photoHtml + '<b>' + escapeHtml(p.name) + '</b><br>' + ratingHtml + escapeHtml(p.description || '') + '<br><button onclick="window.navigateToDest(' + lat + ', ' + lng + ', ' + escapeHtml(JSON.stringify(p.name)) + ')" class="btn btn-primary btn-sm mt-2 w-100">Animated Route</button></div>');
                        locationBounds.extend([lat, lng]);
                    });
                }
                finishLocationRequest();
            })
            .catch(function (err) {
                console.error('Error loading landmarks:', err);
                finishLocationRequest();
            });

        fetch('landmarks_api.php?action=barangay_pins')
            .then(function (response) {
                if (!response.ok) throw new Error('Could not load barangay pins.');
                return response.json();
            })
            .then(function (data) {
                if (!data.success || !Array.isArray(data.pins)) {
                    throw new Error(data.message || 'The barangay pin response was invalid.');
                }
                data.pins.forEach(function (pin) {
                    var lat = Number(pin.lat);
                    var lng = Number(pin.lng);
                    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
                        lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
                    var photoUrl = safeLandmarkImage(pin.photo);
                    var marker = L.marker([lat, lng], {
                        title: 'Barangay ' + pin.name,
                        icon: createCategoryMarkerIcon('barangay_directory', '#dc2626')
                    }).addTo(map);
                    var popup = document.createElement('strong');
                    popup.textContent = 'Barangay ' + pin.name;
                    var popupContent = document.createElement('div');
                    popupContent.className = 'text-center';
                    if (photoUrl) {
                        var photo = document.createElement('img');
                        photo.className = 'landmark-popup-photo';
                        photo.src = photoUrl;
                        photo.alt = 'Barangay ' + pin.name;
                        photo.loading = 'lazy';
                        popupContent.appendChild(photo);
                    }
                    popupContent.appendChild(popup);
                    [
                        ['Captain', pin.captain],
                        ['Address', pin.address],
                        ['Contact', pin.contact_number]
                    ].forEach(function (detail) {
                        if (!detail[1]) return;
                        var line = document.createElement('div');
                        line.textContent = detail[0] + ': ' + detail[1];
                        popupContent.appendChild(line);
                    });
                    marker.bindPopup(popupContent);
                    locationBounds.extend([lat, lng]);
                });
                finishLocationRequest();
            })
            .catch(function (error) {
                console.error('Error loading barangay pins:', error);
                finishLocationRequest();
            });

        fetch('events_api.php', { headers: { Accept: 'application/json' } })
            .then(function (response) {
                if (!response.ok) throw new Error('Could not load event markers.');
                return response.json();
            })
            .then(function (data) {
                if (!data.success || !Array.isArray(data.events)) {
                    throw new Error(data.message || 'The event response was invalid.');
                }
                var unplacedEvents = [];
                data.events.forEach(function (event) {
                    var lat = Number(event.lat);
                    var lng = Number(event.lng);
                    if (event.lat === null || event.lng === null ||
                        !Number.isFinite(lat) || !Number.isFinite(lng) ||
                        lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                        unplacedEvents.push(event);
                        return;
                    }
                    var dateParts = String(event.event_date || '').split('-').map(Number);
                    var eventDate = dateParts.length === 3
                        ? new Date(dateParts[0], dateParts[1] - 1, dateParts[2])
                        : null;
                    var marker = L.marker([lat, lng], {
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
                    }).addTo(map);
                    locationBounds.extend([lat, lng]);
                    var popup = document.createElement('div');
                    var title = document.createElement('strong');
                    title.textContent = event.title || 'Cadiz event';
                    var details = document.createElement('div');
                    var date = eventDate
                        ? eventDate.toLocaleDateString()
                        : '';
                    details.textContent = [
                        date,
                        event.event_time ? String(event.event_time).slice(0, 5) : '',
                        event.location || ''
                    ].filter(Boolean).join(' · ');
                    details.style.marginTop = '4px';
                    if (event.image_url) {
                        var photo = document.createElement('img');
                        photo.className = 'landmark-popup-photo';
                        photo.src = event.image_url;
                        photo.alt = (event.title || 'Cadiz event') + ' event';
                        photo.loading = 'lazy';
                        popup.appendChild(photo);
                    }
                    popup.append(title, details);
                    marker.bindPopup(popup);
                });
                if (unplacedEvents.length) {
                    var cityCenter = [10.9504, 123.3081];
                    var unplacedMarker = L.marker(cityCenter, {
                        title: 'Events in Cadiz City (approximate location)',
                        icon: L.divIcon({
                            html: '<span class="event-map-marker" aria-hidden="true">'
                                + '<span class="event-map-marker__label">EVENTS</span>'
                                + '<strong class="event-map-marker__day">' + unplacedEvents.length + '</strong>'
                                + '<span class="event-map-marker__tip"></span></span>',
                            iconSize: [48, 58],
                            iconAnchor: [24, 54],
                            className: 'event-map-marker-wrapper'
                        })
                    }).addTo(map);
                    locationBounds.extend(cityCenter);

                    var groupPopup = document.createElement('div');
                    var groupTitle = document.createElement('strong');
                    groupTitle.textContent = 'Events in Cadiz City';
                    var approximateNote = document.createElement('p');
                    approximateNote.textContent = 'Approximate location: Cadiz City center. Ask an admin to place an exact map marker.';
                    groupPopup.append(groupTitle, approximateNote);
                    unplacedEvents.forEach(function (event) {
                        var item = document.createElement('div');
                        item.className = 'map-event-popup-item';
                        if (event.image_url) {
                            var photo = document.createElement('img');
                            photo.className = 'landmark-popup-photo';
                            photo.src = event.image_url;
                            photo.alt = (event.title || 'Cadiz event') + ' event';
                            photo.loading = 'lazy';
                            item.appendChild(photo);
                        }
                        var title = document.createElement('strong');
                        title.textContent = event.title || 'Cadiz event';
                        var details = document.createElement('div');
                        details.textContent = [
                            event.event_date || '',
                            event.event_time ? String(event.event_time).slice(0, 5) : '',
                            event.location || ''
                        ].filter(Boolean).join(' · ');
                        item.append(title, details);
                        groupPopup.appendChild(item);
                    });
                    unplacedMarker.bindPopup(groupPopup);
                }
                finishLocationRequest();
            })
            .catch(function (error) {
                console.error('Error loading event markers:', error);
                finishLocationRequest();
            });

        restoreSavedRouteState();
    }

    // ===== Category Cards =====
    var categoryDetails = {
        historical: { title: 'Historical & Cultural Heritage', subtitle: 'Landmarks and heritage', categories: ['historical', 'heritage', 'cultural', 'culture', 'historical & cultural heritage'] },
        restaurants: { title: 'Restaurants & Cafés', subtitle: 'Restaurants and cafes', categories: ['food', 'restaurant', 'restaurants', 'cafe', 'cafes', 'restaurant & cafe', 'restaurants & cafés', 'restaurants and cafes'] },
        nightlife: { title: 'Nightlife & Bars', subtitle: 'Bars and nightlife', categories: ['nightlife', 'bar', 'bars', 'nightlife & bars', 'nightlife and bars'] },
        culinary: { title: 'Culinary Experiences', subtitle: 'Local food and culinary experiences', categories: ['culinary', 'culinary experiences', 'culinary_experiences', 'food experiences'] },
        malls_lifestyle: { title: 'Malls & Lifestyle Centers', subtitle: 'Malls and lifestyle destinations', categories: ['malls_lifestyle', 'malls & lifestyle centers', 'malls and lifestyle centers', 'mall', 'malls', 'lifestyle center', 'lifestyle centers'] },
        crafts_souvenirs: { title: 'Local Crafts & Souvenirs', subtitle: 'Local crafts and keepsakes', categories: ['crafts_souvenirs', 'local crafts & souvenirs', 'local crafts and souvenirs', 'crafts', 'souvenirs'] },
        family_recreation: { title: 'Family & Recreation', subtitle: 'Activities and places for recreation', categories: ['family_recreation', 'family & recreation', 'family and recreation', 'recreation', 'family recreation'] },
        relaxation_wellness: { title: 'Relaxation & Wellness', subtitle: 'Relaxation and wellness destinations', categories: ['relaxation_wellness', 'relaxation & wellness', 'relaxation and wellness', 'wellness', 'spa', 'spas'] },
        hotel: { title: 'Hotels & Resorts', subtitle: 'Hotels and resorts', categories: ['hotel', 'hotels', 'resort', 'resorts', 'hotels & resorts', 'hotels and resorts'] },
        budget_midrange: { title: 'Budget & Mid-Range', subtitle: 'Affordable and mid-range places to stay', categories: ['budget_midrange', 'budget & mid-range', 'budget and mid-range', 'budget', 'mid-range', 'midrange'] },
        alternative_lodging: { title: 'Alternative Lodging', subtitle: 'Alternative accommodation options', categories: ['alternative_lodging', 'alternative lodging', 'guesthouse', 'guest house', 'homestay', 'homestays', 'hostel', 'hostels'] },
        city_government: { title: 'City & Municipal Government', subtitle: 'City and municipal government offices', categories: ['city_government', 'city & municipal government', 'city and municipal government', 'government', 'municipal government'] },
        barangay_directory: { title: 'Barangay Directory', subtitle: 'Barangay offices and directory', categories: ['barangay_directory', 'barangay directory', 'barangay'] },
        emergency_safety: { title: 'Emergency & Safety', subtitle: 'Emergency contacts and safety services', categories: ['emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety'] },
        getting_around: { title: 'Getting Around', subtitle: 'Transportation and getting around Cadiz', categories: ['getting_around', 'getting around', 'transportation', 'transport', 'transit'] },
        beaches: { title: 'Beaches', subtitle: 'Coast and islands', categories: ['beaches', 'beach', 'coastal', 'beaches & coastal spots'] },
        shopping: { title: 'Shopping', subtitle: 'Markets and malls' },
        nature: { title: 'Nature & Adventure', subtitle: 'Outdoor places and adventures', categories: ['nature', 'adventure', 'nature & adventure', 'nature and adventure', 'nature_adventure'] }
    };
    var categoryGroups = {
        tourism: {
            title: 'Core Tourism & Sightseeing',
            description: 'Explore heritage, coastal spots, and outdoor adventures.',
            choices: document.getElementById('tourism-subcategories')
        },
        food: {
            title: 'Food, Dining & Entertainment',
            description: 'Explore restaurants, nightlife, and local culinary experiences.',
            choices: document.getElementById('food-subcategories')
        },
        shopping_leisure: {
            title: 'Shopping & Leisure',
            description: 'Explore malls, local crafts, recreation, and wellness.',
            choices: document.getElementById('shopping-subcategories')
        },
        accommodations: {
            title: 'Accommodations',
            description: 'Find hotels, budget stays, and alternative lodging.',
            choices: document.getElementById('accommodation-subcategories')
        },
        civic_services: {
            title: 'Civic Directory & Public Services',
            description: 'Find government offices, barangay contacts, and safety services.',
            choices: document.getElementById('civic-subcategories')
        },
        practical_essentials: {
            title: 'Practical Travel Essentials',
            description: 'Find practical information for getting around Cadiz.',
            choices: document.getElementById('practical-subcategories')
        }
    };
    var categorySubcategoryBack = document.getElementById('category-subcategory-back');
    var activeCategoryGroup = null;
    var categoryPlaces = document.getElementById('category-places');
    var categoryRequestId = 0;

    function loadCategoryPlaces(categories, container, title) {
        var requestId = ++categoryRequestId;
        container.innerHTML = '<div class="empty-state" role="status">Loading places…</div>';

        fetch('landmarks_api.php?action=list')
            .then(function (res) {
                if (!res.ok) throw new Error('Could not load landmarks.');
                return res.json();
            })
            .then(function (data) {
                if (requestId !== categoryRequestId) return;
                if (!data.success) throw new Error(data.message || 'Could not load landmarks.');

                var places = filterHiddenLandmarks(data.landmarks).filter(function (place) {
                    return categories.indexOf(String(place.category || '').trim().toLowerCase()) !== -1;
                });
                if (!places.length) {
                    container.innerHTML = '<div class="empty-state"><strong>No places yet</strong>There are no listed places in ' + escapeHtml(title) + ' yet.</div>';
                    return;
                }

                var plazaLat = 10.9504, plazaLng = 123.3081;
                function distanceFromPlaza(place) {
                    var radians = Math.PI / 180;
                    var dLat = (place.lat - plazaLat) * radians;
                    var dLng = (place.lng - plazaLng) * radians;
                    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                        Math.cos(plazaLat * radians) * Math.cos(place.lat * radians) *
                        Math.sin(dLng / 2) * Math.sin(dLng / 2);
                    var distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                    return distance < 1 ? Math.round(distance * 1000) + ' m' : distance.toFixed(1) + ' km';
                }

                container.innerHTML = places.map(function (place) {
                    var photoUrl = safeLandmarkImage(place.photo);
                    var photoHtml = photoUrl
                        ? '<img class="category-place-img" src="' + escapeHtml(photoUrl) + '" alt="' + escapeHtml(place.name) + '" loading="lazy">'
                        : '';
                    return '<div class="category-place-card">' + photoHtml + '<div class="category-place-info">' +
                        '<h5 class="text-primary mb-1">' + escapeHtml(place.name) + ' <span class="distance-text">' + distanceFromPlaza(place) + '</span></h5>' +
                        '<p class="small text-muted mb-2">' + escapeHtml(place.description || '') + '</p>' +
                        '<button type="button" class="btn-go-map" data-lat="' + Number(place.lat) + '" data-lng="' + Number(place.lng) + '" data-name="' + escapeHtml(place.name) + '">Show route</button>' +
                        '</div></div>';
                }).join('');

                container.querySelectorAll('.btn-go-map').forEach(function (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        var lat = parseFloat(btn.dataset.lat);
                        var lng = parseFloat(btn.dataset.lng);
                        var name = btn.dataset.name;
                        switchScreen('map');
                        setTimeout(function () { navigateToDest(lat, lng, name); }, 200);
                    });
                });
            })
            .catch(function (err) {
                if (requestId !== categoryRequestId) return;
                console.error('Error loading category places:', err);
                container.innerHTML = '<div class="empty-state"><strong>Places could not be loaded</strong>Please try again in a moment.</div>';
                showToast('Could not load places for this category.');
            });
    }

    function loadBarangayDirectory(container) {
        var requestId = ++categoryRequestId;
        container.innerHTML = '<div class="empty-state" role="status">Loading barangays…</div>';

        fetch('landmarks_api.php?action=barangay_pins')
            .then(function (response) {
                if (!response.ok) throw new Error('Could not load barangay locations.');
                return response.json();
            })
            .then(function (data) {
                if (requestId !== categoryRequestId) return;
                if (!data.success || !Array.isArray(data.pins)) {
                    throw new Error(data.message || 'The barangay response was invalid.');
                }

                var pins = data.pins.filter(function (pin) {
                    return Number.isFinite(Number(pin.lat)) && Number.isFinite(Number(pin.lng));
                });
                if (!pins.length) {
                    container.innerHTML = '<div class="empty-state"><strong>No barangays listed yet</strong>Barangay locations will appear here once they are added.</div>';
                    return;
                }

                container.innerHTML = pins.map(function (pin) {
                    var name = 'Barangay ' + String(pin.name || '');
                    var photoUrl = safeLandmarkImage(pin.photo);
                    var photoHtml = photoUrl
                        ? '<img class="category-place-img" src="' + escapeHtml(photoUrl) + '" alt="' + escapeHtml(name) + '" loading="lazy">'
                        : '';
                    var detailsHtml = [
                        ['Captain', pin.captain],
                        ['Address', pin.address],
                        ['Contact', pin.contact_number]
                    ].filter(function (detail) { return detail[1]; })
                        .map(function (detail) {
                            return '<p>' + escapeHtml(detail[0]) + ': ' + escapeHtml(detail[1]) + '</p>';
                        }).join('');
                    return '<div class="category-place-card">' + photoHtml + '<div class="category-place-info">' +
                        '<h5 class="text-primary mb-2">' + escapeHtml(name) + '</h5>' +
                        detailsHtml +
                        '<button type="button" class="btn-go-map" data-lat="' + Number(pin.lat) + '" data-lng="' + Number(pin.lng) + '" data-name="' + escapeHtml(name) + '">Show route</button>' +
                        '</div></div>';
                }).join('');

                container.querySelectorAll('.btn-go-map').forEach(function (button) {
                    button.addEventListener('click', function () {
                        var lat = Number(button.dataset.lat);
                        var lng = Number(button.dataset.lng);
                        var name = button.dataset.name;
                        switchScreen('map');
                        setTimeout(function () { navigateToDest(lat, lng, name); }, 200);
                    });
                });
            })
            .catch(function (error) {
                if (requestId !== categoryRequestId) return;
                console.error('Error loading barangay directory:', error);
                container.innerHTML = '<div class="empty-state"><strong>Barangays could not be loaded</strong>Please try again in a moment.</div>';
                showToast('Could not load barangay locations.');
            });
    }

    document.querySelectorAll('.category-card').forEach(function (card) {
        card.addEventListener('click', function () {
            var cat = card.dataset.category;
            var group = categoryGroups[cat];
            if (group) {
                activeCategoryGroup = group;
                document.getElementById('category-title').innerText = group.title;
                document.getElementById('category-subtitle').innerText = 'Choose a category to explore';
                document.getElementById('detail-title').innerText = group.title;
                document.getElementById('detail-description').innerText = group.description;
                Object.keys(categoryGroups).forEach(function (key) {
                    categoryGroups[key].choices.hidden = categoryGroups[key] !== group;
                });
                categorySubcategoryBack.hidden = true;
                categoryRequestId++;
                categoryPlaces.innerHTML = '';
                switchScreen('category');
                return;
            }
            var data = categoryDetails[cat];
            if (!data) return;
            Object.keys(categoryGroups).forEach(function (key) {
                categoryGroups[key].choices.hidden = true;
            });
            categorySubcategoryBack.hidden = true;
            activeCategoryGroup = null;
            document.getElementById('detail-title').innerText = data.title;
            document.getElementById('detail-description').innerText = data.subtitle;
            document.getElementById('category-title').innerText = data.title;
            document.getElementById('category-subtitle').innerText = data.subtitle;
            loadCategoryPlaces(data.categories || [cat], categoryPlaces, data.title);
            switchScreen('category');
        });
    });

    document.querySelectorAll('.category-subcategory-btn').forEach(function (button) {
        button.addEventListener('click', function () {
            var data = categoryDetails[button.dataset.categoryKey];
            if (!data) return;
            Object.keys(categoryGroups).forEach(function (key) {
                categoryGroups[key].choices.hidden = true;
            });
            categorySubcategoryBack.hidden = false;
            document.getElementById('detail-title').innerText = data.title;
            document.getElementById('detail-description').innerText = data.subtitle;
            document.getElementById('category-title').innerText = data.title;
            document.getElementById('category-subtitle').innerText = data.subtitle;
            if (button.dataset.categoryKey === 'barangay_directory') {
                loadBarangayDirectory(categoryPlaces);
            } else {
                loadCategoryPlaces(data.categories, categoryPlaces, data.title);
            }
        });
    });
    categorySubcategoryBack.querySelector('button').addEventListener('click', function () {
        if (!activeCategoryGroup) return;
        categorySubcategoryBack.hidden = true;
        activeCategoryGroup.choices.hidden = false;
        categoryPlaces.innerHTML = '';
        categoryRequestId++;
    });

    // ===== Rating Modal =====
    var ratingModal = document.getElementById('ratingModal');
    var ratingStars = document.querySelectorAll('#ratingStarsContainer .rating-option');
    var currentRatingPlace = '';
    var selectedRating = 0;
    function updateRatingUI() {
        ratingStars.forEach(function (star, idx) {
            star.classList.toggle('selected', idx + 1 <= selectedRating);
            star.setAttribute('aria-checked', idx + 1 === selectedRating ? 'true' : 'false');
        });
    }
    ratingStars.forEach(function (star) {
        star.addEventListener('mouseenter', function () {
            var val = parseInt(this.dataset.val);
            ratingStars.forEach(function (s, i) {
                if (i < val) s.classList.add('hover');
                else s.classList.remove('hover');
            });
        });
        star.addEventListener('mouseleave', function () {
            ratingStars.forEach(function (s) { s.classList.remove('hover'); });
            updateRatingUI();
        });
        star.addEventListener('click', function () {
            selectedRating = parseInt(this.dataset.val);
            updateRatingUI();
        });
    });
    function openRating(placeName) {
        if (!window.userVerified) {
            showToast('Your account must be verified by an admin before you can rate.');
            return;
        }
        currentRatingPlace = placeName;
        selectedRating = 0;
        document.getElementById('ratingPlaceLabel').innerText = placeName;
        document.getElementById('ratingComment').value = '';
        updateRatingUI();
        fetch('submit_rating.php?place_name=' + encodeURIComponent(placeName), {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        })
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (data.success) {
                    selectedRating = Math.max(0, Math.min(5, Number(data.rating) || 0));
                    document.getElementById('ratingComment').value = data.comment || '';
                    updateRatingUI();
                }
                ratingModal.classList.add('active');
            })
            .catch(function () {
                ratingModal.classList.add('active');
            });
    }
    function closeRating() {
        ratingModal.classList.remove('active');
    }
    document.getElementById('ratingCancel').addEventListener('click', closeRating);
    var ratingSubmitButton = document.getElementById('ratingSubmit');
    ratingSubmitButton.addEventListener('click', function () {
        if (selectedRating === 0) { showToast('Select a star rating.'); return; }
        ratingSubmitButton.disabled = true;
        ratingSubmitButton.textContent = 'Saving...';
        var commentVal = document.getElementById('ratingComment').value.trim();
        var profileNameEl = document.querySelector('#profile-screen h5');
        var userName = profileNameEl ? profileNameEl.innerText.trim() : 'Alex Johnson';
        fetch('submit_rating.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                place_name: currentRatingPlace,
                rating: selectedRating,
                comment: commentVal,
                user_name: userName
            })
        })
            .then(function (res) { return res.json(); })
            .then(function (data) {
                if (data.success) {
                    showToast('Rating submitted for ' + currentRatingPlace + '.');
                    closeRating();
                    loadPopularAttractions();
                } else {
                    showToast('Error: ' + (data.message || 'Could not submit rating.'));
                }
            })
            .catch(function (err) {
                console.error(err);
                showToast('Network error submitting rating.');
            })
            .finally(function () {
                ratingSubmitButton.disabled = false;
                ratingSubmitButton.textContent = 'Submit rating';
            });
    });
    document.querySelectorAll('.feedback-btn').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            openRating(btn.dataset.name);
        });
    });
    document.getElementById('modalRateBtn').addEventListener('click', function () {
        var title = document.getElementById('modalTitle').innerText;
        openRating(title);
        imageModal.classList.remove('active');
    });
    document.getElementById('modalRouteBtn').addEventListener('click', function () {
        if (currentModalId && attractionsMap[currentModalId]) {
            var p = attractionsMap[currentModalId];
            imageModal.classList.remove('active');
            switchScreen('map');
            setTimeout(function () { navigateToDest(p.lat, p.lng, p.name); }, 300);
        }
    });

    // ===== Draggable Chatbot =====
    var draggable = document.getElementById('draggableChatbot');
    var isDragging = false, startX, startY, initialLeft, initialBottom;
    function getComputedPosition() {
        var rect = draggable.getBoundingClientRect();
        var parentRect = draggable.parentElement.getBoundingClientRect();
        return { left: rect.left - parentRect.left, bottom: parentRect.bottom - rect.bottom };
    }
    draggable.addEventListener('mousedown', function (e) {
        if (e.target.closest('.chatbot-window')) return;
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        var pos = getComputedPosition();
        initialLeft = pos.left;
        initialBottom = pos.bottom;
        draggable.style.cursor = 'grabbing';
        e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
        if (!isDragging) return;
        var dx = e.clientX - startX;
        var dy = startY - e.clientY;
        var newLeft = initialLeft + dx;
        var newBottom = initialBottom + dy;
        var maxLeft = draggable.parentElement.clientWidth - draggable.offsetWidth;
        newLeft = Math.min(Math.max(0, newLeft), maxLeft);
        newBottom = Math.min(Math.max(10, newBottom), draggable.parentElement.clientHeight - 60);
        draggable.style.left = newLeft + 'px';
        draggable.style.bottom = newBottom + 'px';
        draggable.style.right = 'auto';
    });
    window.addEventListener('mouseup', function () {
        isDragging = false;
        draggable.style.cursor = 'grab';
    });
    draggable.style.position = 'absolute';
    draggable.style.bottom = '24px';
    draggable.style.right = '20px';
    draggable.style.left = 'auto';
    draggable.style.cursor = 'grab';

    var chatWin = document.getElementById('chatbotWindow');
    var chatIcon = document.getElementById('chatbotIcon');
    var chatClose = document.getElementById('chatbotClose');
    var chatInput = document.getElementById('chatbotInput');
    var chatSend = document.getElementById('chatbotSend');
    var chatMsgDiv = document.getElementById('chatbotMessages');
    var isLoggedIn = (typeof window.isLoggedIn !== 'undefined') ? window.isLoggedIn : false;
    var currentUserName = (typeof window.userFullName !== 'undefined' && window.userFullName) ? window.userFullName : (typeof window.userUsername !== 'undefined' ? window.userUsername : 'You');

    chatIcon.addEventListener('click', function () {
        chatWin.classList.toggle('active');
        if (chatWin.classList.contains('active') && isLoggedIn) {
            loadFullChatHistory();
            startChatPolling();
        }
    });
    chatClose.addEventListener('click', function () { chatWin.classList.remove('active'); });

    var lastChatId = 0;
    var chatChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('cadizgo-live-chat') : null;
    if (chatChannel) {
        chatChannel.addEventListener('message', function () {
            fetchNewMessages();
        });
    }
    function addMsg(text, isUser, timestamp) {
        var d = document.createElement('div');
        d.className = 'chat-message ' + (isUser ? 'user' : 'bot');
        var senderName = isUser ? currentUserName : 'CADIZGO Assistant';
        var timeStr = timestamp ? ('<span class="chat-time">' + formatTime(timestamp) + '</span>') : '';
        d.innerHTML = '<div class="chat-sender">' + escapeHtml(senderName) + '</div><div class="message-bubble">' + escapeHtml(text) + timeStr + '</div>';
        chatMsgDiv.appendChild(d);
        chatMsgDiv.scrollTop = chatMsgDiv.scrollHeight;
        return d;
    }
    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function safeLandmarkImage(value) {
        var image = String(value == null ? '' : value).trim();
        if (/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/]+={0,2}$/i.test(image)) {
            return image;
        }
        try {
            var url = new URL(image, window.location.href);
            if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
        } catch (err) {
            return '';
        }
        return '';
    }
    function formatTime(ts) {
        var d = new Date(ts.replace(' ', 'T'));
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function sendChat() {
        var t = chatInput.value.trim();
        if (!t) return;
        chatInput.value = '';

        if (!isLoggedIn) {
            addMsg(t, true);
            setTimeout(function () {
                addMsg('Please sign in to message the CADIZGO team.', false);
            }, 500);
            return;
        }

        var sentEl = addMsg(t, true, new Date().toISOString());
        var stat = document.createElement('div'); stat.className = 'msg-status'; stat.textContent = 'Sending'; sentEl.appendChild(stat);

        fetch('chat_api.php?action=send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: t })
        })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.success) {
                    lastChatId = Math.max(lastChatId, data.id);
                    stat.textContent = 'Sent to the CADIZGO team';
                    if (data.bot_reply && data.bot_reply_id) {
                        lastChatId = Math.max(lastChatId, Number(data.bot_reply_id));
                        addMsg(data.bot_reply, false, new Date().toISOString());
                    }
                    if (chatChannel) chatChannel.postMessage({ type: 'new-user-message', id: data.id });
                    fetchNewMessages();
                } else {
                    stat.textContent = 'Not sent. Please try again.'; stat.classList.add('error');
                }
            })
            .catch(function () { stat.textContent = 'Not sent. Check your connection.'; stat.classList.add('error'); });
    }


    // ===== Assistant quick help =====
    var FAQ = {
        route: ['How do I get a route?', 'Open the map and select a landmark, then choose Show route. The route starts from your live position and can be cleared with Clear route.'],
        rate: ['How do I rate a place?', 'Select Rate on a place card, choose a score from 1 (poor) to 5 (excellent), add an optional comment and submit.'],
        locate: ['Where am I on the map?', 'Open the map and select Locate. Your position appears as a blue marker with an accuracy circle. Allow location access in your browser if asked.'],
        device: ['How do I find my device?', 'On the map, select Last seen to view the last position recorded for your device, with its battery level and the time it was recorded.']
    };
    var typingEl = null;
    function showTyping(on) {
        if (typingEl) { typingEl.remove(); typingEl = null; }
        if (!on) return;
        typingEl = document.createElement('div');
        typingEl.className = 'chat-message bot typing';
        typingEl.innerHTML = '<div class="message-bubble"><span></span><span></span><span></span></div>';
        chatMsgDiv.appendChild(typingEl);
        chatMsgDiv.scrollTop = chatMsgDiv.scrollHeight;
    }
    document.querySelectorAll('.chat-chip').forEach(function (chip) {
        chip.addEventListener('click', function () {
            var key = chip.dataset.faq;
            if (key === 'team') {
                addMsg('Type your message below and the CADIZGO team will reply here.', false, new Date().toISOString());
                chatInput.focus();
                return;
            }
            var f = FAQ[key];
            if (!f) return;
            addMsg(f[0], true, new Date().toISOString());
            showTyping(true);
            setTimeout(function () { showTyping(false); addMsg(f[1], false, new Date().toISOString()); }, 700);
        });
    });
    chatSend.addEventListener('click', sendChat);
    chatInput.addEventListener('keypress', function (e) { if (e.key === 'Enter') sendChat(); });

    var pollInterval = null;
    function startChatPolling() {
        if (pollInterval || !isLoggedIn) return;
        fetchNewMessages();
        pollInterval = setInterval(fetchNewMessages, 700);
    }
    function fetchNewMessages() {
        fetch('chat_api.php?action=poll&after=' + lastChatId)
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (!data.success || !data.messages.length) return;
                data.messages.forEach(function (m) {
                    if (m.id > lastChatId) {
                        if (m.sender === 'admin') {
                            addMsg(m.message, false, m.created_at);
                        }
                        lastChatId = m.id;
                    }
                });
            })
            .catch(function () { });
    }

    function loadFullChatHistory() {
        if (!isLoggedIn) return;
        fetch('chat_api.php?action=full_history')
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (!data.success) return;
                chatMsgDiv.innerHTML = '<div class="chat-message bot"><div class="chat-sender">CADIZGO Assistant</div><div class="message-bubble">Welcome to the CADIZGO Assistant. Choose a topic below for instant help, or type a message and the CADIZGO team will reply here.</div></div>';
                lastChatId = data.latest_id || 0;
                if (data.messages && data.messages.length) {
                    data.messages.forEach(function (m) {
                        if (m.sender === 'user') {
                            addMsg(m.message, true, m.created_at);
                        } else {
                            addMsg(m.message, false, m.created_at);
                        }
                    });
                }
                chatMsgDiv.scrollTop = chatMsgDiv.scrollHeight;
            })
            .catch(function () { });
    }

    var bgUnreadCount = 0;
    var bgLastId = 0;
    var badgeEl = document.getElementById('chatbotUnreadBadge');

    function pollBackground() {
        if (!isLoggedIn) return;
        fetch('chat_api.php?action=poll&after=' + bgLastId)
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (!data.success || !data.messages.length) return;
                data.messages.forEach(function (m) {
                    if (m.id > bgLastId && m.sender === 'admin') {
                        bgLastId = m.id;
                        var isChatOpen = chatWin && chatWin.classList.contains('active');
                        if (!isChatOpen) {
                            bgUnreadCount++;
                            if (badgeEl) {
                                badgeEl.style.display = 'flex';
                                badgeEl.textContent = bgUnreadCount;
                                badgeEl.style.transform = 'scale(1.4)';
                                setTimeout(function () { badgeEl.style.transform = 'scale(1)'; }, 300);
                            }
                            showAdminNotification(m.user_name, m.message);
                        }
                    }
                });
            })
            .catch(function () { });
    }

    var notificationTimeout = null;
    function showAdminNotification(userName, message) {
        var existing = document.querySelector('.admin-notification-popup');
        if (existing) existing.remove();

        var popup = document.createElement('div');
        popup.className = 'admin-notification-popup';
        popup.innerHTML = '<div class="popup-avatar"></div>' +
            '<div class="popup-content">' +
            '<div class="popup-title">Admin replied to you</div>' +
            '<div class="popup-text">' + escapeHtml(message.substring(0, 60)) + '</div>' +
            '</div>' +
            '<button class="popup-close" onclick="this.parentElement.remove()">&times;</button>';

        document.body.appendChild(popup);

        popup.addEventListener('click', function (e) {
            if (e.target.classList.contains('popup-close')) return;
            popup.remove();
            if (chatWin) {
                chatWin.classList.add('active');
                bgUnreadCount = 0;
                if (badgeEl) {
                    badgeEl.style.display = 'none';
                    badgeEl.textContent = '0';
                }
                if (isLoggedIn) {
                    lastChatId = 0;
                    chatMsgDiv.innerHTML = '<div class="chat-message bot"><div class="chat-sender">CADIZGO Assistant</div><div class="message-bubble">Welcome to the CADIZGO Assistant. Choose a topic below for instant help, or type a message and the CADIZGO team will reply here.</div></div>';
                    startChatPolling();
                }
            }
        });

        if (notificationTimeout) clearTimeout(notificationTimeout);
        notificationTimeout = setTimeout(function () {
            if (popup.parentElement) {
                popup.style.opacity = '0';
                popup.style.transform = 'translateY(10px)';
                popup.style.transition = 'all 0.3s ease';
                setTimeout(function () { if (popup.parentElement) popup.remove(); }, 350);
            }
        }, 6000);
    }

    setInterval(pollBackground, 700);
    setTimeout(pollBackground, 100);

    chatIcon.addEventListener('click', function () {
        if (chatWin.classList.contains('active')) return;
        bgUnreadCount = 0;
        if (badgeEl) {
            badgeEl.style.display = 'none';
            badgeEl.textContent = '0';
        }
        var existing = document.querySelector('.admin-notification-popup');
        if (existing) existing.remove();
    });

    // ===== Tags & Search (show location info, no navigation) =====
    document.querySelectorAll('.tag').forEach(function (t) {
        t.addEventListener('click', function () {
            var val = t.innerText;
            showToast(val + ' — find it on the map');
            switchScreen('map');
        });
    });
    document.getElementById('planDayBtn').addEventListener('click', function () { if (!chatWin.classList.contains('active')) chatIcon.click(); chatInput.focus(); });
    document.getElementById('findFoodBtn').addEventListener('click', function () { switchScreen('map'); });

    // ===== Auth Form Toggling =====
    var goToRegister = document.getElementById('go-to-register');
    var goToLogin = document.getElementById('go-to-login');
    var loginCard = document.getElementById('login-card');
    var registerCard = document.getElementById('register-card');

    if (goToRegister && goToLogin && loginCard && registerCard) {
        goToRegister.addEventListener('click', function (e) {
            e.preventDefault();
            loginCard.classList.add('hidden');
            registerCard.classList.remove('hidden');
        });
        goToLogin.addEventListener('click', function (e) {
            e.preventDefault();
            registerCard.classList.add('hidden');
            loginCard.classList.remove('hidden');
        });
    }

    // ===== Login Submission =====
    var loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var username = loginForm.username.value.trim();
            var password = loginForm.password.value;
            sendLoginRequest({ username: username, password: password });
        });

        function sendLoginRequest(payload) {
            fetch('login.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
                .then(function (res) { return res.json(); })
                .then(function (data) {
                    if (data.success) {
                        showToast('Signed in.');
                        isLoggedIn = true;
                        setTimeout(function () { location.reload(); }, 1200);
                    } else {
                        showToast(data.message || 'Login failed.');
                    }
                })
                .catch(function (err) {
                    console.error(err);
                    showToast('Network error during login.');
                });
        }
    }

    // ===== Register Submission =====
    var registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', function (e) {
            e.preventDefault();
            var fullName = registerForm.full_name.value.trim();
            var username = registerForm.username.value.trim();
            var password = registerForm.password.value;
            var locationVal = registerForm.location.value.trim();

            fetch('register.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    full_name: fullName,
                    username: username,
                    password: password,
                    location: locationVal
                })
            })
                .then(function (res) { return res.json(); })
                .then(function (data) {
                    if (data.success) {
                        showToast('Registration complete.');
                        setTimeout(function () { location.reload(); }, 800);
                    } else {
                        showToast(data.message || 'Registration failed.');
                    }
                })
                .catch(function (err) {
                    console.error(err);
                    showToast('Network error during registration.');
                });
        });
    }

    // ===== Send Feedback Panel =====
    (function () {
        var fbStars = document.querySelectorAll('.fb-star');
        var selectedFbRating = 0;

        if (!fbStars.length) return;

        function updateFbStarUI(hovered) {
            var val = hovered !== undefined ? hovered : selectedFbRating;
            fbStars.forEach(function (s) {
                var sv = parseInt(s.getAttribute('data-val'));
                if (sv <= val) {
                    s.classList.remove('far');
                    s.classList.add('fas');
                    s.style.transform = 'scale(1.15)';
                } else {
                    s.classList.remove('fas');
                    s.classList.add('far');
                    s.style.transform = 'scale(1)';
                }
            });
        }

        fbStars.forEach(function (star) {
            star.addEventListener('mouseenter', function () {
                updateFbStarUI(parseInt(this.getAttribute('data-val')));
            });
            star.addEventListener('mouseleave', function () {
                updateFbStarUI();
            });
            star.addEventListener('click', function () {
                selectedFbRating = parseInt(this.getAttribute('data-val'));
                updateFbStarUI();
            });
        });

        var sendFeedbackBtn = document.getElementById('sendFeedbackBtn');
        if (sendFeedbackBtn) {
            sendFeedbackBtn.addEventListener('click', function () {
                var message = document.getElementById('feedbackMessage').value.trim();
                var category = document.getElementById('feedbackCategory').value;

                if (selectedFbRating === 0) {
                    showToast('Please select a star rating first.');
                    return;
                }
                if (!message) {
                    showToast('Please write your feedback message.');
                    return;
                }

                sendFeedbackBtn.disabled = true;
                sendFeedbackBtn.innerHTML = 'Sending';

                fetch('submit_feedback.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        rating: selectedFbRating,
                        message: message,
                        category: category
                    })
                })
                    .then(function (res) { return res.json(); })
                    .then(function (data) {
                        if (data.success) {
                            showToast('Feedback sent. Thank you.');
                            document.getElementById('feedbackMessage').value = '';
                            selectedFbRating = 0;
                            updateFbStarUI();
                        } else {
                            showToast(data.message || 'Could not send feedback.');
                        }
                    })
                    .catch(function (err) {
                        console.error(err);
                        showToast('Network error. Please try again.');
                    })
                    .finally(function () {
                        sendFeedbackBtn.disabled = false;
                        sendFeedbackBtn.innerHTML = 'Submit feedback';
                    });
            });
        }
    })();

    // ===== Popular Attractions (load from DB) =====
    var popularAttractionsRequestId = 0;
    function loadPopularAttractions() {
        var container = document.getElementById('popularAttractionsContainer');
        if (!container) return;

        var requestId = ++popularAttractionsRequestId;
        fetch('landmarks_api.php?action=list')
            .then(function (res) {
                if (!res.ok) throw new Error('Could not load popular attractions.');
                return res.json();
            })
            .then(function (data) {
                if (requestId !== popularAttractionsRequestId) return;
                if (!data.success || !Array.isArray(data.landmarks)) {
                    throw new Error(data.message || 'The popular attractions response was invalid.');
                }
                var landmarks = filterHiddenLandmarks(data.landmarks);
                var updatedAttractionsMap = {};

                var plazaLat = 10.9504, plazaLng = 123.3081;

                function calcDistance(lat1, lng1, lat2, lng2) {
                    var R = 6371;
                    var dLat = (lat2 - lat1) * Math.PI / 180;
                    var dLng = (lng2 - lng1) * Math.PI / 180;
                    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                        Math.sin(dLng / 2) * Math.sin(dLng / 2);
                    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                    return R * c;
                }

                landmarks.forEach(function (lm) {
                    var lat = Number(lm.lat), lng = Number(lm.lng);
                    if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
                        !Number.isFinite(lng) || lng < -180 || lng > 180) return;
                    var dist = calcDistance(plazaLat, plazaLng, lat, lng);
                    var distStr = dist < 1 ? Math.round(dist * 1000) + ' m' : dist.toFixed(1) + ' km';
                    updatedAttractionsMap[lm.id] = {
                        id: lm.id,
                        name: lm.name,
                        desc: lm.description || '',
                        image: lm.photo || '',
                        category: lm.category || '',
                        lat: lat,
                        lng: lng,
                        rating: parseFloat(lm.rating) || 0,
                        reviews: lm.reviews || 0,
                        distance: distStr
                    };
                });

                attractionsMap = updatedAttractionsMap;
                var validLandmarks = landmarks.filter(function (lm) {
                    return Boolean(attractionsMap[lm.id]);
                });
                if (!validLandmarks.length) {
                    container.innerHTML = '<div class="empty-state"><strong>No attractions yet</strong>Featured places will appear here once they are added.</div>';
                    return;
                }

                container.innerHTML = validLandmarks.map(function (lm) {
                    var p = attractionsMap[lm.id];
                    if (!p) return '';
                    var photoUrl = safeLandmarkImage(p.image);
                    var photoHtml = photoUrl
                        ? '<img class="attraction-image" src="' + escapeHtml(photoUrl) + '" alt="' + escapeHtml(p.name) + '" loading="lazy">'
                        : '';

                    var rating = Number(p.rating);
                    var reviews = Number.parseInt(p.reviews, 10) || 0;
                    var hasRatings = Number.isFinite(rating) && rating > 0 && reviews > 0;
                    var ratingSection = isEmergencyCategory(p.category)
                        ? ''
                        : (hasRatings
                            ? '<div class="attraction-rating"><span class="stars">' + ratingLabel(p) + '</span><span class="small text-muted">' + rating.toFixed(1) + '/5 · ' + reviews + (reviews === 1 ? ' rating' : ' ratings') + '</span></div>'
                            : '<div class="attraction-rating"><span class="small text-muted">No ratings yet</span></div>');
                    var rateButton = isEmergencyCategory(p.category)
                        ? ''
                        : (window.userVerified
                            ? '<button class="feedback-btn flex-grow-1" data-name="' + escapeHtml(p.name) + '">Rate</button>'
                            : '<button class="feedback-btn flex-grow-1" disabled title="Admin verification required">Pending verification</button>');
                    return '<div class="attraction-card" data-id="' + lm.id + '">' +
                        photoHtml +
                        '<div class="attraction-content">' +
                        ratingSection +
                        '<h6 class="mb-1">' + escapeHtml(p.name) + '</h6>' +
                        '<small class="text-muted d-block mb-2">' + p.distance + ' from Cadiz City Plaza</small>' +
                        '<div class="d-flex gap-2">' +
                        '<button class="details-btn" data-id="' + lm.id + '">Details</button>' +
                        rateButton +
                        '</div>' +
                        '</div>' +
                        '</div>';
                }).join('');

                container.querySelectorAll('.attraction-card').forEach(function (card) {
                    card.addEventListener('click', function () {
                        var id = parseInt(this.dataset.id);
                        if (attractionsMap[id]) showImageModal(id);
                    });
                });

                container.querySelectorAll('.details-btn').forEach(function (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        var id = parseInt(this.dataset.id);
                        if (attractionsMap[id]) showImageModal(id);
                    });
                });

                container.querySelectorAll('.feedback-btn').forEach(function (btn) {
                    btn.addEventListener('click', function (e) {
                        e.stopPropagation();
                        openRating(this.dataset.name);
                    });
                });
            })
            .catch(function (err) {
                console.error('Error loading popular attractions:', err);
            });
    }

    window.setInterval(function () {
        if (!document.hidden) loadPopularAttractions();
    }, 30 * 1000);


    // ===== Search across loaded places =====
    function findPlace(q) {
        q = (q || '').trim().toLowerCase();
        if (!q) return null;
        var ids = Object.keys(attractionsMap);
        for (var i = 0; i < ids.length; i++) { if (attractionsMap[ids[i]].name.toLowerCase().indexOf(q) !== -1) return attractionsMap[ids[i]]; }
        return null;
    }
    var mapSearch = document.getElementById('map-search-input');
    if (mapSearch) mapSearch.addEventListener('keypress', function (e) {
        if (e.key !== 'Enter') return;
        var m = findPlace(e.target.value);
        if (m && map) { map.flyTo([m.lat, m.lng], 17, { duration: 1 }); } else { showToast('No matching place found.'); }
    });
    var homeSearchEl = document.getElementById('homeSearch');
    if (homeSearchEl) homeSearchEl.addEventListener('keypress', function (e) {
        if (e.key !== 'Enter') return;
        var m = findPlace(e.target.value);
        if (m) { showImageModal(m.id); }
    });
    // ===== Keyboard: Escape closes overlays =====
    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        setDrawer(false);
        document.querySelectorAll('.image-modal.active, .rating-modal.active').forEach(function (m) { m.classList.remove('active'); });
        if (chatWin) chatWin.classList.remove('active');
    });
    document.querySelectorAll('.category-card').forEach(function (c) { c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } }); });
    var voiceBtn = document.getElementById('voiceMock');
    if (voiceBtn) voiceBtn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); voiceBtn.click(); } });

    restoreSavedScreen();
    showToast('Welcome to CADIZGO.');
})();