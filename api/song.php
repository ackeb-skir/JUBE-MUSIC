<?php
// Include your updated configuration file
require_once 'db.php';

try {
    // Get the PDO database connection instance from db.php
    $db = getDB();
    
    // Select your tracks from the jube table
    $stmt = $db->query("SELECT * FROM jube");
    $songs = $stmt->fetchAll();
    
    // Send the list to your frontend music.js using the response function in db.php
    jsonResponse($songs);
} catch (PDOException $e) {
    jsonResponse(['error' => 'Database error: ' . $e->getMessage()], 500);
}
?>