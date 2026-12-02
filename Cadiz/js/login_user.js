(function () {
    function authUrl(fileName) {
        var path = window.location.pathname.replace(/\/+$/, '');
        if (/\/cadiz$/i.test(path)) {
            return path + '/' + fileName;
        }
        return fileName;
    }

    const loginPanel = document.getElementById('loginPanel');
    const registerPanel = document.getElementById('registerPanel');
    const showRegisterBtn = document.getElementById('showRegisterBtn');
    const showLoginBtn = document.getElementById('showLoginBtn');
    const forgotLink = document.getElementById('forgotLink');
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');

    function switchPanel(panelToShow, panelToHide, isReverse = false) {
        if (isReverse) {
            panelToShow.classList.add('reverse');
        } else {
            panelToShow.classList.remove('reverse');
        }

        panelToHide.classList.add('hidden-panel');
        panelToHide.classList.remove('visible-panel');

        setTimeout(() => {
            panelToShow.classList.remove('hidden-panel');
            panelToShow.classList.add('visible-panel');

            setTimeout(() => {
                panelToShow.classList.remove('reverse');
            }, 500);
        }, 100);
    }

    showRegisterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        switchPanel(registerPanel, loginPanel);
    });

    if (showLoginBtn) {
        showLoginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            switchPanel(loginPanel, registerPanel, true);
        });
    }

    forgotLink.addEventListener('click', function (e) {
        e.preventDefault();
        alert('Password reset link will be sent to your tourism office email.');
    });

    window.handleLogin = function (event) {
        event.preventDefault();
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            alert('Please enter both email and password.');
            return;
        }

        const submitBtn = document.getElementById('loginBtn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Signing in…</span> <i class="fas fa-spinner fa-spin"></i>';

        var payload = { username: email, password: password };
        sendLogin(payload, submitBtn);
    };

    function sendLogin(payload, submitBtn) {
        fetch(authUrl('login.php'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify(payload)
        })
            .then(function (res) {
                return res.json().catch(function () {
                    throw new Error('Login service returned an invalid response (HTTP ' + res.status + ').');
                });
            })
            .then(function (data) {
                if (data.success) {
                    submitBtn.classList.add('success');
                    submitBtn.innerHTML = '<span>Welcome!</span> <i class="fas fa-check"></i>';
                    setTimeout(function () {
                        window.location.href = authUrl('Cadiz_Go.php');
                    }, 600);
                } else {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<span>Access Portal</span> <i class="fas fa-arrow-right"></i>';
                    alert(data.message || 'Login failed. Please check your credentials.');
                }
            })
            .catch(function (err) {
                console.error(err);
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<span>Access Portal</span> <i class="fas fa-arrow-right"></i>';
                alert(err instanceof TypeError
                    ? 'Could not reach the login service. Check the Dev Tunnel connection and try again.'
                    : err.message);
            });
    }

    window.handleRegister = function (event) {
        event.preventDefault();
        const firstName = document.getElementById('regFirstName').value.trim();
        const lastName = document.getElementById('regLastName').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const address = document.getElementById('regAddress').value.trim();
        const respondentType = document.getElementById('regRespondentType').value;
        const password = document.getElementById('regPassword').value;
        const confirm = document.getElementById('regConfirmPassword').value;

        if (!firstName || !lastName || !email || !address || !respondentType || !password || !confirm) {
            alert('Please fill in all fields.');
            return;
        }
        if (password.length < 8) {
            alert('Password must be at least 8 characters.');
            return;
        }
        if (password !== confirm) {
            alert('Passwords do not match.');
            return;
        }

        const submitBtn = document.getElementById('registerBtn');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Creating account…</span> <i class="fas fa-spinner fa-spin"></i>';

        fetch(authUrl('register.php'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
                first_name: firstName,
                last_name: lastName,
                email: email,
                password: password,
                address: address,
                respondent_type: respondentType
            })
        })
            .then(function (res) {
                return res.json().catch(function () {
                    throw new Error('Registration service returned an invalid response (HTTP ' + res.status + ').');
                });
            })
            .then(function (data) {
                if (data.success) {
                    submitBtn.classList.add('success');
                    submitBtn.innerHTML = '<span>Account created!</span> <i class="fas fa-check"></i>';
                    setTimeout(function () {
                        window.location.href = authUrl('Cadiz_Go.php');
                    }, 600);
                } else {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<span>Create account</span> <i class="fas fa-user-plus"></i>';
                    alert(data.message || 'Registration failed. Please try again.');
                }
            })
            .catch(function (err) {
                console.error(err);
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<span>Create account</span> <i class="fas fa-user-plus"></i>';
                alert(err instanceof TypeError
                    ? 'Could not reach the registration service. Check the Dev Tunnel connection and try again.'
                    : err.message);
            });
    };

    document.querySelectorAll('.terms-text a').forEach(link => {
        link.addEventListener('click', function (e) {
            e.preventDefault();
            alert('Tourism office policy document.');
        });
    });

    document.querySelectorAll('.password-toggle').forEach(function (toggle) {
        toggle.addEventListener('click', function () {
            const password = document.getElementById(toggle.dataset.passwordTarget);
            const icon = toggle.querySelector('i');
            const showPassword = password.type === 'password';

            password.type = showPassword ? 'text' : 'password';
            icon.className = showPassword ? 'fas fa-eye-slash' : 'far fa-eye';
            toggle.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
            toggle.setAttribute('title', showPassword ? 'Hide password' : 'Show password');
        });
    });

})();