<?php
require_once __DIR__ . '/session.php';
header('Content-Type: application/json');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
require_once 'db.php';

$action = isset($_GET['action']) ? $_GET['action'] : (isset($_POST['action']) ? $_POST['action'] : '');

function jsonOut($data) {
    $response = json_encode($data);
    header('Content-Length: ' . strlen($response));
    echo $response;
    exit;
}
function err($msg, $code = 400) { http_response_code($code); jsonOut(['success' => false, 'message' => $msg]); }
function saveLandmarkPhoto($photo) {
    if ($photo === null) return null;
    if (!is_string($photo)) err('Photo data must be a string');
    if ($photo === '') return null;
    if (strlen($photo) > 512 * 1024) {
        err('Photo is too large. Please choose a smaller image.', 413);
    }
    if (!preg_match('/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/]+={0,2})$/D', $photo, $matches)) {
        err('Choose a valid JPEG, PNG, or WebP image.');
    }

    $imageBytes = base64_decode($matches[2], true);
    if ($imageBytes === false || strlen($imageBytes) > 384 * 1024) {
        err('Photo data is invalid or too large.', 413);
    }
    $imageInfo = @getimagesizefromstring($imageBytes);
    $mimeToExtension = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!$imageInfo || !isset($mimeToExtension[$imageInfo['mime']]) ||
        $imageInfo['mime'] !== 'image/' . $matches[1]) {
        err('The uploaded photo is not a valid image.');
    }

    $uploadDirectory = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'landmarks';
    if (!is_dir($uploadDirectory) && !@mkdir($uploadDirectory, 0755, true) && !is_dir($uploadDirectory)) {
        err('Could not create the landmark image folder.', 500);
    }

    $filename = bin2hex(random_bytes(16)) . '.' . $mimeToExtension[$imageInfo['mime']];
    $destination = $uploadDirectory . DIRECTORY_SEPARATOR . $filename;
    $bytesWritten = @file_put_contents($destination, $imageBytes, LOCK_EX);
    if ($bytesWritten !== strlen($imageBytes)) {
        if (file_exists($destination)) @unlink($destination);
        err('Could not save the landmark image file.', 500);
    }

    return 'uploads/landmarks/' . $filename;
}

function landmarkPhotoUrl($photo) {
    if (!is_string($photo) || strpos($photo, 'uploads/landmarks/') !== 0) return $photo;
    $projectUrlPath = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
    if ($projectUrlPath === '.') $projectUrlPath = '';
    return rtrim($projectUrlPath, '/') . '/image.php?path=' . rawurlencode($photo);
}

function deleteLandmarkPhotoFile($photo) {
    if (!is_string($photo) ||
        !preg_match('/^uploads\/landmarks\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i', $photo)) {
        return;
    }
    $photoPath = dirname(__DIR__) . DIRECTORY_SEPARATOR .
        str_replace('/', DIRECTORY_SEPARATOR, $photo);
    if (is_file($photoPath) && !unlink($photoPath)) {
        error_log('Could not remove landmark image file: ' . $photoPath);
    }
}

if ($action === 'barangay_pins') {
    try {
        $stmt = $pdo->query("SELECT id, name, captain, address, contact_number, lat, lng, photo FROM barangay_pins ORDER BY id ASC");
        $pins = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($pins as &$pin) {
            $pin['id'] = (int)$pin['id'];
            $pin['lat'] = (float)$pin['lat'];
            $pin['lng'] = (float)$pin['lng'];
            $pin['photo'] = landmarkPhotoUrl($pin['photo']);
        }
        jsonOut(['success' => true, 'pins' => $pins]);
    } catch (PDOException $e) {
        err('Database error: ' . $e->getMessage(), 500);
    }
}

// GET / READ operations are public
if ($action === 'list') {
    try {
        if ($feedbackTableAvailable) {
            $stmt = $pdo->query(
                "SELECT 
                    l.id, 
                    l.name, 
                    l.barangay,
                    l.description, 
                    l.lat, 
                    l.lng, 
                    l.photo, 
                    l.category,
                    COALESCE(ROUND(AVG(f.rating), 1), 0) AS rating,
                    COUNT(f.id) AS reviews
                 FROM landmarks l
                 LEFT JOIN $feedbackTableSql f ON LOWER(TRIM(f.place_name)) = LOWER(TRIM(l.name))
                    AND LOWER(TRIM(l.category)) NOT IN ('emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety', 'historical', 'heritage', 'cultural', 'culture', 'historical & cultural heritage')
                 GROUP BY l.id
                 ORDER BY l.id ASC"
            );
        } else {
            $stmt = $pdo->query(
                "SELECT id, name, barangay, description, lat, lng, photo, category,
                        0 AS rating, 0 AS reviews
                 FROM landmarks
                 ORDER BY id ASC"
            );
        }
        $landmarks = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        // Convert types correctly
        foreach ($landmarks as &$lm) {
            $lm['id'] = (int)$lm['id'];
            $lm['lat'] = (float)$lm['lat'];
            $lm['lng'] = (float)$lm['lng'];
            $lm['rating'] = (float)$lm['rating'];
            $lm['reviews'] = (int)$lm['reviews'];
            $lm['photo'] = landmarkPhotoUrl($lm['photo']);
        }
        unset($lm);
        jsonOut(['success' => true, 'landmarks' => $landmarks]);
    } catch (PDOException $e) {
        err('Database error: ' . $e->getMessage(), 500);
    }
}

// WRITE operations require admin session
if (in_array($action, ['add', 'update', 'delete', 'add_barangay_pin', 'update_barangay_pin', 'delete_barangay_pin'], true)) {
    if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
        err('Unauthorized: Admin access required', 403);
    }
    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int)$_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > 600 * 1024) {
        err('Request is too large.', 413);
    }
}

$requiresCsrf = in_array($action, [
    'add_barangay_pin', 'update_barangay_pin', 'delete_barangay_pin'
], true);
if ($requiresCsrf) {
    $csrfToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (empty($_SESSION['admin_events_csrf']) ||
        !is_string($csrfToken) ||
        !hash_equals($_SESSION['admin_events_csrf'], $csrfToken)) {
        err('Your session expired. Refresh the page and try again.', 403);
    }
}

if ($action === 'add_barangay_pin') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) $body = $_POST;
    $name = isset($body['name']) && is_string($body['name']) ? trim($body['name']) : '';
    $captain = isset($body['captain']) && is_string($body['captain']) ? trim($body['captain']) : '';
    $address = isset($body['address']) && is_string($body['address']) ? trim($body['address']) : '';
    $contactNumber = isset($body['contact_number']) && is_string($body['contact_number']) ? trim($body['contact_number']) : '';
    $lat = isset($body['lat']) ? (float)$body['lat'] : 0.0;
    $lng = isset($body['lng']) ? (float)$body['lng'] : 0.0;

    if ($name === '' || strlen($name) > 100) err('Enter a barangay name of 1 to 100 characters.');
    if ($captain === '' || strlen($captain) > 150) err('Enter a barangay captain name of 1 to 150 characters.');
    if ($address === '' || strlen($address) > 255) err('Enter a barangay address of 1 to 255 characters.');
    if ($contactNumber === '' || strlen($contactNumber) > 30) err('Enter a contact number of 1 to 30 characters.');
    if (!$lat || !$lng) err('Latitude and Longitude are required');
    $photo = saveLandmarkPhoto(isset($body['photo']) ? $body['photo'] : null);

    try {
        $stmt = $pdo->prepare("INSERT INTO barangay_pins (name, captain, address, contact_number, lat, lng, photo) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$name, $captain, $address, $contactNumber, $lat, $lng, $photo]);
        jsonOut([
            'success' => true,
            'id' => (int)$pdo->lastInsertId(),
            'photo' => landmarkPhotoUrl($photo),
        ]);
    } catch (PDOException $e) {
        deleteLandmarkPhotoFile($photo);
        if (isset($e->errorInfo[1]) && (int)$e->errorInfo[1] === 1062) {
            err('A pin has already been saved for this barangay.', 409);
        }
        err('Database error: ' . $e->getMessage(), 500);
    }
}

if ($action === 'update_barangay_pin') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) $body = $_POST;
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    $name = isset($body['name']) && is_string($body['name']) ? trim($body['name']) : '';
    $captain = isset($body['captain']) && is_string($body['captain']) ? trim($body['captain']) : '';
    $address = isset($body['address']) && is_string($body['address']) ? trim($body['address']) : '';
    $contactNumber = isset($body['contact_number']) && is_string($body['contact_number']) ? trim($body['contact_number']) : '';
    $lat = isset($body['lat']) ? (float)$body['lat'] : 0.0;
    $lng = isset($body['lng']) ? (float)$body['lng'] : 0.0;
    $hasPhoto = array_key_exists('photo', $body);

    if (!$id) err('Barangay pin ID is required.');
    if ($name === '' || strlen($name) > 100) err('Enter a barangay name of 1 to 100 characters.');
    if ($captain === '' || strlen($captain) > 150) err('Enter a barangay captain name of 1 to 150 characters.');
    if ($address === '' || strlen($address) > 255) err('Enter a barangay address of 1 to 255 characters.');
    if ($contactNumber === '' || strlen($contactNumber) > 30) err('Enter a contact number of 1 to 30 characters.');
    if (!$lat || !$lng) err('Latitude and Longitude are required.');

    $photo = null;
    try {
        $existingStmt = $pdo->prepare('SELECT photo FROM barangay_pins WHERE id = ?');
        $existingStmt->execute([$id]);
        $existingPhoto = $existingStmt->fetchColumn();
        if ($existingPhoto === false) err('Barangay pin not found.', 404);

        if ($hasPhoto) {
            $photo = saveLandmarkPhoto($body['photo']);
            $stmt = $pdo->prepare('UPDATE barangay_pins SET name = ?, captain = ?, address = ?, contact_number = ?, lat = ?, lng = ?, photo = ? WHERE id = ?');
            $stmt->execute([$name, $captain, $address, $contactNumber, $lat, $lng, $photo, $id]);
            if ($existingPhoto !== $photo) deleteLandmarkPhotoFile($existingPhoto);
        } else {
            $stmt = $pdo->prepare('UPDATE barangay_pins SET name = ?, captain = ?, address = ?, contact_number = ?, lat = ?, lng = ? WHERE id = ?');
            $stmt->execute([$name, $captain, $address, $contactNumber, $lat, $lng, $id]);
            $photo = $existingPhoto;
        }

        jsonOut(['success' => true, 'photo' => landmarkPhotoUrl($photo)]);
    } catch (PDOException $e) {
        if ($hasPhoto) deleteLandmarkPhotoFile($photo);
        if (isset($e->errorInfo[1]) && (int)$e->errorInfo[1] === 1062) {
            err('A pin has already been saved for this barangay.', 409);
        }
        err('Database error: ' . $e->getMessage(), 500);
    }
}

if ($action === 'delete_barangay_pin') {
    $body = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    if (!$id) err('Barangay pin ID is required.');

    try {
        $photoStmt = $pdo->prepare('SELECT photo FROM barangay_pins WHERE id = ?');
        $photoStmt->execute([$id]);
        $photo = $photoStmt->fetchColumn();
        if ($photo === false) err('Barangay pin not found.', 404);

        $stmt = $pdo->prepare('DELETE FROM barangay_pins WHERE id = ?');
        $stmt->execute([$id]);
        deleteLandmarkPhotoFile($photo);
        jsonOut(['success' => true]);
    } catch (PDOException $e) {
        err('Database error: ' . $e->getMessage(), 500);
    }
}

if ($action === 'add') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) $body = $_POST;
    $name = isset($body['name']) ? trim($body['name']) : '';
    $barangay = isset($body['barangay']) && is_string($body['barangay']) ? trim($body['barangay']) : null;
    $description = isset($body['description']) ? trim($body['description']) : '';
    $lat = isset($body['lat']) ? (float)$body['lat'] : 0.0;
    $lng = isset($body['lng']) ? (float)$body['lng'] : 0.0;
    $category = isset($body['category']) ? trim($body['category']) : 'historical';

    if ($name === '') err('Name is required');
    if ($barangay !== null && ($barangay === '' || strlen($barangay) > 100)) {
        err('Barangay name must be 1 to 100 characters when provided.');
    }
    if (!$lat || !$lng) err('Latitude and Longitude are required');
    $photo = saveLandmarkPhoto(isset($body['photo']) ? $body['photo'] : null);

    try {
        $stmt = $pdo->prepare("INSERT INTO landmarks (name, barangay, description, lat, lng, photo, category) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([$name, $barangay, $description, $lat, $lng, $photo, $category]);
        jsonOut([
            'success' => true,
            'id' => (int)$pdo->lastInsertId(),
            'photo' => landmarkPhotoUrl($photo),
        ]);
    } catch (PDOException $e) {
        deleteLandmarkPhotoFile($photo);
        err('Database error: ' . $e->getMessage(), 500);
    }
}

if ($action === 'update') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) $body = $_POST;
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    $name = isset($body['name']) ? trim($body['name']) : '';
    $hasBarangay = array_key_exists('barangay', $body);
    $barangay = $hasBarangay && is_string($body['barangay']) ? trim($body['barangay']) : '';
    $description = isset($body['description']) ? trim($body['description']) : '';
    $lat = isset($body['lat']) ? (float)$body['lat'] : 0.0;
    $lng = isset($body['lng']) ? (float)$body['lng'] : 0.0;
    $hasPhoto = array_key_exists('photo', $body);
    $category = isset($body['category']) ? trim($body['category']) : 'historical';

    if (!$id) err('ID is required');
    if ($name === '') err('Name is required');
    if ($hasBarangay && ($barangay === '' || strlen($barangay) > 100)) err('Enter a barangay name of 1 to 100 characters.');
    if (!$lat || !$lng) err('Latitude and Longitude are required');

    $photo = null;
    try {
        $oldPhotoStmt = $pdo->prepare('SELECT photo FROM landmarks WHERE id = ?');
        $oldPhotoStmt->execute([$id]);
        $oldPhoto = $oldPhotoStmt->fetchColumn();
        if ($oldPhoto === false) err('Landmark not found.', 404);
        $photo = $hasPhoto ? saveLandmarkPhoto($body['photo']) : null;
        $fields = ['name = ?', 'description = ?', 'lat = ?', 'lng = ?', 'category = ?'];
        $values = [$name, $description, $lat, $lng, $category];
        if ($hasPhoto) {
            $fields[] = 'photo = ?';
            $values[] = $photo;
        }
        if ($hasBarangay) {
            $fields[] = 'barangay = ?';
            $values[] = $barangay;
        }
        $values[] = $id;
        $stmt = $pdo->prepare('UPDATE landmarks SET ' . implode(', ', $fields) . ' WHERE id = ?');
        $stmt->execute($values);
        if ($hasPhoto && $oldPhoto !== false && $oldPhoto !== $photo) {
            deleteLandmarkPhotoFile($oldPhoto);
        }
        jsonOut([
            'success' => true,
            'photo' => landmarkPhotoUrl($hasPhoto ? $photo : ($oldPhoto !== false ? $oldPhoto : null)),
        ]);
    } catch (PDOException $e) {
        if ($hasPhoto) deleteLandmarkPhotoFile($photo);
        err('Database error: ' . $e->getMessage(), 500);
    }
}

if ($action === 'delete') {
    $body = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    $id = isset($body['id']) ? (int)$body['id'] : 0;

    if (!$id) err('ID is required');

    try {
        $photoStmt = $pdo->prepare('SELECT photo FROM landmarks WHERE id = ?');
        $photoStmt->execute([$id]);
        $photo = $photoStmt->fetchColumn();
        $stmt = $pdo->prepare("DELETE FROM landmarks WHERE id = ?");
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            err('Landmark not found.', 404);
        }
        deleteLandmarkPhotoFile($photo);
        jsonOut(['success' => true]);
    } catch (PDOException $e) {
        err('Database error: ' . $e->getMessage(), 500);
    }
}

err('Unknown action');
?>
