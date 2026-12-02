<?php
require_once __DIR__ . '/../Cadiz/session.php';
require_once __DIR__ . '/../Cadiz/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

try {
    $users = $pdo->query(
        "SELECT id, username, full_name, location, first_name, last_name, address,
                respondent_type, is_verified, created_at
         FROM users
         ORDER BY created_at DESC"
    )->fetchAll(PDO::FETCH_ASSOC);

    foreach ($users as &$user) {
        $user['id'] = (int)$user['id'];
        $user['is_verified'] = (bool)$user['is_verified'];
    }
    unset($user);

    echo json_encode([
        'success' => true,
        'count' => count($users),
        'users' => $users,
        'fingerprint' => hash('sha256', json_encode($users)),
    ], JSON_INVALID_UTF8_SUBSTITUTE);
} catch (PDOException $error) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'User data could not be loaded.']);
}
