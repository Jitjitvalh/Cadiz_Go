<?php
require_once __DIR__ . '/session.php';
header('Content-Type: application/json');

require_once 'db.php';

function sendLoginResponse(array $data, int $statusCode = 200) {
    $response = json_encode($data);
    http_response_code($statusCode);
    header('Content-Length: ' . strlen($response));
    echo $response;
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendLoginResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

$username = isset($input['username']) ? trim(strtolower($input['username'])) : '';
$password = isset($input['password']) ? $input['password'] : '';

if (empty($username) || empty($password)) {
    sendLoginResponse(['success' => false, 'message' => 'Username and password are required'], 400);
}

try {
    $stmt = $pdo->prepare("SELECT * FROM `users` WHERE `username` = ?");
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password'])) {
        // Set session variables
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['full_name'] = $user['full_name'];
        $_SESSION['location'] = $user['location'];
        $_SESSION['respondent_type'] = $user['respondent_type'] ?? '';
        $_SESSION['profile_image'] = $user['profile_image'] ?? '';

        sendLoginResponse([
            'success' => true,
            'message' => 'Login successful',
            'user' => [
                'username' => $user['username'],
                'full_name' => $user['full_name'],
                'location' => $_SESSION['location'],
                'respondent_type' => $_SESSION['respondent_type']
            ]
        ]);
    } else {
        sendLoginResponse(['success' => false, 'message' => 'Invalid username or password'], 401);
    }
} catch (PDOException $e) {
    sendLoginResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
?>
