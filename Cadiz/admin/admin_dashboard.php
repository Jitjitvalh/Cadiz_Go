<?php
require_once __DIR__ . '/../Cadiz/session.php';
require_once __DIR__ . '/../Cadiz/db.php';

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    header('Location: index.php');
    exit;
}

if (empty($_SESSION['admin_events_csrf'])) {
    $_SESSION['admin_events_csrf'] = bin2hex(random_bytes(32));
}
$adminEventsCsrf = $_SESSION['admin_events_csrf'];
$adminName = isset($_SESSION['admin_full_name']) ? $_SESSION['admin_full_name'] : (isset($_SESSION['admin_username']) ? $_SESSION['admin_username'] : 'Administrator');

function adminLandmarkPhotoUrl($photo) {
    if (!is_string($photo) || strpos($photo, 'uploads/landmarks/') !== 0) return $photo;
    $projectUrlPath = str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '')));
    return rtrim($projectUrlPath, '/') . '/Cadiz/image.php?path=' . rawurlencode($photo);
}

$visibleFeedbackCondition = "(EXISTS (
    SELECT 1
    FROM landmarks l
    WHERE LOWER(TRIM(l.name)) = LOWER(TRIM(f.place_name))
      AND LOWER(TRIM(l.category)) NOT IN ('emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety')
))";

$avgRating = 0;
$totalFeedbackCount = 0;
$landmarkRatingLeaderboard = [];
$recentFeedbacks = [];
$allFeedbacks = [];
if ($feedbackTableAvailable) {
    $avgRatingStmt = $pdo->query("SELECT AVG(f.rating) as avg_r FROM $feedbackTableSql f WHERE $visibleFeedbackCondition");
    $avgRatingRow = $avgRatingStmt->fetch();
    $avgRating = isset($avgRatingRow['avg_r']) && $avgRatingRow['avg_r'] !== null ? (float)$avgRatingRow['avg_r'] : 0;

    $feedbackCountStmt = $pdo->query("SELECT COUNT(*) as count_f FROM $feedbackTableSql f WHERE $visibleFeedbackCondition");
    $totalFeedbackCount = (int)$feedbackCountStmt->fetchColumn();

    $landmarkRatingLeaderboard = $pdo->query(
        "SELECT TRIM(f.place_name) AS name,
                COUNT(*) AS rating_count,
                AVG(f.rating) AS average_rating,
                l.photo AS photo
         FROM $feedbackTableSql f
         LEFT JOIN landmarks l ON LOWER(TRIM(l.name)) = LOWER(TRIM(f.place_name))
         WHERE f.place_name IS NOT NULL
           AND TRIM(f.place_name) <> ''
           AND LOWER(TRIM(f.place_name)) <> 'general feedback'
           AND EXISTS (
               SELECT 1
               FROM landmarks l
               WHERE LOWER(TRIM(l.name)) = LOWER(TRIM(f.place_name))
                 AND LOWER(TRIM(l.category)) NOT IN ('emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety')
           )
         GROUP BY TRIM(f.place_name), l.photo
         ORDER BY rating_count DESC, average_rating DESC, name ASC
         LIMIT 10"
    )->fetchAll(PDO::FETCH_ASSOC);
    foreach ($landmarkRatingLeaderboard as &$leaderboardLandmark) {
        $leaderboardLandmark['photo'] = adminLandmarkPhotoUrl($leaderboardLandmark['photo'] ?? null);
    }
    unset($leaderboardLandmark);
}

$userCountStmt = $pdo->query("SELECT COUNT(*) FROM users");
$userCount = (int)$userCountStmt->fetchColumn();

$landmarkCountStmt = $pdo->query("SELECT COUNT(*) FROM landmarks");
$landmarkCount = (int)$landmarkCountStmt->fetchColumn();

$landmarkCategoryCounts = array_fill_keys(['historical', 'shopping', 'beaches', 'restaurants', 'nightlife', 'culinary_experiences', 'nature', 'malls_lifestyle', 'crafts_souvenirs', 'family_recreation', 'relaxation_wellness', 'hotel', 'budget_midrange', 'alternative_lodging', 'city_government', 'barangay_directory', 'emergency_safety', 'getting_around'], 0);
$landmarkCategoryCountStmt = $pdo->query("SELECT LOWER(category) AS category, COUNT(*) AS total FROM landmarks GROUP BY LOWER(category)");
foreach ($landmarkCategoryCountStmt->fetchAll(PDO::FETCH_ASSOC) as $categoryCount) {
    $category = $categoryCount['category'] === 'beach' ? 'beaches' : $categoryCount['category'];
    if ($category === 'food' || $category === 'restaurant' || $category === 'restaurants') {
        $category = 'restaurants';
    }
    if (isset($landmarkCategoryCounts[$category])) {
        $landmarkCategoryCounts[$category] += (int)$categoryCount['total'];
    }
}
$barangayCountStmt = $pdo->query("SELECT COUNT(*) FROM barangay_pins");
$landmarkCategoryCounts['barangay_directory'] = (int)$barangayCountStmt->fetchColumn();

$landmarkCategories = [
    'historical' => 'Historical & Cultural Heritage',
    'shopping' => 'Shopping',
    'beaches' => 'Beaches & Coastal Spots',
    'restaurants' => 'Restaurants & Cafés',
    'nightlife' => 'Nightlife & Bars',
    'culinary_experiences' => 'Culinary Experiences',
    'nature' => 'Nature & Adventure',
    'malls_lifestyle' => 'Malls & Lifestyle Centers',
    'crafts_souvenirs' => 'Local Crafts & Souvenirs',
    'family_recreation' => 'Family & Recreation',
    'relaxation_wellness' => 'Relaxation & Wellness',
    'hotel' => 'Hotels & Resorts',
    'budget_midrange' => 'Budget & Mid-Range',
    'alternative_lodging' => 'Alternative Lodging',
    'city_government' => 'City & Municipal Government',
    'barangay_directory' => 'Barangay Directory',
    'emergency_safety' => 'Emergency & Safety',
    'getting_around' => 'Getting Around',
];
$dashboardCategoryGroups = [
    [
        'title' => 'Core Tourism & Sightseeing',
        'description' => 'Heritage, beaches, and nature',
        'categories' => ['historical', 'beaches', 'nature'],
    ],
    [
        'title' => 'Food, Dining & Entertainment',
        'description' => 'Restaurants, nightlife, and local flavors',
        'categories' => ['restaurants', 'nightlife', 'culinary_experiences'],
    ],
    [
        'title' => 'Shopping & Leisure',
        'description' => 'Malls, crafts, family fun, and wellness',
        'categories' => ['shopping', 'malls_lifestyle', 'crafts_souvenirs', 'family_recreation', 'relaxation_wellness'],
    ],
    [
        'title' => 'Accommodations',
        'description' => 'Hotels, resorts, and other stays',
        'categories' => ['hotel', 'budget_midrange', 'alternative_lodging'],
    ],
    [
        'title' => 'Civic Directory & Public Services',
        'description' => 'Government, barangays, and safety',
        'categories' => ['city_government', 'barangay_directory', 'emergency_safety'],
    ],
    [
        'title' => 'Practical Travel Essentials',
        'description' => 'Transportation and travel tips',
        'categories' => ['getting_around'],
    ],
];

if ($feedbackTableAvailable) {
    $recentFeedbackStmt = $pdo->query(
        "SELECT f.*, COALESCE(u.full_name, legacy.full_name, f.user_name) AS display_name,
                COALESCE(u.username, legacy.username, '') AS username
         FROM $feedbackTableSql f
         LEFT JOIN users u ON u.id = f.user_id
         LEFT JOIN users legacy ON legacy.full_name = f.user_name
         WHERE $visibleFeedbackCondition
         ORDER BY f.created_at DESC LIMIT 4"
    );
    $recentFeedbacks = $recentFeedbackStmt->fetchAll();

    $allFeedbackStmt = $pdo->query(
        "SELECT f.*, COALESCE(u.full_name, legacy.full_name, f.user_name) AS display_name,
                COALESCE(u.username, legacy.username, '') AS username,
                lf.photo AS landmark_photo
         FROM $feedbackTableSql f
         LEFT JOIN users u ON u.id = f.user_id
         LEFT JOIN users legacy ON legacy.full_name = f.user_name
         LEFT JOIN landmarks lf ON LOWER(TRIM(lf.name)) = LOWER(TRIM(f.place_name))
         WHERE $visibleFeedbackCondition
         ORDER BY f.created_at DESC"
    );
    $allFeedbacks = $allFeedbackStmt->fetchAll();
    foreach ($allFeedbacks as &$feedbackEntry) {
        $feedbackEntry['landmark_photo'] = adminLandmarkPhotoUrl($feedbackEntry['landmark_photo'] ?? null);
    }
    unset($feedbackEntry);
}

$visitorTypeStmt = $pdo->query(
    "SELECT SUM(user_id > 0) AS registered, SUM(user_id = 0) AS guest
     FROM page_views WHERE visited_at >= CURDATE() - INTERVAL 6 DAY"
);
$visitorTypeRow = $visitorTypeStmt->fetch();
$visitorTypes = [
    'registered' => (int)($visitorTypeRow['registered'] ?? 0),
    'guest' => (int)($visitorTypeRow['guest'] ?? 0),
];

$weeklyActivity = [];
for ($dayOffset = 6; $dayOffset >= 0; $dayOffset--) {
    $day = date('Y-m-d', strtotime("-$dayOffset days"));
    $weeklyActivity[$day] = [
        'label' => date('D', strtotime($day)),
        'value' => 0,
    ];
}
$weeklyActivityStmt = $pdo->query(
    "SELECT DATE(visited_at) AS visit_date, COUNT(*) AS total
     FROM page_views
     WHERE visited_at >= CURDATE() - INTERVAL 6 DAY
     GROUP BY DATE(visited_at)"
);
foreach ($weeklyActivityStmt->fetchAll() as $activity) {
    $day = $activity['visit_date'];
    if (isset($weeklyActivity[$day])) {
        $weeklyActivity[$day]['value'] = (int)$activity['total'];
    }
}

function renderStars($rating) {
    $html = '<span class="stars">';

    $r = is_numeric($rating) ? (int)$rating : 0;

    if ($r < 0) $r = 0;
    if ($r > 5) $r = 5;

    for ($i = 1; $i <= 5; $i++) {
        if ($i <= $r) {
            $html .= '<i class="fas fa-star star-filled" style="color: #ffc107; margin-right: 2px;"></i>';
        } else {
            $html .= '<i class="far fa-star star-empty" style="color: #ccc; margin-right: 2px;"></i>';
        }
    }

    $html .= '</span>';
    return $html;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Cadiz Go Admin | Dashboard</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <link rel="stylesheet" href="../css/admin_dashboard.css">
    <link rel="icon" href="../cadiz/logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/../cadiz/logo/CGO LOGO.png'); ?>" type="image/png">
</head>
<body>

    <div class="overlay" id="overlay"></div>

    <aside class="sidebar" id="sidebar">
        <button class="logo sidebar-toggle" id="sidebarToggle" type="button" aria-label="Expand navigation" aria-expanded="false">
            <i class="fas fa-bars" aria-hidden="true"></i>
        </button>

        <nav class="nav">
            <a href="#page-dashboard" class="nav-item active" data-page="dashboard">
                <i class="fas fa-th-large" aria-hidden="true"></i><span class="nav-item-label">Dashboard</span>
            </a>
            <a href="users.php" class="nav-item">
                <i class="fas fa-users" aria-hidden="true"></i><span class="nav-item-label">Users</span>
            </a>
            <a href="#page-map" class="nav-item" data-page="map">
                <i class="fas fa-map-pin" aria-hidden="true"></i><span class="nav-item-label">Map</span>
            </a>
            <a href="#page-events" class="nav-item" data-page="events">
                <i class="fas fa-calendar-alt" aria-hidden="true"></i><span class="nav-item-label">Events</span>
            </a>
            <a href="#page-chat" class="nav-item" data-page="chat">
                <i class="fas fa-comments" aria-hidden="true"></i><span class="nav-item-label">Chat</span>
                <span id="chatUnreadBadge" style="display:none;background:#ef4444;color:#fff;font-size:11px;font-weight:700;padding:1px 7px;border-radius:30px;margin-left:auto;min-width:20px;text-align:center;transition:transform 0.15s ease;">0</span>
            </a>
            <a href="#page-feedback" class="nav-item" data-page="feedback">
                <i class="fas fa-comment-dots" aria-hidden="true"></i><span class="nav-item-label">Feedback</span>
            </a>
            <a href="#page-ratings" class="nav-item" data-page="ratings">
                <i class="fas fa-star" aria-hidden="true"></i><span class="nav-item-label">Landmark Ratings</span>
            </a>
        </nav>

        <div class="nav-footer">
            <a href="logout.php" class="nav-item" id="adminLogoutBtn">
                <i class="fas fa-sign-out-alt" aria-hidden="true"></i><span class="nav-item-label">Log Out</span>
            </a>
        </div>
    </aside>

    <main class="main" id="main">

        <div class="topbar">
            <div class="topbar-left">
                <h1 id="pageTitle">Dashboard</h1>
            </div>
            <div class="topbar-right">
                <span class="date"><i class="far fa-calendar-alt" style="margin-right:6px;"></i> <?= date('F j, Y') ?></span>
                <div class="avatar" title="<?= htmlspecialchars($adminName) ?>"><?= strtoupper(substr($adminName, 0, 1)) ?></div>
                <span style="font-weight:600; color:#0a0a23; margin-left:4px; font-size:15px;"><?= htmlspecialchars($adminName) ?></span>
            </div>
        </div>

        <!-- ========== DASHBOARD ========== -->
        <section class="page-section active" id="page-dashboard">
            <?php if (!$feedbackTableAvailable): ?>
                <div role="alert" style="margin-bottom:16px;padding:12px 16px;border-radius:8px;background:#fff3cd;color:#664d03;">
                    Feedback data is temporarily unavailable because its database tablespace needs repair. Other dashboard data remains available.
                </div>
            <?php endif; ?>
            <div class="stats-grid">
                <a href="users.php" class="stat-card users-stat-card" aria-label="View registered users">
                    <div class="label"><i class="fas fa-users"></i> Users</div>
                    <div class="value" id="liveUserCount"><?= number_format($userCount) ?></div>
                    <span class="change">Registered users</span>
                </a>
                <div class="stat-card">
                    <div class="label"><i class="fas fa-map-marker-alt"></i> Landmarks</div>
                    <div class="value" id="landmarkCount"><?= number_format($landmarkCount) ?></div>
                    <span class="change">Listed landmarks</span>
                </div>
                <button type="button" class="stat-card rating-stat-card" id="openLandmarkRatings" aria-label="Open landmark ratings">
                    <div class="label"><i class="fas fa-star"></i> Rating</div>
                    <div class="value"><?= number_format($avgRating, 1) ?></div>
                    <span class="change"><i class="fas fa-star"></i> Average feedback</span>
                </button>
            </div>

            <section class="dashboard-categories" aria-labelledby="dashboardCategoriesTitle">
                <div class="dashboard-categories-heading">
                    <h2 id="dashboardCategoriesTitle">Explore by Category</h2>
                    <p>Select a category to see its subcategories.</p>
                </div>
                <div class="dashboard-category-grid">
                    <?php foreach ($dashboardCategoryGroups as $groupIndex => $group): ?>
                        <?php $subcategoryPanelId = 'dashboardSubcategories' . $groupIndex; ?>
                        <?php $groupLandmarkCount = array_sum(array_map(function ($category) use ($landmarkCategoryCounts) { return $landmarkCategoryCounts[$category]; }, $group['categories'])); ?>
                        <article class="dashboard-category-card">
                            <button type="button" class="dashboard-category-toggle" aria-expanded="false" aria-controls="<?= htmlspecialchars($subcategoryPanelId) ?>">
                                <span class="dashboard-category-copy">
                                    <strong><?= htmlspecialchars($group['title']) ?></strong>
                                    <small><?= htmlspecialchars($group['description']) ?></small>
                                    <span class="dashboard-category-count" data-category-group-count="<?= htmlspecialchars(implode(',', $group['categories'])) ?>"><?= number_format($groupLandmarkCount) ?> listings</span>
                                </span>
                            </button>
                            <div class="dashboard-subcategory-list" id="<?= htmlspecialchars($subcategoryPanelId) ?>" hidden>
                                <?php foreach ($group['categories'] as $category): ?>
                                    <?php $details = $landmarkCategories[$category]; ?>
                                    <button type="button" class="category-stat-card" data-category="<?= htmlspecialchars($category) ?>" aria-label="View <?= htmlspecialchars($details) ?> landmarks">
                                        <span><?= htmlspecialchars($details) ?></span>
                                        <span class="category-subcategory-count"><span data-category-count="<?= htmlspecialchars($category) ?>"><?= number_format($landmarkCategoryCounts[$category]) ?></span> <?= $category === 'barangay_directory' ? 'barangays' : 'landmarks' ?></span>
                                    </button>
                                <?php endforeach; ?>
                            </div>
                        </article>
                    <?php endforeach; ?>
                </div>
            </section>

            <div class="charts-row">
                <div class="chart-card">
                    <h3>Weekly Activity <span>Last 7 days</span></h3>
                    <div class="chart-placeholder" id="barChart"></div>
                </div>
                <div class="chart-card">
                    <h3>Visitor Type <span>Last 7 days</span></h3>
                    <div class="doughnut-placeholder">
                        <div class="doughnut-svg"></div>
                        <div class="doughnut-legend" id="visitorTypeLegend">
                            <div class="item"><span class="dot"></span> Registered &nbsp; 0</div>
                            <div class="item"><span class="dot gray"></span> Guest &nbsp; 0</div>
                        </div>
                    </div>
                </div>
            </div>

        </section>

        <!-- ========== LANDMARK RATINGS ========== -->
        <section class="page-section" id="page-ratings">
            <section class="ratings-leaderboard" aria-labelledby="ratingsLeaderboardTitle">
                <div class="ratings-leaderboard-header">
                    <div>
                        <span class="category-page-eyebrow">LANDMARK RATINGS</span>
                        <h2 id="ratingsLeaderboardTitle">Landmark with the most ratings</h2>
                        <p id="ratingsLeaderboardSummary"><?php if ($landmarkRatingLeaderboard): $leader = $landmarkRatingLeaderboard[0]; ?><?= htmlspecialchars($leader['name'], ENT_QUOTES, 'UTF-8') ?> has the most ratings: <?= number_format((int)$leader['rating_count']) ?> <?= (int)$leader['rating_count'] === 1 ? 'rating' : 'ratings' ?>.<?php else: ?>No landmark has received ratings yet.<?php endif; ?></p>
                    </div>
                </div>
                <ol id="ratingsLeaderboard" class="ratings-leaderboard-list" aria-live="polite">
                    <?php if (!$landmarkRatingLeaderboard): ?>
                        <li class="ratings-leaderboard-empty">No landmark ratings yet.</li>
                    <?php else: ?>
                        <?php foreach ($landmarkRatingLeaderboard as $rank => $landmark): ?>
                            <li class="ratings-leaderboard-item clickable<?= $rank === 0 ? ' is-leader' : '' ?>" data-place-name="<?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?>" role="button" tabindex="0" aria-label="See users who rated <?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?>">
                                <span class="ratings-leaderboard-rank"><?= $rank + 1 ?></span>
                                <div class="ratings-leaderboard-details">
                                    <strong class="ratings-leaderboard-name">
                                        <?= htmlspecialchars($landmark['name'], ENT_QUOTES, 'UTF-8') ?>
                                        <?php if ($rank === 0): ?><span class="ratings-leaderboard-badge">Most rated</span><?php endif; ?>
                                    </strong>
                                    <span class="ratings-leaderboard-average">★ <?= number_format((float)$landmark['average_rating'], 1) ?> average</span>
                                </div>
                                <span class="ratings-leaderboard-count">
                                    <?= number_format((int)$landmark['rating_count']) ?>
                                    <?= (int)$landmark['rating_count'] === 1 ? 'rating' : 'ratings' ?>
                                </span>
                            </li>
                        <?php endforeach; ?>
                    <?php endif; ?>
                </ol>
            </section>
        </section>

        <!-- ========== EVENTS ========== -->
        <section class="page-section" id="page-events">
            <section class="events-calendar-card" aria-labelledby="eventsCalendarTitle">
                <div class="events-calendar-header">
                    <div>
                        <span class="category-page-eyebrow">CADIZ GO EVENTS</span>
                        <h2 id="eventsCalendarTitle">Upcoming events</h2>
                        <p>Select a date to view or add an event. Use the event list to place or update its map marker.</p>
                    </div>
                    <div class="calendar-month-controls">
                        <button type="button" class="calendar-nav-btn" id="calendarPreviousMonth" aria-label="Previous month">&lsaquo;</button>
                        <strong id="calendarMonthLabel" aria-live="polite"></strong>
                        <button type="button" class="calendar-nav-btn" id="calendarNextMonth" aria-label="Next month">&rsaquo;</button>
                    </div>
                </div>
                <div class="events-calendar-layout">
                    <div class="calendar-grid" id="eventsCalendar" aria-label="Event calendar"></div>
                    <div class="calendar-event-panel">
                        <h3 id="selectedEventDate">Select a date</h3>
                        <section class="event-editor-section" aria-labelledby="eventEditorTitle">
                            <h4 id="eventEditorTitle" class="event-section-title">Add an event</h4>
                            <form id="eventCreateForm" class="event-create-form">
                                <label for="eventTitle">Event name</label>
                                <input id="eventTitle" name="title" type="text" maxlength="160" required placeholder="e.g. Cadiz City Fiesta">
                                <label for="eventDate">Date</label>
                                <input id="eventDate" name="event_date" type="date" required>
                                <label for="eventTime">Time <span>(optional)</span></label>
                                <input id="eventTime" name="event_time" type="time">
                                <label for="eventLocation">Location <span>(optional)</span></label>
                                <input id="eventLocation" name="location" type="text" maxlength="160" placeholder="Venue">
                                <label for="eventDescription">Details <span>(optional)</span></label>
                                <textarea id="eventDescription" name="description" rows="3" placeholder="Share details about this event"></textarea>
                                <label for="eventImage">Event image <span>(optional, JPEG/PNG/WebP up to 5 MB)</span></label>
                                <input id="eventImage" name="image" type="file" accept="image/jpeg,image/png,image/webp">
                                <img id="eventImagePreview" class="event-image-preview" alt="Selected event image preview" hidden>
                                <label id="eventRemoveImageLabel" class="event-remove-image-label" hidden>
                                    <input id="eventRemoveImage" name="remove_image" type="checkbox" value="1">
                                    Remove current image
                                </label>
                                <p class="event-form-hint">You can place or update the event marker from the event list.</p>
                                <button type="submit" class="action-btn" id="saveEventButton">Add event</button>
                                <button type="button" class="action-btn secondary" id="cancelEventEditButton" hidden>Cancel edit</button>
                                <p id="eventFormMessage" class="event-form-message" role="status" aria-live="polite"></p>
                            </form>
                        </section>
                    </div>
                </div>
                <section class="selected-date-event-section" aria-labelledby="selectedDateEventsTitle">
                    <h4 id="selectedDateEventsTitle" class="event-section-title">Events on this date</h4>
                    <div id="selectedDateEvents" class="selected-date-events" aria-live="polite">Loading events...</div>
                </section>
            </section>
        </section>

        <!-- ========== LANDMARK CATEGORY ========== -->
        <section class="page-section" id="page-category">
            <div class="category-page">
                <div class="category-page-header">
                    <div>
                        <span class="category-page-eyebrow">EXPLORE CADIZ</span>
                        <h2 id="categoryPageTitle">Historical</h2>
                        <p id="categoryPageDescription">Landmarks in this category.</p>
                    </div>
                    <div class="category-page-header-actions">
                        <span class="category-landmark-total" id="categoryLandmarkTotal">0 landmarks</span>
                        <button type="button" class="action-btn secondary" id="backToDashboard">
                            <i class="fas fa-arrow-left"></i> Back to Dashboard
                        </button>
                    </div>
                </div>
                <div id="categoryLandmarkList" class="category-landmark-list" aria-live="polite"></div>
            </div>
        </section>

        <!-- ========== MAP ========== -->
        <section class="page-section" id="page-map">
            <div class="app">
                <div class="map-wrapper">
                    <div id="map"></div>
                    <div class="coords-display" id="coordsDisplay">
                        <i class="fas fa-crosshairs"></i>
                        <span id="coordLat">10.9489</span><span class="coord-sep">,</span>
                        <span id="coordLng">123.3037</span>
                        <span style="opacity:0.4;margin-left:6px;font-weight:300;">&bull; Cadiz City</span>
                    </div>
                </div>

                <div class="toolbar">
                    <button class="btn btn-add" id="btnAdd" type="button" aria-label="Add a tourist spot">
                        <i class="fas fa-plus"></i> <span id="btnAddLabel">Add Tourist Spot</span>
                    </button>
                </div>
            </div>

            <div class="modal-overlay" id="modalOverlay">
                <div class="modal" id="modalContent">
                    <h2 id="modalTitle"><i class="fas fa-location-dot"></i> Landmark</h2>
                    <p class="subtitle" id="modalSubtitle">Fill in the details.</p>
                    <div class="form-group">
                        <label for="landmarkName">Name</label>
                        <input type="text" id="landmarkName" placeholder="e.g. Central Park" maxlength="50" />
                    </div>
                    <div class="form-group">
                        <label for="landmarkDesc">Description</label>
                        <textarea id="landmarkDesc" placeholder="A short note…" maxlength="140"></textarea>
                    </div>
                    <div class="form-group">
                        <label for="landmarkCategory">Category</label>
                        <select id="landmarkCategory" style="width: 100%; border: 1px solid #d1d9e6; border-radius: 8px; padding: 8px 12px; font-size: 14px; outline: none; background: #fff;">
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
                        <div class="photo-upload-area" id="photoUploadArea">
                            <div class="upload-icon"><i class="fas fa-camera"></i></div>
                            <div class="upload-text">Click to upload a photo</div>
                            <input type="file" id="photoInput" accept="image/*" />
                        </div>
                        <div class="photo-preview" id="photoPreview">
                            <img id="previewImage" src="" alt="Preview" />
                            <button class="remove-photo" id="removePhotoBtn" type="button">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                    <div class="modal-actions">
                        <button class="btn btn-secondary" id="modalCancel">Cancel</button>
                        <button class="btn btn-primary" id="modalSave">
                            <i class="fas fa-check"></i> Save
                        </button>
                    </div>
                </div>
            </div>

            <div class="barangay-edit-overlay" id="barangayEditOverlay" hidden>
                <form class="barangay-edit-modal" id="barangayEditForm">
                    <h2>Edit Barangay Pin</h2>
                    <label for="barangayEditName">Barangay name</label>
                    <input id="barangayEditName" type="text" maxlength="100" required>
                    <label for="barangayEditCaptain">Barangay captain</label>
                    <input id="barangayEditCaptain" type="text" maxlength="150" required>
                    <label for="barangayEditAddress">Address</label>
                    <input id="barangayEditAddress" type="text" maxlength="255" required>
                    <label for="barangayEditContactNumber">Contact number</label>
                    <input id="barangayEditContactNumber" type="tel" maxlength="30" required>
                    <label for="barangayEditPhoto">Barangay photo <span>(optional)</span></label>
                    <input id="barangayEditPhoto" type="file" accept="image/jpeg,image/png,image/webp">
                    <img id="barangayEditPhotoPreview" alt="Barangay photo preview" hidden>
                    <label class="barangay-edit-remove-photo" id="barangayEditRemovePhotoLabel" hidden>
                        <input id="barangayEditRemovePhoto" type="checkbox">
                        Remove current photo
                    </label>
                    <p id="barangayEditMessage" role="status" aria-live="polite"></p>
                    <div class="barangay-edit-actions">
                        <button type="button" class="btn btn-secondary" id="barangayEditCancel">Cancel</button>
                        <button type="submit" class="btn btn-primary" id="barangayEditSave">Save changes</button>
                    </div>
                </form>
            </div>

            <div class="toast-container" id="toastContainer"></div>
        </section>

        <!-- ========== CHAT ========== -->
        <section class="page-section" id="page-chat">
            <div class="chat-app">
                <!-- User List -->
                <div class="chat-user-list">
                    <div class="list-header">
                        <span><i class="fas fa-comments" style="margin-right:8px;"></i> Live Chats</span>
                        <span id="chatUserCount" style="font-size:12px;background:#4f46e5;color:#fff;padding:2px 8px;border-radius:20px;">0</span>
                    </div>
                    <div style="padding:10px 12px;">
                        <input id="chatUserSearch" type="text" placeholder="Search user…" style="width:100%;border:1px solid #e0e7ef;border-radius:8px;padding:6px 10px;font-size:13px;outline:none;">
                    </div>
                    <div style="overflow-y:auto;flex:1;" id="userListContainer">
                        <div style="text-align:center;padding:30px;color:#8a95a8;font-size:13px;">
                            <i class="fas fa-spinner fa-spin" style="font-size:20px;"></i><br>Loading users…
                        </div>
                    </div>
                </div>

                <!-- Chat Window -->
                <div class="chat-window" id="chatWindow">
                    <!-- Chat Header -->
                    <div class="chat-header" id="chatHeader">
                        <div class="avatar" id="chatAvatar" style="background:#4f46e5;">?</div>
                        <div class="user-details">
                            <span class="name" id="chatName">Select a user</span>
                            <span class="email" id="chatEmail">to see their messages</span>
                            <span class="status-text" id="chatStatus" style="color:#22c55e;">
                                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;margin-right:4px;"></span>
                                Live
                            </span>
                        </div>
                        <div class="user-actions">
                            <button title="Refresh" id="refreshChatBtn"><i class="fas fa-sync-alt"></i></button>
                        </div>
                    </div>

                    <!-- Messages -->
                    <div class="chat-messages" id="chatMessages">
                        <div class="chat-empty" id="chatEmpty">
                            <i class="fas fa-comment-dots"></i>
                            <h3>Select a user</h3>
                            <p>Pick a user from the left panel to view their live chat.</p>
                        </div>
                    </div>

                    <!-- Admin Reply Input -->
                    <div class="chat-input" id="chatInputArea">
                        <input type="text" id="adminChatInput" placeholder="Type a reply to user…" disabled />
                        <button id="adminSendBtn" disabled><i class="fas fa-paper-plane"></i></button>
                    </div>
                </div>
            </div>
        </section>

        <script>
        // ── Admin Live Chat JS ─────────────────────────────────────────────
        (function () {
            var adminName      = <?= json_encode($adminName) ?>;
            var activeUserId   = null;
            var activeUserName = '';
            var lastMsgId      = 0;
            var pollTimer      = null;
            var allUsers       = [];
            var chatChannel    = ('BroadcastChannel' in window) ? new BroadcastChannel('cadizgo-live-chat') : null;
            if (chatChannel) {
                chatChannel.addEventListener('message', function () {
                    loadUsers();
                    if (activeUserId) loadHistory(false);
                });
            }

            var userListEl    = document.getElementById('userListContainer');
            var chatMsgEl     = document.getElementById('chatMessages');
            var chatEmptyEl   = document.getElementById('chatEmpty');
            var chatNameEl    = document.getElementById('chatName');
            var chatEmailEl   = document.getElementById('chatEmail');
            var chatAvatarEl  = document.getElementById('chatAvatar');
            var adminInput    = document.getElementById('adminChatInput');
            var adminSendBtn  = document.getElementById('adminSendBtn');
            var userCountEl   = document.getElementById('chatUserCount');
            var searchEl      = document.getElementById('chatUserSearch');
            var refreshBtn    = document.getElementById('refreshChatBtn');

            // ── Helpers ──────────────────────────────────────────────────────
            function esc(s) {
                return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
            }
            function fmtTime(ts) {
                if (!ts) return '';
                var d = new Date(ts.replace(' ','T'));
                return d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) +
                       ' · ' + d.toLocaleDateString([],{month:'short',day:'numeric'});
            }
            function avatarLetter(name) {
                return name ? name.charAt(0).toUpperCase() : '?';
            }
            var colors = ['#4f46e5','#7c3aed','#0891b2','#059669','#d97706','#dc2626'];
            function avatarColor(uid) {
                return colors[uid % colors.length];
            }

        // ── Load user list ───────────────────────────────────────────────
            function loadUsers() {
                fetch('../Cadiz/chat_api.php?action=users')
                .then(function(r){return r.json();})
                .then(function(data){
                    if (!data.success) return;
                    allUsers = data.users || [];
                    userCountEl.textContent = allUsers.length;
                    renderUserList(allUsers);
                });
            }

            function renderUserList(users) {
                if (!users.length) {
                    userListEl.innerHTML = '<div style="text-align:center;padding:30px;color:#8a95a8;font-size:13px;"><i class="fas fa-inbox" style="font-size:24px;margin-bottom:8px;display:block;"></i>No users yet</div>';
                    return;
                }
                var html = '';
                users.forEach(function(u){
                    var isActive = u.user_id == activeUserId;
                    html += '<div class="user-item' + (isActive ? ' active-user' : '') + '" data-uid="' + u.user_id + '" data-name="' + esc(u.user_name) + '" style="display:flex;align-items:center;gap:10px;padding:12px 14px;cursor:pointer;border-bottom:1px solid #f0f2f7;transition:background 0.15s;' + (isActive ? 'background:#f0eeff;' : '') + '">' +
                        '<div style="width:40px;height:40px;border-radius:50%;background:' + avatarColor(parseInt(u.user_id)) + ';color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:16px;flex-shrink:0;">' + avatarLetter(u.user_name) + '</div>' +
                        '<div style="flex:1;min-width:0;">' +
                            '<div style="font-weight:600;font-size:14px;color:#1e2636;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(u.user_name) + '</div>' +
                            '<div style="font-size:12px;color:#8a95a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + (u.last_msg_text ? esc(u.last_msg_text) : (u.msg_count + ' messages')) + '</div>' +
                        '</div>' +
                        '<div style="font-size:11px;color:#b0b8c9;white-space:nowrap;">' + (u.last_msg ? fmtTime(u.last_msg).split(' · ')[1] : '') + '</div>' +
                    '</div>';
                });
                userListEl.innerHTML = html;

                userListEl.querySelectorAll('.user-item').forEach(function(el){
                    el.addEventListener('click', function(){
                        selectUser(parseInt(el.dataset.uid), el.dataset.name);
                    });
                    el.addEventListener('mouseover', function(){ if(!el.classList.contains('active-user')) el.style.background='#f8f9fe'; });
                    el.addEventListener('mouseout',  function(){ if(!el.classList.contains('active-user')) el.style.background=''; });
                });
            }

            // ── Select a user to chat ────────────────────────────────────────
            function selectUser(uid, name) {
                activeUserId   = uid;
                activeUserName = name;
                lastMsgId      = 0;

                chatNameEl.textContent   = name;
                chatEmailEl.textContent  = 'User ID: ' + uid;
                chatAvatarEl.textContent = avatarLetter(name);
                chatAvatarEl.style.background = avatarColor(uid);

                adminInput.disabled    = false;
                adminSendBtn.disabled  = false;
                adminInput.placeholder = 'Reply to ' + name + '…';

                // Clear messages area
                chatMsgEl.innerHTML = '';
                chatEmptyEl && chatMsgEl.appendChild(chatEmptyEl);
                chatEmptyEl.style.display = 'none';

                // Load full history then start polling
                loadHistory(true);
                renderUserList(allUsers); // refresh to show active
                startPoll();
            }

            // ── Load message history ─────────────────────────────────────────
            function loadHistory(full) {
                if (!activeUserId) return;
                var after = full ? 0 : lastMsgId;
                fetch('../Cadiz/chat_api.php?action=history&user_id=' + activeUserId + '&after=' + after)
                .then(function(r){return r.json();})
                .then(function(data){
                    if (!data.success || !data.messages.length) return;
                    if (full) {
                        // Remove spinner/empty
                        chatMsgEl.querySelectorAll('.admin-chat-msg').forEach(function(m){m.remove();});
                    }
                    data.messages.forEach(function(m){
                        if (m.id > lastMsgId) {
                            appendAdminMsg(m);
                            lastMsgId = m.id;
                        }
                    });
                });
            }

            function appendAdminMsg(m) {
                var isUser = m.sender === 'user';
                var div = document.createElement('div');
                div.className = 'admin-chat-msg';
                div.style.cssText = 'display:flex;align-items:flex-end;gap:8px;margin-bottom:12px;' + (isUser ? '' : 'flex-direction:row-reverse;');
                div.innerHTML =
                    '<div style="width:32px;height:32px;border-radius:50%;background:' + (isUser ? avatarColor(activeUserId) : '#4f46e5') + ';color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;" title="' + esc(isUser ? activeUserName : adminName) + '">' +
                        (isUser ? avatarLetter(activeUserName) : avatarLetter(adminName)) +
                    '</div>' +
                    '<div style="max-width:70%;">' +
                        '<div style="font-size:11px; font-weight:600; color:#5b677b; margin-bottom:4px; margin-left:4px; margin-right:4px; text-align:' + (isUser ? 'left' : 'right') + ';">' + esc(isUser ? activeUserName : adminName) + '</div>' +
                        '<div style="background:' + (isUser ? '#f0f2f7' : '#4f46e5') + ';color:' + (isUser ? '#1e2636' : '#fff') + ';padding:10px 14px;border-radius:' + (isUser ? '16px 16px 16px 4px' : '16px 16px 4px 16px') + ';font-size:14px;line-height:1.45;">' + esc(m.message) + '</div>' +
                        '<div style="font-size:11px;color:#b0b8c9;margin-top:4px;text-align:' + (isUser ? 'left' : 'right') + ';">' + fmtTime(m.created_at) + '</div>' +
                    '</div>';
                chatMsgEl.appendChild(div);
                chatMsgEl.scrollTop = chatMsgEl.scrollHeight;
            }

            // ── Polling ──────────────────────────────────────────────────────
            function startPoll() {
                if (pollTimer) clearInterval(pollTimer);
                pollTimer = setInterval(function(){
                    loadHistory(false);
                    loadUsers(); // refresh user list counts
                }, 700);
            }

            // ── Admin sends reply ────────────────────────────────────────────
            function adminReply() {
                var msg = adminInput.value.trim();
                if (!msg || !activeUserId) return;
                adminInput.value = '';
                adminSendBtn.disabled = true;

                fetch('../Cadiz/chat_api.php?action=admin_reply', {
                    method: 'POST',
                    headers: {'Content-Type':'application/json'},
                    body: JSON.stringify({user_id: activeUserId, message: msg})
                })
                .then(function(r){return r.json();})
                .then(function(data){
                    if (data.success) {
                        appendAdminMsg({sender:'admin', message: msg, created_at: new Date().toISOString().replace('T',' ').slice(0,19), id: data.id});
                        lastMsgId = data.id;
                        if (chatChannel) chatChannel.postMessage({ type: 'new-admin-message', id: data.id, user_id: activeUserId });
                    }
                })
                .finally(function(){ adminSendBtn.disabled = false; });
            }

            adminSendBtn.addEventListener('click', adminReply);
            adminInput.addEventListener('keypress', function(e){ if(e.key==='Enter') adminReply(); });
            refreshBtn.addEventListener('click', function(){ loadUsers(); if(activeUserId) loadHistory(true); });

            // ── Search filter ─────────────────────────────────────────────────
            searchEl.addEventListener('input', function(){
                var q = searchEl.value.toLowerCase();
                var filtered = allUsers.filter(function(u){ return u.user_name.toLowerCase().includes(q); });
                renderUserList(filtered);
            });

            // ── Init ──────────────────────────────────────────────────────────
            loadUsers();
            setInterval(loadUsers, 1500); // refresh user list every 1.5s
        })();

        // ── Global New Message Poller & Notifications ──────────────────────
        (function() {
            var lastGlobalId = 0;
            var unreadCount = 0;
            var badgeEl = document.getElementById('chatUnreadBadge');
            var toastContainer = document.getElementById('adminGlobalToast');

            var chatNavItem = document.querySelector('.nav-item[data-page="chat"]');

            function esc(s) {
                return String(s).replace(/&/g,'&amp;').replace(/</g,'<').replace(/>/g,'>');
            }

            function clearBadge() {
                unreadCount = 0;
                if (badgeEl) {
                    badgeEl.style.display = 'none';
                    badgeEl.textContent = '0';
                }
            }

            function showGlobalToast(userName, message) {
                if (!toastContainer) return;
                var toast = document.createElement('div');
                toast.style.cssText = 'background:#0b1e33;color:#f0f5fc;padding:14px 20px;border-radius:14px;font-size:0.92rem;font-weight:500;box-shadow:0 12px 40px rgba(0,0,0,0.20);display:flex;align-items:center;gap:12px;animation:fadeIn 0.35s ease;border-left:4px solid #4f46e5;cursor:pointer;';
                toast.innerHTML = '<div style="width:36px;height:36px;border-radius:50%;background:#4f46e5;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;flex-shrink:0;">' + (userName ? userName.charAt(0).toUpperCase() : '?') + '</div>' +
                    '<div style="flex:1;min-width:0;">' +
                        '<div style="font-weight:700;font-size:13px;color:#fff;">' + esc(userName) + ' sent a message</div>' +
                        '<div style="font-size:12px;color:#b0b8c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(message.substring(0, 80)) + '</div>' +
                    '</div>' +
                    '<button onclick="event.stopPropagation();this.parentElement.remove()" style="background:none;border:none;color:#8a95a8;cursor:pointer;font-size:16px;padding:4px;">&times;</button>';
                toastContainer.appendChild(toast);

                toast.addEventListener('click', function(e) {
                    if (e.target.tagName === 'BUTTON') return;
                    if (chatNavItem) chatNavItem.click();
                    clearBadge();
                    toastContainer.innerHTML = '';
                });

                setTimeout(function() {
                    toast.style.opacity = '0';
                    toast.style.transform = 'translateX(30px)';
                    toast.style.transition = 'all 0.3s ease';
                    setTimeout(function() { if (toast.parentElement) toast.remove(); }, 350);
                }, 5000);
            }

            function pollGlobal() {
                fetch('../Cadiz/chat_api.php?action=global_poll&after=' + lastGlobalId)
                .then(function(r){ return r.json(); })
                .then(function(data){
                    if (!data.success) return;
                    if (data.latest_id > lastGlobalId) {
                        lastGlobalId = data.latest_id;
                    }
                    if (data.new_messages && data.new_messages.length > 0) {
                        data.new_messages.forEach(function(m) {
                            if (m.id > lastGlobalId) {
                                lastGlobalId = m.id;
                            }
                            var chatPage = document.getElementById('page-chat');
                            var isOnChatPage = chatPage && chatPage.classList.contains('active');
                            if (!isOnChatPage) {
                                unreadCount++;
                                if (badgeEl) {
                                    badgeEl.style.display = 'inline';
                                    badgeEl.textContent = unreadCount;
                                    badgeEl.style.transform = 'scale(1.3)';
                                    setTimeout(function() { badgeEl.style.transform = 'scale(1)'; }, 200);
                                }
                                showGlobalToast(m.user_name, m.message);
                            }
                        });
                    }
                })
                .catch(function(){});
            }

            setInterval(pollGlobal, 700);
            setTimeout(pollGlobal, 100);

            if (chatNavItem) {
                chatNavItem.addEventListener('click', function() {
                    clearBadge();
                    if (toastContainer) toastContainer.innerHTML = '';
                });
            }
        })();
        </script>

        <!-- ========== GLOBAL TOAST CONTAINER ========== -->
        <div id="adminGlobalToast" style="position:fixed;bottom:30px;right:30px;z-index:9000;display:flex;flex-direction:column;gap:10px;max-width:400px;width:100%;pointer-events:auto;"></div>

        <!-- ========== FEEDBACK ========== -->
        <section class="page-section" id="page-feedback">
            <div class="page-placeholder" style="text-align:left; padding: 32px;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px;">
                    <div>
                        <h2 style="font-size:24px; font-weight:600; color:#0a0a23; margin:0;"><i class="fas fa-comment-dots" style="color:#4f46e5; margin-right:10px;"></i>Feedback Center</h2>
                        <p style="color:#5b677b; margin-top:4px;">All user feedback with ratings and dates.</p>
                    </div>
                    <div style="display:flex; gap:12px;">
                        <div class="feedback-stat-card">
                            <div id="feedbackTotal" style="font-weight:700; font-size:20px;"><?= $totalFeedbackCount ?></div>
                            <div style="font-size:13px; color:#5b677b;">Total Reviews</div>
                        </div>
                        <div class="feedback-stat-card">
                            <div id="feedbackAverage" style="font-weight:700; font-size:20px;"><?= number_format($avgRating, 1) ?></div>
                            <div style="font-size:13px; color:#5b677b;">Avg Rating</div>
                        </div>
                    </div>
                </div>

                <div class="feedback-landmark-section">
                    <h3>Rated Landmarks</h3>
                    <div class="feedback-landmark-grid" id="feedbackLandmarkGrid">
                        <?php if (!$landmarkRatingLeaderboard): ?>
                            <div class="feedback-landmark-empty">No landmarks have ratings yet.</div>
                        <?php else: ?>
                            <?php foreach ($landmarkRatingLeaderboard as $landmark): ?>
                                <?php
                                $landmarkPhoto = trim((string)($landmark['photo'] ?? ''));
                                $allowedPhoto = preg_match('/^data:image\/(?:png|jpe?g|gif|webp|avif);base64,/i', $landmarkPhoto)
                                    || preg_match('/^https?:\/\//i', $landmarkPhoto)
                                    || preg_match('/^\/.*$/', $landmarkPhoto);
                                $rating = max(0, min(5, (float)$landmark['average_rating']));
                                $filledStars = floor($rating);
                                ?>
                                <article class="feedback-landmark-card clickable" data-place-name="<?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?>" role="button" tabindex="0" aria-label="See ratings for <?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?>">
                                    <div class="feedback-landmark-image">
                                        <?php if ($allowedPhoto): ?>
                                            <img src="<?= htmlspecialchars($landmarkPhoto, ENT_QUOTES, 'UTF-8') ?>" alt="<?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?> photo" onerror="this.remove();this.parentElement.classList.add('feedback-landmark-photo-empty');">
                                        <?php endif; ?>
                                    </div>
                                    <div class="feedback-landmark-details">
                                        <strong><?= htmlspecialchars((string)$landmark['name'], ENT_QUOTES, 'UTF-8') ?></strong>
                                        <div class="feedback-landmark-stars" aria-label="<?= number_format($rating, 1) ?> out of 5 stars">
                                            <?php for ($star = 1; $star <= 5; $star++): ?>
                                                <i class="<?= $star <= $filledStars ? 'fas' : 'far' ?> fa-star"></i>
                                            <?php endfor; ?>
                                        </div>
                                        <span><?= number_format($rating, 1) ?> · <?= (int)$landmark['rating_count'] ?> <?= (int)$landmark['rating_count'] === 1 ? 'rating' : 'ratings' ?></span>
                                    </div>
                                </article>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </div>
                </div>
            </div>
        </section>

    </main>

    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js">
    </script>

    <script>
        window.websiteAnalytics = <?= json_encode([
            'weeklyActivity' => array_values($weeklyActivity),
            'visitorTypes' => $visitorTypes,
        ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
        window.adminEventsConfig = <?= json_encode([
            'csrfToken' => $adminEventsCsrf,
        ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?>;
    </script>
    <script src="../js/admin_dashboard.js?v=<?= filemtime(__DIR__ . '/../js/admin_dashboard.js') ?>">
        
    </script>

</body>
</html>
