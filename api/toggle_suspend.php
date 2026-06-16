<?php
require_once __DIR__ . '/db.php';

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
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

$input = json_decode(file_get_contents('php://input'), true);
$userId = (int) ($input['user_id'] ?? 0);
$suspend = (bool) ($input['suspend'] ?? false);

if (!$userId) {
    jsonResponse(['error' => 'User ID required'], 422);
}

try {
    $pdo = getDB();
    
    // Prevent admin from suspending themselves
    if ($userId === $payload['sub']) {
        jsonResponse(['error' => 'You cannot suspend your own account'], 403);
    }
    
    // Update user suspension status
    $stmt = $pdo->prepare('UPDATE users SET suspended = ? WHERE id = ?');
    $stmt->execute([$suspend, $userId]);
    
    jsonResponse(['success' => true]);
} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
