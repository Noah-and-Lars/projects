Add-Type -AssemblyName System.Drawing
$n=1024;$b=New-Object Drawing.Bitmap $n,$n;$g=[Drawing.Graphics]::FromImage($b);$g.SmoothingMode='AntiAlias';$g.TextRenderingHint='AntiAlias'
$g.Clear([Drawing.Color]::FromArgb(12,12,13))
function Disc($r,$c){$g.FillEllipse((New-Object Drawing.SolidBrush $c),512-$r,512-$r,2*$r,2*$r)}
$sil=[Drawing.Color]::FromArgb(205,207,210);$blk=[Drawing.Color]::FromArgb(10,10,11);$blu=[Drawing.Color]::FromArgb(0,102,177)
Disc 512 $sil; Disc 494 $blk; Disc 322 $sil; Disc 306 ([Drawing.Color]::White)
$bb=New-Object Drawing.SolidBrush $blu
$g.FillPie($bb,206,206,612,612,180,90);$g.FillPie($bb,206,206,612,612,0,90)
$f=New-Object Drawing.Font 'Arial',118,([Drawing.FontStyle]::Bold),([Drawing.GraphicsUnit]::Pixel)
$sf=New-Object Drawing.StringFormat;$sf.Alignment='Center';$sf.LineAlignment='Center'
$k=0;foreach($a in -42,0,42){$g.ResetTransform();$g.TranslateTransform(512,512);$g.RotateTransform($a);$g.DrawString('BMW'[$k],$f,[Drawing.Brushes]::White,0,-402,$sf);$k++}
$b.Save("$env:CARGAME_DIR\textures\roundel.png")
