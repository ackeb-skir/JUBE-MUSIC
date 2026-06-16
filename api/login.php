<?php
require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

$input    = json_decode(file_get_contents('php://input'), true);
$email    = strtolower(trim($input['email']    ?? ''));
$password = $input['password'] ?? '';

if (!$email || !$password) {
    jsonResponse(['error' => 'Email and password are required.'], 422);
}

try {
    $pdo  = getDB();
    $stmt = $pdo->prepare(
        'SELECT u.id, u.fname, u.lname, u.email, u.password, u.avatar, u.suspended, r.name AS role
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.email = ?
         LIMIT 1'
    );
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        jsonResponse(['error' => 'Incorrect email or password.'], 401);
    }
    
    // Check if user is suspended
    if ($user['suspended']) {
        jsonResponse(['error' => 'Your account has been suspended. Please contact support.'], 403);
    }

    $token = jwtEncode([
        'sub'    => $user['id'],
        'email'  => $user['email'],
        'fname'  => $user['fname'],
        'lname'  => $user['lname'],
        'role'   => $user['role'],
        'avatar' => $user['avatar'] ?? '',
    ]);

    jsonResponse([
        'success' => true,
        'token'   => $token,
        'user'    => [
            'id'     => $user['id'],
            'fname'  => $user['fname'],
            'lname'  => $user['lname'],
            'email'  => $user['email'],
            'role'   => $user['role'],
            'avatar' => $user['avatar'] ?? '',
        ],
    ]);

} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
