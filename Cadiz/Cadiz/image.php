<?php
$imagePath = $_GET['path'] ?? '';
if (!is_string($imagePath) ||
    !preg_match('/^uploads\/(?:landmarks|events)\/[a-f0-9]{32}\.(?:jpg|png|webp)$/i', $imagePath)) {
    http_response_code(404);
    exit;
}

$filePath = dirname(__DIR__) . DIRECTORY_SEPARATOR .
    str_replace('/', DIRECTORY_SEPARATOR, $imagePath);
if (!is_file($filePath) || !is_readable($filePath)) {
    http_response_code(404);
    exit;
}

$imageInfo = @getimagesize($filePath);
$mimeToExtension = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
$extension = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
if (!$imageInfo || !isset($mimeToExtension[$imageInfo['mime']]) ||
    $mimeToExtension[$imageInfo['mime']] !== $extension) {
    http_response_code(404);
    exit;
}

$imageBytes = file_get_contents($filePath);
if ($imageBytes === false) {
    error_log('Could not read uploaded image: ' . $filePath);
    http_response_code(500);
    exit;
}

header('Content-Type: ' . $imageInfo['mime']);
header('Content-Length: ' . strlen($imageBytes));
header('Cache-Control: public, max-age=86400');
header('X-Content-Type-Options: nosniff');
echo $imageBytes;
