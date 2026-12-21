Add-Type -AssemblyName System.Drawing
$root = (Get-Location).Path
$source = [System.Drawing.Image]::FromFile((Join-Path $root "assets/icon.jpeg"))
$source.Save((Join-Path $root "assets/icon.png"), [System.Drawing.Imaging.ImageFormat]::Png)

$splash = [System.Drawing.Bitmap]::new(1024, 1024)
$graphics = [System.Drawing.Graphics]::FromImage($splash)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml("#e8ebee"))
$graphics.DrawImage($source, 256, 256, 512, 512)
$graphics.Dispose()
$splash.Save((Join-Path $root "assets/splash.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$splash.Dispose()
$source.Dispose()

$splashSource = [System.Drawing.Image]::FromFile((Join-Path $root "assets/splash.png"))
$splashTargets = @(
  @{ Path = "drawable/splash.png"; Width = 480; Height = 320 },
  @{ Path = "drawable-land-hdpi/splash.png"; Width = 800; Height = 480 },
  @{ Path = "drawable-land-mdpi/splash.png"; Width = 480; Height = 320 },
  @{ Path = "drawable-land-xhdpi/splash.png"; Width = 1280; Height = 720 },
  @{ Path = "drawable-land-xxhdpi/splash.png"; Width = 1600; Height = 960 },
  @{ Path = "drawable-land-xxxhdpi/splash.png"; Width = 1920; Height = 1280 },
  @{ Path = "drawable-port-hdpi/splash.png"; Width = 480; Height = 800 },
  @{ Path = "drawable-port-mdpi/splash.png"; Width = 320; Height = 480 },
  @{ Path = "drawable-port-xhdpi/splash.png"; Width = 720; Height = 1280 },
  @{ Path = "drawable-port-xxhdpi/splash.png"; Width = 960; Height = 1600 },
  @{ Path = "drawable-port-xxxhdpi/splash.png"; Width = 1280; Height = 1920 }
)
foreach ($target in $splashTargets) {
  $bitmap = [System.Drawing.Bitmap]::new($target.Width, $target.Height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml("#e8ebee"))
  $dimension = [Math]::Min($target.Width, $target.Height) * 0.6
  $x = ($target.Width - $dimension) / 2
  $y = ($target.Height - $dimension) / 2
  $graphics.DrawImage($splashSource, $x, $y, $dimension, $dimension)
  $graphics.Dispose()
  $bitmap.Save((Join-Path $root ("android/app/src/main/res/" + $target.Path)), [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
}
$splashSource.Dispose()

$source = [System.Drawing.Image]::FromFile((Join-Path $root "assets/icon.png"))
$densities = @(
  @{ Directory = "mipmap-mdpi"; Icon = 48; Foreground = 108 },
  @{ Directory = "mipmap-hdpi"; Icon = 72; Foreground = 162 },
  @{ Directory = "mipmap-xhdpi"; Icon = 96; Foreground = 216 },
  @{ Directory = "mipmap-xxhdpi"; Icon = 144; Foreground = 324 },
  @{ Directory = "mipmap-xxxhdpi"; Icon = 192; Foreground = 432 }
)
foreach ($density in $densities) {
  $directory = Join-Path $root ("android/app/src/main/res/" + $density.Directory)
  foreach ($name in @("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png")) {
    $dimension = if ($name -eq "ic_launcher_foreground.png") { $density.Foreground } else { $density.Icon }
    $bitmap = [System.Drawing.Bitmap]::new($dimension, $dimension)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($source, 0, 0, $dimension, $dimension)
    $graphics.Dispose()
    $bitmap.Save((Join-Path $directory $name), [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
  }
}
$source.Dispose()

$xml = '<?xml version="1.0" encoding="utf-8"?>' + "`n" +
  '<resources><color name="ic_launcher_background">#231f20</color></resources>' + "`n"
[System.IO.File]::WriteAllText((Join-Path $root "android/app/src/main/res/values/ic_launcher_background.xml"), $xml, [System.Text.UTF8Encoding]::new($false))
