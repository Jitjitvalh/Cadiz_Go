<?php
require_once __DIR__ . '/../Cadiz/session.php';

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    header('Location: index.php');
    exit;
}

if (empty($_SESSION['admin_events_csrf'])) {
    $_SESSION['admin_events_csrf'] = bin2hex(random_bytes(32));
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Google Maps UI - Cadiz City</title>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<link rel="stylesheet" href="../css/admin_map.css">
<link rel="icon" href="../Cadiz/logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/../Cadiz/logo/CGO LOGO.png'); ?>" type="image/png">
</head>
<body>
<div id="map"></div>

<div class="back-btn" id="backBtn">
  <svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
  Back
</div>

<div class="map-hint" id="mapHint">Drag an event or closure marker to move it. Press P to place a barangay pin, or X then click a road to mark it closed. Double-click to add a landmark.<span id="roadClosureStatus" role="status" aria-live="polite"></span></div>
<button type="button" class="road-closure-toggle" id="roadClosureToggle" aria-pressed="false">Mark closed road (X)</button>

<div class="custom-attribution">
  &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors
</div>

<div class="landmark-detail-overlay" id="landmarkDetailOverlay" aria-hidden="true">
  <article class="landmark-detail-card" role="dialog" aria-modal="true" aria-labelledby="landmarkDetailTitle">
    <button type="button" class="landmark-detail-close" id="landmarkDetailClose" aria-label="Close landmark details">&times;</button>
    <img class="landmark-detail-image" id="landmarkDetailImage" src="" alt="">
    <div class="landmark-detail-body">
      <h2 id="landmarkDetailTitle"></h2>
      <p id="landmarkDetailDescription"></p>
      <span class="landmark-detail-category" id="landmarkDetailCategory"></span>
      <span class="landmark-detail-barangay" id="landmarkDetailBarangay"></span>
    </div>
  </article>
</div>

<!-- Add Barangay Form -->
<div class="modal-overlay" id="barangayModal">
  <div class="modal-content barangay-modal-content">
    <div class="modal-header">
      <div class="modal-icon">1</div>
      <div class="modal-header-text">
        <h2>Barangay Details</h2>
        <p>Enter the barangay name, captain, address, and contact number. You can add a landmark afterward.</p>
      </div>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label for="barangayName">Barangay</label>
        <input type="text" id="barangayName" placeholder="Type the barangay name" maxlength="100" required>
      </div>
      <div class="form-group">
        <label for="barangayCaptain">Barangay Captain</label>
        <input type="text" id="barangayCaptain" placeholder="Enter the captain's name" maxlength="150" required>
      </div>
      <div class="form-group">
        <label for="barangayAddress">Address</label>
        <input type="text" id="barangayAddress" placeholder="Enter the barangay hall address" maxlength="255" required>
      </div>
      <div class="form-group">
        <label for="barangayContactNumber">Contact number</label>
        <input type="tel" id="barangayContactNumber" placeholder="Enter a contact number" maxlength="30" required>
      </div>
      <div class="form-group">
        <label for="barangayPhotoInput">Barangay photo <span>(optional, JPEG/PNG/WebP)</span></label>
        <div class="photo-upload" id="barangayPhotoUpload" role="button" tabindex="0" aria-controls="barangayPhotoInput">
          <svg viewBox="0 0 24 24"><path d="M12 12m-3.2 0a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>
          <span id="barangayPhotoLabel">Click to upload a photo</span>
        </div>
        <input id="barangayPhotoInput" type="file" accept="image/jpeg,image/png,image/webp" hidden>
        <img id="barangayPhotoPreview" class="barangay-photo-preview" alt="Selected barangay photo preview" hidden>
        <label id="removeBarangayPhotoLabel" class="remove-barangay-photo-label" hidden>
          <input id="removeBarangayPhoto" type="checkbox">
          Remove current photo
        </label>
      </div>
      <p id="barangaySaveStatus" class="landmark-save-status" role="status" aria-live="polite"></p>
    </div>
    <div class="modal-footer">
      <button class="btn-cancel" id="cancelBarangayBtn" type="button">Cancel</button>
      <button class="btn-save" id="saveBarangayPinBtn" type="button">Save Pin</button>
    </div>
  </div>
</div>

<!-- Add Landmark Form -->
<div class="modal-overlay" id="landmarkModal">
  <div class="modal-content">
    <div class="modal-header">
      <div class="modal-icon">+</div>
      <div class="modal-header-text">
        <h2>Add Landmark</h2>
        <p>Enter the landmark details for this barangay and save.</p>
      </div>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label for="landmarkName">Name</label>
        <input type="text" id="landmarkName" placeholder="e.g. Central Park">
      </div>
      <div class="form-group">
        <label for="landmarkDesc">Description</label>
        <textarea id="landmarkDesc" placeholder="A short note..."></textarea>
      </div>
      <div class="form-group">
        <label for="landmarkCategory">Category</label>
        <select id="landmarkCategory">
          <option value="historical">Historical</option>
          <option value="nature">Nature &amp; Adventure</option>
          <option value="food">Restaurants &amp; Cafés</option>
          <option value="nightlife">Nightlife &amp; Bars</option>
          <option value="culinary_experiences">Culinary Experiences</option>
          <option value="beaches">Beaches</option>
          <option value="shopping">Shopping</option>
          <option value="malls_lifestyle">Malls &amp; Lifestyle Centers</option>
          <option value="crafts_souvenirs">Local Crafts &amp; Souvenirs</option>
          <option value="family_recreation">Family &amp; Recreation</option>
          <option value="relaxation_wellness">Relaxation &amp; Wellness</option>
          <option value="hotel">Hotels &amp; Resorts</option>
          <option value="budget_midrange">Budget &amp; Mid-Range</option>
          <option value="alternative_lodging">Alternative Lodging</option>
          <option value="city_government">City &amp; Municipal Government</option>
          <option value="barangay_directory">Barangay Directory</option>
          <option value="emergency_safety">Emergency &amp; Safety</option>
          <option value="getting_around">Getting Around</option>
        </select>
      </div>
      <div class="form-group">
        <label>Photo</label>
        <div class="photo-upload" id="photoUpload">
          <svg viewBox="0 0 24 24"><path d="M12 12m-3.2 0a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>
          <span>Click to upload a photo</span>
        </div>
      </div>
      <p id="landmarkSaveStatus" class="landmark-save-status" role="status" aria-live="polite"></p>
    </div>
    <div class="modal-footer">
      <button class="btn-cancel" id="cancelBtn" type="button">Cancel</button>
      <button class="btn-save" id="saveBtn" type="button">
        <svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
        Save
      </button>
    </div>
  </div>
</div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>window.adminEventsConfig = <?= json_encode(['csrfToken' => $_SESSION['admin_events_csrf']], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;</script>
<script src="../js/admin_map.js?v=<?= filemtime(__DIR__ . '/../js/admin_map.js') ?>"></script>
</body>
</html>