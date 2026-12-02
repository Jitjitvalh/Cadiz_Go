<?php
require_once __DIR__ . '/../Cadiz/session.php';
require_once __DIR__ . '/../Cadiz/db.php';

if (!isset($_SESSION['admin_id']) || empty($_SESSION['admin_id'])) {
    header('Location: index.php');
    exit;
}

if (empty($_SESSION['user_verification_csrf'])) {
    $_SESSION['user_verification_csrf'] = bin2hex(random_bytes(32));
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $csrfToken = isset($_POST['csrf_token']) ? (string)$_POST['csrf_token'] : '';
    if (!hash_equals($_SESSION['user_verification_csrf'], $csrfToken)) {
        http_response_code(400);
        exit('Invalid request token.');
    }

    $userId = isset($_POST['user_id']) ? (int)$_POST['user_id'] : 0;
    $verificationAction = isset($_POST['verification_action']) ? $_POST['verification_action'] : '';
    if ($userId < 1 || !in_array($verificationAction, ['verify', 'revoke'], true)) {
        http_response_code(400);
        exit('Invalid verification request.');
    }

    $verified = $verificationAction === 'verify' ? 1 : 0;
    $updateStmt = $pdo->prepare("UPDATE users SET is_verified = ? WHERE id = ?");
    $updateStmt->execute([$verified, $userId]);

    header('Location: users.php?status=' . ($verified ? 'verified' : 'revoked'));
    exit;
}

$adminName = isset($_SESSION['admin_full_name'])
    ? $_SESSION['admin_full_name']
    : (isset($_SESSION['admin_username']) ? $_SESSION['admin_username'] : 'Administrator');

$usersStmt = $pdo->query(
    "SELECT u.id, u.username, u.full_name, u.location, u.first_name, u.last_name, u.address,
            u.respondent_type, u.is_verified, u.created_at
     FROM users u
     ORDER BY u.created_at DESC"
);
$users = $usersStmt->fetchAll(PDO::FETCH_ASSOC);
$escape = static function ($value) {
    return htmlspecialchars((string)$value, ENT_QUOTES, 'UTF-8');
};
$statusMessage = isset($_GET['status']) && $_GET['status'] === 'verified'
    ? 'User verified. They can now submit ratings.'
    : (isset($_GET['status']) && $_GET['status'] === 'revoked' ? 'Verification revoked. The user can no longer submit ratings.' : '');
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadiz Go Admin | Users</title>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="../css/admin_dashboard.css">
    <link rel="icon" href="../cadiz/logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/../cadiz/logo/CGO LOGO.png'); ?>" type="image/png">
    <style>
        .users-toolbar {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 16px;
            margin-bottom: 20px;
        }
        .users-summary {
            color: #5b677b;
            font-size: 14px;
        }
        .users-search {
            width: min(100%, 320px);
            padding: 11px 14px;
            border: 1px solid #e0e7ef;
            border-radius: 10px;
            background: #fff;
            font: inherit;
            outline: none;
        }
        .users-search:focus {
            border-color: #4f46e5;
            box-shadow: 0 0 0 3px rgba(79, 70, 229, .12);
        }
        .users-toolbar-controls {
            display: flex;
            gap: 10px;
        }
        .users-table-wrap {
            overflow-x: auto;
        }
        .rating-sort-button {
            padding: 0;
            border: 0;
            color: inherit;
            background: transparent;
            font: inherit;
            text-align: left;
            white-space: nowrap;
            cursor: pointer;
        }
        .rating-sort-button:focus-visible {
            outline: 2px solid #4f46e5;
            outline-offset: 3px;
        }
        .user-name {
            font-weight: 600;
        }
        .users-empty {
            padding: 28px 16px;
            color: #8a95a8;
            text-align: center;
        }
        .verification-status {
            display: inline-block;
            padding: 5px 9px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 600;
            white-space: nowrap;
        }
        .verification-status.verified {
            color: #166534;
            background: #dcfce7;
        }
        .verification-status.pending {
            color: #92400e;
            background: #fef3c7;
        }
        .verification-action {
            padding: 7px 10px;
            border: 0;
            border-radius: 7px;
            color: #fff;
            background: #2563eb;
            font: inherit;
            cursor: pointer;
            white-space: nowrap;
        }
        .verification-action.revoke {
            color: #374151;
            background: #e5e7eb;
        }
        .verification-notice {
            margin: 0 0 16px;
            padding: 11px 14px;
            border-radius: 8px;
            color: #166534;
            background: #dcfce7;
        }
        @media (max-width: 600px) {
            .users-toolbar {
                align-items: stretch;
                flex-direction: column;
            }
            .users-search {
                width: 100%;
            }
            .users-toolbar-controls {
                flex-direction: column;
            }
        }
    </style>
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
            <a href="users.php" class="nav-item active" aria-current="page">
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
                <span id="chatUnreadBadge" style="display:none;background:#ef4444;color:#fff;font-size:11px;font-weight:700;padding:1px 7px;border-radius:30px;margin-left:auto;min-width:20px;text-align:center;transition:transform 0.15s ease;">0</span>
            </a>
            <a href="admin_dashboard.php#page-feedback" class="nav-item">
                <i class="fas fa-comment-dots" aria-hidden="true"></i><span class="nav-item-label">Feedback</span>
            </a>
            <a href="admin_dashboard.php#page-ratings" class="nav-item">
                <i class="fas fa-star" aria-hidden="true"></i><span class="nav-item-label">Landmark Ratings</span>
            </a>
        </nav>
        <div class="nav-footer">
            <a href="logout.php" class="nav-item"><i class="fas fa-sign-out-alt" aria-hidden="true"></i><span class="nav-item-label">Log Out</span></a>
        </div>
    </aside>

    <main class="main" id="main">
        <header class="topbar">
            <div class="topbar-left">
                <h1>Users</h1>
            </div>
            <div class="topbar-right">
                <span class="date"><i class="far fa-calendar-alt" style="margin-right:6px;"></i> <?= date('F j, Y') ?></span>
                <div class="avatar" title="<?= $escape($adminName) ?>"><?= $escape(strtoupper(substr($adminName, 0, 1))) ?></div>
                <span style="font-weight:600;color:#0a0a23;margin-left:4px;font-size:15px;"><?= $escape($adminName) ?></span>
            </div>
        </header>

        <section>
            <div class="table-card">
                <div class="users-toolbar">
                    <div>
                        <h3>Registered Users</h3>
                        <p class="users-summary"><span id="visibleUserCount"><?= count($users) ?></span> users</p>
                    </div>
                    <div class="users-toolbar-controls">
                        <input class="users-search" id="userSearch" type="search" placeholder="Search users..." aria-label="Search users">
                    </div>
                </div>
                <?php if ($statusMessage !== ''): ?>
                    <p class="verification-notice" role="status"><?= $escape($statusMessage) ?></p>
                <?php endif; ?>
                <div class="users-table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>FirstName</th>
                                <th>LastName</th>
                                <th>Gmail</th>
                                <th id="addressSortHeader" aria-sort="none">
                                    <button class="rating-sort-button" id="addressSortButton" type="button" aria-label="Sort by address">
                                        Address <span id="addressSortIndicator" aria-hidden="true">↕</span>
                                    </button>
                                </th>
                                <th id="touristTypeSortHeader" aria-sort="none">
                                    <button class="rating-sort-button" id="touristTypeSortButton" type="button" aria-label="Sort by type of tourist">
                                        Type of Tourist <span id="touristTypeSortIndicator" aria-hidden="true">↕</span>
                                    </button>
                                </th>
                                <th id="ratingSortHeader" aria-sort="ascending">
                                    <button class="rating-sort-button" id="ratingSortButton" type="button" aria-label="Sort by rating access">
                                        Rating access <span id="ratingSortIndicator" aria-hidden="true">↑</span>
                                    </button>
                                </th>
                                <th>Joined</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody id="usersTableBody">
                            <?php foreach ($users as $user): ?>
                                <tr data-verification="<?= $user['is_verified'] ? 'verified' : 'pending' ?>">
                                    <td class="user-name"><?= $escape($user['first_name'] ?: $user['full_name']) ?></td>
                                    <td><?= $escape($user['last_name']) ?></td>
                                    <td><?= $escape($user['username']) ?></td>
                                    <td><?= $escape($user['address'] ?: $user['location']) ?></td>
                                    <td><?= $escape($user['respondent_type'] ?: 'Not specified') ?></td>
                                    <td>
                                        <span class="verification-status <?= $user['is_verified'] ? 'verified' : 'pending' ?>">
                                            <?= $user['is_verified'] ? 'Verified' : 'Pending verification' ?>
                                        </span>
                                    </td>
                                    <td><?= $escape(date('M j, Y', strtotime($user['created_at']))) ?></td>
                                    <td>
                                        <form method="post">
                                            <input type="hidden" name="csrf_token" value="<?= $escape($_SESSION['user_verification_csrf']) ?>">
                                            <input type="hidden" name="user_id" value="<?= (int)$user['id'] ?>">
                                            <input type="hidden" name="verification_action" value="<?= $user['is_verified'] ? 'revoke' : 'verify' ?>">
                                            <button class="verification-action <?= $user['is_verified'] ? 'revoke' : '' ?>" type="submit">
                                                <?= $user['is_verified'] ? 'Revoke' : 'Verify' ?>
                                            </button>
                                        </form>
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                            <tr id="noUsersRow" <?= $users ? 'hidden' : '' ?>>
                                <td colspan="8" class="users-empty">No registered users found.</td>
                            </tr>
                            <tr id="noSearchResultsRow" hidden>
                                <td colspan="8" class="users-empty">No users match your search.</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    </main>

    <script>
        (function () {
            var search = document.getElementById('userSearch');
            var ratingSortButton = document.getElementById('ratingSortButton');
            var ratingSortHeader = document.getElementById('ratingSortHeader');
            var ratingSortIndicator = document.getElementById('ratingSortIndicator');
            var addressSortButton = document.getElementById('addressSortButton');
            var addressSortHeader = document.getElementById('addressSortHeader');
            var addressSortIndicator = document.getElementById('addressSortIndicator');
            var touristTypeSortButton = document.getElementById('touristTypeSortButton');
            var touristTypeSortHeader = document.getElementById('touristTypeSortHeader');
            var touristTypeSortIndicator = document.getElementById('touristTypeSortIndicator');
            var tableBody = document.getElementById('usersTableBody');
            var count = document.getElementById('visibleUserCount');
            var rows = Array.prototype.slice.call(tableBody.querySelectorAll('tr')).filter(function (row) {
                return row.id !== 'noUsersRow' && row.id !== 'noSearchResultsRow';
            });
            var noUsersRow = document.getElementById('noUsersRow');
            var noResultsRow = document.getElementById('noSearchResultsRow');
            var sortColumn = 'rating';
            var sortPendingFirst = true;
            var textSortAscending = true;

            function applySearchAndSort() {
                var query = search.value.trim().toLowerCase();
                var sortedRows = rows.slice();
                sortedRows.sort(function (a, b) {
                    var comparison = 0;
                    if (sortColumn === 'rating') {
                        var aStatus = a.getAttribute('data-verification');
                        var bStatus = b.getAttribute('data-verification');
                        var aFirst = aStatus === (sortPendingFirst ? 'pending' : 'verified');
                        var bFirst = bStatus === (sortPendingFirst ? 'pending' : 'verified');
                        comparison = aFirst === bFirst ? 0 : (aFirst ? -1 : 1);
                    } else {
                        var columnIndex = sortColumn === 'address' ? 3 : 4;
                        comparison = a.cells[columnIndex].textContent.trim().localeCompare(
                            b.cells[columnIndex].textContent.trim(),
                            undefined,
                            { sensitivity: 'base', numeric: true }
                        );
                        if (!textSortAscending) comparison *= -1;
                    }
                    if (comparison !== 0) return comparison;

                    var aName = (a.cells[0].textContent + ' ' + a.cells[1].textContent).trim();
                    var bName = (b.cells[0].textContent + ' ' + b.cells[1].textContent).trim();
                    return aName.localeCompare(bName, undefined, { sensitivity: 'base' });
                });
                sortedRows.forEach(function (row) {
                    tableBody.insertBefore(row, noUsersRow);
                });

                var visible = 0;
                rows.forEach(function (row) {
                    var matches = row.textContent.toLowerCase().includes(query);
                    row.hidden = !matches;
                    if (matches) visible++;
                });
                count.textContent = visible;
                noUsersRow.hidden = rows.length !== 0;
                noResultsRow.hidden = rows.length === 0 || visible !== 0;
            }

            search.addEventListener('input', applySearchAndSort);
            ratingSortButton.addEventListener('click', function () {
                if (sortColumn === 'rating') {
                    sortPendingFirst = !sortPendingFirst;
                } else {
                    sortColumn = 'rating';
                    sortPendingFirst = false;
                }
                updateSortIndicators();
                applySearchAndSort();
            });
            addressSortButton.addEventListener('click', function () {
                if (sortColumn === 'address') {
                    textSortAscending = !textSortAscending;
                } else {
                    sortColumn = 'address';
                    textSortAscending = true;
                }
                updateSortIndicators();
                applySearchAndSort();
            });
            touristTypeSortButton.addEventListener('click', function () {
                if (sortColumn === 'touristType') {
                    textSortAscending = !textSortAscending;
                } else {
                    sortColumn = 'touristType';
                    textSortAscending = true;
                }
                updateSortIndicators();
                applySearchAndSort();
            });

            function updateSortIndicators() {
                var ratingActive = sortColumn === 'rating';
                var addressActive = sortColumn === 'address';
                var touristTypeActive = sortColumn === 'touristType';
                ratingSortIndicator.textContent = ratingActive ? (sortPendingFirst ? '↑' : '↓') : '↕';
                addressSortIndicator.textContent = addressActive ? (textSortAscending ? '↑' : '↓') : '↕';
                touristTypeSortIndicator.textContent = touristTypeActive ? (textSortAscending ? '↑' : '↓') : '↕';
                ratingSortHeader.setAttribute('aria-sort', ratingActive ? (sortPendingFirst ? 'ascending' : 'descending') : 'none');
                addressSortHeader.setAttribute('aria-sort', addressActive ? (textSortAscending ? 'ascending' : 'descending') : 'none');
                touristTypeSortHeader.setAttribute('aria-sort', touristTypeActive ? (textSortAscending ? 'ascending' : 'descending') : 'none');
                ratingSortButton.setAttribute(
                    'aria-label',
                    ratingActive && sortPendingFirst
                        ? 'Sort by rating access: pending verification first, alphabetically'
                        : 'Sort by rating access: verified first, alphabetically'
                );
                addressSortButton.setAttribute('aria-label', 'Sort by address' + (addressActive ? (textSortAscending ? ': A to Z' : ': Z to A') : ''));
                touristTypeSortButton.setAttribute('aria-label', 'Sort by type of tourist' + (touristTypeActive ? (textSortAscending ? ': A to Z' : ': Z to A') : ''));
            }

            updateSortIndicators();
            applySearchAndSort();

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
            if (sidebarToggle) {
                sidebarToggle.addEventListener('click', function () {
                    var expanded = sidebar.classList.toggle('expanded');
                    main.classList.toggle('sidebar-expanded', expanded);
                    overlay.classList.toggle('active', expanded && window.innerWidth <= 768);
                    sidebarToggle.setAttribute('aria-expanded', String(expanded));
                    sidebarToggle.setAttribute('aria-label', expanded ? 'Collapse navigation' : 'Expand navigation');
                });
            }
            overlay.addEventListener('click', closeSidebar);
            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape' && sidebar.classList.contains('expanded')) closeSidebar();
            });

            var initialFingerprint = '';
            rows.forEach(function (row) {
                initialFingerprint += row.getAttribute('data-verification') + '|' +
                    row.textContent.trim().replace(/\s+/g, ' ') + '\n';
            });

            window.setInterval(function () {
                if (document.hidden) return;
                fetch('users_api.php', {
                    headers: { Accept: 'application/json' },
                    cache: 'no-store'
                })
                    .then(function (response) {
                        if (!response.ok) throw new Error('Could not check live users.');
                        return response.json();
                    })
                    .then(function (data) {
                        if (!data.success) return;
                        var liveFingerprint = data.users.map(function (user) {
                            return user.id + '|' + user.is_verified + '|' +
                                (user.full_name || '') + '|' + (user.username || '');
                        }).join('\n');
                        var storedFingerprint = window.sessionStorage.getItem('cadizgo-users-fingerprint');
                        if (storedFingerprint === null) {
                            window.sessionStorage.setItem('cadizgo-users-fingerprint', liveFingerprint);
                        } else if (storedFingerprint !== liveFingerprint) {
                            window.sessionStorage.setItem('cadizgo-users-fingerprint', liveFingerprint);
                            window.location.reload();
                        }
                    })
                    .catch(function (error) {
                        console.error('Unable to refresh users live:', error);
                    });
            }, 15000);
        })();
    </script>
</body>
</html>
