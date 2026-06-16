<?php
require_once __DIR__ . '/db.php';

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$input = json_decode(file_get_contents('php://input'), true);

// ── Validate required fields ──────────────────────────────────
$fname    = trim($input['fname']    ?? '');
$lname    = trim($input['lname']    ?? '');
$email    = strtolower(trim($input['email']    ?? ''));
$password = $input['password'] ?? '';
$confirm  = $input['confirm']  ?? '';
$role     = $input['role']     ?? 'regular';   // regular | artist | admin
$secret   = trim($input['secret_key'] ?? '');
$avatar   = $input['avatar']   ?? '';          // base64 data URL (optional)

if (!$fname || !$lname)               jsonResponse(['error' => 'Full name is required.'], 422);
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) jsonResponse(['error' => 'Invalid email address.'], 422);
if (strlen($password) < 6)            jsonResponse(['error' => 'Password must be at least 6 characters.'], 422);
if ($password !== $confirm)           jsonResponse(['error' => 'Passwords do not match.'], 422);

// ── Role validation ───────────────────────────────────────────
$allowed_roles = ['regular', 'artist', 'admin'];
if (!in_array($role, $allowed_roles)) jsonResponse(['error' => 'Invalid role.'], 422);

if ($role === 'admin' && $secret !== ADMIN_SECRET_KEY) {
    jsonResponse(['error' => 'Invalid admin secret key.'], 403);
}
if ($role === 'artist' && $secret !== ARTIST_SECRET_KEY) {
    jsonResponse(['error' => 'Invalid artist secret key.'], 403);
}

try {
    $pdo = getDB();

    // Check duplicate email
    $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        jsonResponse(['error' => 'An account with this email already exists.'], 409);
    }

    // Get role_id
    $stmt = $pdo->prepare('SELECT id FROM roles WHERE name = ?');
    $stmt->execute([$role]);
    $roleRow = $stmt->fetch();
    if (!$roleRow) jsonResponse(['error' => 'Role not found.'], 500);

    // Insert user
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $pdo->prepare(
        'INSERT INTO users (fname, lname, email, password, avatar, role_id)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([$fname, $lname, $email, $hash, $avatar ?: null, $roleRow['id']]);
    $userId = (int) $pdo->lastInsertId();

    // Issue JWT
    $token = jwtEncode([
        'sub'   => $userId,
        'email' => $email,
        'fname' => $fname,
        'lname' => $lname,
        'role'  => $role,
        'avatar'=> $avatar ?: '',
    ]);

    jsonResponse([
        'success' => true,
        'token'   => $token,
        'user'    => [
            'id'     => $userId,
            'fname'  => $fname,
            'lname'  => $lname,
            'email'  => $email,
            'role'   => $role,
            'avatar' => $avatar ?: '',
        ],
    ]);

} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
