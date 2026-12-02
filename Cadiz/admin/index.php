<?php
require_once __DIR__ . '/../Cadiz/session.php';
require_once __DIR__ . '/../Cadiz/db.php';

if (isset($_SESSION['admin_id']) && !empty($_SESSION['admin_id'])) {
    header('Location: admin_dashboard.php');
    exit;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=yes, viewport-fit=cover">
  <title>Cadiz Go Admin Portal</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400;14..32,500;14..32,600;14..32,700&family=Playfair+Display:ital,wght@0,500;0,600;1,500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css">
  <link rel="stylesheet" href="../css/admin_login.css">
  <link rel="icon" href="../cadiz/logo/CGO%20LOGO.png?v=<?php echo filemtime(__DIR__ . '/../cadiz/logo/CGO LOGO.png'); ?>" type="image/png">
</head>
<body>
  <div class="auth-card">
    <div class="brand">
      <div class="logo-image">
        <img src="../cadiz/logo/CGO LOGO.png" alt="Cadiz Go Logo">
      </div>
      <div class="system-title">Cadiz<span>Go</span></div>
      <div class="subtitle"><i class="fas fa-lock"></i> Administrator Access</div>
      <div class="admin-badge"><i class="fas fa-crown"></i> Admin Portal</div>

    <div class="form-container">
      <form onsubmit="handleAdminLogin(event)">
        <div class="input-group">
          <label class="input-label"><i class="fas fa-user-shield"></i> Admin Username</label>
          <input type="text" class="input-field" id="adminUsername" placeholder="admin@gmail.com" required autocomplete="username">
          <i class="fas fa-user-cog input-icon"></i>
        </div>
        <div class="input-group">
          <label class="input-label"><i class="fas fa-lock"></i> Password</label>
          <input type="password" class="input-field" id="adminPassword" placeholder="········" required autocomplete="current-password">
          <i class="fas fa-key input-icon"></i>
        </div>
        <div class="options-row">
          <label class="remember-me"><input type="checkbox"> Remember device</label>
          <a href="#" class="forgot-link" id="adminForgotLink">Forgot credentials?</a>
        </div>
        <button type="submit" class="auth-btn" id="adminLoginBtn"><span>Access Admin</span> <i class="fas fa-arrow-right"></i></button>
      </form>
      <div class="security-notice">
        <i class="fas fa-shield-check"></i> Encrypted · Authorized personnel only
      </div>
  </div>

  <script>
    (function() {
      var adminLoginBtn = document.getElementById('adminLoginBtn');
      var adminForgotLink = document.getElementById('adminForgotLink');

      function adminUrl(fileName) {
        var path = window.location.pathname.replace(/\/+$/, '');
        if (/\/admin$/i.test(path)) {
          return path + '/' + fileName;
        }
        return fileName;
      }

      adminForgotLink.addEventListener('click', function(e) {
        e.preventDefault();
        alert('Admin credential recovery will be sent to the registered administrator email.');
      });

      window.handleAdminLogin = function(event) {
        event.preventDefault();
        var username = document.getElementById('adminUsername').value.trim();
        var password = document.getElementById('adminPassword').value;
        if (!username || !password) {
          adminLoginBtn.classList.add('error');
          setTimeout(function() { adminLoginBtn.classList.remove('error'); }, 450);
          alert('Username and password are required.');
          return;
        }

        adminLoginBtn.disabled = true;
        adminLoginBtn.querySelector('span').textContent = 'Verifying...';
        adminLoginBtn.querySelector('i').className = 'fas fa-spinner fa-spin';

        fetch(adminUrl('admin_login.php'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            username: username,
            password: password
          })
        })
        .then(function(res) {
          return res.json().catch(function() {
            throw new Error('The admin server returned an invalid response.');
          });
        })
        .then(function(data) {
          if (data.success) {
            adminLoginBtn.classList.add('success');
            adminLoginBtn.querySelector('span').textContent = 'Welcome!';
            adminLoginBtn.querySelector('i').className = 'fas fa-check';
            setTimeout(function() {
              window.location.href = adminUrl('admin_dashboard.php');
            }, 600);
          } else {
            adminLoginBtn.classList.add('error');
            adminLoginBtn.querySelector('span').textContent = 'Access Admin';
            adminLoginBtn.querySelector('i').className = 'fas fa-arrow-right';
            adminLoginBtn.disabled = false;
            setTimeout(function() {
              adminLoginBtn.classList.remove('error');
            }, 450);
            alert(data.message || 'Invalid admin credentials.');
          }
        })
        .catch(function(err) {
          console.error(err);
          adminLoginBtn.classList.remove('success');
          adminLoginBtn.querySelector('span').textContent = 'Access Admin';
          adminLoginBtn.querySelector('i').className = 'fas fa-arrow-right';
          adminLoginBtn.disabled = false;
          alert('Network error. Please try again.');
        });
      };
    })();
  </script>
</body>
</html>
