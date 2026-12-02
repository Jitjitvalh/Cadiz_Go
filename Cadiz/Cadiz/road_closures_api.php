<?php
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $stmt = $pdo->query('SELECT id, lat, lng, created_at FROM cadizgo_road_closures ORDER BY id ASC');
        $closures = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($closures as &$closure) {
            $closure['id'] = (int)$closure['id'];
            $closure['lat'] = (float)$closure['lat'];
            $closure['lng'] = (float)$closure['lng'];
        }
        unset($closure);
        echo json_encode(['success' => true, 'closures' => $closures], JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        header('Allow: GET, POST');
        echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
        exit;
    }

    if (empty($_SESSION['admin_id'])) {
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

    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid request data.']);
        exit;
    }

    $action = isset($input['action']) ? trim((string)$input['action']) : '';
    if ($action === 'add') {
        $lat = filter_var($input['lat'] ?? null, FILTER_VALIDATE_FLOAT);
        $lng = filter_var($input['lng'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($lat === false || $lng === false || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid point on the map.']);
            exit;
        }

        $stmt = $pdo->prepare('INSERT INTO cadizgo_road_closures (lat, lng, created_by) VALUES (?, ?, ?)');
        $stmt->execute([$lat, $lng, (int)$_SESSION['admin_id']]);
        echo json_encode([
            'success' => true,
            'closure' => [
                'id' => (int)$pdo->lastInsertId(),
                'lat' => (float)$lat,
                'lng' => (float)$lng,
            ],
        ]);
        exit;
    }

    if ($action === 'remove') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid road closure.']);
            exit;
        }
        $stmt = $pdo->prepare('DELETE FROM cadizgo_road_closures WHERE id = ?');
        $stmt->execute([$id]);
        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'This road closure was already removed.']);
            exit;
        }
        echo json_encode(['success' => true]);
        exit;
    }

    if ($action === 'update') {
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        $lat = filter_var($input['lat'] ?? null, FILTER_VALIDATE_FLOAT);
        $lng = filter_var($input['lng'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($id === false || $id < 1 || $lat === false || $lng === false
            || $lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Choose a valid road closure location.']);
            exit;
        }

        $stmt = $pdo->prepare('UPDATE cadizgo_road_closures SET lat = ?, lng = ? WHERE id = ?');
        $stmt->execute([$lat, $lng, $id]);
        if ($stmt->rowCount() === 0) {
            $existsStmt = $pdo->prepare('SELECT 1 FROM cadizgo_road_closures WHERE id = ?');
            $existsStmt->execute([$id]);
            if (!$existsStmt->fetchColumn()) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'This road closure was not found.']);
                exit;
            }
        }
        echo json_encode(['success' => true]);
        exit;
    }

    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Unknown road closure action.']);
} catch (PDOException $error) {
    error_log('Road closure API database error: ' . $error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Road closures are temporarily unavailable.']);
}
