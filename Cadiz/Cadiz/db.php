<?php
$host = getenv('MYSQLHOST') ?: 'localhost';
$port = getenv('MYSQLPORT') ?: '3306';
$username = getenv('MYSQLUSER') ?: 'root';
$password = getenv('MYSQLPASSWORD') ?: '';
$dbname = getenv('MYSQLDATABASE') ?: 'cadiz_go_recovered';

try {
    $pdo = new PDO("mysql:host=$host;port=$port;charset=utf8mb4", $username, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec("CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `$dbname`");

    // Ensure a table is available without deleting existing data when a query fails.
    function cadizEnsureTable(PDO $pdo, string $tableName, string $createSQL, bool $allowMissingTablespace = false) {
        try {
            $pdo->query("SELECT 1 FROM `$tableName` LIMIT 1");
            return true;
        } catch (PDOException $e) {
            $mysqlErrorCode = isset($e->errorInfo[1]) ? (int)$e->errorInfo[1] : 0;
            $mysqlErrorMessage = isset($e->errorInfo[2]) ? (string)$e->errorInfo[2] : $e->getMessage();
            $missingTablespace = $mysqlErrorCode === 1932
                || ($mysqlErrorCode === 1030 && stripos($mysqlErrorMessage, 'Tablespace is missing') !== false);
            if ($missingTablespace) {
                $message = "Table '$tableName' has a missing InnoDB tablespace. Automatic DISCARD/DROP is disabled "
                    . "to protect recoverable data. Back up the database and repair this table in MySQL.";
                if ($allowMissingTablespace) {
                    error_log($message);
                    return false;
                }
                throw new PDOException($message, 0, $e);
            } elseif ($mysqlErrorCode !== 1146) {
                throw $e;
            }

            try {
                $pdo->exec($createSQL);
            } catch (PDOException $createError) {
                $createErrorCode = isset($createError->errorInfo[1]) ? (int)$createError->errorInfo[1] : 0;
                if ($createErrorCode === 1813) {
                    $message = "Could not create table '$tableName': MySQL found an orphaned InnoDB tablespace "
                        . "(error 1813). "
                        . "Back up the database first. If the table is absent from the data dictionary, stop MySQL "
                        . "and move its stale .ibd file out of the database directory before restarting MySQL. "
                        . "If the table still exists, do not remove its .ibd file; recover or discard it only after "
                        . "confirming that its data is backed up.";
                    if ($allowMissingTablespace) {
                        error_log($message);
                        return false;
                    }
                    throw new PDOException($message, 0, $createError);
                }
                throw $createError;
            }
            $pdo->query("SELECT 1 FROM `$tableName` LIMIT 1");
            return true;
        }
    }

    $createFeedbackSQL = "CREATE TABLE IF NOT EXISTS `feedback` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `place_name` VARCHAR(255) NOT NULL,
        `user_name` VARCHAR(100) NOT NULL DEFAULT 'Alex Johnson',
        `user_id` INT DEFAULT NULL,
        `rating` INT NOT NULL,
        `comment` TEXT,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    $feedbackFallbackInUse = (bool)$pdo->query(
        "SELECT 1 FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_name = 'cadizgo_feedback'
         LIMIT 1"
    )->fetchColumn();
    $feedbackTableName = $feedbackFallbackInUse ? 'cadizgo_feedback' : 'feedback';
    $feedbackTableCreateSQL = $feedbackFallbackInUse
        ? str_replace('`feedback`', '`cadizgo_feedback`', $createFeedbackSQL)
        : $createFeedbackSQL;
    $feedbackTableAvailable = cadizEnsureTable(
        $pdo,
        $feedbackTableName,
        $feedbackTableCreateSQL,
        true
    );
    if (!$feedbackTableAvailable && !$feedbackFallbackInUse) {
        $feedbackFallbackInUse = true;
        $feedbackTableName = 'cadizgo_feedback';
        $feedbackTableCreateSQL = str_replace('`feedback`', '`cadizgo_feedback`', $createFeedbackSQL);
        $feedbackTableAvailable = cadizEnsureTable(
            $pdo,
            $feedbackTableName,
            $feedbackTableCreateSQL,
            true
        );
        if ($feedbackTableAvailable) {
            error_log('The feedback table is unavailable. New feedback is being stored in cadizgo_feedback; the original table is untouched.');
        }
    }
    $feedbackTableSql = '`' . $feedbackTableName . '`';
    if ($feedbackTableAvailable) {
        $feedbackUserIdColumn = $pdo->query("SHOW COLUMNS FROM $feedbackTableSql LIKE 'user_id'")->fetch();
        if (!$feedbackUserIdColumn) {
            $pdo->exec("ALTER TABLE $feedbackTableSql ADD COLUMN `user_id` INT DEFAULT NULL AFTER `user_name`");
        }
        $feedbackUserIndex = $pdo->query("SHOW INDEX FROM $feedbackTableSql WHERE `Key_name` = 'idx_feedback_user_id'")->fetch();
        if (!$feedbackUserIndex) {
            $pdo->exec("ALTER TABLE $feedbackTableSql ADD INDEX `idx_feedback_user_id` (`user_id`)");
        }
        $feedbackUniqueIndex = $pdo->query("SHOW INDEX FROM $feedbackTableSql WHERE `Key_name` = 'uq_feedback_user_place'")->fetch();
        if (!$feedbackUniqueIndex) {
            $pdo->exec(
                "DELETE duplicate FROM $feedbackTableSql duplicate
                 JOIN $feedbackTableSql kept
                   ON duplicate.user_id IS NOT NULL
                  AND kept.user_id = duplicate.user_id
                  AND LOWER(TRIM(duplicate.place_name)) = LOWER(TRIM(kept.place_name))
                  AND (duplicate.created_at < kept.created_at
                       OR (duplicate.created_at = kept.created_at AND duplicate.id < kept.id))"
            );
            $pdo->exec("ALTER TABLE $feedbackTableSql ADD UNIQUE INDEX `uq_feedback_user_place` (`user_id`, `place_name`)");
        }
    }

    $createUsersSQL = "CREATE TABLE IF NOT EXISTS `users` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `username` VARCHAR(254) UNIQUE NOT NULL,
        `password` VARCHAR(255) NOT NULL,
        `full_name` VARCHAR(200) NOT NULL,
        `location` VARCHAR(255) DEFAULT 'Cadiz City',
        `first_name` VARCHAR(100) DEFAULT NULL,
        `last_name` VARCHAR(100) DEFAULT NULL,
        `address` VARCHAR(255) DEFAULT NULL,
        `profile_image` VARCHAR(255) DEFAULT NULL,
        `respondent_type` VARCHAR(50) DEFAULT NULL,
        `is_verified` TINYINT(1) NOT NULL DEFAULT 0,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'users', $createUsersSQL);
    foreach ([
        'first_name' => "ALTER TABLE `users` ADD COLUMN `first_name` VARCHAR(100) DEFAULT NULL",
        'last_name' => "ALTER TABLE `users` ADD COLUMN `last_name` VARCHAR(100) DEFAULT NULL",
        'address' => "ALTER TABLE `users` ADD COLUMN `address` VARCHAR(255) DEFAULT NULL",
        'profile_image' => "ALTER TABLE `users` ADD COLUMN `profile_image` VARCHAR(255) DEFAULT NULL",
        'respondent_type' => "ALTER TABLE `users` ADD COLUMN `respondent_type` VARCHAR(50) DEFAULT NULL",
        'is_verified' => "ALTER TABLE `users` ADD COLUMN `is_verified` TINYINT(1) NOT NULL DEFAULT 0",
    ] as $columnName => $alterSQL) {
        $column = $pdo->query("SHOW COLUMNS FROM `users` LIKE " . $pdo->quote($columnName))->fetch();
        if (!$column) {
            $pdo->exec($alterSQL);
        }
    }
    foreach ([
        'username' => ['length' => 254, 'definition' => 'VARCHAR(254) NOT NULL'],
        'full_name' => ['length' => 200, 'definition' => 'VARCHAR(200) NOT NULL'],
        'location' => ['length' => 255, 'definition' => "VARCHAR(255) DEFAULT 'Cadiz City'"],
    ] as $columnName => $columnDefinition) {
        $column = $pdo->query("SHOW COLUMNS FROM `users` LIKE " . $pdo->quote($columnName))->fetch();
        if ($column && preg_match('/^varchar\((\d+)\)$/i', $column['Type'], $match) && (int)$match[1] < $columnDefinition['length']) {
            $pdo->exec("ALTER TABLE `users` MODIFY COLUMN `$columnName` " . $columnDefinition['definition']);
        }
    }

    $createChatSQL = "CREATE TABLE IF NOT EXISTS `chat_messages` (
        `id`         INT AUTO_INCREMENT PRIMARY KEY,
        `user_id`    INT NOT NULL,
        `user_name`  VARCHAR(100) NOT NULL,
        `sender`     ENUM('user','admin') NOT NULL DEFAULT 'user',
        `message`    TEXT NOT NULL,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (`user_id`),
        INDEX (`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'chat_messages', $createChatSQL);

    $createAdminSQL = "CREATE TABLE IF NOT EXISTS `admin_users` (
        `id`            INT AUTO_INCREMENT PRIMARY KEY,
        `username`      VARCHAR(50) UNIQUE NOT NULL,
        `password`      VARCHAR(255) NOT NULL,
        `full_name`     VARCHAR(100) NOT NULL,
        `security_code` VARCHAR(255) NOT NULL DEFAULT '0000',
        `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'admin_users', $createAdminSQL);

    $createLandmarksSQL = "CREATE TABLE IF NOT EXISTS `landmarks` (
        `id`          INT AUTO_INCREMENT PRIMARY KEY,
        `name`        VARCHAR(255) NOT NULL,
        `barangay`    VARCHAR(100) DEFAULT NULL,
        `description` TEXT,
        `lat`         DECIMAL(10, 8) NOT NULL,
        `lng`         DECIMAL(11, 8) NOT NULL,
        `photo`       LONGTEXT,
        `category`    VARCHAR(50) NOT NULL DEFAULT 'historical',
        `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    
    cadizEnsureTable($pdo, 'landmarks', $createLandmarksSQL);

    $createAppSettingsSQL = "CREATE TABLE IF NOT EXISTS `app_settings` (
        `setting_key` VARCHAR(100) PRIMARY KEY,
        `setting_value` TEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    $appSettingsAvailable = cadizEnsureTable($pdo, 'app_settings', $createAppSettingsSQL, true);

    $categoryColumn = $pdo->query("SHOW COLUMNS FROM `landmarks` LIKE 'category'")->fetch();
    if (!$categoryColumn) {
        $pdo->exec("ALTER TABLE `landmarks` ADD COLUMN `category` VARCHAR(50) NOT NULL DEFAULT 'historical'");
    }
    $barangayColumn = $pdo->query("SHOW COLUMNS FROM `landmarks` LIKE 'barangay'")->fetch();
    if (!$barangayColumn) {
        $pdo->exec("ALTER TABLE `landmarks` ADD COLUMN `barangay` VARCHAR(100) DEFAULT NULL AFTER `name`");
    }
    $photoColumn = $pdo->query("SHOW COLUMNS FROM `landmarks` LIKE 'photo'")->fetch();
    if (!$photoColumn) {
        $pdo->exec("ALTER TABLE `landmarks` ADD COLUMN `photo` LONGTEXT DEFAULT NULL AFTER `lng`");
    }
    $barangayIndex = $pdo->query("SHOW INDEX FROM `landmarks` WHERE `Key_name` = 'uq_landmarks_barangay'")->fetch();
    if ($barangayIndex) {
        $pdo->exec("ALTER TABLE `landmarks` DROP INDEX `uq_landmarks_barangay`");
    }

    $createBarangayPinsSQL = "CREATE TABLE IF NOT EXISTS `barangay_pins` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `name` VARCHAR(100) NOT NULL,
        `captain` VARCHAR(150) NOT NULL DEFAULT '',
        `address` VARCHAR(255) NOT NULL DEFAULT '',
        `contact_number` VARCHAR(30) NOT NULL DEFAULT '',
        `lat` DECIMAL(10, 8) NOT NULL,
        `lng` DECIMAL(11, 8) NOT NULL,
        `photo` LONGTEXT DEFAULT NULL,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY `uq_barangay_pins_name` (`name`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'barangay_pins', $createBarangayPinsSQL);
    $barangayPhotoColumn = $pdo->query("SHOW COLUMNS FROM `barangay_pins` LIKE 'photo'")->fetch();
    if (!$barangayPhotoColumn) {
        $pdo->exec("ALTER TABLE `barangay_pins` ADD COLUMN `photo` LONGTEXT DEFAULT NULL AFTER `lng`");
    }
    foreach ([
        'captain' => "ALTER TABLE `barangay_pins` ADD COLUMN `captain` VARCHAR(150) NOT NULL DEFAULT '' AFTER `name`",
        'address' => "ALTER TABLE `barangay_pins` ADD COLUMN `address` VARCHAR(255) NOT NULL DEFAULT '' AFTER `captain`",
        'contact_number' => "ALTER TABLE `barangay_pins` ADD COLUMN `contact_number` VARCHAR(30) NOT NULL DEFAULT '' AFTER `address`",
    ] as $column => $sql) {
        $columnExists = $pdo->query("SHOW COLUMNS FROM `barangay_pins` LIKE " . $pdo->quote($column))->fetch();
        if (!$columnExists) {
            $pdo->exec($sql);
        }
    }

    $createEventsSQL = "CREATE TABLE IF NOT EXISTS `events` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `title` VARCHAR(160) NOT NULL,
        `description` TEXT,
        `location` VARCHAR(160) DEFAULT NULL,
        `event_date` DATE NOT NULL,
        `event_time` TIME DEFAULT NULL,
        `image_path` VARCHAR(255) DEFAULT NULL,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (`event_date`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'events', $createEventsSQL);

    // Keep the app table isolated from a pre-existing, damaged generic table name.
    $createRoadClosuresSQL = "CREATE TABLE IF NOT EXISTS `cadizgo_road_closures` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `lat` DECIMAL(10,8) NOT NULL,
        `lng` DECIMAL(11,8) NOT NULL,
        `created_by` INT NOT NULL,
        `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'cadizgo_road_closures', $createRoadClosuresSQL);

    // Seed admin_users if empty
    try {
        $checkAdminEmpty = $pdo->query("SELECT COUNT(*) FROM `admin_users`")->fetchColumn();
        if ($checkAdminEmpty == 0) {
            $adminHashed = password_hash('admin123', PASSWORD_DEFAULT);
            $defaultCodeHash = password_hash('0000', PASSWORD_DEFAULT);
            $pdo->exec("INSERT INTO `admin_users` (`username`, `password`, `full_name`, `security_code`) VALUES
                ('admin@gmail.com', '$adminHashed', 'Administrator', '$defaultCodeHash')");
        }
    } catch (PDOException $e) {}

    // Seed users if empty
    try {
        $checkUsersEmpty = $pdo->query("SELECT COUNT(*) FROM `users`")->fetchColumn();
        if ($checkUsersEmpty == 0) {
            $hashedPassword = password_hash('alex123', PASSWORD_DEFAULT);
            $seedUsersSQL = "INSERT INTO `users` (`username`, `password`, `full_name`, `location`) VALUES
                ('alex', '$hashedPassword', 'Alex Johnson', 'Cadiz City')";
            $pdo->exec($seedUsersSQL);
        }
    } catch (PDOException $e) {}

    $demoLandmarks = [
        ['Cadiz City Plaza', 'Historic center of the city with gardens and walking paths.', 10.9504, 123.3081, 'https://images.unsplash.com/photo-1519098901906-b1683be0294a?auto=format&fit=crop&w=500&q=80', 'historical'],
        ['Patag Beach', 'White sand beach with tranquil waters, ideal for relaxation and sunset viewing.', 10.9700, 123.3300, 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=500&q=80', 'beaches'],
        ['Lakawon Island Resort', 'A famous white sandbar resort with crystal clear waters and floating bars.', 11.03867, 123.20274, 'https://images.unsplash.com/photo-1590523278191-995c9d150b9d?auto=format&fit=crop&w=500&q=80', 'beaches'],
        ['Aluyan Beach Resort', 'A peaceful sunset cove and beach resort with pristine shoreline.', 10.9225, 123.2965, 'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=500&q=80', 'beaches'],
        ['City Mall Cadiz', 'Modern department store offering shopping, dynamic dining options and movies.', 10.9515, 123.3090, 'https://images.unsplash.com/photo-1567449303078-07ccbda7bb50?auto=format&fit=crop&w=500&q=80', 'shopping'],
        ['SM Hypermarket', 'Your one-stop grocery and retail center for all household needs.', 10.9520, 123.3085, 'https://images.unsplash.com/photo-1534452203293-494d7ddbf7e0?auto=format&fit=crop&w=500&q=80', 'shopping'],
        ['San Diego Cathedral', 'Historic old cathedral in the city center with magnificent architecture.', 10.9490, 123.3070, 'https://images.unsplash.com/photo-1585829365295-f3f7b5f1c5b7?auto=format&fit=crop&w=500&q=80', 'historical'],
        ['Seafood House', 'Local cuisine featuring fresh catch-of-the-day seafood and local recipes.', 10.9530, 123.3120, 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=500&q=80', 'food'],
        ['Cadiz Food Park', 'A vibrant evening food park and night market offering local street foods.', 10.9495, 123.3090, 'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=500&q=80', 'food'],
        ['Cadiz Public Market', 'Busy local market featuring fresh local produce and sea harvests.', 10.9480, 123.3100, 'https://images.unsplash.com/photo-1584346133934-a3afd2a33c4c?auto=format&fit=crop&w=500&q=80', 'shopping'],
        ['Cadiz City Hall', 'The administrative and governing seat of local government.', 10.9557743, 123.3105137, null, 'historical'],
        ['Hilantagaan Island View', 'Scenic elevated view of the nearby Hilantagaan Island.', 10.9550, 123.3100, null, 'beaches']
    ];
    try {
        $cityHallUpdate = $pdo->prepare(
            'UPDATE `landmarks` SET `lat` = ?, `lng` = ? WHERE `name` = ?'
        );
        $cityHallUpdate->execute([10.9557743, 123.3105137, 'Cadiz City Hall']);
    } catch (PDOException $e) {
        error_log('Could not update Cadiz City Hall coordinates: ' . $e->getMessage());
    }
    if ($appSettingsAvailable) {
        try {
            $seedMarker = $pdo->prepare('SELECT `setting_value` FROM `app_settings` WHERE `setting_key` = ?');
            $seedMarker->execute(['demo_landmarks_seeded']);
            if ($seedMarker->fetchColumn() === false) {
                $landmarkCount = (int)$pdo->query('SELECT COUNT(*) FROM `landmarks`')->fetchColumn();
                if ($landmarkCount === 0) {
                    $saveLandmark = $pdo->prepare(
                        'INSERT INTO `landmarks` (`name`, `description`, `lat`, `lng`, `photo`, `category`)
                         VALUES (?, ?, ?, ?, ?, ?)'
                    );
                    foreach ($demoLandmarks as $demoLandmark) {
                        $saveLandmark->execute($demoLandmark);
                    }
                }
                $markSeeded = $pdo->prepare(
                    'INSERT INTO `app_settings` (`setting_key`, `setting_value`) VALUES (?, ?)'
                );
                $markSeeded->execute(['demo_landmarks_seeded', '1']);
            }
        } catch (PDOException $e) {
            error_log('Could not initialize default landmarks: ' . $e->getMessage());
        }
    }

// ── Ensure tracker_locations has device_type and device_model columns ──
    try {
        $pdo->query("SELECT `device_type` FROM `tracker_locations` LIMIT 1");
    } catch (PDOException $e) {
        try {
            $pdo->exec("ALTER TABLE `tracker_locations` ADD COLUMN `device_type` VARCHAR(50) DEFAULT NULL AFTER `device_info`");
            $pdo->exec("ALTER TABLE `tracker_locations` ADD COLUMN `device_model` VARCHAR(100) DEFAULT NULL AFTER `device_type`");
            $pdo->exec("ALTER TABLE `tracker_locations` ADD COLUMN `os_version` VARCHAR(50) DEFAULT NULL AFTER `device_model`");
            $pdo->exec("ALTER TABLE `tracker_locations` ADD COLUMN `browser_name` VARCHAR(50) DEFAULT NULL AFTER `os_version`");
        } catch (PDOException $alterErr) {}
    }

    // ── page_views table (tracks visits and content snapshots) ──
    $createPageViewsSQL = "CREATE TABLE IF NOT EXISTS `page_views` (
        `id`           INT AUTO_INCREMENT PRIMARY KEY,
        `user_id`      INT NOT NULL DEFAULT 0,
        `page_name`    VARCHAR(255) NOT NULL DEFAULT '',
        `content_type` VARCHAR(50) DEFAULT NULL,
        `content_data` LONGTEXT DEFAULT NULL,
        `ip_address`   VARCHAR(45) DEFAULT NULL,
        `user_agent`   TEXT DEFAULT NULL,
        `visited_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX (`user_id`),
        INDEX (`page_name`),
        INDEX (`visited_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    cadizEnsureTable($pdo, 'page_views', $createPageViewsSQL);
    try {
        $pageViewIdColumn = $pdo->query("SHOW COLUMNS FROM `page_views` LIKE 'id'")->fetch(PDO::FETCH_ASSOC);
        if (!$pageViewIdColumn || stripos((string)($pageViewIdColumn['Extra'] ?? ''), 'auto_increment') === false) {
            $pdo->exec("ALTER TABLE `page_views` MODIFY COLUMN `id` INT NOT NULL AUTO_INCREMENT");
        }
        $pageViewMaxId = (int)$pdo->query("SELECT COALESCE(MAX(`id`), 0) FROM `page_views`")->fetchColumn();
        $pdo->exec("ALTER TABLE `page_views` AUTO_INCREMENT = " . ($pageViewMaxId + 1));
    } catch (PDOException $pageViewRepairError) {
        error_log('Could not repair page_views auto-increment: ' . $pageViewRepairError->getMessage());
    }

    // Seed feedback if empty
    if ($feedbackTableAvailable && !$feedbackFallbackInUse) {
        try {
            $checkFeedbackEmpty = $pdo->query("SELECT COUNT(*) FROM $feedbackTableSql")->fetchColumn();
            if ($checkFeedbackEmpty == 0) {
                $pdo->exec("INSERT INTO $feedbackTableSql (`place_name`, `user_name`, `rating`, `comment`, `created_at`) VALUES
                    ('Cadiz City Plaza', 'John Doe', 5, 'Beautiful gardens and historical monument, loved it!', NOW() - INTERVAL 10 DAY),
                    ('Cadiz City Plaza', 'Sarah K.', 4, 'Very clean and relaxing plaza right in the center.', NOW() - INTERVAL 8 DAY),
                    ('Patag Beach', 'Mike R.', 4, 'Fine white sands and fantastic sunset view. Must visit!', NOW() - INTERVAL 5 DAY),
                    ('Lakawon Island Resort', 'Jessica W.', 5, 'Absolutely spectacular sandbar and the floating bar is awesome!', NOW() - INTERVAL 3 DAY),
                    ('Aluyan Beach Resort', 'Alex P.', 4, 'Quiet, peaceful cove with awesome sunset vistas.', NOW() - INTERVAL 2 DAY),
                    ('City Mall Cadiz', 'Emily S.', 4, 'Convenient place to eat and shop inside Cadiz.', NOW() - INTERVAL 1 DAY)");
            }
        } catch (PDOException $e) {
            error_log('Could not seed feedback: ' . $e->getMessage());
        }
    }

} catch (PDOException $e) {
    die("Database connection/initialization failed: " . $e->getMessage());
}
?>
