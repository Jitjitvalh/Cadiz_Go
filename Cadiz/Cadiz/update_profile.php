<?php
require_once __DIR__ . '/session.php';
header('Content-Type: application/json');
require_once __DIR__ . '/db.php';

function updateProfileResponse(array $data, int $statusCode = 200) {
    http_response_code($statusCode);
    echo json_encode($data);
    exit;
}

if (!isset($_SESSION['user_id'])) {
    updateProfileResponse(['success' => false, 'message' => 'Please log in again.'], 401);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    updateProfileResponse(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$userId = (int)$_SESSION['user_id'];
$firstName = trim($_POST['first_name'] ?? '');
$lastName = trim($_POST['last_name'] ?? '');
$address = trim($_POST['address'] ?? '');

if ($firstName === '' || $lastName === '' || $address === '') {
    updateProfileResponse(['success' => false, 'message' => 'First name, last name, and address are required.'], 400);
}
if (strlen($firstName) > 100 || strlen($lastName) > 100 || strlen($address) > 255) {
    updateProfileResponse(['success' => false, 'message' => 'One or more fields are too long.'], 400);
}

$profileImagePath = null;
if (isset($_FILES['profile_image']) && $_FILES['profile_image']['error'] !== UPLOAD_ERR_NO_FILE) {
    $file = $_FILES['profile_image'];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        updateProfileResponse(['success' => false, 'message' => 'The photo could not be uploaded.'], 400);
    }
    if ($file['size'] > 2 * 1024 * 1024) {
        updateProfileResponse(['success' => false, 'message' => 'The photo must be 2 MB or smaller.'], 400);
    }

    $allowedTypes = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    if (!isset($allowedTypes[$mime])) {
        updateProfileResponse(['success' => false, 'message' => 'Please choose a JPG, PNG, or WebP image.'], 400);
    }

    $uploadDir = __DIR__ . '/../uploads/profiles';
    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        updateProfileResponse(['success' => false, 'message' => 'Could not create the profile photo folder.'], 500);
    }

    $oldStmt = $pdo->prepare("SELECT `profile_image` FROM `users` WHERE `id` = ?");
    $oldStmt->execute([$userId]);
    $oldImage = trim((string)$oldStmt->fetchColumn());

    $filename = bin2hex(random_bytes(16)) . '.' . $allowedTypes[$mime];
    $destination = $uploadDir . '/' . $filename;
    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        updateProfileResponse(['success' => false, 'message' => 'Could not save the profile photo.'], 500);
    }
    $profileImagePath = 'uploads/profiles/' . $filename;

    if ($oldImage !== '' && str_starts_with($oldImage, 'uploads/profiles/')) {
        $oldFile = __DIR__ . '/../' . ltrim($oldImage, '/');
        if (is_file($oldFile)) {
            @unlink($oldFile);
        }
    }
}

try {
    $fullName = trim($firstName . ' ' . $lastName);
    if ($profileImagePath !== null) {
        $stmt = $pdo->prepare("UPDATE `users` SET `first_name` = ?, `last_name` = ?, `full_name` = ?, `address` = ?, `location` = ?, `profile_image` = ? WHERE `id` = ?");
        $stmt->execute([$firstName, $lastName, $fullName, $address, $address, $profileImagePath, $userId]);
    } else {
        $stmt = $pdo->prepare("UPDATE `users` SET `first_name` = ?, `last_name` = ?, `full_name` = ?, `address` = ?, `location` = ? WHERE `id` = ?");
        $stmt->execute([$firstName, $lastName, $fullName, $address, $address, $userId]);
    }

    $_SESSION['full_name'] = $fullName;
    $_SESSION['location'] = $address;

    $selectStmt = $pdo->prepare("SELECT `profile_image` FROM `users` WHERE `id` = ?");
    $selectStmt->execute([$userId]);
    $savedImage = (string)$selectStmt->fetchColumn();

    updateProfileResponse([
        'success' => true,
        'message' => 'Profile updated.',
        'full_name' => $fullName,
        'address' => $address,
        'profile_image' => $savedImage,
    ]);
} catch (Throwable $e) {
    updateProfileResponse(['success' => false, 'message' => 'Could not update the profile.'], 500);
}
