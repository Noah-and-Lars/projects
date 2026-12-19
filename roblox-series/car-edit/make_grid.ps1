param([string]$Out, [string[]]$Files, [string[]]$Labels, [int]$Cols = 4, [int]$TileW = 300, [switch]$Portrait)
# Labelled grid sheet. -Portrait centre-crops each (landscape) capture to 9:16, as the phone frame would show it;
# otherwise tiles keep the capture's own aspect.
Add-Type -AssemblyName System.Drawing
$imgs = $Files | ForEach-Object { [System.Drawing.Image]::FromFile($_) }
$w0 = $imgs[0].Width; $h0 = $imgs[0].Height
if ($Portrait) { $cw = [int]($h0 * 9 / 16); $ch = $h0 } else { $cw = $w0; $ch = $h0 }
$tileH = [int]($ch * $TileW / $cw)
$rows = [math]::Ceiling($imgs.Count / $Cols)
$sheet = New-Object System.Drawing.Bitmap ($TileW * [math]::Min($Cols, $imgs.Count)), ($tileH * $rows)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Black)
$font = New-Object System.Drawing.Font("Segoe UI", 11, [System.Drawing.FontStyle]::Bold)
for ($i = 0; $i -lt $imgs.Count; $i++) {
  $im = $imgs[$i]; $x = ($i % $Cols) * $TileW; $y = [math]::Floor($i / $Cols) * $tileH
  $sx = [int](($im.Width - $cw) / 2)
  $g.DrawImage($im, (New-Object System.Drawing.Rectangle $x, $y, $TileW, $tileH), (New-Object System.Drawing.Rectangle $sx, 0, $cw, $ch), [System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawRectangle([System.Drawing.Pens]::DimGray, $x, $y, $TileW - 1, $tileH - 1)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(150, 0, 0, 0))), $x, $y, $TileW, 22)
  $g.DrawString($Labels[$i], $font, [System.Drawing.Brushes]::White, $x + 5, $y + 2)
}
$jpg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 90L
$sheet.Save($Out, $jpg, $ep)
$g.Dispose(); $sheet.Dispose(); $imgs | ForEach-Object { $_.Dispose() }
Get-Item $Out | Select-Object Name, Length
