@echo off
setlocal
set "DIST_DIR=%~dp0resources\app\dist"
if not exist "%DIST_DIR%\index.html" (
  echo Erreur: dossier dist introuvable dans %DIST_DIR%
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = [IO.Path]::GetFullPath('%DIST_DIR%');" ^
  "$listener = New-Object System.Net.HttpListener;" ^
  "$port = 4173;" ^
  "while ($port -lt 4250) { try { $listener = New-Object System.Net.HttpListener; $listener.Prefixes.Add('http://127.0.0.1:' + $port + '/'); $listener.Start(); break } catch { $port++ } };" ^
  "Start-Process ('http://127.0.0.1:' + $port + '/');" ^
  "while ($listener.IsListening) { $ctx = $listener.GetContext(); $rel = $ctx.Request.Url.AbsolutePath.TrimStart('/'); if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' }; $file = Join-Path $root $rel; if (-not (Test-Path $file -PathType Leaf)) { $file = Join-Path $root 'index.html' }; $bytes = [IO.File]::ReadAllBytes($file); $ext = [IO.Path]::GetExtension($file).ToLower(); $mime = switch ($ext) { '.html' {'text/html; charset=utf-8'} '.js' {'application/javascript; charset=utf-8'} '.css' {'text/css; charset=utf-8'} '.json' {'application/json'} '.svg' {'image/svg+xml'} '.png' {'image/png'} '.jpg' {'image/jpeg'} '.ico' {'image/x-icon'} default {'application/octet-stream'} }; $ctx.Response.ContentType = $mime; $ctx.Response.ContentLength64 = $bytes.Length; $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length); $ctx.Response.OutputStream.Close() }"
exit /b 0
