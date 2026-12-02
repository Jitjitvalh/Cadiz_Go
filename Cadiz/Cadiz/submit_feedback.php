<?php
session_start();
header('Content-Type: application/json');

require_once 'db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method Not Allowed']);
    exit;
}

if (!$feedbackTableAvailable) {
    http_response_code(503);
    echo json_encode(['success' => false, 'message' => 'Feedback is temporarily unavailable while its database table is repaired.']);
    exit;
}

if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Please log in to submit feedback.']);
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

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

$message  = isset($input['message'])   ? trim($input['message'])   : '';
$rating   = isset($input['rating'])    ? (int)$input['rating']     : 0;
$category = isset($input['category'])  ? trim($input['category'])  : 'General Feedback';

$user_name = $currentUser['full_name'];

if (empty($message)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Feedback message is required']);
    exit;
}

if ($rating < 1 || $rating > 5) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Please select a star rating (1–5)']);
    exit;
}

try {
    $existingStmt = $pdo->prepare(
        "SELECT id FROM $feedbackTableSql
         WHERE user_id = ? AND LOWER(TRIM(place_name)) = LOWER(TRIM(?))
         ORDER BY created_at DESC, id DESC
         LIMIT 1"
    );
    $existingStmt->execute([(int)$_SESSION['user_id'], $category]);
    $existingId = $existingStmt->fetchColumn();

    if ($existingId !== false) {
        $stmt = $pdo->prepare(
            "UPDATE $feedbackTableSql
             SET place_name = ?, user_name = ?, rating = ?, comment = ?, created_at = NOW()
             WHERE id = ?"
        );
        $stmt->execute([$category, $user_name, $rating, $message, (int)$existingId]);
    } else {
        $stmt = $pdo->prepare(
            "INSERT INTO $feedbackTableSql (`place_name`, `user_name`, `user_id`, `rating`, `comment`, `created_at`) VALUES (?, ?, ?, ?, ?, NOW())"
        );
        $stmt->execute([$category, $user_name, (int)$_SESSION['user_id'], $rating, $message]);
    }

    echo json_encode(['success' => true, 'message' => 'Feedback submitted successfully!']);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>
