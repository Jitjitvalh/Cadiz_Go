<?php
require_once __DIR__ . '/../Cadiz/session.php';
header('Content-Type: application/json');

require_once __DIR__ . '/../Cadiz/db.php';

function sendAdminLoginResponse(array $data, int $statusCode = 200) {
    $response = json_encode($data);
    http_response_code($statusCode);
    header('Content-Length: ' . strlen($response));
    echo $response;
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendAdminLoginResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

$username = isset($input['username']) ? trim(strtolower($input['username'])) : '';
$password = isset($input['password']) ? $input['password'] : '';

if (empty($username) || empty($password)) {
    sendAdminLoginResponse(['success' => false, 'message' => 'Username and password are required'], 400);
}

try {
    $stmt = $pdo->prepare("SELECT * FROM `admin_users` WHERE `username` = ?");
    $stmt->execute([$username]);
    $admin = $stmt->fetch();

    if ($admin && password_verify($password, $admin['password'])) {
        $_SESSION['admin_id'] = $admin['id'];
        $_SESSION['admin_username'] = $admin['username'];
        $_SESSION['admin_full_name'] = $admin['full_name'];
        $_SESSION['is_admin'] = true;

        sendAdminLoginResponse([
            'success' => true,
            'message' => 'Admin authentication successful',
            'admin' => [
                'username' => $admin['username'],
                'full_name' => $admin['full_name']
            ]
        ]);
    } else {
        sendAdminLoginResponse(['success' => false, 'message' => 'Invalid admin credentials'], 401);
    }
} catch (PDOException $e) {
    sendAdminLoginResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
?>
