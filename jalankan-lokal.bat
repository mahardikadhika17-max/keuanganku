@echo off
title KeuanganKu - Server Lokal PWA
echo Menjalankan KeuanganKu di http://127.0.0.1:8765/
echo Tekan Ctrl+C atau tutup jendela ini untuk menghentikan server.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = '%~dp0'; if ($root.EndsWith('\')) { $root = $root.Substring(0, $root.Length - 1) };" ^
  "$prefix = 'http://127.0.0.1:8765/';" ^
  "$mime = @{'.html'='text/html; charset=utf-8';'.css'='text/css; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.webmanifest'='application/manifest+json; charset=utf-8';'.svg'='image/svg+xml';'.png'='image/png';'.json'='application/json; charset=utf-8'};" ^
  "$l = New-Object System.Net.HttpListener; $l.Prefixes.Add($prefix); $l.Start();" ^
  "Start-Process $prefix;" ^
  "while ($l.IsListening) { $c = $l.GetContext(); $p = $c.Request.Url.AbsolutePath; if ($p -eq '/') { $p = '/index.html' }; $f = Join-Path $root ($p.TrimStart('/').Replace('/','\')); if (Test-Path $f -PathType Leaf) { $e = [IO.Path]::GetExtension($f).ToLower(); $c.Response.ContentType = if ($mime.ContainsKey($e)) { $mime[$e] } else { 'application/octet-stream' }; $b = [IO.File]::ReadAllBytes($f); $c.Response.StatusCode = 200; $c.Response.OutputStream.Write($b,0,$b.Length) } else { $c.Response.StatusCode = 404 }; $c.Response.Close() }"
pause
