param($out,[string[]]$in,$cols=2)
Add-Type -AssemblyName System.Drawing
$i=@($in|%{[Drawing.Image]::FromFile($_)});$w=$i[0].Width;$h=$i[0].Height
$b=New-Object Drawing.Bitmap ($w*$cols),($h*[math]::Ceiling($i.Count/$cols));$g=[Drawing.Graphics]::FromImage($b)
for($k=0;$k -lt $i.Count;$k++){$g.DrawImage($i[$k],($k%$cols)*$w,[math]::Floor($k/$cols)*$h,$w,$h)};$b.Save($out,[Drawing.Imaging.ImageFormat]::Jpeg)
