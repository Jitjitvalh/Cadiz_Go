<?php
require_once __DIR__ . '/../Cadiz/session.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

require_once __DIR__ . '/../Cadiz/db.php';

function feedbackLandmarkPhotoUrl($photo) {
    if (!is_string($photo) || strpos($photo, 'uploads/landmarks/') !== 0) return $photo;
    $projectUrlPath = str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '')));
    return rtrim($projectUrlPath, '/') . '/image.php?path=' . rawurlencode($photo);
}

if (!$feedbackTableAvailable) {
    http_response_code(503);
    echo json_encode(['success' => false, 'message' => 'Feedback is temporarily unavailable while its database table is repaired.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrfToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (empty($_SESSION['admin_events_csrf']) ||
        !is_string($csrfToken) ||
        !hash_equals($_SESSION['admin_events_csrf'], $csrfToken)) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Your session expired. Refresh the page and try again.']);
        exit;
    }

    $request = json_decode(file_get_contents('php://input'), true);
    if (!is_array($request) || ($request['action'] ?? '') !== 'delete') {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid feedback request.']);
        exit;
    }

    $feedbackId = filter_var($request['id'] ?? null, FILTER_VALIDATE_INT);
    if (!$feedbackId || $feedbackId < 1) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Choose valid feedback to delete.']);
        exit;
    }

    $deleteStmt = $pdo->prepare("DELETE FROM $feedbackTableSql WHERE id = ?");
    $deleteStmt->execute([$feedbackId]);
    if ($deleteStmt->rowCount() === 0) {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'That feedback no longer exists.']);
        exit;
    }

    echo json_encode(['success' => true, 'message' => 'Feedback deleted.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    header('Allow: GET, POST');
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

$visibleFeedbackCondition = "(EXISTS (
    SELECT 1
    FROM landmarks l
    WHERE LOWER(TRIM(l.name)) = LOWER(TRIM(f.place_name))
      AND LOWER(TRIM(l.category)) NOT IN ('emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety')
))";
$stats = $pdo->query("SELECT COUNT(*) AS total, AVG(f.rating) AS average FROM $feedbackTableSql f WHERE $visibleFeedbackCondition")->fetch();
$feedback = $pdo->query(
    "SELECT f.id, f.user_id, f.user_name, f.place_name, f.comment, f.rating, f.created_at,
            COALESCE(u.full_name, legacy.full_name, f.user_name) AS display_name,
            COALESCE(u.username, legacy.username, '') AS username,
            lf.photo AS landmark_photo
     FROM $feedbackTableSql f
     LEFT JOIN users u ON u.id = f.user_id
     LEFT JOIN users legacy ON legacy.full_name = f.user_name
     LEFT JOIN landmarks lf ON LOWER(TRIM(lf.name)) = LOWER(TRIM(f.place_name))
     WHERE $visibleFeedbackCondition
     ORDER BY f.created_at DESC, f.id DESC"
)->fetchAll();
$leaderboard = $pdo->query(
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

foreach ($feedback as &$entry) {
    $entry['id'] = (int)$entry['id'];
    $entry['user_id'] = $entry['user_id'] !== null ? (int)$entry['user_id'] : null;
    $entry['rating'] = (int)$entry['rating'];
    $entry['date_label'] = date('M j, Y', strtotime($entry['created_at']));
    $entry['landmark_photo'] = feedbackLandmarkPhotoUrl($entry['landmark_photo'] ?? null);
}
unset($entry);

foreach ($leaderboard as &$landmark) {
    $landmark['rating_count'] = (int)$landmark['rating_count'];
    $landmark['average_rating'] = (float)$landmark['average_rating'];
    $landmark['photo'] = feedbackLandmarkPhotoUrl($landmark['photo'] ?? null);
}
unset($landmark);

echo json_encode([
    'success' => true,
    'total' => (int)$stats['total'],
    'average' => $stats['average'] !== null ? (float)$stats['average'] : 0,
    'feedback' => $feedback,
    'leaderboard' => $leaderboard,
], JSON_INVALID_UTF8_SUBSTITUTE);
