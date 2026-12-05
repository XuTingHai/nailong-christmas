$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root

# 1) bundle the app
npx esbuild src/main.js --bundle --format=iife --alias:three=./vendor/three.module.js --outfile=app.js --log-level=warning

# 2) inline models/naidong.glb (gzip + base64 -> model.js)
$model = $null
foreach ($name in @('naidong', 'naidong_model', 'model')) {
    foreach ($ext in @('glb', 'gltf')) {
        $cand = Join-Path $root "models\$name.$ext"
        if (Test-Path $cand) { $model = $cand; break }
    }
    if ($model) { break }
}
if ($model) {
    $bytes = [IO.File]::ReadAllBytes($model)
    $ms = New-Object IO.MemoryStream
    $gz = New-Object IO.Compression.GZipStream($ms, [IO.Compression.CompressionLevel]::Optimal, $true)
    $gz.Write($bytes, 0, $bytes.Length)
    $gz.Close()
    $packed = $ms.ToArray()
    $b64 = [Convert]::ToBase64String($packed)
    $js = "window.__NAIDONG_GLB=null;window.__NAIDONG_GLB_GZ=`"$b64`";`n"
    "model: " + (Split-Path $model -Leaf) + "  " + [math]::Round($bytes.Length / 1MB, 2) + " MB -> gz " + [math]::Round($packed.Length / 1MB, 2) + " MB"
} else {
    $js = "window.__NAIDONG_GLB=null;window.__NAIDONG_GLB_GZ=null;`n"
    "model: none -> procedural naidong"
}
# photos -> data uris
$imgDir = Join-Path $root "resources\images"
$photoJs = "window.__PHOTOS=[];`n"
if (Test-Path $imgDir) {
    $files = Get-ChildItem $imgDir -File | Where-Object { $_.Extension -match '^\.(jpg|jpeg|png|webp)$' }
    $files = $files | Sort-Object { [int]([regex]::Match($_.BaseName, '\d+').Value + '0') }
    $arr = @()
    $names = @()
    foreach ($f in $files) {
        $mime = if ($f.Extension -match 'png') { 'image/png' } elseif ($f.Extension -match 'webp') { 'image/webp' } else { 'image/jpeg' }
        $b = [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName))
        $arr += '"data:' + $mime + ';base64,' + $b + '"'
        $names += '"' + $f.BaseName + '"'
    }
    $photoJs = "window.__PHOTOS=[" + ($arr -join ",") + "];`n" +
               "window.__PHOTO_NAMES=[" + ($names -join ",") + "];`n"
    "photos: " + $arr.Count + "  " + [math]::Round(($arr | Measure-Object -Property Length -Sum).Sum / 1MB, 2) + " MB (b64)"
}
# background
$bgPath = Join-Path $root "resources\bg.png"
$bgJs = "window.__BG=null;`n"
if (Test-Path $bgPath) {
    $bb = [Convert]::ToBase64String([IO.File]::ReadAllBytes($bgPath))
    $bgJs = "window.__BG=`"data:image/png;base64,$bb`";`n"
    "bg: " + [math]::Round((Get-Item $bgPath).Length / 1KB) + " KB"
}
[IO.File]::WriteAllText("$root\model.js", $js + $photoJs + $bgJs, (New-Object Text.UTF8Encoding($false)))

# 3) html with inlined script font
$b64f = ([IO.File]::ReadAllText("$root\vendor\greatvibes.b64")).Trim()
$html = [IO.File]::ReadAllText("$root\src\index.template.html", [Text.Encoding]::UTF8)
$html = $html.Replace('__FONT_B64__', $b64f)
[IO.File]::WriteAllText("$root\index.html", $html, (New-Object Text.UTF8Encoding($false)))

"built app.js=" + (Get-Item "$root\app.js").Length + " model.js=" + (Get-Item "$root\model.js").Length + " index.html=" + (Get-Item "$root\index.html").Length
