<?php
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
require_once 'db.php';

$action = isset($_GET['action']) ? $_GET['action'] : (isset($_POST['action']) ? $_POST['action'] : '');

function jsonOut($data) { echo json_encode($data); exit; }
function err($msg, $code = 400) { http_response_code($code); jsonOut(['success' => false, 'message' => $msg]); }

if ($action === 'send') {
    if (!isset($_SESSION['user_id'])) err('Not logged in', 401);

    $body = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    $msg = isset($body['message']) ? trim($body['message']) : '';
    if ($msg === '') err('Empty message');

    $userId = (int)$_SESSION['user_id'];
    $userName = $_SESSION['full_name'];

    $stmt = $pdo->prepare("INSERT INTO chat_messages (user_id, user_name, sender, message) VALUES (?,?,?,?)");
    $stmt->execute([$userId, $userName, 'user', $msg]);
    $msgId = (int)$pdo->lastInsertId();

    $lastAdminCheck = $pdo->prepare(
        "SELECT sender, created_at FROM chat_messages 
         WHERE user_id = ? AND sender = 'admin' 
         ORDER BY id DESC LIMIT 1"
    );
    $lastAdminCheck->execute([$userId]);
    $lastAdmin = $lastAdminCheck->fetch();

    $lastUserCheck = $pdo->prepare(
        "SELECT created_at FROM chat_messages 
         WHERE user_id = ? AND sender = 'user' AND id < ?
         ORDER BY id DESC LIMIT 1"
    );
    $lastUserCheck->execute([$userId, $msgId]);
    $lastUser = $lastUserCheck->fetch();

    $shouldAutoReply = true;
    if ($lastAdmin && $lastUser) {
        $adminTime = strtotime($lastAdmin['created_at']);
        $userTime = strtotime($lastUser['created_at']);
        if ($adminTime > $userTime) {
            $shouldAutoReply = false;
        }
    }

    if ($shouldAutoReply) {
        $botReply = getBotReply($msg, $pdo);
        $stmt2 = $pdo->prepare("INSERT INTO chat_messages (user_id, user_name, sender, message) VALUES (?,?,?,?)");
        $stmt2->execute([$userId, $userName, 'admin', $botReply]);
        $botReplyId = (int)$pdo->lastInsertId();
    } else {
        $botReply = null;
        $botReplyId = null;
    }

    jsonOut(['success' => true, 'id' => $msgId, 'bot_reply' => $botReply, 'bot_reply_id' => $botReplyId]);
}

if ($action === 'poll') {
    if (!isset($_SESSION['user_id'])) err('Not logged in', 401);

    $userId = (int)$_SESSION['user_id'];
    $afterId = isset($_GET['after']) ? (int)$_GET['after'] : 0;
    $limit = isset($_GET['limit']) ? min((int)$_GET['limit'], 200) : 50;

    $stmt = $pdo->prepare(
        "SELECT id, user_name, sender, message, created_at FROM chat_messages
         WHERE user_id = ? AND id > ?
         ORDER BY id ASC LIMIT ?"
    );
    $stmt->execute([$userId, $afterId, $limit]);
    jsonOut(['success' => true, 'messages' => $stmt->fetchAll()]);
}

if ($action === 'full_history') {
    if (!isset($_SESSION['user_id'])) err('Not logged in', 401);

    $userId = (int)$_SESSION['user_id'];

    $stmt = $pdo->prepare(
        "SELECT id, user_name, sender, message, created_at FROM chat_messages
         WHERE user_id = ?
         ORDER BY id ASC LIMIT 200"
    );
    $stmt->execute([$userId]);
    $messages = $stmt->fetchAll();

    $latestId = 0;
    if (!empty($messages)) {
        $last = end($messages);
        $latestId = (int)$last['id'];
    }

    jsonOut(['success' => true, 'messages' => $messages, 'latest_id' => $latestId]);
}

if ($action === 'users') {
    $rows = $pdo->query(
        "SELECT
            cm.user_id,
            cm.user_name,
            MAX(cm.created_at)  AS last_msg,
            SUM(cm.sender='user') AS msg_count,
            (SELECT message FROM chat_messages c2 WHERE c2.user_id = cm.user_id ORDER BY c2.id DESC LIMIT 1) AS last_msg_text
         FROM chat_messages cm
         GROUP BY cm.user_id, cm.user_name
         ORDER BY last_msg DESC"
    )->fetchAll();

    jsonOut(['success' => true, 'users' => $rows]);
}

if ($action === 'history') {
    $userId = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
    $afterId = isset($_GET['after']) ? (int)$_GET['after'] : 0;
    if (!$userId) err('user_id required');

    $stmt = $pdo->prepare(
        "SELECT id, user_name, sender, message, created_at FROM chat_messages
         WHERE user_id = ? AND id > ?
         ORDER BY id ASC LIMIT 100"
    );
    $stmt->execute([$userId, $afterId]);
    jsonOut(['success' => true, 'messages' => $stmt->fetchAll()]);
}

if ($action === 'admin_reply') {
    $body = json_decode(file_get_contents('php://input'), true) ?: $_POST;
    $userId = isset($body['user_id']) ? (int)$body['user_id'] : 0;
    $msg = isset($body['message']) ? trim($body['message']) : '';

    if (!$userId || $msg === '') err('user_id and message required');

    $nameRow = $pdo->prepare("SELECT user_name FROM chat_messages WHERE user_id=? LIMIT 1");
    $nameRow->execute([$userId]);
    $row = $nameRow->fetch();
    $userName = $row ? $row['user_name'] : 'User';

    $stmt = $pdo->prepare("INSERT INTO chat_messages (user_id, user_name, sender, message) VALUES (?,?,?,?)");
    $stmt->execute([$userId, $userName, 'admin', $msg]);

    jsonOut(['success' => true, 'id' => (int)$pdo->lastInsertId()]);
}

if ($action === 'global_poll') {
    $afterId = isset($_GET['after']) ? (int)$_GET['after'] : 0;

    $latestIdRow = $pdo->query("SELECT MAX(id) as max_id FROM chat_messages")->fetch();
    $latestId = $latestIdRow ? (int)$latestIdRow['max_id'] : 0;

    $stmt = $pdo->prepare(
        "SELECT id, user_id, user_name, sender, message, created_at FROM chat_messages
         WHERE id > ? AND sender = 'user'
         ORDER BY id ASC LIMIT 20"
    );
    $stmt->execute([$afterId]);
    $newMessages = $stmt->fetchAll();

    jsonOut([
        'success' => true,
        'latest_id' => $latestId,
        'new_messages' => $newMessages
    ]);
}

err('Unknown action');

function distanceFromCadizPlazaKm($lat, $lng) {
    $plazaLat = deg2rad(10.9504);
    $plazaLng = deg2rad(123.3081);
    $placeLat = deg2rad((float)$lat);
    $placeLng = deg2rad((float)$lng);
    $latDelta = $placeLat - $plazaLat;
    $lngDelta = $placeLng - $plazaLng;
    $a = sin($latDelta / 2) * sin($latDelta / 2) +
        cos($plazaLat) * cos($placeLat) *
        sin($lngDelta / 2) * sin($lngDelta / 2);

    return 6371 * 2 * atan2(sqrt($a), sqrt(1 - $a));
}

function formatBotLandmark($landmark) {
    $location = !empty($landmark['barangay'])
        ? 'Barangay ' . $landmark['barangay'] . ', Cadiz City'
        : 'Cadiz City, Negros Occidental';
    $coordinates = number_format((float)$landmark['lat'], 5) . ', ' .
        number_format((float)$landmark['lng'], 5);
    $description = trim((string)$landmark['description']);
    if ($description === '') $description = 'No description is available yet.';

    $distance = number_format(distanceFromCadizPlazaKm($landmark['lat'], $landmark['lng']), 1);
    return $landmark['name'] . ': ' . $description .
        ' Location: ' . $location . ' (coordinates: ' . $coordinates . '). About ' . $distance .
        ' km from Cadiz City Plaza (straight-line estimate).';
}

function getBotReply($msg, PDO $pdo) {
    $m = strtolower($msg);

    if (preg_match('/\b(hello|hi|hey|good morning|good afternoon|good evening|howdy|greetings|kamusta|maayong)\b/', $m))
        return 'Hello! I can share details, location, and estimated distance for places in Cadiz City. What place or type of destination are you looking for?';

    if (preg_match('/\b(thank|thanks|salamat|thank you)\b/', $m))
        return 'You\'re welcome! Ask me about a place to get its description, location, and estimated distance from Cadiz City Plaza.';

    if (preg_match('/\b(how are you|how are you doing|kamusta|okay ka)\b/', $m))
        return 'I\'m ready to help you explore Cadiz City. What place are you looking for?';

    $landmarks = $pdo->query(
        'SELECT name, barangay, description, lat, lng, category FROM landmarks ORDER BY CHAR_LENGTH(name) DESC'
    )->fetchAll(PDO::FETCH_ASSOC);
    $searchText = str_replace('lacawon', 'lakawon', $m);
    $placeAliases = [
        '/\b(cadiz plaza|plaza)\b/' => 'cadiz city plaza',
        '/\b(cathedral|church|simbahan)\b/' => 'san diego cathedral',
        '/\b(whale shark|sandbar)\b/' => 'lakawon island resort',
    ];
    foreach ($placeAliases as $pattern => $replacement) {
        if (preg_match($pattern, $searchText)) {
            $searchText .= ' ' . $replacement;
        }
    }

    foreach ($landmarks as $landmark) {
        if (stripos($searchText, strtolower($landmark['name'])) !== false) {
            return formatBotLandmark($landmark) .
                ' Open the Map tab and choose this place to view its route.';
        }
    }

    $categoryTerms = [
        'beaches' => '/\b(beach|beaches|sea|shore|swim|sand|island|sunset|nature|baybay|dagat)\b/',
        'historical' => '/\b(historical|history|landmark|heritage|culture|church|cathedral|kasaysayan|simbahan)\b/',
        'food' => '/\b(food|eat|restaurant|dining|lunch|dinner|breakfast|cuisine|cafe|coffee|seafood|pagkaon|kalan.an|kaon)\b/',
        'shopping' => '/\b(mall|shop|shopping|buy|grocery|store|department|market|palengke)\b/',
    ];
    foreach ($categoryTerms as $category => $pattern) {
        if (preg_match($pattern, $m)) {
            $matches = array_values(array_filter($landmarks, function ($landmark) use ($category) {
                return strtolower(trim($landmark['category'])) === $category;
            }));
            usort($matches, function ($a, $b) {
                return distanceFromCadizPlazaKm($a['lat'], $a['lng']) <=>
                    distanceFromCadizPlazaKm($b['lat'], $b['lng']);
            });
            if ($matches) {
                $details = array_map('formatBotLandmark', array_slice($matches, 0, 5));
                return implode("\n\n", $details) .
                    "\n\nDistances are straight-line estimates from Cadiz City Plaza; actual travel routes may be longer. Open the Map tab to view routes.";
            }
        }
    }

    if (preg_match('/\b(nearby|nearest|closest|near me|around here|malapit|kalapit|lapit|palibot)\b/', $m) && $landmarks) {
        usort($landmarks, function ($a, $b) {
            return distanceFromCadizPlazaKm($a['lat'], $a['lng']) <=>
                distanceFromCadizPlazaKm($b['lat'], $b['lng']);
        });
        return "Here are nearby places, measured from Cadiz City Plaza:\n\n" .
            implode("\n\n", array_map('formatBotLandmark', array_slice($landmarks, 0, 5))) .
            "\n\nThese are straight-line estimates, not road distances. Open the Map tab to view routes.";
    }

    if (preg_match('/\b(cadiz city|cadiz|cadizgo)\b/', $m))
        return 'Cadiz City is a coastal city in Negros Occidental, Philippines. Ask me about a specific place or a category such as beaches, historical spots, food, or shopping to get descriptions, locations, and estimated distances.';

    if (preg_match('/\b(route|direction|navigate|how to get|way|map)\b/', $m))
        return 'Open the Map tab, find your destination, then select it to view a route. The distances I provide are straight-line estimates from Cadiz City Plaza, so actual travel routes may be longer.';

    if (preg_match('/\b(weather|climate|best time|season|when to visit)\b/', $m))
        return 'The best time to visit Cadiz City is during the dry season, from November to May. Ask me about a destination to see its description, location, and estimated distance.';

    if (preg_match('/\b(admin|agent|human|real person|talk to|staff)\b/', $m))
        return 'Our admin team monitors this chat and will reply when available. I can also give you place descriptions, locations, and estimated distances.';

    if (preg_match('/\b(feature|app|how to use|help|tutorial|guide)\b/', $m))
        return 'Ask me for a place name or category—such as Lakawon, beaches, food, or shopping—and I can give you descriptions, locations, and estimated distances from Cadiz City Plaza. Open the Map tab to view routes.';

    return 'I can help with place descriptions, locations, and estimated distances from Cadiz City Plaza. Try asking about a place by name, or ask about beaches, historical spots, food, shopping, or nearby places.';
}
