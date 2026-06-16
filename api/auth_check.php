<?php
/**
 * auth_check.php
 * Include this at the top of any protected PHP endpoint.
 *
 * Usage:
 *   require_once __DIR__ . '/auth_check.php';
 *   $user = requireAuth();            // any logged-in user
 *   $user = requireAuth('admin');     // admin only
 *   $user = requireAuth('artist');    // artist only
 *   $user = requireAuth(['artist','admin']); // artist OR admin
 */
require_once __DIR__ . '/db.php';

function requireAuth($roles = null): array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/^Bearer\s+(.+)$/i', $header, $m)) {
        jsonResponse(['error' => 'Unauthorised — no token provided.'], 401);
    }

    $payload = jwtDecode($m[1]);
    if (!$payload) {
        jsonResponse(['error' => 'Unauthorised — invalid or expired token.'], 401);
    }

    // Role check
    if ($roles !== null) {
        $allowed = is_array($roles) ? $roles : [$roles];
        if (!in_array($payload['role'], $allowed, true)) {
            jsonResponse([
                'error' => 'Forbidden — your role (' . $payload['role'] . ') cannot perform this action.'
            ], 403);
        }
    }

    return $payload;
}
