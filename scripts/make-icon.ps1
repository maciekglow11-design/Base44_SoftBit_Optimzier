Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\electron\icon.png'
$b = New-Object System.Drawing.Bitmap 256,256
$g = [System.Drawing.Graphics]::FromImage($b)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAlias'

$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 56
$rect = New-Object System.Drawing.Rectangle 0,0,256,256
$d = $r*2
$path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
$path.AddArc($rect.Right-$d, $rect.Y, $d, $d, 270, 90)
$path.AddArc($rect.Right-$d, $rect.Bottom-$d, $d, $d, 0, 90)
$path.AddArc($rect.X, $rect.Bottom-$d, $d, $d, 90, 90)
$path.CloseFigure()

$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(52,211,153)), ([System.Drawing.Color]::FromArgb(59,130,246)), 45
$g.FillPath($brush, $path)

$font = New-Object System.Drawing.Font('Segoe UI', 110, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = 'Center'
$sf.LineAlignment = 'Center'
$g.DrawString('P', $font, [System.Drawing.Brushes]::White, (New-Object System.Drawing.RectangleF 0, 8, 256, 240), $sf)

$b.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $b.Dispose(); $brush.Dispose(); $font.Dispose(); $path.Dispose()
Write-Output "saved $out"
