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

// Get target user ID
$input = json_decode(file_get_contents('php://input'), true);
$targetUserId = isset($input['user_id']) ? (int)$input['user_id'] : 0;
if (!$targetUserId) {
    jsonResponse(['error' => 'user_id required'], 422);
}

// Prevent admin from deleting themselves
if ($targetUserId === $payload['sub']) {
    jsonResponse(['error' => 'You cannot delete your own account'], 403);
}

try {
    $pdo = getDB();
    
    // Delete the target user
    $stmt = $pdo->prepare('DELETE FROM users WHERE id = ?');
    $stmt->execute([$targetUserId]);
    
    if ($stmt->rowCount() === 0) {
        jsonResponse(['error' => 'User not found'], 404);
    }
    
    jsonResponse(['success' => true, 'message' => 'User deleted successfully']);
} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
