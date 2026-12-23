Add-Type -AssemblyName System.Drawing
$Dir="$env:CARGAME_DIR\textures"
function Start-Pic($w,$h,$c){$script:b=New-Object Drawing.Bitmap $w,$h;$script:g=[Drawing.Graphics]::FromImage($b);$g.SmoothingMode='AntiAlias';$g.TextRenderingHint='AntiAlias';$g.Clear($c)}
function Col($r,$gg,$bb,$a=255){[Drawing.Color]::FromArgb($a,$r,$gg,$bb)}
function Br($c){New-Object Drawing.SolidBrush $c}
function Txt($t,$x,$y,$px,$c,$st='Regular',$al='Center',$fn='Segoe UI'){$f=New-Object Drawing.Font $fn,$px,([Drawing.FontStyle]$st),([Drawing.GraphicsUnit]::Pixel);$s=New-Object Drawing.StringFormat;$s.Alignment=$al;$s.LineAlignment='Center';$g.DrawString($t,$f,(Br $c),$x,$y,$s)}
$W=Col 235 238 242;$Gry=Col 130 138 148;$R=Col 232 32 36;$B1=Col 60 150 225
# --- instrument cluster 1856x704
Start-Pic 1856 704 (Col 4 5 7)
function Dial($cx,$vals,$red,$big,$unit,$frac){
 $a0=140;$sw=260;$n=$vals.Count-1
 $p=New-Object Drawing.Pen (Col 45 50 58),26;$g.DrawArc($p,$cx-250,102,500,500,$a0,$sw)
 $p=New-Object Drawing.Pen $B1,26;$g.DrawArc($p,$cx-250,102,500,500,$a0,$sw*$frac)
 if($red -lt 1){$p=New-Object Drawing.Pen $R,26;$g.DrawArc($p,$cx-250,102,500,500,$a0+$sw*$red,$sw*(1-$red))}
 for($i=0;$i -le $n*2;$i++){$a=($a0+$sw*$i/($n*2))*[math]::PI/180;$l=if($i%2){222}else{206};$g.DrawLine((New-Object Drawing.Pen $W,$(if($i%2){3}else{6})),[single]($cx+$l*[math]::Cos($a)),[single](352+$l*[math]::Sin($a)),[single]($cx+234*[math]::Cos($a)),[single](352+234*[math]::Sin($a)))
  if(-not($i%2)){Txt $vals[$i/2] ($cx+176*[math]::Cos($a)) (352+176*[math]::Sin($a)) 34 $W 'Bold'}}
 $a=($a0+$sw*$frac)*[math]::PI/180;$g.DrawLine((New-Object Drawing.Pen $R,9),[single]($cx+120*[math]::Cos($a)),[single](352+120*[math]::Sin($a)),[single]($cx+262*[math]::Cos($a)),[single](352+262*[math]::Sin($a)))
 Txt $big $cx 345 96 $W 'Bold';Txt $unit $cx 420 28 $Gry }
Dial 330 @('0','40','80','120','160','200','240','280','320') 1 '0' 'km/h' 0.0
Dial 1526 @('0','1','2','3','4','5','6','7','8') 0.9 'N' '1/min x1000' 0.11
Txt 'M4 CSL' 928 210 74 $W 'Bold, Italic';foreach($i in 0..2){$c=@($B1,(Col 24 50 140),$R)[$i];$x=828+$i*70;$g.FillPolygon((Br $c),[Drawing.PointF[]]@((New-Object Drawing.PointF ($x+20),270),(New-Object Drawing.PointF ($x+76),270),(New-Object Drawing.PointF ($x+56),300),(New-Object Drawing.PointF $x,300)))}
Txt 'SPORT PLUS' 928 372 38 $Gry;Txt ("21.5 "+[char]176+"C      10:42") 928 440 40 $W;Txt '0 km      412 km' 928 640 32 $Gry
$g.DrawLine((New-Object Drawing.Pen (Col 60 66 76),2),700,330,1156,330);$b.Save("$Dir\cluster.png")
# --- centre display 1920x720
Start-Pic 1920 720 (Col 7 9 13)
$rc=New-Object Drawing.Rectangle 0,0,1180,720;$g.FillRectangle((Br (Col 18 24 33)),$rc)
$rnd=New-Object Random 5;$g.SetClip($rc)
for($i=0;$i -lt 26;$i++){$x=$rnd.Next(-200,1300);$g.DrawLine((New-Object Drawing.Pen (Col 44 56 72),$rnd.Next(3,9)),$x,0,$x+$rnd.Next(-500,500),720);$y=$rnd.Next(0,720);$g.DrawLine((New-Object Drawing.Pen (Col 44 56 72),$rnd.Next(3,8)),0,$y,1180,$y+$rnd.Next(-260,260))}
$g.FillPolygon((Br (Col 16 44 66)),[Drawing.PointF[]]@((New-Object Drawing.PointF 760,0),(New-Object Drawing.PointF 1180,0),(New-Object Drawing.PointF 1180,260),(New-Object Drawing.PointF 960,190)))
$g.DrawCurve((New-Object Drawing.Pen (Col 40 130 255),18),[Drawing.PointF[]]@((New-Object Drawing.PointF 590,720),(New-Object Drawing.PointF 570,520),(New-Object Drawing.PointF 640,390),(New-Object Drawing.PointF 500,240),(New-Object Drawing.PointF 560,90),(New-Object Drawing.PointF 720,-20)))
$g.FillEllipse((Br $W),548,478,64,64);$g.FillEllipse((Br $B1),558,488,44,44);$g.ResetClip()
$g.FillRectangle((Br (Col 10 13 18 220)),30,30,420,110);Txt '300 m' 60 85 56 $W 'Bold' 'Near'
foreach($q in @(@(0,'MEDIA','Playlist'),@(1,'VEHICLE','M setup 1'),@(2,'CLIMATE',("21.5 "+[char]176+"C")))){$y=40+$q[0]*218;$g.FillRectangle((Br (Col 22 27 36)),1215,$y,665,198);$g.FillRectangle((Br @($B1,(Col 24 60 170),$R)[$q[0]]),1215,$y,10,198);Txt $q[1] 1260 ($y+62) 34 $Gry 'Bold' 'Near';Txt $q[2] 1260 ($y+126) 54 $W 'Regular' 'Near'}
$b.Save("$Dir\display.png")
# --- climate and media button strips
Start-Pic 2048 300 (Col 6 6 7)
foreach($x in 40,300,560,1250,1510,1770){$g.DrawRectangle((New-Object Drawing.Pen (Col 38 38 41),4),$x,40,238,220)}
$g.FillRectangle((Br (Col 10 13 17)),820,30,410,240);Txt '21.5' 930 150 78 $W;Txt '21.5' 1120 150 78 $W
$k=0;foreach($t in 'AUTO','A/C','MAX','REAR','FRONT','SYNC'){Txt $t (@(159,419,679,1369,1629,1889)[$k]) 150 46 (Col 215 215 218) 'Bold';$k++}
$b.Save("$Dir\climate.png")
Start-Pic 2048 300 (Col 6 6 7)
$k=0;foreach($t in '1','2','3','4','5','6','7','8'){$x=(@(60,250,440,630,1220,1410,1600,1790)[$k]);$g.DrawRectangle((New-Object Drawing.Pen (Col 38 38 41),4),$x,60,178,180);Txt $t ($x+89) 150 60 (Col 215 215 218) 'Bold';$k++}
$b.Save("$Dir\audio.png")
# --- seat badge and engine start
Start-Pic 1024 256 ([Drawing.Color]::Transparent)
$f=New-Object Drawing.Font 'Arial Black',150,([Drawing.FontStyle]::Italic),([Drawing.GraphicsUnit]::Pixel);$s=New-Object Drawing.StringFormat;$s.LineAlignment='Center';$s.Alignment='Center'
$g.DrawString('M4CSL',$f,(Br $W),(New-Object Drawing.RectangleF 170,0,850,256),$s)
foreach($i in 0..2){$c=@((Col 0 150 225),(Col 30 50 140),(Col 230 25 30))[$i];$x=30+$i*52;$g.FillPolygon((Br $c),[Drawing.PointF[]]@((New-Object Drawing.PointF ($x+50),62),(New-Object Drawing.PointF ($x+100),62),(New-Object Drawing.PointF ($x+52),198),(New-Object Drawing.PointF $x,198)))}
$b.Save("$Dir\seat_badge.png")
Start-Pic 512 512 (Col 150 6 8);$g.DrawEllipse((New-Object Drawing.Pen (Col 235 235 235),10),30,30,452,452);Txt 'START' 256 190 88 $W 'Bold';Txt 'STOP' 256 285 88 $W 'Bold';Txt 'ENGINE' 256 372 56 $W 'Bold';$b.Save("$Dir\start.png")
