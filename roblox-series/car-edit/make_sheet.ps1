param([string]$Name, [string[]]$Side, [string[]]$Tq, [string]$Out, [string]$Row1 = "side", [string]$Row2 = "3/4", [switch]$Seq, [int]$CropY = 170, [int]$CropH = 640)
# Numbered contact sheet: row 1 = side angle, row 2 = three-quarter angle, 6 frames each.
Add-Type -AssemblyName System.Drawing
$tileW = 220; if (-not $Seq) { $tileW = 300 }; $cropY = $CropY; $cropH = $CropH
$srcW = 529
$tileH = [int]($cropH * $tileW / $srcW)
$n = $Side.Count
$rows = if ($Tq -and $Tq.Count -gt 0) { 2 } else { 1 }
$sheet = New-Object System.Drawing.Bitmap ($tileW * $n), ($tileH * $rows)
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Black)
$font = New-Object System.Drawing.Font("Arial", 13, [System.Drawing.FontStyle]::Bold)
$bg = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(170, 0, 0, 0))
$fg = [System.Drawing.Brushes]::White
$files = @($Side) + @($Tq | Where-Object { $_ })
for ($i = 0; $i -lt ($rows * $n); $i++) {
  $img = [System.Drawing.Image]::FromFile($files[$i])
  $col, $row = ($i % $n), [math]::Floor($i / $n)
  $dst = New-Object System.Drawing.Rectangle ($col * $tileW), ($row * $tileH), $tileW, $tileH
  $src = New-Object System.Drawing.Rectangle 0, $cropY, $srcW, $cropH
  $g.DrawImage($img, $dst, $src, [System.Drawing.GraphicsUnit]::Pixel)
  $img.Dispose()
  $label = if ($Seq) { "$Name $($i + 1)" } else { "$Name $($col + 1)  " + $(if ($row -eq 0) { "($Row1)" } else { "($Row2)" }) }
  $sz = $g.MeasureString($label, $font)
  $g.FillRectangle($bg, $dst.X + 6, $dst.Y + 6, $sz.Width + 8, $sz.Height + 4)
  $g.DrawString($label, $font, $fg, $dst.X + 10, $dst.Y + 8)
  $g.DrawRectangle([System.Drawing.Pens]::DimGray, $dst.X, $dst.Y, $tileW - 1, $tileH - 1)
}
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 85L
$sheet.Save($Out, $enc, $ep)
$g.Dispose(); $sheet.Dispose()
Get-Item $Out | Select-Object Name, Length



