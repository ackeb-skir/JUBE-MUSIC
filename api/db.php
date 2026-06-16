<?php
// ── Database connection ───────────────────────────────────────
// Edit these four constants to match your server environment
define('DB_HOST', '://infinityfree.com');          // Changed from localhost
define('DB_NAME', 'if0_42198262_jubemusic');          // Changed from jube_db
define('DB_USER', 'if0_42198262');                    // Changed from root
define('DB_PASS', 'YOUR_INFINITYFREE_PASSWORD');      // ⚠️ Replace with your actual InfinityFree account password
define('DB_CHARSET', 'utf8mb4');

// Admin secret key — must be sent when registering as admin
define('ADMIN_SECRET_KEY', 'JUBE-ADMIN-2025');

// Artist secret key — must be sent when registering as artist
define('ARTIST_SECRET_KEY', 'JUBE-ARTIST-2025');

// JWT secret (keep this private)
define('JWT_SECRET', 'jube_jwt_secret_key_change_in_production');
define('JWT_EXPIRY', 3600 * 24 * 7); // 7 days

function getDB(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;dbname=%s;charset=%s',
            DB_HOST, DB_NAME, DB_CHARSET
        );
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

function jsonResponse(array $data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    echo json_encode($data);
    exit;
}

// ── Minimal JWT (no external library needed) ─────────────────
function jwtEncode(array $payload): string {
    $header  = base64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload['exp'] = time() + JWT_EXPIRY;
    $body    = base64url_encode(json_encode($payload));
    $sig     = base64url_encode(hash_hmac('sha256', "$header.$body", JWT_SECRET, true));
    return "$header.$body.$sig";
}

function jwtDecode(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$header, $body, $sig] = $parts;
    $expected = base64url_encode(hash_hmac('sha256', "$header.$body", JWT_SECRET, true));
    if (!hash_equals($expected, $sig)) return null;
    $payload = json_decode(base64url_decode($body), true);
    if (!$payload || $payload['exp'] < time()) return null;
    return $payload;
}

function base64url_encode(string $data): string {
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}
function base64url_decode(string $data): string {
    return base64_decode(strtr($data, '-_', '+/') . str_repeat('=', 3 - (3 + strlen($data)) % 4));
}
