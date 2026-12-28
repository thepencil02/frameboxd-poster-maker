# Optional zero-install local server with LIVE Letterboxd metadata fetching.
# Run in PowerShell: .\start-server.ps1
# Then open http://localhost:8080/ in your browser.
# (You can also open index.html directly without this server.)

param([int]$Port = 8080)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Listener = New-Object System.Net.HttpListener
$Prefix = "http://localhost:$Port/"
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "FrameBoxd Poster Maker running at $Prefix" -ForegroundColor Green
Write-Host "Live Letterboxd proxy active at ${Prefix}api/letterboxd?q=<title>" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray

function Get-MimeType([string]$Path) {
  switch ([System.IO.Path]::GetExtension($Path).ToLower()) {
    '.html' { 'text/html; charset=utf-8' }
    '.css'  { 'text/css; charset=utf-8' }
    '.js'   { 'application/javascript; charset=utf-8' }
    '.png'  { 'image/png' }
    '.jpg'  { 'image/jpeg' }
    '.jpeg' { 'image/jpeg' }
    '.webp' { 'image/webp' }
    '.svg'  { 'image/svg+xml' }
    '.json' { 'application/manifest+json; charset=utf-8' }
    default { 'application/octet-stream' }
  }
}

function Fetch-Letterboxd([string]$Query) {
  $slug = ''
  if ($Query -match 'letterboxd\.com/film/([^/?#]+)') {
    $slug = $Matches[1]
  } else {
    $slug = ($Query.ToLower() -replace "['’]", '' -replace '[^a-z0-9]+', '-' -replace '^-+|-+$', '')
  }
  $url = "https://letterboxd.com/film/$slug/"

  try {
    $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -Headers @{ 'User-Agent' = 'Mozilla/5.0' } -TimeoutSec 8
    $html = $resp.Content

    $title = ''
    $year = ''
    if ($html -match '<meta property="og:title" content="([^"]+)"') {
      $rawTitle = [System.Net.WebUtility]::HtmlDecode($Matches[1])
      if ($rawTitle -match '^(.*?)\s*\((\d{4})\)$') {
        $title = $Matches[1].Trim()
        $year = $Matches[2]
      } else {
        $title = $rawTitle.Trim()
      }
    }

    $director = ''
    if ($html -match '<meta name="twitter:data1" content="([^"]+)"') {
      $director = [System.Net.WebUtility]::HtmlDecode($Matches[1]).Trim()
    }

    $desc = ''
    if ($html -match '(?s)<div[^>]*class="truncate"[^>]*data-truncate="\d+"[^>]*>\s*<p>(.*?)</p>') {
      $desc = [System.Net.WebUtility]::HtmlDecode(($Matches[1] -replace '<[^>]+>', '')).Trim()
    } elseif ($html -match '<meta property="og:description" content="([^"]+)"') {
      $desc = [System.Net.WebUtility]::HtmlDecode($Matches[1]).Trim()
    }

    if (-not $title) { return $null }
    return @{
      title = $title
      year = $year
      director = $director
      description = $desc
      letterboxdUrl = $url
      genres = @()
    }
  } catch {
    return $null
  }
}

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    $Req = $Ctx.Request
    $Res = $Ctx.Response
    $Path = $Req.Url.AbsolutePath

    if ($Path -eq '/api/letterboxd') {
      $q = $Req.QueryString['q']
      $result = if ($q) { Fetch-Letterboxd $q } else { $null }
      $Res.ContentType = 'application/json; charset=utf-8'
      if ($result) {
        $json = $result | ConvertTo-Json -Compress
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
        $Res.StatusCode = 200
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"error":"not_found"}')
        $Res.StatusCode = 404
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $Res.Close()
      continue
    }

    if ($Path -eq '/') { $Path = '/index.html' }
    $FilePath = Join-Path $Root ($Path.TrimStart('/') -replace '/', '\')

    if ((Test-Path $FilePath) -and -not (Get-Item $FilePath).PSIsContainer) {
      $bytes = [System.IO.File]::ReadAllBytes($FilePath)
      $Res.ContentType = Get-MimeType $FilePath
      $Res.StatusCode = 200
      $Res.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $Res.StatusCode = 404
    }
    $Res.Close()
  }
} finally {
  $Listener.Stop()
}
