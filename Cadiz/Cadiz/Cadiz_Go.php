<?php
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/db.php';

if (!isset($_SESSION['user_id'])) {
    header('Location: Index.php');
    exit;
}

$userId   = (int)($_SESSION['user_id'] ?? 0);
$verificationStmt = $pdo->prepare("SELECT `is_verified` FROM `users` WHERE `id` = ?");
$verificationStmt->execute([$userId]);
$userVerified = (bool)$verificationStmt->fetchColumn();
$fullName = htmlspecialchars($_SESSION['full_name'] ?? 'Alex Johnson', ENT_QUOTES, 'UTF-8');
$username = htmlspecialchars($_SESSION['username'] ?? 'alex', ENT_QUOTES, 'UTF-8');
$firstName = htmlspecialchars(explode(' ', trim($_SESSION['full_name'] ?? 'Traveler'))[0], ENT_QUOTES, 'UTF-8');
$initial  = htmlspecialchars(mb_strtoupper(mb_substr(trim($_SESSION['full_name'] ?? 'A'), 0, 1)), ENT_QUOTES, 'UTF-8');
$location = htmlspecialchars($_SESSION['location'] ?? 'Cadiz City', ENT_QUOTES, 'UTF-8');
$profileImage = '';
$profileFirstName = '';
$profileLastName = '';

try {
    $profileStmt = $pdo->prepare("SELECT `first_name`, `last_name`, `address`, `location`, `profile_image` FROM `users` WHERE `id` = ?");
    $profileStmt->execute([$userId]);
    $profileUser = $profileStmt->fetch(PDO::FETCH_ASSOC);
    if ($profileUser) {
        $profileFirstName = (string)($profileUser['first_name'] ?? '');
        $profileLastName = (string)($profileUser['last_name'] ?? '');
        $location = htmlspecialchars((string)($profileUser['address'] ?: $profileUser['location'] ?: 'Cadiz City'), ENT_QUOTES, 'UTF-8');
        $profileImage = trim((string)($profileUser['profile_image'] ?? ''));
    }
} catch (PDOException $e) {}
if ($profileFirstName === '' || $profileLastName === '') {
    $nameParts = preg_split('/\s+/', trim(html_entity_decode($fullName, ENT_QUOTES, 'UTF-8')), 2);
    $profileFirstName = $profileFirstName ?: ($nameParts[0] ?? '');
    $profileLastName = $profileLastName ?: ($nameParts[1] ?? '');
}

$lastDeviceLat  = null;
$lastDeviceLng  = null;
$lastDeviceTime = null;
$lastDeviceInfo = null;

// ── Device detection from User-Agent ──
function detectDeviceType($ua) {
    $ua = $ua ?? '';
    if (stripos($ua, 'android') !== false) return 'Android';
    if (stripos($ua, 'iphone') !== false || stripos($ua, 'ipad') !== false) return 'iOS';
    if (stripos($ua, 'windows phone') !== false) return 'Windows Phone';
    if (stripos($ua, 'windows') !== false) return 'Windows';
    if (stripos($ua, 'macintosh') !== false || stripos($ua, 'mac os') !== false) return 'macOS';
    if (stripos($ua, 'linux') !== false) return 'Linux';
    if (stripos($ua, 'cros') !== false) return 'Chrome OS';
    return 'Unknown';
}

function detectDeviceModel($ua) {
    $ua = $ua ?? '';
    // Samsung
    if (preg_match('/SM-[A-Z0-9]+/', $ua, $m)) return $m[0];
    if (preg_match('/GT-[A-Z0-9]+/', $ua, $m)) return $m[0];
    // iPhone
    if (preg_match('/iPhone(\d+,\d+)?/', $ua, $m)) return $m[0];
    // iPad
    if (preg_match('/iPad(\d+,\d+)?/', $ua, $m)) return $m[0];
    // Pixel
    if (preg_match('/Pixel \d/', $ua, $m)) return $m[0];
    // OnePlus
    if (preg_match('/OnePlus\d*/', $ua, $m)) return $m[0];
    // Xiaomi
    if (preg_match('/Mi\d+/', $ua, $m)) return $m[0];
    // Redmi
    if (preg_match('/Redmi \w+/', $ua, $m)) return $m[0];
    // Generic model pattern
    if (preg_match('/\b([A-Z][a-z]+[_ ]?[A-Za-z0-9\-]+)\b.*?Mobile/', $ua, $m)) return $m[1];
    return 'Unknown Model';
}

function detectOSVersion($ua) {
    $ua = $ua ?? '';
    if (preg_match('/Android (\d+[\.\d]*)/', $ua, $m)) return 'Android ' . $m[1];
    if (preg_match('/iPhone OS (\d+[_\d]*)/', $ua, $m)) return 'iOS ' . str_replace('_', '.', $m[1]);
    if (preg_match('/Windows NT (\d+[\.\d]*)/', $ua, $m)) {
        $ver = ['6.0'=>'Vista','6.1'=>'7','6.2'=>'8','6.3'=>'8.1','10.0'=>'10/11'];
        return 'Windows ' . ($ver[$m[1]] ?? $m[1]);
    }
    if (preg_match('/Mac OS X (\d+[_\d]*)/', $ua, $m)) return 'macOS ' . str_replace('_', '.', $m[1]);
    if (preg_match('/CrOS (\S+)/', $ua, $m)) return 'Chrome OS ' . $m[1];
    if (preg_match('/Linux (\S+)/', $ua, $m)) return 'Linux ' . $m[1];
    return 'Unknown';
}

function detectBrowserName($ua) {
    $ua = $ua ?? '';
    if (stripos($ua, 'edg/') !== false || stripos($ua, 'edge/') !== false) return 'Edge';
    if (stripos($ua, 'opr/') !== false || stripos($ua, 'opera/') !== false) return 'Opera';
    if (stripos($ua, 'chrome/') !== false && stripos($ua, 'samsung') !== false) return 'Samsung Browser';
    if (stripos($ua, 'chrome/') !== false) return 'Chrome';
    if (stripos($ua, 'firefox/') !== false) return 'Firefox';
    if (stripos($ua, 'safari/') !== false && stripos($ua, 'chrome') === false) return 'Safari';
    if (stripos($ua, 'trident/') !== false) return 'Internet Explorer';
    return 'Unknown';
}

$deviceUA = $_SERVER['HTTP_USER_AGENT'] ?? '';
$detectedDeviceType  = detectDeviceType($deviceUA);
$detectedDeviceModel = detectDeviceModel($deviceUA);
$detectedOSVersion   = detectOSVersion($deviceUA);
$detectedBrowserName = detectBrowserName($deviceUA);

$deviceName      = $fullName . "'s Device";
$deviceOS        = $detectedOSVersion !== 'Unknown' ? $detectedOSVersion : $detectedDeviceType;

if ($detectedDeviceType === 'Android') {
    $deviceName      = ($detectedDeviceModel !== 'Unknown Model') ? $detectedDeviceModel : ($fullName . "'s Android");
} elseif ($detectedDeviceType === 'iOS') {
    $deviceName      = ($detectedDeviceModel !== 'Unknown Model') ? $detectedDeviceModel : ($fullName . "'s iPhone");
} elseif ($detectedDeviceType === 'Windows') {
    $deviceName      = $fullName . "'s Windows PC";
} elseif ($detectedDeviceType === 'macOS') {
    $deviceName      = $fullName . "'s Mac";
} elseif ($detectedDeviceType === 'Linux') {
    $deviceName      = $fullName . "'s Linux PC";
} elseif ($detectedDeviceType === 'Chrome OS') {
    $deviceName      = $fullName . "'s Chromebook";
}

// ── Ensure tracker_locations table exists with full schema ──
// Handles MySQL 1932 (InnoDB tablespace missing) + 1146 (table not found)
function ensureTrackerTableMain($pdo) {
    $needsCreate = false;
    try {
        $pdo->query("SELECT 1 FROM `tracker_locations` LIMIT 1");
    } catch (PDOException $e) {
        $needsCreate = true;
        try { $pdo->exec("SET FOREIGN_KEY_CHECKS = 0"); } catch (PDOException $ex) {}
        try { $pdo->exec("DROP TABLE IF EXISTS `tracker_locations`"); } catch (PDOException $ex) {}
        try { $pdo->exec("SET FOREIGN_KEY_CHECKS = 1"); } catch (PDOException $ex) {}
    }

    if ($needsCreate) {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `tracker_locations` (
            `id`           INT AUTO_INCREMENT PRIMARY KEY,
            `user_id`      INT NOT NULL DEFAULT 0,
            `lat`          DOUBLE NOT NULL,
            `lng`          DOUBLE NOT NULL,
            `accuracy`     DOUBLE NULL,
            `device_info`  VARCHAR(255) DEFAULT NULL,
            `device_type`  VARCHAR(50)  DEFAULT NULL,
            `device_model` VARCHAR(100) DEFAULT NULL,
            `os_version`   VARCHAR(100) DEFAULT NULL,
            `browser_name` VARCHAR(100) DEFAULT NULL,
            `ip_address`   VARCHAR(45)  DEFAULT NULL,
            `battery_level` FLOAT       DEFAULT NULL,
            `status`       VARCHAR(50)  DEFAULT 'online',
            `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX (`user_id`),
            INDEX (`created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    }

    // Add any missing columns to existing tables
    $cols = [
        'device_info'  => "ALTER TABLE `tracker_locations` ADD COLUMN `device_info`  VARCHAR(255) DEFAULT NULL",
        'device_type'  => "ALTER TABLE `tracker_locations` ADD COLUMN `device_type`  VARCHAR(50)  DEFAULT NULL",
        'device_model' => "ALTER TABLE `tracker_locations` ADD COLUMN `device_model` VARCHAR(100) DEFAULT NULL",
        'os_version'   => "ALTER TABLE `tracker_locations` ADD COLUMN `os_version`   VARCHAR(100) DEFAULT NULL",
        'browser_name' => "ALTER TABLE `tracker_locations` ADD COLUMN `browser_name` VARCHAR(100) DEFAULT NULL",
        'ip_address'   => "ALTER TABLE `tracker_locations` ADD COLUMN `ip_address`   VARCHAR(45)  DEFAULT NULL",
        'battery_level'=> "ALTER TABLE `tracker_locations` ADD COLUMN `battery_level` FLOAT       DEFAULT NULL",
        'status'       => "ALTER TABLE `tracker_locations` ADD COLUMN `status`        VARCHAR(50)  DEFAULT 'online'",
    ];
    foreach ($cols as $col => $sql) {
        try {
            $pdo->query("SELECT `$col` FROM `tracker_locations` LIMIT 1");
        } catch (PDOException $e) {
            try { $pdo->exec($sql); } catch (PDOException $ex) {}
        }
    }
}

try {
    ensureTrackerTableMain($pdo);
} catch (PDOException $e) {
    try {
        $pdo->exec("SET FOREIGN_KEY_CHECKS = 0");
        $pdo->exec("DROP TABLE IF EXISTS `tracker_locations`");
        $pdo->exec("SET FOREIGN_KEY_CHECKS = 1");
        ensureTrackerTableMain($pdo);
    } catch (PDOException $ex) { /* continue; page queries will return empty */ }
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['action']) && $_GET['action'] === 'get_device_location') {
    header('Content-Type: application/json');
    try {
        $stmt = $pdo->prepare("SELECT lat, lng, accuracy, device_info, created_at FROM tracker_locations WHERE user_id = ? AND device_type IN ('Android', 'iOS') ORDER BY created_at DESC LIMIT 1");
        $stmt->execute([$userId]);
        $loc = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($loc) {
            echo json_encode([
                'success' => true,
                'lat'      => (float)$loc['lat'],
                'lng'      => (float)$loc['lng'],
                'accuracy' => $loc['accuracy'] ? (float)$loc['accuracy'] : null,
                'device'   => $loc['device_info'],
                'time'     => $loc['created_at']
            ]);
        } else {
            echo json_encode(['success' => false, 'message' => 'No location recorded yet']);
        }
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
    }
    exit;
}

$lastDeviceLat     = null;
$lastDeviceLng     = null;
$lastDeviceTime    = null;
$lastDeviceInfo    = null;
$lastBatteryLevel  = null;
$lastDeviceStatus  = null;

// Always try to fetch the last known location for page display
try {
    $stmt = $pdo->prepare("SELECT lat, lng, accuracy, device_info, battery_level, status, created_at FROM tracker_locations WHERE user_id = ? AND device_type IN ('Android', 'iOS') ORDER BY id DESC LIMIT 1");
    $stmt->execute([$userId]);
    $lastLoc = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($lastLoc) {
        $lastDeviceLat     = (float)$lastLoc['lat'];
        $lastDeviceLng     = (float)$lastLoc['lng'];
        $lastDeviceTime    = $lastLoc['created_at'];
        $lastDeviceInfo    = $lastLoc['device_info'];
        $lastBatteryLevel  = isset($lastLoc['battery_level']) && $lastLoc['battery_level'] !== null ? (float)$lastLoc['battery_level'] : null;
        $lastDeviceStatus  = $lastLoc['status'] ?? 'online';
    }
} catch (PDOException $e) { /* silently ignore */ }

// ─────────────────────────────────────────────────────────────
// POST HANDLERS
// ─────────────────────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!$feedbackTableAvailable) {
        http_response_code(503);
        echo json_encode(['success' => false, 'message' => 'Feedback is temporarily unavailable while its database table is repaired.']);
        exit;
    }

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        $input = $_POST;
    }
    $action = isset($input['action']) ? trim($input['action']) : '';

    if ($action === 'track_device_location') {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Use the authenticated location endpoint for location updates.']);
        exit;
    }

    // ── Insert a rating / feedback ──
    if ($action === 'submit_rating' || $action === 'submit_feedback') {
        $verificationStmt = $pdo->prepare("SELECT `is_verified`, `full_name` FROM `users` WHERE `id` = ?");
        $verificationStmt->execute([$userId]);
        $currentUser = $verificationStmt->fetch();
        if (!$currentUser || !(bool)$currentUser['is_verified']) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Your account must be verified by an admin before you can rate.']);
            exit;
        }

        $place_name = isset($input['place_name']) ? trim($input['place_name']) : ($action === 'submit_feedback' ? 'General Feedback' : '');
        $rating     = isset($input['rating']) ? (int)$input['rating'] : 0;
        $comment    = isset($input['comment']) ? trim($input['comment']) : (isset($input['message']) ? trim($input['message']) : '');
        $user_name  = $currentUser['full_name'];

        if (empty($place_name) && $action === 'submit_rating') {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Place name is required']);
            exit;
        }
        if ($rating < 1 || $rating > 5) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Rating must be 1–5']);
            exit;
        }

        try {
            if ($action === 'submit_rating') {
                $categoryStmt = $pdo->prepare(
                    "SELECT LOWER(TRIM(category)) FROM landmarks WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1"
                );
                $categoryStmt->execute([$place_name]);
                $placeCategory = $categoryStmt->fetchColumn();
                if (in_array($placeCategory, ['emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety', 'historical', 'heritage', 'cultural', 'culture', 'historical & cultural heritage'], true)) {
                    http_response_code(400);
                    echo json_encode(['success' => false, 'message' => 'Emergency and safety services cannot be rated.']);
                    exit;
                }
            }
            $existingStmt = $pdo->prepare(
                "SELECT id FROM $feedbackTableSql
                 WHERE user_id = ? AND LOWER(TRIM(place_name)) = LOWER(TRIM(?))
                 ORDER BY created_at DESC, id DESC
                 LIMIT 1"
            );
            $existingStmt->execute([$userId, $place_name]);
            $existingId = $existingStmt->fetchColumn();
            if ($existingId !== false) {
                $stmt = $pdo->prepare(
                    "UPDATE $feedbackTableSql
                     SET place_name = ?, user_name = ?, rating = ?, comment = ?, created_at = NOW()
                     WHERE id = ?"
                );
                $stmt->execute([$place_name, $user_name, $rating, $comment, (int)$existingId]);
            } else {
                $stmt = $pdo->prepare("INSERT INTO $feedbackTableSql (`place_name`, `user_name`, `user_id`, `rating`, `comment`, `created_at`) VALUES (?, ?, ?, ?, ?, NOW())");
                $stmt->execute([$place_name, $user_name, $userId, $rating, $comment]);
            }
            echo json_encode(['success' => true, 'message' => ucfirst(str_replace('submit_', '', $action)) . ' submitted successfully!']);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
        }
        exit;
    }

    // ── Save page content / HTML snapshot into DB ──
    if ($action === 'save_page_content') {
        $content_type = isset($input['content_type']) ? trim($input['content_type']) : 'html_snapshot';
        $content_data = isset($input['content_data']) ? $input['content_data'] : '';
        $page_url     = isset($input['page_url']) ? trim($input['page_url']) : 'Cadiz/Cadiz_Go.php';

        try {
            $stmt = $pdo->prepare("INSERT INTO `page_views` (`user_id`, `page_name`, `content_type`, `content_data`, `ip_address`, `user_agent`) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $userId,
                $page_url,
                $content_type,
                is_string($content_data) ? $content_data : json_encode($content_data),
                $_SERVER['REMOTE_ADDR'] ?? null,
                $_SERVER['HTTP_USER_AGENT'] ?? null
            ]);
            echo json_encode(['success' => true, 'id' => (int)$pdo->lastInsertId()]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
        }
        exit;
    }
}

// ─────────────────────────────────────────────────────────────
// TRACK PAGE VIEW — Insert a visit record
// ─────────────────────────────────────────────────────────────
try {
    $pdo->query("SELECT `content_type` FROM `page_views` LIMIT 1");
} catch (PDOException $e) {
    try {
        $pdo->exec("ALTER TABLE `page_views` ADD COLUMN `content_type` VARCHAR(50) DEFAULT NULL AFTER `page_name`");
        $pdo->exec("ALTER TABLE `page_views` ADD COLUMN `content_data` LONGTEXT DEFAULT NULL AFTER `content_type`");
    } catch (PDOException $alterErr) {}
}

$ipAddress  = $_SERVER['REMOTE_ADDR'] ?? null;
$userAgent  = $_SERVER['HTTP_USER_AGENT'] ?? null;
$stmt = $pdo->prepare("INSERT INTO `page_views` (`user_id`, `page_name`, `ip_address`, `user_agent`) VALUES (?, 'Cadiz_Go.php', ?, ?)");
$pageViewId = 0;
try {
    $stmt->execute([$userId, $ipAddress, $userAgent]);
    $pageViewId = (int)$pdo->lastInsertId();
} catch (PDOException $e) {
    error_log('Could not track Cadiz Go page view: ' . $e->getMessage());
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>CADIZGO | Cadiz City Guide</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/css/bootstrap.min.css">
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
    <link rel="stylesheet" href="https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.css">
    <link rel="stylesheet" href="../css/Cadiz_Go.css?v=<?php echo filemtime(__DIR__ . '/../css/Cadiz_Go.css'); ?>"> 
    <link rel="icon" href="logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/logo/CGO LOGO.png'); ?>" type="image/png">
    <script type="application/json" id="cadizgo-config"><?php
        echo json_encode([
            'isLoggedIn' => true,
            'userId' => $userId,
            'userFullName' => $fullName,
            'userUsername' => $username,
            'userLocation' => $location,
            'userVerified' => $userVerified,
            '__cadizDeviceDetails' => [
                'name' => $deviceName,
                'os' => $deviceOS,
                'type' => $detectedDeviceType,
                'model' => $detectedDeviceModel,
                'browser' => $detectedBrowserName,
            ],
            'pageViewId' => $pageViewId,
            'lastDeviceLat' => $lastDeviceLat,
            'lastDeviceLng' => $lastDeviceLng,
            'lastDeviceTime' => $lastDeviceTime,
            'lastDeviceInfo' => $lastDeviceInfo,
            'lastBatteryLevel' => $lastBatteryLevel,
            'lastDeviceStatus' => $lastDeviceStatus,
        ], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    ?></script>
</head>
<body>
<div class="app-container">
    <!-- HOME SCREEN -->
    <div id="home-screen" class="screen active">
        <header><div class="header-content d-flex justify-content-between align-items-center"><div class="logo d-flex align-items-center gap-2"><button type="button" class="menu-toggle" aria-label="Open menu" aria-controls="navDrawer" aria-expanded="false"><span></span><span></span><span></span></button><div class="logo-mark">CG</div><div><div class="logo-text">CADIZGO</div><div class="logo-subtitle">Cadiz City guide</div></div></div><button class="header-action-btn" id="notification-btn">Alerts</button></div></header>
        <div class="container p-3">
            <div class="greeting"><h1>Welcome, <?php echo $firstName; ?></h1><p>Search for a place or open the map to plan your route.</p></div>
            <div class="search-container p-3 mb-3"><div class="search-box"><input type="text" id="homeSearch" placeholder="Search places" aria-label="Search places"><div class="voice-search" id="voiceMock" role="button" tabindex="0">Voice</div></div></div>
            <div class="ai-assistant p-3 mb-3"><div class="ai-header d-flex align-items-center gap-3 mb-2"><div class="ai-avatar">AI</div><div><h3 class="h6 mb-0 text-primary">CADIZGO Assistant</h3><p class="small text-muted">Routes, ratings and your device location</p></div></div><div class="ai-message"><p class="small mb-0">Ask the assistant how to get a route, rate a place or find your device, or send a message to the CADIZGO team.</p></div><div class="ai-actions mt-2"><button class="ai-action-btn" id="planDayBtn">Ask the assistant</button><button class="ai-action-btn" id="findFoodBtn">Open map</button></div></div>
            <section class="upcoming-events-section" id="upcomingEvents" aria-labelledby="upcomingEventsTitle">
                <div class="upcoming-events-heading">
                    <div>
                        <span class="upcoming-events-eyebrow">WHAT'S HAPPENING</span>
                        <h2 id="upcomingEventsTitle">Upcoming events in Cadiz</h2>
                    </div>
                </div>
                <div id="upcomingEventsList" class="upcoming-events-list" aria-live="polite">
                    <p class="upcoming-events-empty">Loading upcoming events...</p>
                </div>
            </section>
            <div class="d-flex justify-content-between align-items-center mb-2"><h5 class="text-primary m-0">Explore by Category</h5><a href="#" id="seeAllMap" class="small text-primary">Open map</a></div>
            <div class="row no-gutters categories g-2 mb-3">
                <div class="col-6 pr-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="tourism"><div class="category-icon icon-historical"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 21h18M5 18h14M6 18V9m4 9V9m4 9V9m4 9V9M3 7l9-4 9 4v2H3V7Z"/></svg></div><h6>Core Tourism &amp; Sightseeing</h6><small>Heritage, beaches, and nature</small></div></div>
                <div class="col-6 pl-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="food"><div class="category-icon icon-food"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11m10-18v18m0-18c-2 2-3 4-3 7h3"/></svg></div><h6>Food, Dining &amp; Entertainment</h6><small>Restaurants, nightlife, and local flavors</small></div></div>
                <div class="col-6 pr-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="shopping_leisure"><div class="category-icon icon-shopping"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 8h14l1 13H4L5 8Zm4 0a3 3 0 0 1 6 0"/></svg></div><h6>Shopping &amp; Leisure</h6><small>Malls, crafts, family fun, and wellness</small></div></div>
                <div class="col-6 pl-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="accommodations"><div class="category-icon icon-hotel"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 21V4h16v17M2 21h20M8 8h2m4 0h2M8 12h2m4 0h2m-8 9v-4h4v4"/></svg></div><h6>Accommodations</h6><small>Hotels, resorts, and other stays</small></div></div>
                <div class="col-6 pr-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="civic_services"><div class="category-icon icon-historical"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 21h18M5 18h14M4 9l8-5 8 5H4Zm2 0v9m4-9v9m4-9v9m4-9v9"/></svg></div><h6>Civic Directory &amp; Public Services</h6><small>Government, barangays, and safety</small></div></div>
                <div class="col-6 pl-1 mb-2"><div class="category-card" role="button" tabindex="0" data-category="practical_essentials"><div class="category-icon icon-beaches"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 17 9 11l4 4 8-9m-6 0h6v6M5 5h4M5 5v4"/></svg></div><h6>Practical Travel Essentials</h6><small>Transportation and travel tips</small></div></div>
            </div>
            <div class="d-flex justify-content-between align-items-center mb-2"><h5 class="text-primary m-0">Popular Attractions</h5></div>
            <div id="popularAttractionsContainer" class="attractions"><div class="empty-state"><strong>No attractions yet</strong>Featured places will appear here once they are added.</div></div>
        </div>
    </div>

    <!-- MAP SCREEN -->
    <div id="map-screen" class="screen hidden"><header><div class="header-content d-flex justify-content-between"><div class="logo d-flex align-items-center gap-2"><button type="button" class="menu-toggle" aria-label="Open menu" aria-controls="navDrawer" aria-expanded="false"><span></span><span></span><span></span></button><div class="logo-mark">CG</div><div><div class="logo-text">Map</div><div class="logo-subtitle">Live position and routes</div></div></div></div></header><div class="map-container"><div id="map"></div><div class="map-search-box"><input type="text" id="map-search-input" placeholder="Search places" aria-label="Search places"></div>
    <div id="gpsStatusBar" role="status" aria-live="polite"><span id="gpsStatusText">Acquiring location…</span></div>
        <div id="coordDisplay"><span id="coordText">Waiting for GPS…</span></div>
        <div class="map-controls">
            <button class="map-control-btn" id="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
            <button class="map-control-btn" id="zoom-out" title="Zoom out" aria-label="Zoom out">&minus;</button>
            <button class="map-control-btn" id="locate-me" title="Find and centre on this device's location" aria-label="Find this device's location">Locate</button>
            <button class="map-control-btn locate-dead-btn" id="locate-dead-device" title="Show last known device location">Last seen</button>
            <button class="map-control-btn" id="map-layers" title="Map help">Help</button>
            <button class="map-control-btn" id="clear-route-btn" style="background:#e74c3c;color:white;display:none;" title="Clear route">Clear route</button>
        </div></div></div>

    <!-- PROFILE SCREEN -->
    <div id="profile-screen" class="screen hidden">
        <div class="profile-header text-center py-4">
            <button type="button" class="menu-toggle floating" aria-label="Open menu" aria-controls="navDrawer" aria-expanded="false"><span></span><span></span><span></span></button>
            <div class="profile-avatar mx-auto rounded-circle" id="profileAvatar"<?php echo $profileImage ? ' style="background-image:url(' . htmlspecialchars('../' . ltrim($profileImage, '/'), ENT_QUOTES, 'UTF-8') . ')"' : ''; ?>><?php echo $profileImage ? '' : $initial; ?></div>
            <h5 class="mt-2" id="profileName"><?php echo $fullName; ?></h5>
            <p class="small"><span id="profileLocation"><?php echo $location; ?></span></p>
        </div>
        <div class="profile-stats d-flex justify-content-around bg-white p-3 mx-3 rounded shadow-sm" style="margin-top:-1rem"><div class="text-center"><div class="stat-value fw-bold text-primary">0</div><small>Places</small></div><div class="text-center"><div class="stat-value fw-bold text-primary">0</div><small>Photos</small></div><div class="text-center"><div class="stat-value fw-bold text-primary">0</div><small>Reviews</small></div></div>
        <div class="container p-3">
            <div class="profile-section p-3 mb-3">
                <h6 class="text-primary">Account</h6>
                <button type="button" class="profile-menu-item d-flex py-2 border-bottom border-0 bg-transparent w-100 text-start" id="editProfileButton">
                    <div class="menu-icon me-3"></div>
                    <div><p class="mb-0 fw-semibold">Edit Profile</p><small class="text-muted">Update your name, address, and photo</small></div>
                </button>
            </div>
            <div class="profile-section p-3"><a href="logout.php" class="btn btn-danger w-100 rounded-pill">Log out</a></div>
        </div>
    </div>

    <!-- CATEGORY SCREEN -->
    <div id="category-screen" class="screen hidden"><header><div class="header-content d-flex align-items-center"><button type="button" class="menu-toggle mr-2" aria-label="Open menu" aria-controls="navDrawer" aria-expanded="false"><span></span><span></span><span></span></button><button class="header-action-btn me-2 mr-2" id="back-from-category">Back</button><div><div class="logo-text" id="category-title">Category</div><div class="logo-subtitle" id="category-subtitle">Explore</div></div></div></header><div class="category-detail-header py-4 text-center text-white" ><h2 id="detail-title">Beaches</h2><p id="detail-description">Discover coastal gems</p></div><div id="tourism-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="historical">Historical &amp; Cultural Heritage</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="beaches">Beaches &amp; Coastal Spots</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="nature">Nature &amp; Adventure</button></div></div><div id="food-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="restaurants">Restaurants &amp; Cafés</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="nightlife">Nightlife &amp; Bars</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="culinary">Culinary Experiences</button></div></div><div id="shopping-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="malls_lifestyle">Malls &amp; Lifestyle Centers</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="crafts_souvenirs">Local Crafts &amp; Souvenirs</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="family_recreation">Family &amp; Recreation</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="relaxation_wellness">Relaxation &amp; Wellness</button></div></div><div id="accommodation-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="hotel">Hotels &amp; Resorts</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="budget_midrange">Budget &amp; Mid-Range</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="alternative_lodging">Alternative Lodging</button></div></div><div id="civic-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="city_government">City &amp; Municipal Government</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="barangay_directory">Barangay Directory</button><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="emergency_safety">Emergency &amp; Safety</button></div></div><div id="practical-subcategories" class="container p-3" hidden><div class="tourism-subcategory-list"><button type="button" class="tourism-subcategory-btn category-subcategory-btn" data-category-key="getting_around">Getting Around</button></div></div><div id="category-subcategory-back" class="container pt-3" hidden><button type="button" class="tourism-subcategory-back-btn">Back to categories</button></div><div id="category-places" class="container p-3" aria-live="polite"></div></div>

    <div class="nav-scrim" id="navScrim"></div>
    <nav class="nav-drawer" id="navDrawer" aria-label="Main menu" aria-hidden="true">
        <div class="drawer-brand"><div class="logo-mark">CG</div><div><div class="drawer-user"><?php echo $fullName; ?></div><div class="drawer-sub">Cadiz City guide</div></div></div>
        <div class="drawer-links">
            <button type="button" class="drawer-item active" data-screen="home">Home</button>
            <button type="button" class="drawer-item" data-screen="map">Map</button>
            <button type="button" class="drawer-item" data-screen="profile">Profile</button>
        </div>
        <a href="logout.php" class="drawer-logout">Log out</a>
    </nav>

    <div id="toastMsg" class="custom-toast">Ready</div>

    <!-- MODALS -->
    <div class="image-modal" id="imageModal"><div class="image-card"><div class="alert-image" id="modalImage"></div><h5 id="modalTitle"></h5><div class="stars mb-1" id="modalStars"></div><div class="rating-label mb-2" id="modalRatingSummary"></div><p id="modalDesc" class="small"></p><p id="modalDistance" class="small fw-bold text-primary mb-2"></p><div class="d-flex gap-2 mt-3"><button id="modalRouteBtn" class="btn-custom flex-grow-1">Show route</button><button id="modalRateBtn" class="btn-custom flex-grow-1" style="background:#eef4fe; color:#1a5fb4">Rate</button></div><button id="closeImageModal" class="btn btn-light btn-sm rounded-pill position-absolute" style="top:10px;right:10px">Close</button></div></div>
    <div class="rating-modal" id="editProfileModal">
        <div class="rating-card profile-edit-card">
            <h5 class="text-primary mb-3">Edit Profile</h5>
            <form id="editProfileForm" enctype="multipart/form-data">
                <div class="text-center mb-3">
                    <div class="profile-edit-avatar mx-auto" id="profileEditAvatar"></div>
                    <label class="btn btn-light btn-sm rounded-pill mt-2 mb-0" for="profileImageInput">Choose photo</label>
                    <input type="file" id="profileImageInput" name="profile_image" accept="image/jpeg,image/png,image/webp" hidden>
                </div>
                <div class="row">
                    <div class="col-6 pr-1 mb-3">
                        <label class="small fw-semibold" for="profileFirstName">First name</label>
                        <input type="text" class="form-control" id="profileFirstName" name="first_name" value="<?php echo htmlspecialchars($profileFirstName, ENT_QUOTES, 'UTF-8'); ?>" maxlength="100" required>
                    </div>
                    <div class="col-6 pl-1 mb-3">
                        <label class="small fw-semibold" for="profileLastName">Last name</label>
                        <input type="text" class="form-control" id="profileLastName" name="last_name" value="<?php echo htmlspecialchars($profileLastName, ENT_QUOTES, 'UTF-8'); ?>" maxlength="100" required>
                    </div>
                </div>
                <div class="mb-3">
                    <label class="small fw-semibold" for="profileAddress">Address</label>
                    <input type="text" class="form-control" id="profileAddress" name="address" value="<?php echo $location; ?>" maxlength="255" required>
                </div>
                <div class="d-flex gap-2">
                    <button type="button" id="editProfileCancel" class="btn btn-light rounded-pill flex-grow-1">Cancel</button>
                    <button type="submit" id="editProfileSubmit" class="btn btn-primary rounded-pill flex-grow-1">Save changes</button>
                </div>
            </form>
        </div>
    </div>
    <div class="rating-modal" id="ratingModal"><div class="rating-card"><h5 class="text-primary">Rate your experience</h5><div class="fw-bold mb-2" id="ratingPlaceLabel">Place</div><div class="rating-scale mb-1" id="ratingStarsContainer" role="radiogroup" aria-label="Rating"><button type="button" class="rating-option" data-val="1" role="radio" aria-label="1 star" aria-checked="false">★</button><button type="button" class="rating-option" data-val="2" role="radio" aria-label="2 stars" aria-checked="false">★</button><button type="button" class="rating-option" data-val="3" role="radio" aria-label="3 stars" aria-checked="false">★</button><button type="button" class="rating-option" data-val="4" role="radio" aria-label="4 stars" aria-checked="false">★</button><button type="button" class="rating-option" data-val="5" role="radio" aria-label="5 stars" aria-checked="false">★</button></div><div class="rating-hint mb-3">Tap a star to rate</div><textarea id="ratingComment" rows="2" class="form-control mb-3" placeholder="Optional review..."></textarea><div class="d-flex gap-2"><button id="ratingCancel" class="btn btn-light rounded-pill flex-grow-1">Cancel</button><button id="ratingSubmit" class="btn btn-primary rounded-pill flex-grow-1">Submit rating</button></div></div></div>

    <!-- DEAD / LOST DEVICE MODAL -->
    <div class="image-modal" id="deadDeviceModal">
        <div class="image-card text-center p-4" style="max-width:340px; border-radius:24px;">
            
            <h5 class="fw-bold text-danger mb-1" id="deadDeviceModalTitle">Last known device location</h5>
            <p class="small text-muted mb-3" id="deadDeviceSubtitle">Last GPS position recorded before the device went offline</p>

            <div class="card border-0 bg-light p-3 mb-3 text-start rounded-3" style="box-shadow: inset 0 0 5px rgba(0,0,0,0.05);">
                <div class="d-flex align-items-center justify-content-between mb-2">
                    <span class="small text-muted">Device</span>
                    <span class="fw-bold small" id="deadDeviceName"><?php echo htmlspecialchars($deviceName); ?></span>
                </div>
                <div class="d-flex align-items-center justify-content-between mb-2">
                    <span class="small text-muted">Battery level</span>
                    <span class="badge bg-danger text-white py-1 px-2" id="deadDeviceBattery">Unknown</span>
                </div>
                <div class="d-flex align-items-center justify-content-between mb-2">
                    <span class="small text-muted">Last seen</span>
                    <span class="small fw-semibold" id="deadDeviceTime">Unknown</span>
                </div>
                <div class="border-top pt-2 mt-1">
                    <span class="small text-muted d-block mb-1">Last address</span>
                    <div class="small fw-bold text-dark text-truncate" id="deadDeviceAddress">Cadiz City</div>
                    <div class="small text-muted" id="deadDeviceCoords">10.9504, 123.3081</div>
                </div>
            </div>

            <div class="d-flex gap-2">
                <button id="focusDeadDeviceBtn" class="btn btn-primary btn-sm flex-grow-1 rounded-pill">View on map</button>
                <button id="closeDeadDeviceModal" class="btn btn-light btn-sm flex-grow-1 rounded-pill">Close</button>
            </div>
        </div>
    </div>

    <!-- CHATBOT -->
    <div class="floating-chatbot" id="draggableChatbot"><div class="chatbot-window" id="chatbotWindow" role="dialog" aria-label="CADIZGO Assistant"><div class="chatbot-header"><div class="chatbot-title"><span class="chatbot-name">CADIZGO Assistant</span><span class="chatbot-status">Place details, locations, distances, and team replies</span></div><button id="chatbotClose" class="chatbot-close" type="button" aria-label="Close chat">Close</button></div><div class="chatbot-messages" id="chatbotMessages" aria-live="polite"><div class="chat-message bot"><div class="chat-sender">CADIZGO Assistant</div><div class="message-bubble">Welcome to CADIZGO Assistant. Ask about a place or category to get its description, location, and estimated distance from Cadiz City Plaza.</div></div></div><div class="chatbot-suggestions" id="chatbotSuggestions"><button type="button" class="chat-chip" data-faq="route">Get a route</button><button type="button" class="chat-chip" data-faq="rate">Rate a place</button><button type="button" class="chat-chip" data-faq="locate">My location</button><button type="button" class="chat-chip" data-faq="device">Find my device</button><button type="button" class="chat-chip" data-faq="team">Message the team</button></div><div class="chatbot-input-area"><input class="chatbot-input" id="chatbotInput" maxlength="500" placeholder="Type a message" aria-label="Message" autocomplete="off"><button class="chatbot-send" id="chatbotSend" aria-label="Send message">Send</button></div></div><button class="chatbot-icon" id="chatbotIcon" aria-label="Open chat">Chat<span class="chatbot-unread-badge" id="chatbotUnreadBadge"></span></button></div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.js"></script>    
<script src="../js/Cadiz_go.js?v=<?php echo filemtime(__DIR__ . '/../js/Cadiz_go.js'); ?>"></script>
</body>
</html>