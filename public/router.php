<?php
// Simple router for the WoW Collection Tracker
// Similar to the Nathan Handley calculator router

$request_uri = $_SERVER['REQUEST_URI'];
$path = parse_url($request_uri, PHP_URL_PATH);

// Remove any base path if running in a subdirectory
$base_path = '/wow-collection-tracker';
if (strpos($path, $base_path) === 0) {
    $path = substr($path, strlen($base_path));
}

// Route handling
switch ($path) {
    case '/':
    case '/index.html':
        readfile(__DIR__ . '/index.html');
        break;
        
    case '/styles.css':
        header('Content-Type: text/css');
        readfile(__DIR__ . '/styles.css');
        break;
        
    case '/app.js':
        header('Content-Type: application/javascript');
        readfile(__DIR__ . '/app.js');
        break;
        
    default:
        // Try to serve static files
        $file_path = __DIR__ . $path;
        if (file_exists($file_path) && is_file($file_path)) {
            // Set appropriate content type
            $extension = pathinfo($file_path, PATHINFO_EXTENSION);
            switch ($extension) {
                case 'css':
                    header('Content-Type: text/css');
                    break;
                case 'js':
                    header('Content-Type: application/javascript');
                    break;
                case 'json':
                    header('Content-Type: application/json');
                    break;
                case 'png':
                    header('Content-Type: image/png');
                    break;
                case 'jpg':
                case 'jpeg':
                    header('Content-Type: image/jpeg');
                    break;
                case 'gif':
                    header('Content-Type: image/gif');
                    break;
                case 'svg':
                    header('Content-Type: image/svg+xml');
                    break;
                default:
                    header('Content-Type: text/plain');
            }
            readfile($file_path);
        } else {
            http_response_code(404);
            echo "404 - Page not found";
        }
        break;
}
?>
