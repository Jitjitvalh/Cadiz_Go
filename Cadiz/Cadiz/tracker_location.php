<?php
session_start();
header('Content-Type: application/json');
require_once 'db.php';

$action = isset($_GET['action']) ? $_GET['action'] : (isset($_POST['action']) ? $_POST['action'] : '');
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    $input = $_POST;
}

function jsonOut($data) {
    echo json_encode($data);
    exit;
}

function err($msg, $code = 400) {
    http_response_code($code);
    jsonOut(['success' => false, 'message' => $msg]);
}

// ── Ensure tracker_locations table exists with full schema ──
function ensureTrackerTable($pdo) {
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

    // ── Safely add any missing columns to existing tables ──
    $alterCols = [
        'device_info'  => "ALTER TABLE `tracker_locations` ADD COLUMN `device_info`  VARCHAR(255) DEFAULT NULL",
        'device_type'  => "ALTER TABLE `tracker_locations` ADD COLUMN `device_type`  VARCHAR(50)  DEFAULT NULL",
        'device_model' => "ALTER TABLE `tracker_locations` ADD COLUMN `device_model` VARCHAR(100) DEFAULT NULL",
        'os_version'   => "ALTER TABLE `tracker_locations` ADD COLUMN `os_version`   VARCHAR(100) DEFAULT NULL",
        'browser_name' => "ALTER TABLE `tracker_locations` ADD COLUMN `browser_name` VARCHAR(100) DEFAULT NULL",
        'ip_address'   => "ALTER TABLE `tracker_locations` ADD COLUMN `ip_address`   VARCHAR(45)  DEFAULT NULL",
        'battery_level'=> "ALTER TABLE `tracker_locations` ADD COLUMN `battery_level` FLOAT       DEFAULT NULL",
        'status'       => "ALTER TABLE `tracker_locations` ADD COLUMN `status`        VARCHAR(50)  DEFAULT 'online'",
    ];

    foreach ($alterCols as $col => $sql) {
        try {
            $pdo->query("SELECT `$col` FROM `tracker_locations` LIMIT 1");
        } catch (PDOException $e) {
            $pdo->exec($sql);
        }
    }
}

try {
    ensureTrackerTable($pdo);
} catch (PDOException $e) {
    error_log('Unable to initialize tracker_locations: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Unable to initialize location storage.']);
    exit;
}

if ($action === 'sharing') {
    err('Location sharing has been removed.', 403);
}

if ($action === 'update') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        err('Method not allowed.', 405);
    }
    if (!isset($_SESSION['user_id']) || empty($_SESSION['user_id'])) {
        err('Sign in to save your location.', 401);
    }

    $lat = isset($input['lat']) && is_numeric($input['lat']) ? (float)$input['lat'] : null;
    $lng = isset($input['lng']) && is_numeric($input['lng']) ? (float)$input['lng'] : null;
    if ($lat === null || $lng === null || !is_finite($lat) || !is_finite($lng)
        || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
        err('A valid latitude and longitude are required.');
    }

    $accuracy = isset($input['accuracy']) && is_numeric($input['accuracy'])
        ? (float)$input['accuracy'] : null;
    if ($accuracy !== null && (!is_finite($accuracy) || $accuracy < 0)) {
        $accuracy = null;
    }
    $battery = isset($input['battery_level']) && is_numeric($input['battery_level'])
        ? (float)$input['battery_level'] : null;
    if ($battery !== null && ($battery < 0 || $battery > 100)) {
        $battery = null;
    }
    $deviceInfo = isset($input['device_info'])
        ? substr(trim((string)$input['device_info']), 0, 255) : null;
    $deviceType = isset($input['device_type']) && in_array(
        $input['device_type'],
        ['Android', 'iOS', 'Windows Phone', 'Windows', 'macOS', 'Linux', 'Chrome OS'],
        true
    ) ? $input['device_type'] : null;
    $deviceModel = isset($input['device_model'])
        ? substr(trim((string)$input['device_model']), 0, 100) : null;
    $osVersion = isset($input['os_version'])
        ? substr(trim((string)$input['os_version']), 0, 100) : null;
    $browserName = isset($input['browser_name'])
        ? substr(trim((string)$input['browser_name']), 0, 100) : null;
    $status = isset($input['status']) && in_array($input['status'], ['online', 'offline', 'low_battery', 'critical_battery', 'charging'], true)
        ? $input['status'] : 'online';

    $stmt = $pdo->prepare(
        "INSERT INTO tracker_locations
            (user_id, lat, lng, accuracy, device_info, device_type, device_model, os_version, browser_name, ip_address, battery_level, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)"
    );
    $stmt->execute([
        (int)$_SESSION['user_id'],
        $lat,
        $lng,
        $accuracy,
        $deviceInfo,
        $deviceType,
        $deviceModel,
        $osVersion,
        $browserName,
        $battery,
        $status
    ]);

    jsonOut(['success' => true]);
}

// ── GET LAST KNOWN LOCATION (before device died / offline) ──
if ($action === 'get_last_known_location' || $action === 'get_device_location') {
    if (!isset($_SESSION['user_id']) || empty($_SESSION['user_id'])) {
        err('Sign in to view your saved location.', 401);
    }

    $stmt = $pdo->prepare(
        "SELECT * FROM tracker_locations
         WHERE user_id = ? AND device_type IN ('Android', 'iOS')
         ORDER BY id DESC LIMIT 1"
    );
    $stmt->execute([(int)$_SESSION['user_id']]);
    $loc = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($loc) {
        jsonOut([
            'success' => true,
            'location' => [
                'id'            => (int)$loc['id'],
                'user_id'       => (int)$loc['user_id'],
                'lat'           => (float)$loc['lat'],
                'lng'           => (float)$loc['lng'],
                'accuracy'      => $loc['accuracy'] ? (float)$loc['accuracy'] : null,
                'battery_level' => isset($loc['battery_level']) && $loc['battery_level'] !== null ? (float)$loc['battery_level'] : null,
                'status'        => $loc['status'] ?? 'online',
                'device_info'   => $loc['device_info'] ?? null,
                'device_type'   => $loc['device_type'] ?? null,
                'device_model'  => $loc['device_model'] ?? null,
                'created_at'    => $loc['created_at']
            ]
        ]);
    } else {
        jsonOut(['success' => false, 'message' => 'No recorded location found']);
    }
}

// Location records can only be accessed by the owning account.
if ($action === 'list_users') {
    err('Location data is private to each signed-in account.', 403);
}

if ($action === 'get_history') {
    err('Location history is private to each signed-in account.', 403);
}

err('Unknown action');
?>
