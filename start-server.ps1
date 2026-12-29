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

    $originalTitle = ''
    if ($html -match '<h2[^>]*class="originalname"[^>]*>(.*?)</h2>') {
      $originalTitle = [System.Net.WebUtility]::HtmlDecode(($Matches[1] -replace '<[^>]+>', '')).Trim()
      if ($originalTitle -and $originalTitle.ToLower() -eq $title.ToLower()) { $originalTitle = '' }
    }

    # Parse genres from Letterboxd #tab-genres
    $genres = @()
    if ($html -match '(?s)id="tab-genres"[^>]*>(.*?)</div>\s*</div>') {
      $gBlock = $Matches[1]
      $gMatches = [regex]::Matches($gBlock, '/films/genre/[^"]+"[^>]*>([^<]+)</a>')
      foreach ($m in $gMatches) {
        $gName = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value).Trim()
        if ($gName -and ($genres -notcontains $gName)) { $genres += $gName }
      }
    }

    # Parse studio(s) from Letterboxd /studio/ links
    $studios = @()
    $sMatches = [regex]::Matches($html, 'href="/studio/[^"]+"[^>]*>([^<]+)</a>')
    foreach ($m in $sMatches) {
      $sName = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value).Trim()
      if ($sName -and ($studios -notcontains $sName)) { $studios += $sName }
    }
    $studio = if ($studios.Count -gt 0) { ($studios | Select-Object -First 2) -join ', ' } else { '' }

    # Parse writer/creator from Letterboxd /writer/ links
    $writers = @()
    $wMatches = [regex]::Matches($html, 'href="/writer/[^"]+"[^>]*>([^<]+)</a>')
    foreach ($m in $wMatches) {
      $wName = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value).Trim()
      if ($wName -and ($writers -notcontains $wName)) { $writers += $wName }
    }
    $creator = if ($writers.Count -gt 0) { ($writers | Select-Object -First 2) -join ', ' } else { '' }

    if (-not $title) { return $null }
    return @{
      title = $title
      originalTitle = $originalTitle
      year = $year
      director = $director
      creator = $creator
      studio = $studio
      description = $desc
      letterboxdUrl = $url
      genres = $genres
    }
  } catch {
    return $null
  }
}

function Resolve-SocialImageUrls([string]$Url) {
  $u = $Url.Trim()
  $list = @()
  if (-not ($u -match '^https?://')) { return $list }

  if ($u -match '\.(jpg|jpeg|png|webp|gif)(\?.*)?$' -or $u -match 'pbs\.twimg\.com/media/' -or $u -match 'i\.pinimg\.com/') {
    return @($u)
  }

  if ($u -match '(?:twitter\.com|x\.com)/([^/]+)/status/(\d+)') {
    $user = $Matches[1]
    $id = $Matches[2]
    foreach ($api in @(
      "https://api.fxtwitter.com/$user/status/$id",
      "https://api.vxtwitter.com/$user/status/$id"
    )) {
      try {
        $json = Invoke-RestMethod -Uri $api -UseBasicParsing -Headers @{ 'User-Agent' = 'FrameBoxd/1.0' } -TimeoutSec 10
        if ($json.tweet.media.photos) {
          foreach ($p in $json.tweet.media.photos) {
            if ($p.url) { $list += $p.url }
          }
        }
        if ($list.Count -eq 0 -and $json.media_extended) {
          foreach ($m in $json.media_extended) {
            if ($m.type -eq 'image' -and $m.url) { $list += $m.url }
            elseif ($m.thumbnail_url) { $list += $m.thumbnail_url }
          }
        }
        if ($list.Count -eq 0 -and $json.tweet.media.videos) {
          foreach ($v in $json.tweet.media.videos) {
            if ($v.thumbnail_url) { $list += $v.thumbnail_url }
          }
        }
        if ($list.Count -gt 0) { return $list }
      } catch {}
    }
    return $list
  }

  $single = Resolve-SocialImageUrl $u
  if ($single) { return @($single) }
  return $list
}

function Resolve-SocialImageUrl([string]$Url) {
  $u = $Url.Trim()
  if (-not ($u -match '^https?://')) { return $null }

  # Direct image URL
  if ($u -match '\.(jpg|jpeg|png|webp|gif)(\?.*)?$' -or $u -match 'pbs\.twimg\.com/media/' -or $u -match 'i\.pinimg\.com/') {
    return $u
  }

  # Twitter / X post -> fxtwitter / vxtwitter public JSON API
  if ($u -match '(?:twitter\.com|x\.com)/([^/]+)/status/(\d+)') {
    $user = $Matches[1]
    $id = $Matches[2]
    foreach ($api in @(
      "https://api.fxtwitter.com/$user/status/$id",
      "https://api.vxtwitter.com/$user/status/$id"
    )) {
      try {
        $json = Invoke-RestMethod -Uri $api -UseBasicParsing -Headers @{ 'User-Agent' = 'FrameBoxd/1.0' } -TimeoutSec 10
        if ($json.tweet.media.photos -and $json.tweet.media.photos.Count -gt 0) {
          return $json.tweet.media.photos[0].url
        }
        if ($json.media_extended -and $json.media_extended.Count -gt 0) {
          foreach ($m in $json.media_extended) {
            if ($m.type -eq 'image' -and $m.url) { return $m.url }
            if ($m.thumbnail_url) { return $m.thumbnail_url }
          }
        }
        if ($json.tweet.media.videos -and $json.tweet.media.videos.Count -gt 0) {
          return $json.tweet.media.videos[0].thumbnail_url
        }
      } catch {}
    }
    return $null
  }

  # Pinterest / Instagram -> follow redirects & parse og:image / twitter:image
  try {
    $ua = if ($u -match 'instagram\.com') { 'facebookexternalhit/1.1' } else { 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36' }
    $resp = Invoke-WebRequest -Uri $u -UseBasicParsing -MaximumRedirection 8 -Headers @{ 'User-Agent' = $ua } -TimeoutSec 10
    $html = $resp.Content
    $imgUrl = ''

    if ($html -match '<meta[^>]+property="og:image"[^>]+content="([^"]+)"') {
      $imgUrl = [System.Net.WebUtility]::HtmlDecode($Matches[1])
    } elseif ($html -match '<meta[^>]+content="([^"]+)"[^>]+property="og:image"') {
      $imgUrl = [System.Net.WebUtility]::HtmlDecode($Matches[1])
    } elseif ($html -match '<meta[^>]+name="twitter:image"[^>]+content="([^"]+)"') {
      $imgUrl = [System.Net.WebUtility]::HtmlDecode($Matches[1])
    }

    if ($imgUrl -and $imgUrl -match 'i\.pinimg\.com/\d+x/') {
      $orig = $imgUrl -replace 'i\.pinimg\.com/\d+x/', 'i.pinimg.com/originals/'
      try {
        $head = Invoke-WebRequest -Uri $orig -Method Head -UseBasicParsing -TimeoutSec 5
        if ($head.StatusCode -eq 200) { return $orig }
      } catch {}
    }
    if ($imgUrl -and $imgUrl -match '^https?://') {
      return $imgUrl
    }
  } catch {}
  return $null
}

try {
  while ($Listener.IsListening) {
    $Ctx = $Listener.GetContext()
    $Req = $Ctx.Request
    $Res = $Ctx.Response
    $Path = $Req.Url.AbsolutePath

    if ($Path -eq '/api/resolve-media') {
      $targetUrl = $Req.QueryString['url']
      $Res.Headers.Add('Access-Control-Allow-Origin', '*')
      $Res.ContentType = 'application/json; charset=utf-8'
      if (-not $targetUrl) {
        $Res.StatusCode = 400
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"error":"Missing url parameter"}')
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }
      $urls = @(Resolve-SocialImageUrls $targetUrl)
      if ($urls.Count -gt 0) {
        $json = @{ images = $urls } | ConvertTo-Json -Compress
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
        $Res.StatusCode = 200
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else {
        $msg = if ($targetUrl -match 'instagram\.com') {
          'Instagram blocked automated access for this post (private or login-walled).'
        } else {
          'Could not extract images from that link.'
        }
        $bytes = [System.Text.Encoding]::UTF8.GetBytes((@{ error = $msg } | ConvertTo-Json -Compress))
        $Res.StatusCode = 422
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $Res.Close()
      continue
    }

    if ($Path -eq '/api/fetch-image') {
      $targetUrl = $Req.QueryString['url']
      $Res.Headers.Add('Access-Control-Allow-Origin', '*')
      if (-not $targetUrl) {
        $Res.ContentType = 'application/json; charset=utf-8'
        $Res.StatusCode = 400
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"error":"Missing url parameter"}')
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      $resolved = Resolve-SocialImageUrl $targetUrl
      if (-not $resolved) {
        $Res.ContentType = 'application/json; charset=utf-8'
        $Res.StatusCode = 422
        $msg = if ($targetUrl -match 'instagram\.com') {
          'Instagram blocked automated access for this post (private or login-walled). Try saving the image or pasting a direct image URL.'
        } else {
          'Could not extract an image from that link. Try a public post URL or a direct image link.'
        }
        $bytes = [System.Text.Encoding]::UTF8.GetBytes((@{ error = $msg } | ConvertTo-Json -Compress))
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
        $Res.Close()
        continue
      }

      try {
        $wc = New-Object System.Net.WebClient
        $wc.Headers.Add('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36')
        $imgBytes = $wc.DownloadData($resolved)
        $ct = $wc.ResponseHeaders['Content-Type']
        $wc.Dispose()
        if (-not $ct -or -not ($ct -match '^image/')) { $ct = 'image/jpeg' }
        $Res.ContentType = $ct
        $Res.StatusCode = 200
        $Res.OutputStream.Write($imgBytes, 0, $imgBytes.Length)
      } catch {
        $Res.ContentType = 'application/json; charset=utf-8'
        $Res.StatusCode = 502
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"error":"Failed to download the resolved image."}')
        $Res.OutputStream.Write($bytes, 0, $bytes.Length)
      }
      $Res.Close()
      continue
    }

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
