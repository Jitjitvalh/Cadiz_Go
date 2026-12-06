<?php
header('Content-Type: application/json');
session_start();
require_once 'db.php';

if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'POST'], true)) {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method Not Allowed']);
    exit;
}

if (!$feedbackTableAvailable) {
    http_response_code(503);
    echo json_encode(['success' => false, 'message' => 'Ratings are temporarily unavailable while the feedback database table is repaired.']);
    exit;
}

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Please log in to submit a rating.']);
    exit;
}

$userStmt = $pdo->prepare("SELECT `is_verified`, `full_name` FROM `users` WHERE `id` = ?");
$userStmt->execute([(int)$_SESSION['user_id']]);
$currentUser = $userStmt->fetch();
if (!$currentUser || !(bool)$currentUser['is_verified']) {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Your account must be verified by an admin before you can rate.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $placeName = isset($_GET['place_name']) ? trim((string)$_GET['place_name']) : '';
    if ($placeName === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Tourist spot name is required']);
        exit;
    }

    $existingStmt = $pdo->prepare(
        "SELECT rating, comment, created_at
         FROM $feedbackTableSql
         WHERE user_id = ? AND LOWER(TRIM(place_name)) = LOWER(TRIM(?))
         ORDER BY created_at DESC, id DESC
         LIMIT 1"
    );
    $existingStmt->execute([(int)$_SESSION['user_id'], $placeName]);
    $existing = $existingStmt->fetch(PDO::FETCH_ASSOC);

    echo json_encode([
        'success' => true,
        'rating' => $existing ? (int)$existing['rating'] : 0,
        'comment' => $existing ? (string)$existing['comment'] : '',
    ]);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

$place_name = isset($input['place_name']) ? trim($input['place_name']) : '';
$rating = isset($input['rating']) ? (int)$input['rating'] : 0;
$comment = isset($input['comment']) ? trim($input['comment']) : '';
$user_name = $currentUser['full_name'];

if (empty($place_name)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Tourist spot name is required']);
    exit;
}

if ($rating < 1 || $rating > 5) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Rating must be an integer between 1 and 5']);
    exit;
}

try {
    $categoryStmt = $pdo->prepare(
        "SELECT LOWER(TRIM(category)) FROM landmarks WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1"
    );
    $categoryStmt->execute([$place_name]);
    $placeCategory = $categoryStmt->fetchColumn();
    if (in_array($placeCategory, ['emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety', 'historical', 'heritage', 'cultural', 'culture', 'historical & cultural heritage'], true)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Emergency, safety and historical places cannot be rated.']);
        exit;
    }

    $existingStmt = $pdo->prepare(
        "SELECT id FROM $feedbackTableSql
         WHERE user_id = ? AND LOWER(TRIM(place_name)) = LOWER(TRIM(?))
         ORDER BY created_at DESC, id DESC
         LIMIT 1"
    );
    $existingStmt->execute([(int)$_SESSION['user_id'], $place_name]);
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
        $stmt->execute([$place_name, $user_name, (int)$_SESSION['user_id'], $rating, $comment]);
    }
    
    echo json_encode(['success' => true, 'message' => 'Rating saved successfully']);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>
