<?php
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
ob_start();
register_shutdown_function(function () {
    $response = ob_get_contents();
    if ($response === false) return;
    ob_end_clean();
    header('Content-Length: ' . strlen($response));
    echo $response;
});

$isAdmin = isset($_SESSION['admin_id']) && !empty($_SESSION['admin_id']);
$today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Manila')))->format('Y-m-d');

function eventImageUrl($imagePath) {
    if (!is_string($imagePath) ||
        !preg_match('/^uploads\/events\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i', $imagePath)) {
        return null;
    }

    $projectUrlPath = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
    if ($projectUrlPath === '.') $projectUrlPath = '';
    return rtrim($projectUrlPath, '/') . '/image.php?path=' . rawurlencode($imagePath);
}

function saveEventImage($file) {
    if (!is_array($file) || !isset($file['error']) || $file['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($file['error'] !== UPLOAD_ERR_OK) {
        http_response_code($file['error'] === UPLOAD_ERR_INI_SIZE || $file['error'] === UPLOAD_ERR_FORM_SIZE ? 413 : 400);
        echo json_encode(['success' => false, 'message' => 'The event image could not be uploaded. Choose another image and try again.']);
        exit;
    }
    if (!isset($file['size']) || $file['size'] < 1 || $file['size'] > 5 * 1024 * 1024) {
        http_response_code(413);
        echo json_encode(['success' => false, 'message' => 'Event images must be 5 MB or smaller.']);
        exit;
    }
    if (!isset($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Choose a valid event image.']);
        exit;
    }

    $imageInfo = @getimagesize($file['tmp_name']);
    $mimeToExtension = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!$imageInfo || !isset($mimeToExtension[$imageInfo['mime']])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Choose a valid JPEG, PNG, or WebP image.']);
        exit;
    }

    $uploadDirectory = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'events';
    if (!is_dir($uploadDirectory) && !@mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
        error_log('Event API could not create the event image directory: ' . $uploadDirectory);
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Event images are temporarily unavailable.']);
        exit;
    }

    $filename = bin2hex(random_bytes(16)) . '.' . $mimeToExtension[$imageInfo['mime']];
    if (!move_uploaded_file($file['tmp_name'], $uploadDirectory . DIRECTORY_SEPARATOR . $filename)) {
        error_log('Event API could not move an uploaded event image.');
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'The event image could not be saved.']);
        exit;
    }

    return 'uploads/events/' . $filename;
}

function deleteEventImage($imagePath) {
    if (!is_string($imagePath) ||
        !preg_match('/^uploads\/events\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i', $imagePath)) {
        return;
    }
    $filePath = dirname(__DIR__) . DIRECTORY_SEPARATOR .
        str_replace('/', DIRECTORY_SEPARATOR, $imagePath);
    if (is_file($filePath) && !unlink($filePath)) {
        error_log('Event API could not remove event image file: ' . $filePath);
    }
}

try {
    $eventColumns = $pdo->query('SHOW COLUMNS FROM events')->fetchAll(PDO::FETCH_COLUMN);
    if (!in_array('lat', $eventColumns, true)) {
        $pdo->exec('ALTER TABLE events ADD COLUMN lat DECIMAL(10,8) DEFAULT NULL');
    }
    if (!in_array('lng', $eventColumns, true)) {
        $pdo->exec('ALTER TABLE events ADD COLUMN lng DECIMAL(11,8) DEFAULT NULL');
    }
    if (!in_array('image_path', $eventColumns, true)) {
        $pdo->exec('ALTER TABLE events ADD COLUMN image_path VARCHAR(255) DEFAULT NULL');
    }
} catch (PDOException $error) {
    error_log('Event API schema error: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Event features are temporarily unavailable.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        $stmt = $pdo->prepare(
            'SELECT id, title, description, location, event_date, event_time, lat, lng, image_path
             FROM events
             WHERE event_date >= ?
             ORDER BY event_date ASC, event_time ASC, id ASC'
        );
        $stmt->execute([$today]);
        $events = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($events as &$event) {
            $event['id'] = (int)$event['id'];
            $event['lat'] = $event['lat'] !== null ? (float)$event['lat'] : null;
            $event['lng'] = $event['lng'] !== null ? (float)$event['lng'] : null;
            $event['image_url'] = eventImageUrl($event['image_path']);
            unset($event['image_path']);
        }
        unset($event);
        echo json_encode(['success' => true, 'events' => $events], JSON_INVALID_UTF8_SUBSTITUTE);
    } catch (PDOException $error) {
        error_log('Event API database error: ' . $error->getMessage());
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Upcoming events could not be loaded.']);
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

if (!$isAdmin) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Administrator sign-in is required.']);
    exit;
}

$csrfToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
if (empty($_SESSION['admin_events_csrf']) || !hash_equals($_SESSION['admin_events_csrf'], $csrfToken)) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Your session expired. Refresh the page and try again.']);
    exit;
}

$contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
if ($contentLength > 6 * 1024 * 1024) {
    http_response_code(413);
    echo json_encode(['success' => false, 'message' => 'The event request is too large.']);
    exit;
}

$contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
$input = strpos($contentType, 'multipart/form-data') === 0
    ? $_POST
    : json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid request data.']);
    exit;
}

$action = isset($input['action']) ? trim((string)$input['action']) : '';
$savedImagePath = null;

try {
    if ($action === 'create') {
        $title = trim((string)($input['title'] ?? ''));
        $description = trim((string)($input['description'] ?? ''));
        $location = trim((string)($input['location'] ?? ''));
        $eventDate = trim((string)($input['event_date'] ?? ''));
        $eventTime = trim((string)($input['event_time'] ?? ''));

        $parsedDate = DateTime::createFromFormat('!Y-m-d', $eventDate);
        if ($title === '' || mb_strlen($title) > 160) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Enter an event name up to 160 characters.']);
            exit;
        }
        if (!$parsedDate || $parsedDate->format('Y-m-d') !== $eventDate || $eventDate < $today) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid date today or later.']);
            exit;
        }
        if (mb_strlen($location) > 160) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Location must be 160 characters or fewer.']);
            exit;
        }
        if ($eventTime !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $eventTime)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Enter a valid event time.']);
            exit;
        }

        $savedImagePath = saveEventImage($_FILES['image'] ?? null);
        $stmt = $pdo->prepare(
            'INSERT INTO events (title, description, location, event_date, event_time, image_path)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $title,
            $description !== '' ? $description : null,
            $location !== '' ? $location : null,
            $eventDate,
            $eventTime !== '' ? $eventTime : null,
            $savedImagePath,
        ]);
        echo json_encode([
            'success' => true,
            'message' => 'Event added. Choose its location on the map.',
            'id' => (int)$pdo->lastInsertId(),
            'image_url' => eventImageUrl($savedImagePath),
        ]);
        exit;
    }

    if ($action === 'update') {
        $eventId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        $title = trim((string)($input['title'] ?? ''));
        $description = trim((string)($input['description'] ?? ''));
        $location = trim((string)($input['location'] ?? ''));
        $eventDate = trim((string)($input['event_date'] ?? ''));
        $eventTime = trim((string)($input['event_time'] ?? ''));

        $parsedDate = DateTime::createFromFormat('!Y-m-d', $eventDate);
        if (!$eventId || $eventId < 1) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid event to update.']);
            exit;
        }
        if ($title === '' || mb_strlen($title) > 160) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Enter an event name up to 160 characters.']);
            exit;
        }
        if (!$parsedDate || $parsedDate->format('Y-m-d') !== $eventDate || $eventDate < $today) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid date today or later.']);
            exit;
        }
        if (mb_strlen($location) > 160) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Location must be 160 characters or fewer.']);
            exit;
        }
        if ($eventTime !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $eventTime)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Enter a valid event time.']);
            exit;
        }

        $existingStmt = $pdo->prepare('SELECT image_path FROM events WHERE id = ?');
        $existingStmt->execute([$eventId]);
        $existingImagePath = $existingStmt->fetchColumn();
        if ($existingImagePath === false) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'That event no longer exists.']);
            exit;
        }

        $savedImagePath = saveEventImage($_FILES['image'] ?? null);
        $imagePath = $savedImagePath !== null
            ? $savedImagePath
            : (!empty($input['remove_image']) ? null : $existingImagePath);
        $stmt = $pdo->prepare(
            'UPDATE events
             SET title = ?, description = ?, location = ?, event_date = ?, event_time = ?, image_path = ?
             WHERE id = ?'
        );
        $stmt->execute([
            $title,
            $description !== '' ? $description : null,
            $location !== '' ? $location : null,
            $eventDate,
            $eventTime !== '' ? $eventTime : null,
            $imagePath,
            $eventId,
        ]);
        if ($imagePath !== $existingImagePath) {
            deleteEventImage($existingImagePath);
        }
        echo json_encode([
            'success' => true,
            'message' => 'Event updated.',
            'image_url' => eventImageUrl($imagePath),
        ]);
        exit;
    }

    if ($action === 'set_location') {
        $eventId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        $lat = $input['lat'] ?? null;
        $lng = $input['lng'] ?? null;
        if (!$eventId || $eventId < 1 ||
            !is_numeric($lat) || !is_numeric($lng) ||
            !is_finite((float)$lat) || !is_finite((float)$lng) ||
            (float)$lat < -90 || (float)$lat > 90 ||
            (float)$lng < -180 || (float)$lng > 180) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid event location on the map.']);
            exit;
        }

        $stmt = $pdo->prepare('UPDATE events SET lat = ?, lng = ? WHERE id = ?');
        $stmt->execute([(float)$lat, (float)$lng, $eventId]);
        if ($stmt->rowCount() === 0) {
            $exists = $pdo->prepare('SELECT 1 FROM events WHERE id = ?');
            $exists->execute([$eventId]);
            if (!$exists->fetchColumn()) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'That event no longer exists.']);
                exit;
            }
        }
        echo json_encode(['success' => true, 'message' => 'Event location saved.']);
        exit;
    }

    if ($action === 'delete') {
        $eventId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$eventId || $eventId < 1) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid event.']);
            exit;
        }
        $imageStmt = $pdo->prepare('SELECT image_path FROM events WHERE id = ?');
        $imageStmt->execute([$eventId]);
        $imagePath = $imageStmt->fetchColumn();
        $stmt = $pdo->prepare('DELETE FROM events WHERE id = ?');
        $stmt->execute([$eventId]);
        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'That event no longer exists.']);
            exit;
        }
        deleteEventImage($imagePath);
        echo json_encode(['success' => true, 'message' => 'Event removed.']);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unknown event action.']);
} catch (PDOException $error) {
    deleteEventImage($savedImagePath);
    error_log('Event API database error: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'The event could not be saved. Please try again.']);
}
