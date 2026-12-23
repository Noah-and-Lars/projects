Add-Type -AssemblyName System.Drawing
$b=New-Object Drawing.Bitmap 2048,456;$g=[Drawing.Graphics]::FromImage($b);$g.SmoothingMode='AntiAlias';$g.TextRenderingHint='AntiAlias';$g.Clear([Drawing.Color]::FromArgb(14,14,15))
$p=New-Object Drawing.Pen ([Drawing.Color]::FromArgb(150,150,152)),7;$g.DrawRectangle($p,22,22,2003,411)
$f=New-Object Drawing.Font 'Arial Black',235,([Drawing.FontStyle]::Regular),([Drawing.GraphicsUnit]::Pixel);$s=New-Object Drawing.StringFormat;$s.Alignment='Center';$s.LineAlignment='Center'
$g.DrawString('M4 CSL',$f,(New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(222,222,224))),(New-Object Drawing.RectangleF 0,14,2048,456),$s)
$b.Save("$env:CARGAME_DIR\textures\plate.png")
