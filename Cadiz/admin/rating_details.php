<?php
require_once __DIR__ . '/../Cadiz/session.php';
require_once __DIR__ . '/../Cadiz/db.php';

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    header('Location: index.php');
    exit;
}

$escape = static function ($value) {
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
};
$adminName = isset($_SESSION['admin_full_name'])
    ? $_SESSION['admin_full_name']
    : (isset($_SESSION['admin_username']) ? $_SESSION['admin_username'] : 'Administrator');
$requestedPlace = isset($_GET['place']) && is_string($_GET['place']) ? trim($_GET['place']) : '';
$backSource = isset($_GET['from']) && in_array($_GET['from'], ['category', 'feedback'], true)
    ? $_GET['from']
    : 'ratings';
$backCategory = isset($_GET['category']) && is_string($_GET['category']) ? trim($_GET['category']) : '';
$landmark = null;
$reviews = [];
$averageRating = 0;

if ($requestedPlace !== '') {
    $landmarkStmt = $pdo->prepare(
        "SELECT id, name
         FROM landmarks
         WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))
           AND LOWER(TRIM(category)) NOT IN ('emergency_safety', 'emergency & safety', 'emergency and safety', 'emergency', 'safety')
         ORDER BY id
         LIMIT 1"
    );
    $landmarkStmt->execute([$requestedPlace]);
    $landmark = $landmarkStmt->fetch(PDO::FETCH_ASSOC);
}

if ($landmark && $feedbackTableAvailable) {
    $reviewsStmt = $pdo->prepare(
        "SELECT f.id, f.user_name, f.rating, f.comment, f.created_at,
                COALESCE(u.full_name, legacy.full_name, f.user_name) AS display_name,
                COALESCE(u.username, legacy.username, '') AS username
         FROM $feedbackTableSql f
         LEFT JOIN users u ON u.id = f.user_id
         LEFT JOIN users legacy ON legacy.full_name = f.user_name
         WHERE LOWER(TRIM(f.place_name)) = LOWER(TRIM(?))
         ORDER BY f.created_at DESC, f.id DESC"
    );
    $reviewsStmt->execute([$landmark['name']]);
    $reviews = $reviewsStmt->fetchAll(PDO::FETCH_ASSOC);
    if ($reviews) {
        $averageRating = array_sum(array_map(static function ($review) {
            return (int)$review['rating'];
        }, $reviews)) / count($reviews);
    }
}

$pageTitle = $landmark ? $landmark['name'] . ' Ratings' : 'Rating Details';
$backUrl = 'admin_dashboard.php';
$backParams = [];
if ($landmark) {
    $backParams['place'] = $landmark['name'];
}
if ($backSource === 'category' && $backCategory !== '') {
    $backParams['category'] = $backCategory;
    $backUrl .= '?' . http_build_query($backParams) . '#page-category';
} elseif ($backSource === 'feedback') {
    $backUrl .= $backParams ? '?' . http_build_query($backParams) : '';
    $backUrl .= '#page-feedback';
} else {
    $backUrl .= $backParams ? '?' . http_build_query($backParams) : '';
    $backUrl .= '#page-ratings';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadiz Go Admin | <?= $escape($pageTitle) ?></title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../css/admin_dashboard.css">
    <link rel="icon" href="../Cadiz/logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/../Cadiz/logo/CGO LOGO.png'); ?>" type="image/png">
</head>
<body>
    <div class="overlay" id="overlay"></div>
    <aside class="sidebar" id="sidebar">
        <button class="logo sidebar-toggle" id="sidebarToggle" type="button" aria-label="Expand navigation" aria-expanded="false">
            <i class="fas fa-bars" aria-hidden="true"></i>
        </button>
        <nav class="nav">
            <a href="admin_dashboard.php#page-dashboard" class="nav-item">
                <i class="fas fa-th-large" aria-hidden="true"></i><span class="nav-item-label">Dashboard</span>
            </a>
            <a href="users.php" class="nav-item">
                <i class="fas fa-users" aria-hidden="true"></i><span class="nav-item-label">Users</span>
            </a>
            <a href="admin_dashboard.php#page-map" class="nav-item">
                <i class="fas fa-map-pin" aria-hidden="true"></i><span class="nav-item-label">Map</span>
            </a>
            <a href="admin_dashboard.php#page-events" class="nav-item">
                <i class="fas fa-calendar-alt" aria-hidden="true"></i><span class="nav-item-label">Events</span>
            </a>
            <a href="admin_dashboard.php#page-chat" class="nav-item">
                <i class="fas fa-comments" aria-hidden="true"></i><span class="nav-item-label">Chat</span>
            </a>
            <a href="admin_dashboard.php#page-feedback" class="nav-item">
                <i class="fas fa-comment-dots" aria-hidden="true"></i><span class="nav-item-label">Feedback</span>
            </a>
            <a href="admin_dashboard.php#page-ratings" class="nav-item active" aria-current="page">
                <i class="fas fa-star" aria-hidden="true"></i><span class="nav-item-label">Landmark Ratings</span>
            </a>
        </nav>
        <div class="nav-footer">
            <a href="logout.php" class="nav-item">
                <i class="fas fa-sign-out-alt" aria-hidden="true"></i><span class="nav-item-label">Log Out</span>
            </a>
        </div>
    </aside>

    <main class="main" id="main">
        <header class="topbar">
            <div class="topbar-left">
                <h1>Rating Details</h1>
            </div>
            <div class="topbar-right">
                <span class="date"><i class="far fa-calendar-alt" style="margin-right:6px;"></i> <?= date('F j, Y') ?></span>
                <div class="avatar" title="<?= $escape($adminName) ?>"><?= $escape(strtoupper(substr($adminName, 0, 1))) ?></div>
                <span style="font-weight:600;color:#0a0a23;margin-left:4px;font-size:15px;"><?= $escape($adminName) ?></span>
            </div>
        </header>

        <section class="rating-review-page">
            <a class="rating-review-back" href="<?= $escape($backUrl) ?>">
                <i class="fas fa-arrow-left" aria-hidden="true"></i> Back
            </a>

            <?php if (!$landmark): ?>
                <div class="rating-details-card">
                    <div class="rating-details-empty">This landmark could not be found.</div>
                </div>
            <?php else: ?>
                <section class="rating-details-card" aria-labelledby="ratingReviewTitle">
                    <div class="rating-review-heading">
                        <div>
                            <span class="category-page-eyebrow">LANDMARK REVIEWS</span>
                            <h2 id="ratingReviewTitle"><?= $escape($landmark['name']) ?></h2>
                            <p><?= count($reviews) ?> <?= count($reviews) === 1 ? 'rating' : 'ratings' ?> · <?= number_format($averageRating, 1) ?> average</p>
                        </div>
                    </div>

                    <?php if (!$feedbackTableAvailable): ?>
                        <div class="rating-details-empty" role="alert">Ratings and feedback are temporarily unavailable.</div>
                    <?php elseif (!$reviews): ?>
                        <div class="rating-details-empty">No ratings or feedback have been submitted for this landmark yet.</div>
                    <?php else: ?>
                        <div class="rating-details-list">
                            <?php foreach ($reviews as $review): ?>
                                <?php
                                $displayName = $review['display_name'] ?: $review['user_name'] ?: 'Anonymous';
                                $rating = max(0, min(5, (int)$review['rating']));
                                ?>
                                <article class="rating-detail-item">
                                    <div class="rating-detail-avatar" aria-hidden="true"><?= $escape(strtoupper(substr($displayName, 0, 1))) ?></div>
                                    <div>
                                        <strong class="rating-detail-name"><?= $escape($displayName) ?></strong>
                                        <?php if (!empty($review['username'])): ?>
                                            <div class="rating-detail-username">@<?= $escape($review['username']) ?></div>
                                        <?php endif; ?>
                                        <div class="rating-detail-comment"><?= $review['comment'] !== null && trim($review['comment']) !== '' ? nl2br($escape($review['comment'])) : 'No written feedback provided.' ?></div>
                                        <div class="rating-detail-date"><?= $escape(date('M j, Y', strtotime($review['created_at']))) ?></div>
                                    </div>
                                    <div class="rating-detail-stars" aria-label="<?= $rating ?> out of 5 stars">
                                        <?= str_repeat('★', $rating) . str_repeat('☆', 5 - $rating) ?>
                                        <span><?= $rating ?>/5</span>
                                    </div>
                                </article>
                            <?php endforeach; ?>
                        </div>
                    <?php endif; ?>
                </section>
            <?php endif; ?>
        </section>
    </main>

    <script>
        (function () {
            var sidebar = document.getElementById('sidebar');
            var overlay = document.getElementById('overlay');
            var sidebarToggle = document.getElementById('sidebarToggle');
            var main = document.getElementById('main');

            function closeSidebar() {
                sidebar.classList.remove('open', 'expanded');
                main.classList.remove('sidebar-expanded');
                sidebarToggle.setAttribute('aria-expanded', 'false');
                sidebarToggle.setAttribute('aria-label', 'Expand navigation');
                overlay.classList.remove('active');
            }

            sidebarToggle.addEventListener('click', function () {
                var expanded = sidebar.classList.toggle('expanded');
                main.classList.toggle('sidebar-expanded', expanded);
                overlay.classList.toggle('active', expanded && window.innerWidth <= 768);
                sidebarToggle.setAttribute('aria-expanded', String(expanded));
                sidebarToggle.setAttribute('aria-label', expanded ? 'Collapse navigation' : 'Expand navigation');
            });
            overlay.addEventListener('click', closeSidebar);
            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape' && sidebar.classList.contains('expanded')) closeSidebar();
            });
        })();
    </script>
</body>
</html>
