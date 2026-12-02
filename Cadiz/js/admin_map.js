const landmarkMarkerStyle = {
    radius: 10,
    color: '#ffffff',
    weight: 2,
    opacity: 1,
    fillColor: '#1a73e8',
    fillOpacity: 1,
    bubblingMouseEvents: false,
    className: 'landmark-marker'
  };

  const leafletMap = L.map('map', {
    zoomControl: false,
    attributionControl: false,
    doubleClickZoom: false
  }).setView([10.9583, 123.3000], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(leafletMap);

  // Modal Elements
  const barangayModal = document.getElementById('barangayModal');
  const barangayName = document.getElementById('barangayName');
  const barangayCaptain = document.getElementById('barangayCaptain');
  const barangayAddress = document.getElementById('barangayAddress');
  const barangayContactNumber = document.getElementById('barangayContactNumber');
  const barangaySaveStatus = document.getElementById('barangaySaveStatus');
  const saveBarangayPinBtn = document.getElementById('saveBarangayPinBtn');
  const cancelBarangayBtn = document.getElementById('cancelBarangayBtn');
  const barangayPhotoInput = document.getElementById('barangayPhotoInput');
  const barangayPhotoLabel = document.getElementById('barangayPhotoLabel');
  const barangayPhotoPreview = document.getElementById('barangayPhotoPreview');
  const removeBarangayPhotoLabel = document.getElementById('removeBarangayPhotoLabel');
  const removeBarangayPhoto = document.getElementById('removeBarangayPhoto');
  const barangayPhotoUpload = document.getElementById('barangayPhotoUpload');
  const barangayModalTitle = barangayModal.querySelector('.modal-header-text h2');
  const saveBarangayPinLabel = saveBarangayPinBtn.textContent;
  const modal = document.getElementById('landmarkModal');
  const landmarkName = document.getElementById('landmarkName');
  const landmarkDesc = document.getElementById('landmarkDesc');
  const landmarkCategory = document.getElementById('landmarkCategory');
  const cancelBtn = document.getElementById('cancelBtn');
  const saveBtn = document.getElementById('saveBtn');
  const landmarkSaveStatus = document.getElementById('landmarkSaveStatus');
  const photoInput = document.createElement('input');
  photoInput.type = 'file';
  photoInput.accept = 'image/*';
  photoInput.hidden = true;
  document.body.appendChild(photoInput);

  let currentLatLng = null;
  let landmarkPhoto = null;
  let pendingPhotoFile = null;
  let barangayPhoto = null;
  let pendingBarangayPhotoFile = null;
  let barangayPhotoPreviewUrl = null;
  let currentBarangay = '';
  let editingBarangayPin = null;
  let pendingMarker = null;
  let pendingLandmarkMarker = null;
  let pointerLatLng = null;
  let roadClosureMode = false;
  let roadClosureSaving = false;
  const roadClosureMarkers = new Map();
  let savedBarangayPins = [];
  const barangayMarkerMap = new Map();
  const landmarkDetailOverlay = document.getElementById('landmarkDetailOverlay');
  const landmarkDetailClose = document.getElementById('landmarkDetailClose');
  const landmarkDetailTitle = document.getElementById('landmarkDetailTitle');
  const landmarkDetailDescription = document.getElementById('landmarkDetailDescription');
  const landmarkDetailCategory = document.getElementById('landmarkDetailCategory');
  const landmarkDetailBarangay = document.getElementById('landmarkDetailBarangay');
  const landmarkDetailImage = document.getElementById('landmarkDetailImage');

  function openLandmarkDetails(landmark) {
    landmarkDetailTitle.textContent = landmark.name || 'Unnamed landmark';
    landmarkDetailDescription.textContent = landmark.description || 'A scenic destination worth visiting.';
    landmarkDetailCategory.textContent = landmark.category || 'historical';
    landmarkDetailBarangay.textContent = landmark.barangay
      ? `Barangay: ${landmark.barangay}`
      : 'Barangay not assigned';
    landmarkDetailImage.src = landmark.photo || 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=80';
    landmarkDetailImage.alt = landmark.name ? `${landmark.name} photo` : 'Landmark photo';
    landmarkDetailOverlay.classList.add('is-open');
    landmarkDetailOverlay.setAttribute('aria-hidden', 'false');
    landmarkDetailClose.focus();
  }

  function closeLandmarkDetails() {
    landmarkDetailOverlay.classList.remove('is-open');
    landmarkDetailOverlay.setAttribute('aria-hidden', 'true');
  }

  landmarkDetailClose.addEventListener('click', closeLandmarkDetails);
  landmarkDetailOverlay.addEventListener('click', function(event) {
    if (event.target === landmarkDetailOverlay) closeLandmarkDetails();
  });

  function clearPendingMarker() {
    if (pendingMarker) {
      leafletMap.removeLayer(pendingMarker);
      pendingMarker = null;
    }
  }

  function clearPendingLandmarkMarker() {
    if (pendingLandmarkMarker) {
      leafletMap.removeLayer(pendingLandmarkMarker);
      pendingLandmarkMarker = null;
    }
  }

  function setRoadClosureMode(enabled) {
    roadClosureMode = enabled;
    const toggle = document.getElementById('roadClosureToggle');
    toggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    leafletMap.getContainer().style.cursor = enabled ? 'crosshair' : '';
    document.getElementById('roadClosureStatus').textContent = enabled
      ? 'Click the road location to save a closure. Press Escape to cancel.'
      : '';
  }

  function roadClosureIcon() {
    return L.divIcon({
      html: '<span class="road-closure-marker" aria-label="Road closed">×</span>',
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      className: 'road-closure-marker-wrapper'
    });
  }

  function addRoadClosureMarker(closure) {
    const id = Number(closure.id);
    if (!Number.isInteger(id) || roadClosureMarkers.has(id)) return;
    const marker = L.marker([Number(closure.lat), Number(closure.lng)], {
      icon: roadClosureIcon(),
      title: 'Road closed',
      draggable: true
    }).addTo(leafletMap);
    let previousLatLng = null;
    const popup = document.createElement('div');
    popup.className = 'road-closure-popup';
    const label = document.createElement('strong');
    label.textContent = 'Road closed — drag to move this marker.';
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.textContent = 'Remove closure';
    removeButton.addEventListener('click', async function() {
      removeButton.disabled = true;
      try {
        const response = await fetch('../Cadiz/road_closures_api.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
          },
          body: JSON.stringify({ action: 'remove', id: id })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'The road closure could not be removed.');
        }
        leafletMap.removeLayer(marker);
        roadClosureMarkers.delete(id);
        document.getElementById('roadClosureStatus').textContent = 'Road closure removed.';
      } catch (error) {
        console.error('Error removing road closure:', error);
        document.getElementById('roadClosureStatus').textContent =
          error.message || 'The road closure could not be removed.';
        removeButton.disabled = false;
      }
    });
    marker.on('dragstart', function() {
      previousLatLng = marker.getLatLng();
    });
    marker.on('dragend', async function() {
      const newLatLng = marker.getLatLng();
      marker.dragging.disable();
      removeButton.disabled = true;
      try {
        const response = await fetch('../Cadiz/road_closures_api.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
          },
          body: JSON.stringify({
            action: 'update',
            id: id,
            lat: newLatLng.lat,
            lng: newLatLng.lng
          })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || 'The road closure could not be moved.');
        }
        document.getElementById('roadClosureStatus').textContent = 'Road closure moved.';
      } catch (error) {
        console.error('Error moving road closure:', error);
        if (previousLatLng) marker.setLatLng(previousLatLng);
        document.getElementById('roadClosureStatus').textContent =
          error.message || 'The road closure could not be moved.';
      } finally {
        previousLatLng = null;
        marker.dragging.enable();
        removeButton.disabled = false;
      }
    });
    popup.append(label, document.createElement('br'), removeButton);
    marker.bindPopup(popup);
    roadClosureMarkers.set(id, marker);
  }

  async function saveRoadClosure(latlng) {
    if (roadClosureSaving) return;
    roadClosureSaving = true;
    try {
      const response = await fetch('../Cadiz/road_closures_api.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
        },
        body: JSON.stringify({ action: 'add', lat: latlng.lat, lng: latlng.lng })
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.closure) {
        throw new Error(result.message || 'The road closure could not be saved.');
      }
      addRoadClosureMarker(result.closure);
      setRoadClosureMode(false);
      document.getElementById('roadClosureStatus').textContent =
        'Road closure saved. Routes will avoid this point.';
    } catch (error) {
      console.error('Error saving road closure:', error);
      document.getElementById('roadClosureStatus').textContent =
        error.message || 'The road closure could not be saved.';
    } finally {
      roadClosureSaving = false;
    }
  }

  function loadSavedRoadClosures() {
    fetch('../Cadiz/road_closures_api.php', { headers: { Accept: 'application/json' } })
      .then(function(response) {
        if (!response.ok) throw new Error('Could not load road closures.');
        return response.json();
      })
      .then(function(data) {
        if (!data.success || !Array.isArray(data.closures)) {
          throw new Error(data.message || 'The road closure response was invalid.');
        }
        data.closures.forEach(addRoadClosureMarker);
      })
      .catch(function(error) {
        console.error('Error loading road closures:', error);
        document.getElementById('roadClosureStatus').textContent =
          'Saved road closures could not be loaded.';
      });
  }

  function placePendingPin(latlng) {
    clearPendingMarker();
    pendingMarker = L.circleMarker(latlng, {
      ...landmarkMarkerStyle,
      fillColor: '#dc2626'
    })
      .addTo(leafletMap)
      .on('click', function(e) {
        L.DomEvent.stopPropagation(e);
        openBarangayModal(pendingMarker.getLatLng());
      });
  }

  function placePendingLandmarkPin(latlng) {
    clearPendingLandmarkMarker();
    pendingLandmarkMarker = L.circleMarker(latlng, {
      ...landmarkMarkerStyle,
      fillColor: '#1a73e8'
    }).addTo(leafletMap);
  }

  function addSavedBarangayPin(pin) {
    const popup = document.createElement('div');
    popup.className = 'barangay-popup-card';
    if (pin.photo) {
      const image = document.createElement('img');
      image.className = 'barangay-popup-image';
      image.src = pin.photo;
      image.alt = pin.name;
      popup.appendChild(image);
    }
    const content = document.createElement('div');
    content.className = 'barangay-popup-content';
    const name = document.createElement('span');
    name.className = 'barangay-pin-popup';
    name.textContent = pin.name;
    content.appendChild(name);
    [
      ['Captain', pin.captain],
      ['Address', pin.address],
      ['Contact', pin.contact_number]
    ].forEach(function(detail) {
      if (!detail[1]) return;
      const line = document.createElement('div');
      line.className = 'barangay-popup-detail';
      const label = document.createElement('span');
      label.className = 'barangay-popup-detail-label';
      label.textContent = detail[0];
      const value = document.createElement('span');
      value.textContent = detail[1];
      line.append(label, value);
      content.appendChild(line);
    });
    const hint = document.createElement('div');
    hint.className = 'barangay-popup-hint';
    hint.textContent = 'Double-click to add a landmark.';
    content.appendChild(hint);
    popup.appendChild(content);

    const marker = L.circleMarker([Number(pin.lat), Number(pin.lng)], {
      ...landmarkMarkerStyle,
      fillColor: '#dc2626'
    })
      .addTo(leafletMap)
      .bindPopup(popup, { className: 'barangay-leaflet-popup', maxWidth: 320 })
      .on('dblclick', function(e) {
        L.DomEvent.stopPropagation(e);
        const location = marker.getLatLng();
        placePendingLandmarkPin(location);
        openLandmarkModal(location, pin.name);
      });
    barangayMarkerMap.set(Number(pin.id), marker);
    return marker;
  }

  function showBarangayStatus(message, isError = true) {
    barangaySaveStatus.textContent = message;
    barangaySaveStatus.classList.toggle('is-visible', Boolean(message));
    barangaySaveStatus.classList.toggle('is-success', Boolean(message) && !isError);
  }

  function setSaveStatus(message, isError = true) {
    landmarkSaveStatus.textContent = message;
    landmarkSaveStatus.classList.toggle('is-visible', Boolean(message));
    landmarkSaveStatus.classList.toggle('is-success', !isError);
  }

  function clearBarangayPhotoPreview() {
    if (barangayPhotoPreviewUrl) {
      URL.revokeObjectURL(barangayPhotoPreviewUrl);
      barangayPhotoPreviewUrl = null;
    }
    barangayPhotoPreview.removeAttribute('src');
    barangayPhotoPreview.hidden = true;
  }

  function compressLandmarkPhoto(file) {
    const maxDataUrlLength = 480 * 1024;
    const maxDimension = 1280;
    const qualitySteps = [0.82, 0.72, 0.62, 0.52, 0.42];

    return new Promise(function(resolve, reject) {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = function() {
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

        try {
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
          reject(new Error('Photo is too large after compression. Please choose another image.'));
        } catch (error) {
          reject(new Error('The selected photo could not be processed.'));
        }
      };
      image.onerror = function() {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('The selected image could not be opened.'));
      };
      image.src = objectUrl;
    });
  }

  function makeLandmarkPopup(landmark) {
    const content = document.createElement('div');
    content.className = 'custom-landmark-popup';

    const image = document.createElement('img');
    image.className = 'popup-image';
    image.src = landmark.photo || 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=80';
    image.alt = landmark.name;

    const inner = document.createElement('div');
    inner.className = 'popup-inner';

    const title = document.createElement('h3');
    title.className = 'popup-title';
    title.textContent = landmark.name;

    const description = document.createElement('p');
    description.className = 'popup-description';
    description.textContent = landmark.description || 'A scenic destination worth visiting.';

    const category = document.createElement('span');
    category.className = 'popup-tag';
    category.textContent = landmark.category || 'historical';

    const barangay = document.createElement('span');
    barangay.className = 'popup-barangay';
    barangay.textContent = landmark.barangay ? `Barangay: ${landmark.barangay}` : 'Barangay not assigned';

    inner.appendChild(title);
    inner.appendChild(description);
    inner.appendChild(category);
    inner.appendChild(barangay);
    content.append(image, inner);
    return content;
  }

  function addSavedLandmark(landmark) {
    const marker = L.circleMarker([Number(landmark.lat), Number(landmark.lng)], {
      ...landmarkMarkerStyle,
      fillColor: '#1a73e8'
    })
      .addTo(leafletMap);

    marker.on('click', function() {
      openLandmarkDetails({
        name: landmark.name,
        description: landmark.description || '',
        category: landmark.category || 'historical',
        barangay: landmark.barangay || '',
        photo: landmark.photo || null
      });
    });

    return marker;
  }

  function loadSavedLandmarks() {
    fetch('../Cadiz/landmarks_api.php?action=list')
      .then(function (response) {
        if (!response.ok) throw new Error('Could not load saved landmarks.');
        return response.json();
      })
      .then(function (data) {
        if (!data.success || !Array.isArray(data.landmarks)) {
          throw new Error(data.message || 'Could not load saved landmarks.');
        }
        data.landmarks.forEach(addSavedLandmark);
      })
      .catch(function (error) {
        console.error('Error loading saved landmarks:', error);
        setSaveStatus('Saved landmarks could not be loaded. You can still add a new landmark.');
      });
  }

  function loadSavedBarangayPins() {
    fetch('../Cadiz/landmarks_api.php?action=barangay_pins')
      .then(function(response) {
        if (!response.ok) throw new Error('Could not load saved barangay pins.');
        return response.json();
      })
      .then(function(data) {
        if (!data.success || !Array.isArray(data.pins)) {
          throw new Error(data.message || 'Could not load saved barangay pins.');
        }
        savedBarangayPins = data.pins;
        savedBarangayPins.forEach(addSavedBarangayPin);
      })
      .catch(function(error) {
        console.error('Error loading saved barangay pins:', error);
        setSaveStatus('Saved barangay pins could not be loaded.', true);
      });
  }

  function loadSavedEventMarkers() {
    fetch('../Cadiz/events_api.php', { headers: { Accept: 'application/json' } })
      .then(function(response) {
        if (!response.ok) throw new Error('Could not load event markers.');
        return response.json();
      })
      .then(function(data) {
        if (!data.success || !Array.isArray(data.events)) {
          throw new Error(data.message || 'The event response was invalid.');
        }
        data.events.forEach(function(event) {
          if (event.lat === null || event.lng === null ||
              !Number.isFinite(Number(event.lat)) || !Number.isFinite(Number(event.lng))) return;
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
          const title = document.createElement('strong');
          title.textContent = event.title || 'Cadiz event';
          const details = document.createElement('div');
          const date = eventDate ? eventDate.toLocaleDateString() : '';
          details.textContent = [
            date,
            event.event_time ? String(event.event_time).slice(0, 5) : '',
            event.location || ''
          ].filter(Boolean).join(' · ');
          popup.append(title, details);
          marker.addTo(leafletMap).bindPopup(popup);
          marker.on('dragend', async function() {
            const previousPosition = L.latLng(Number(event.lat), Number(event.lng));
            const position = marker.getLatLng();
            try {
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
                  lat: position.lat,
                  lng: position.lng
                })
              });
              const result = await response.json();
              if (!response.ok || !result.success) {
                throw new Error(result.message || 'The event location could not be saved.');
              }
              event.lat = position.lat;
              event.lng = position.lng;
              setSaveStatus('Event marker moved and saved.', false);
            } catch (error) {
              marker.setLatLng(previousPosition);
              console.error('Error moving event marker:', error);
              setSaveStatus(error.message || 'The event marker could not be moved.', true);
            }
          });
        });
      })
      .catch(function(error) {
        console.error('Error loading event markers:', error);
        setSaveStatus('Event markers could not be loaded.', true);
      });
  }

  function openLandmarkModal(latlng = null, barangay = '') {
    currentLatLng = latlng;
    currentBarangay = barangay;
    landmarkName.value = '';
    landmarkDesc.value = '';
    landmarkCategory.value = 'historical';
    landmarkPhoto = null;
    photoInput.value = '';
    const photoUploadLabel = document.querySelector('#photoUpload span');
    photoUploadLabel.textContent = 'Click to upload a photo';
    photoUploadLabel.classList.remove('is-selected');
    setSaveStatus('');
    modal.classList.add('is-open');
  }

  function openBarangayModal(latlng) {
    currentLatLng = latlng;
    currentBarangay = '';
    editingBarangayPin = null;
    barangayModalTitle.textContent = 'Barangay Details';
    saveBarangayPinBtn.textContent = saveBarangayPinLabel;
    barangayName.value = '';
    barangayCaptain.value = '';
    barangayAddress.value = '';
    barangayContactNumber.value = '';
    barangayPhotoInput.value = '';
    barangayPhoto = null;
    pendingBarangayPhotoFile = null;
    removeBarangayPhoto.checked = false;
    removeBarangayPhotoLabel.hidden = true;
    barangayPhotoLabel.textContent = 'Click to upload a photo';
    barangayPhotoLabel.classList.remove('is-selected');
    clearBarangayPhotoPreview();
    showBarangayStatus('');
    barangayModal.classList.add('is-open');
    setTimeout(function() { barangayName.focus(); }, 0);
  }

  function openBarangayEditModal(pin) {
    editingBarangayPin = pin;
    currentLatLng = L.latLng(Number(pin.lat), Number(pin.lng));
    barangayModalTitle.textContent = 'Edit Barangay';
    saveBarangayPinBtn.textContent = 'Save Changes';
    barangayName.value = pin.name;
    barangayCaptain.value = pin.captain || '';
    barangayAddress.value = pin.address || '';
    barangayContactNumber.value = pin.contact_number || '';
    barangayPhotoInput.value = '';
    barangayPhoto = undefined;
    pendingBarangayPhotoFile = null;
    removeBarangayPhoto.checked = false;
    barangayPhotoLabel.textContent = 'Click to upload a photo';
    barangayPhotoLabel.classList.remove('is-selected');
    clearBarangayPhotoPreview();
    if (pin.photo) {
      barangayPhotoPreview.src = pin.photo;
      barangayPhotoPreview.hidden = false;
      removeBarangayPhotoLabel.hidden = false;
    } else {
      removeBarangayPhotoLabel.hidden = true;
    }
    showBarangayStatus('');
    barangayModal.classList.add('is-open');
    setTimeout(function() { barangayName.focus(); }, 0);
  }

  function closePendingForms() {
    barangayModal.classList.remove('is-open');
    modal.classList.remove('is-open');
    currentLatLng = null;
    currentBarangay = '';
    editingBarangayPin = null;
    barangayModalTitle.textContent = 'Barangay Details';
    saveBarangayPinBtn.textContent = saveBarangayPinLabel;
    pendingPhotoFile = null;
    landmarkPhoto = null;
    photoInput.value = '';
    pendingBarangayPhotoFile = null;
    barangayPhoto = null;
    removeBarangayPhoto.checked = false;
    removeBarangayPhotoLabel.hidden = true;
    barangayPhotoInput.value = '';
    barangayPhotoLabel.textContent = 'Click to upload a photo';
    barangayPhotoLabel.classList.remove('is-selected');
    clearBarangayPhotoPreview();
    clearPendingMarker();
    clearPendingLandmarkMarker();
  }

  // Click the map to place a pin, then click the pin to enter landmark details
  leafletMap.on('click', function(e) {
    if (roadClosureMode) {
      saveRoadClosure(e.latlng);
      return;
    }
    placePendingPin(e.latlng);
  });

  leafletMap.on('mousemove', function(e) {
    pointerLatLng = e.latlng;
  });

  leafletMap.on('dblclick', function(e) {
    if (roadClosureMode) return;
    clearPendingMarker();
    placePendingLandmarkPin(e.latlng);
    openLandmarkModal(e.latlng);
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && landmarkDetailOverlay.classList.contains('is-open')) {
      closeLandmarkDetails();
      return;
    }
    if (e.repeat || modal.classList.contains('is-open') ||
        barangayModal.classList.contains('is-open') ||
        landmarkDetailOverlay.classList.contains('is-open')) return;
    if (e.target instanceof HTMLElement &&
        (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))) return;
    if (e.key.toLowerCase() === 'x') {
      e.preventDefault();
      setRoadClosureMode(!roadClosureMode);
      return;
    }
    if (e.key === 'Escape' && roadClosureMode) {
      setRoadClosureMode(false);
      return;
    }
    if (e.key.toLowerCase() !== 'p') return;
    e.preventDefault();
    const pinLocation = pointerLatLng || leafletMap.getCenter();
    placePendingPin(pinLocation);
    openBarangayModal(pinLocation);
  });

  document.getElementById('roadClosureToggle').addEventListener('click', function() {
    setRoadClosureMode(!roadClosureMode);
  });

  saveBarangayPinBtn.addEventListener('click', async function() {
    const barangay = barangayName.value.trim();
    const captain = barangayCaptain.value.trim();
    const address = barangayAddress.value.trim();
    const contactNumber = barangayContactNumber.value.trim();
    if (!barangay || barangay.length > 100) {
      showBarangayStatus('Type a barangay name of 1 to 100 characters.');
      barangayName.focus();
      return;
    }
    if (!captain || captain.length > 150 || !address || address.length > 255 ||
        !contactNumber || contactNumber.length > 30) {
      showBarangayStatus('Enter the captain, address, and contact number within their character limits.');
      if (!captain || captain.length > 150) barangayCaptain.focus();
      else if (!address || address.length > 255) barangayAddress.focus();
      else barangayContactNumber.focus();
      return;
    }
    if (!currentLatLng || saveBarangayPinBtn.disabled) return;

    saveBarangayPinBtn.disabled = true;
    cancelBarangayBtn.disabled = true;
    barangayPhotoInput.disabled = true;
    showBarangayStatus(editingBarangayPin ? 'Updating barangay pin…' : 'Saving barangay pin…', false);
    try {
      if (pendingBarangayPhotoFile) {
        barangaySaveStatus.textContent = 'Preparing photo…';
        barangayPhoto = await compressLandmarkPhoto(pendingBarangayPhotoFile);
      }
      showBarangayStatus(editingBarangayPin ? 'Updating barangay pin…' : 'Saving barangay pin…', false);
      const requestBody = {
        name: barangay,
        captain: captain,
        address: address,
        contact_number: contactNumber,
        lat: currentLatLng.lat,
        lng: currentLatLng.lng
      };
      if (editingBarangayPin && removeBarangayPhoto.checked) {
        requestBody.photo = null;
      } else if (pendingBarangayPhotoFile || barangayPhoto !== undefined) {
        requestBody.photo = barangayPhoto;
      }
      const action = editingBarangayPin ? 'update_barangay_pin' : 'add_barangay_pin';
      if (editingBarangayPin) requestBody.id = editingBarangayPin.id;
      const response = await fetch('../Cadiz/landmarks_api.php?action=' + action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
        },
        body: JSON.stringify(requestBody)
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'The barangay pin could not be saved.');
      }

      const savedPin = {
        id: editingBarangayPin ? editingBarangayPin.id : data.id,
        name: barangay,
        captain: captain,
        address: address,
        contact_number: contactNumber,
        lat: currentLatLng.lat,
        lng: currentLatLng.lng,
        photo: data.photo || (editingBarangayPin && !Object.prototype.hasOwnProperty.call(requestBody, 'photo')
          ? editingBarangayPin.photo
          : null)
      };
      if (editingBarangayPin) {
        const oldMarker = barangayMarkerMap.get(Number(savedPin.id));
        if (oldMarker) leafletMap.removeLayer(oldMarker);
        barangayMarkerMap.delete(Number(savedPin.id));
        savedBarangayPins = savedBarangayPins.map(function(pin) {
          return Number(pin.id) === Number(savedPin.id) ? savedPin : pin;
        });
      } else {
        savedBarangayPins.push(savedPin);
      }
      clearPendingMarker();
      const marker = addSavedBarangayPin(savedPin);
      barangayModal.classList.remove('is-open');
      editingBarangayPin = null;
      barangayModalTitle.textContent = 'Barangay Details';
      saveBarangayPinBtn.textContent = saveBarangayPinLabel;
      currentBarangay = '';
      pendingBarangayPhotoFile = null;
      barangayPhoto = null;
      removeBarangayPhoto.checked = false;
      removeBarangayPhotoLabel.hidden = true;
      barangayPhotoInput.value = '';
      barangayPhotoLabel.textContent = 'Click to upload a photo';
      barangayPhotoLabel.classList.remove('is-selected');
      clearBarangayPhotoPreview();
      setSaveStatus(`${savedPin.name} barangay pin ${action === 'update_barangay_pin' ? 'updated' : 'saved'}.`, false);
      marker.openPopup();
    } catch (error) {
      console.error('Error saving barangay pin:', error);
      showBarangayStatus(error.message || 'The barangay pin could not be saved.');
    } finally {
      saveBarangayPinBtn.disabled = false;
      cancelBarangayBtn.disabled = false;
      barangayPhotoInput.disabled = false;
    }
  });

  async function deleteBarangayPin(pin) {
    if (!window.confirm(`Delete the barangay pin for ${pin.name}?`)) return;
    try {
      const response = await fetch('../Cadiz/landmarks_api.php?action=delete_barangay_pin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': window.adminEventsConfig ? window.adminEventsConfig.csrfToken : ''
        },
        body: JSON.stringify({ id: pin.id })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'The barangay pin could not be deleted.');
      }
      const marker = barangayMarkerMap.get(Number(pin.id));
      if (marker) leafletMap.removeLayer(marker);
      barangayMarkerMap.delete(Number(pin.id));
      savedBarangayPins = savedBarangayPins.filter(function(savedPin) {
        return Number(savedPin.id) !== Number(pin.id);
      });
      setSaveStatus(`Deleted barangay pin: ${pin.name}.`, false);
    } catch (error) {
      console.error('Error deleting barangay pin:', error);
      setSaveStatus(error.message || 'The barangay pin could not be deleted.', true);
    }
  }

  cancelBarangayBtn.addEventListener('click', closePendingForms);

  // Cancel button
  cancelBtn.addEventListener('click', () => {
    closePendingForms();
  });

  // Save button
  saveBtn.addEventListener('click', async () => {
    if (!currentLatLng || saveBtn.disabled) return;

    const name = landmarkName.value.trim();
    if (!name) {
      setSaveStatus('Please enter a name for this landmark.');
      landmarkName.focus();
      return;
    }
    saveBtn.disabled = true;
    photoInput.disabled = true;
    try {
      if (pendingPhotoFile) {
        setSaveStatus('Preparing photo…', false);
        landmarkPhoto = await compressLandmarkPhoto(pendingPhotoFile);
      }

      setSaveStatus('Saving landmark…', false);
      const response = await fetch('../Cadiz/landmarks_api.php?action=add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          barangay: currentBarangay || null,
          description: landmarkDesc.value.trim(),
          lat: currentLatLng.lat,
          lng: currentLatLng.lng,
          category: landmarkCategory.value,
          photo: landmarkPhoto
        })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'The landmark could not be saved.');
      }

      const savedLandmark = {
        id: data.id,
        name: name,
        barangay: currentBarangay || null,
        description: landmarkDesc.value.trim(),
        lat: currentLatLng.lat,
        lng: currentLatLng.lng,
        category: landmarkCategory.value,
        photo: data.photo
      };
      clearPendingLandmarkMarker();
      addSavedLandmark(savedLandmark).openPopup();
      closePendingForms();
      setSaveStatus('');
    } catch (error) {
      console.error('Error saving landmark:', error);
      setSaveStatus(error.message || 'The landmark could not be saved. Please try again.');
    } finally {
      saveBtn.disabled = false;
      photoInput.disabled = false;
    }
  });

  // Close modal when clicking outside
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closePendingForms();
    }
  });

  barangayModal.addEventListener('click', function(e) {
    if (e.target === barangayModal && !saveBarangayPinBtn.disabled) closePendingForms();
  });

  document.getElementById('photoUpload').addEventListener('click', () => {
    photoInput.click();
  });

  barangayPhotoUpload.addEventListener('click', () => {
    barangayPhotoInput.click();
  });
  barangayPhotoUpload.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      barangayPhotoInput.click();
    }
  });

  barangayPhotoInput.addEventListener('change', function() {
    const file = barangayPhotoInput.files && barangayPhotoInput.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      barangaySaveStatus.textContent = 'Please choose a JPEG, PNG, or WebP image.';
      barangaySaveStatus.classList.add('is-visible');
      barangaySaveStatus.classList.remove('is-success');
      barangayPhotoInput.value = '';
      return;
    }
    pendingBarangayPhotoFile = file;
    barangayPhoto = null;
    removeBarangayPhoto.checked = false;
    barangayPhotoLabel.textContent = file.name;
    barangayPhotoLabel.classList.add('is-selected');
    clearBarangayPhotoPreview();
    barangayPhotoPreviewUrl = URL.createObjectURL(file);
    barangayPhotoPreview.src = barangayPhotoPreviewUrl;
    barangayPhotoPreview.hidden = false;
    barangaySaveStatus.textContent = 'Photo selected. It will be compressed and saved with the barangay.';
    barangaySaveStatus.classList.add('is-visible', 'is-success');
  });

  photoInput.addEventListener('change', () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSaveStatus('Please choose an image file.');
      photoInput.value = '';
      return;
    }
    pendingPhotoFile = file;
    landmarkPhoto = null;
    const span = document.querySelector('#photoUpload span');
    span.textContent = file.name;
    span.classList.add('is-selected');
    setSaveStatus('Photo selected. It will be compressed and saved with the landmark.', false);
  });

  const backBtn = document.getElementById('backBtn');

  backBtn.addEventListener('click', () => {
    window.location.href = 'admin_dashboard.php';
  });

  loadSavedLandmarks();
  loadSavedBarangayPins();
  loadSavedEventMarkers();
  loadSavedRoadClosures();
  window.setInterval(function () {
    if (document.hidden) return;
    loadSavedLandmarks();
    loadSavedBarangayPins();
    loadSavedEventMarkers();
    loadSavedRoadClosures();
  }, 30000);
