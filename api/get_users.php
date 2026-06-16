<?php
require_once __DIR__ . '/db.php';

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['error' => 'Method not allowed'], 405);
}

// Get Authorization header
$headers = getallheaders();
$authHeader = $headers['Authorization'] ?? '';
if (!preg_match('/Bearer\s+(.*)/', $authHeader, $matches)) {
    jsonResponse(['error' => 'Unauthorized'], 401);
}
$token = $matches[1];
$payload = jwtDecode($token);
if (!$payload) {
    jsonResponse(['error' => 'Invalid or expired token'], 401);
}

// Check if user is admin
if ($payload['role'] !== 'admin') {
    jsonResponse(['error' => 'Forbidden'], 403);
}

try {
    $pdo = getDB();
    
    // Get all users with their role names
    $stmt = $pdo->prepare('
        SELECT u.id, u.fname, u.lname, u.email, u.avatar, u.suspended, u.created_at, r.name AS role
        FROM users u
        JOIN roles r ON u.role_id = r.id
        ORDER BY u.created_at DESC
    ');
    $stmt->execute();
    $users = $stmt->fetchAll();
    
    jsonResponse(['success' => true, 'users' => $users]);
} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
