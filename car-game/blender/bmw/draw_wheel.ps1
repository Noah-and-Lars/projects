Add-Type -AssemblyName System.Drawing
$T="$env:CARGAME_DIR\textures"
function New-Canvas($w,$h,$c){$script:b=New-Object Drawing.Bitmap $w,$h;$script:g=[Drawing.Graphics]::FromImage($b);$g.SmoothingMode='AntiAlias';$g.TextRenderingHint='AntiAlias';$g.Clear($c)}
function Grey($v){New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb($v,$v,$v))}
# sidewall height map: one half turn (0.933 m x 0.05 m); top of picture = towards the tread
function Put-Text($t,$font,$style,$mm,$xm,$ymm,$v,$sx=1.0){
  $px=$mm*8.78/0.72; $f=New-Object Drawing.Font $font,$px,([Drawing.FontStyle]$style),([Drawing.GraphicsUnit]::Pixel)
  $sf=[Drawing.StringFormat]::GenericTypographic; $s=$g.MeasureString($t,$f,100000,$sf)
  $st=$g.Save(); $g.TranslateTransform($xm*8780,439-$ymm*8.78); $g.ScaleTransform($sx,1); $g.DrawString($t,$f,(Grey $v),0,(-$s.Height/2),$sf); $g.Restore($st) }
foreach($q in @(@('front','275/35 ZR19 (100Y)'),@('rear','285/30 ZR20 (99Y)'))){
  New-Canvas 8192 439 ([Drawing.Color]::FromArgb(110,110,110))
  $pen=New-Object Drawing.Pen ([Drawing.Color]::FromArgb(150,150,150)),5
  # fine hatched field behind the model name
  for($x=2750;$x -lt 5150;$x+=17){$g.DrawLine($pen,$x,95,$x-60,330)}
  Put-Text 'MICHELIN' 'Arial Black' 'Regular' 21 0.035 27 225 1.15
  Put-Text 'PILOT SPORT CUP 2 R' 'Arial' 'Bold, Italic' 13 0.322 26 235 1.05
  Put-Text $q[1] 'Arial' 'Bold' 9.5 0.625 31 215 1.1
  Put-Text 'RADIAL TUBELESS    TREADWEAR 240  TRACTION AA  TEMPERATURE A' 'Arial' 'Regular' 3 0.625 20 200 1.1
  Put-Text 'EXTRA LOAD    MAX LOAD 800 kg AT 340 kPa   PLIES: TREAD 2 POLYAMIDE + 2 STEEL + 1 POLYESTER' 'Arial' 'Regular' 2.4 0.625 14.5 195 1.05
  foreach($y in 42,48){$g.FillRectangle((Grey 175),0,$y,8192,3)}
  foreach($y in 372,384,396){$g.FillRectangle((Grey 165),0,$y,8192,5)}
  $b.Save("$T\tyre_$($q[0]).png")
}
# M logo with see-through background
New-Canvas 1200 400 ([Drawing.Color]::Transparent)
$cols=@(@(0,150,220),@(20,40,120),@(225,20,30));$k=0
foreach($c in $cols){$x=60+$k*120;$p=[Drawing.PointF[]]@((New-Object Drawing.PointF ($x+110),50),(New-Object Drawing.PointF ($x+230),50),(New-Object Drawing.PointF ($x+120),350),(New-Object Drawing.PointF $x,350));$g.FillPolygon((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb($c[0],$c[1],$c[2]))),$p);$k++}
$w=[Drawing.Brushes]::White
$pt={param($a)[Drawing.PointF[]]@($a|%{New-Object Drawing.PointF $_[0],$_[1]})}
$g.FillPolygon($w,(& $pt @(@(420,350),@(530,50),@(690,50),@(740,215),@(905,50),@(1080,50),@(1080,350),@(945,350),@(955,170),@(780,350),@(690,350),@(625,170),@(560,350))))
$b.Save("$T\m_logo.png")
