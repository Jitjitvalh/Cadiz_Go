<?php
require_once __DIR__ . '/session.php';
header('Content-Type: application/json');

require_once 'db.php';

function sendRegisterResponse(array $data, int $statusCode = 200) {
    $response = json_encode($data);
    http_response_code($statusCode);
    header('Content-Length: ' . strlen($response));
    echo $response;
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendRegisterResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!$input) {
    $input = $_POST;
}

$email = isset($input['email']) ? trim(strtolower($input['email'])) : (isset($input['username']) ? trim(strtolower($input['username'])) : '');
$password = isset($input['password']) ? $input['password'] : '';
$first_name = isset($input['first_name']) ? trim($input['first_name']) : '';
$last_name = isset($input['last_name']) ? trim($input['last_name']) : '';
$address = isset($input['address']) ? trim($input['address']) : (isset($input['location']) ? trim($input['location']) : '');
$respondentType = isset($input['respondent_type']) ? trim($input['respondent_type']) : '';
$allowedRespondentTypes = [
    'Local Resident',
    'Domestic Tourist',
    'Tourist Personnel',
    'Foreign Tourist',
    'Local Business Owner'
];

if (($first_name === '' || $last_name === '') && !empty($input['full_name'])) {
    $nameParts = preg_split('/\s+/', trim($input['full_name']), 2);
    $first_name = $first_name !== '' ? $first_name : $nameParts[0];
    $last_name = $last_name !== '' ? $last_name : (isset($nameParts[1]) ? $nameParts[1] : '');
}
$full_name = trim($first_name . ' ' . $last_name);

if ($email === '' || $password === '' || $first_name === '' || $last_name === '' || $address === '' || $respondentType === '') {
    sendRegisterResponse([
        'success' => false,
        'message' => 'First name, last name, Gmail, address, respondent type, and password are required'
    ], 400);
}

if (!in_array($respondentType, $allowedRespondentTypes, true)) {
    sendRegisterResponse(['success' => false, 'message' => 'Please select a valid respondent type'], 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendRegisterResponse(['success' => false, 'message' => 'Please enter a valid Gmail address'], 400);
}

if (strlen($password) < 8) {
    sendRegisterResponse(['success' => false, 'message' => 'Password must be at least 8 characters long'], 400);
}

try {
    $checkStmt = $pdo->prepare("SELECT COUNT(*) FROM `users` WHERE `username` = ?");
    $checkStmt->execute([$email]);
    if ($checkStmt->fetchColumn() > 0) {
        sendRegisterResponse(['success' => false, 'message' => 'This Gmail address is already registered'], 409);
    }

    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

    $insertStmt = $pdo->prepare("INSERT INTO `users` (`username`, `password`, `full_name`, `location`, `first_name`, `last_name`, `address`, `respondent_type`, `created_at`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())");
    $insertStmt->execute([$email, $hashedPassword, $full_name, $address, $first_name, $last_name, $address, $respondentType]);

    $newUserId = $pdo->lastInsertId();

    session_regenerate_id(true);
    $_SESSION['user_id'] = $newUserId;
    $_SESSION['username'] = $email;
    $_SESSION['full_name'] = $full_name;
    $_SESSION['location'] = $address;
    $_SESSION['respondent_type'] = $respondentType;

    sendRegisterResponse([
        'success' => true,
        'message' => 'Registration and login successful',
        'user' => [
            'username' => $email,
            'first_name' => $first_name,
            'last_name' => $last_name,
            'full_name' => $full_name,
            'email' => $email,
            'address' => $address,
            'respondent_type' => $respondentType
        ]
    ]);
} catch (PDOException $e) {
    sendRegisterResponse(['success' => false, 'message' => 'Database error: ' . $e->getMessage()], 500);
}
?>
