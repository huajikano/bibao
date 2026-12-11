# 手部代理：只在本机回环监听的 HTTP 小服务，负责动鼠标键盘、截图、找窗口。
# 由你自己启动（双击 start-hands.bat），不要挂进 DSH 进程里。
# 安全护栏：
#   - 除 GET /health 外均校验回环 Token（BIBAO_HANDS_TOKEN 或 ~/.dsh/bibao/hands-token）
#   - shot 截图路径严格限制在允许的 screens 沙盒目录内，拒绝 ..、重解析点与非图片后缀
#   - 鼠标坐标校验有限数并钳制在虚拟屏幕边界内；SendKeys 限制单次长度
# 接口：
#   GET  /health              -> {ok, screen, authRequired}
#   GET  /pos                 -> {ok,x,y}
#   GET  /size                -> {ok,width,height,x,y}
#   GET  /windows             -> {ok, list:[{h,title,visible,x,y,w,hgt}]}
#   POST /focus {match}       -> 把标题匹配的窗口拉到前台并返回它的矩形
#   POST /place {match,x,y,w,h}-> 移动窗口
#   POST /act {cmd,args}      -> move|click|drag|key|type|shot
#   POST /quit                -> 退出

param(
  [int]$Port = 8788,
  [string]$Token = '',
  [string]$ScreensDir = ''
)

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class BibaoDpi {
  [DllImport("shcore.dll")] public static extern int SetProcessDpiAwareness(int value);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
try { [BibaoDpi]::SetProcessDpiAwareness(2) | Out-Null } catch { [BibaoDpi]::SetProcessDPIAware() | Out-Null }

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public class BibaoHands {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flag, uint dx, uint dy, uint data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int max);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc callback, IntPtr extra);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int x, int y, int w, int h, bool repaint);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  public delegate bool EnumProc(IntPtr hWnd, IntPtr extra);
  public struct POINT { public int X; public int Y; }
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  public static List<IntPtr> Handles() {
    var list = new List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr p) { list.Add(h); return true; }, IntPtr.Zero);
    return list;
  }
  public static string Title(IntPtr h) {
    int len = GetWindowTextLength(h);
    if (len <= 0) return "";
    var sb = new StringBuilder(len + 1);
    GetWindowText(h, sb, sb.Capacity);
    return sb.ToString();
  }
}
"@

$LEFTDOWN = 0x0002; $LEFTUP = 0x0004; $RIGHTDOWN = 0x0008; $RIGHTUP = 0x0010
$MAX_TYPE_LEN = 500
$MAX_KEY_LEN = 64

# 解析鉴权 Token：参数 > 环境变量 > $DSH_HOME/bibao/hands-token 或 ~/.dsh/bibao/hands-token
$dshBase = if (-not [string]::IsNullOrWhiteSpace($env:DSH_HOME)) { $env:DSH_HOME } else { Join-Path $HOME '.dsh' }
$expectedToken = $Token
if ([string]::IsNullOrWhiteSpace($expectedToken)) { $expectedToken = [string]$env:BIBAO_HANDS_TOKEN }
if ([string]::IsNullOrWhiteSpace($expectedToken)) {
  $tokenFile = Join-Path $dshBase 'bibao\hands-token'
  if (Test-Path -LiteralPath $tokenFile) {
    try { $expectedToken = (Get-Content -LiteralPath $tokenFile -Raw -Encoding UTF8).Trim() } catch { $expectedToken = '' }
  }
}
$expectedToken = if ($null -eq $expectedToken) { '' } else { $expectedToken.Trim() }

# 解析截图沙盒目录
$resolvedScreens = $ScreensDir
if ([string]::IsNullOrWhiteSpace($resolvedScreens)) { $resolvedScreens = [string]$env:BIBAO_HANDS_SCREENS_DIR }
if ([string]::IsNullOrWhiteSpace($resolvedScreens)) { $resolvedScreens = Join-Path $dshBase 'bibao\screens' }
$screensRoot = [System.IO.Path]::GetFullPath($resolvedScreens).TrimEnd('\')

function Test-TokenEqual([string]$a, [string]$b) {
  if ($null -eq $a -or $null -eq $b) { return $false }
  if ($a.Length -ne $b.Length) { return $false }
  $diff = 0
  for ($i = 0; $i -lt $a.Length; $i++) {
    $diff = $diff -bor ([int][char]$a[$i] -bxor [int][char]$b[$i])
  }
  return ($diff -eq 0)
}

function Test-Authorized($ctx) {
  # Fail-closed：未配置 Token 时拒绝所有受保护端点
  if ([string]::IsNullOrEmpty($expectedToken)) { return $false }
  $hdr = [string]$ctx.Request.Headers['X-Bibao-Hands-Token']
  if ([string]::IsNullOrWhiteSpace($hdr)) {
    $auth = [string]$ctx.Request.Headers['Authorization']
    if ($auth.StartsWith('Bearer ', [System.StringComparison]::OrdinalIgnoreCase)) {
      $hdr = $auth.Substring(7).Trim()
    }
  }
  return (Test-TokenEqual $hdr.Trim() $expectedToken)
}

function Escape-SendKeysLiteral([string]$text) {
  if ([string]::IsNullOrEmpty($text)) { return '' }
  $sb = New-Object System.Text.StringBuilder ($text.Length * 2)
  foreach ($ch in $text.ToCharArray()) {
    switch ($ch) {
      '{' { [void]$sb.Append('{{}') }
      '}' { [void]$sb.Append('{}}') }
      '+' { [void]$sb.Append('{+}') }
      '^' { [void]$sb.Append('{^}') }
      '%' { [void]$sb.Append('{%}') }
      '~' { [void]$sb.Append('{~}') }
      '(' { [void]$sb.Append('{(}') }
      ')' { [void]$sb.Append('{)}') }
      '[' { [void]$sb.Append('{[}') }
      ']' { [void]$sb.Append('{]}') }
      default { [void]$sb.Append($ch) }
    }
  }
  return $sb.ToString()
}

function Get-Screen {
  $vs = [System.Windows.Forms.SystemInformation]::VirtualScreen
  return @{ width = $vs.Width; height = $vs.Height; x = $vs.X; y = $vs.Y }
}

function Parse-Coord($value, [int]$minVal, [int]$maxVal) {
  if ($null -eq $value) { throw '坐标无效：缺少数值' }
  $num = 0.0
  if (-not [double]::TryParse([string]$value, [System.Globalization.NumberStyles]::Float, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$num)) {
    throw '坐标无效：不是合法数字'
  }
  if ([double]::IsNaN($num) -or [double]::IsInfinity($num)) { throw '坐标无效：非有限数' }
  $rounded = [Math]::Round($num)
  if ($rounded -lt [double]$minVal) { return $minVal }
  if ($rounded -gt [double]$maxVal) { return $maxVal }
  return [int]$rounded
}

function Resolve-SafeShotPath([string]$rawPath) {
  if ([string]::IsNullOrWhiteSpace($rawPath)) { throw '截图路径不允许为空' }
  if ($rawPath.IndexOf([char]0) -ge 0) { throw '截图路径无效' }
  # 拒绝 NTFS 备用数据流（盘符外的冒号）与 .. 路径段
  $afterDrive = if ($rawPath.Length -ge 2 -and $rawPath[1] -eq ':') { $rawPath.Substring(2) } else { $rawPath }
  if ($afterDrive.Contains(':')) { throw '截图路径不允许包含非法冒号' }
  $parts = $rawPath -split '[\\/]+'
  if ($parts -contains '..') { throw '截图路径不允许包含 .. 越界段' }

  $ext = [System.IO.Path]::GetExtension($rawPath).ToLowerInvariant()
  if (@('.png', '.jpg', '.jpeg') -notcontains $ext) { throw '截图文件扩展名不受支持，仅允许 .png/.jpg/.jpeg' }

  if (-not (Test-Path -LiteralPath $screensRoot)) {
    New-Item -ItemType Directory -Force -Path $screensRoot | Out-Null
  }
  $fullTarget = [System.IO.Path]::GetFullPath($rawPath)
  $prefix = $screensRoot + '\'
  if (-not $fullTarget.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw '截图路径越界：仅允许写入 screens 沙盒目录'
  }

  # 检查沙盒根及已有路径段不含重解析点（防符号链接/联接逃逸）
  $checkPath = $fullTarget
  while ($checkPath.Length -ge $screensRoot.Length) {
    if (Test-Path -LiteralPath $checkPath) {
      $attr = [System.IO.File]::GetAttributes($checkPath)
      if (($attr -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
        throw '截图路径包含重解析点，拒绝写入'
      }
    }
    if ($checkPath.Equals($screensRoot, [System.StringComparison]::OrdinalIgnoreCase)) { break }
    $parent = [System.IO.Path]::GetDirectoryName($checkPath)
    if ([string]::IsNullOrEmpty($parent) -or $parent -eq $checkPath) { break }
    $checkPath = $parent
  }

  $targetParent = [System.IO.Path]::GetDirectoryName($fullTarget)
  if (-not (Test-Path -LiteralPath $targetParent)) {
    New-Item -ItemType Directory -Force -Path $targetParent | Out-Null
  }
  return $fullTarget
}

function Write-Json($ctx, $status, $object) {
  try {
    $json = $object | ConvertTo-Json -Compress -Depth 6
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $ctx.Response.StatusCode = $status
    $ctx.Response.ContentType = 'application/json; charset=utf-8'
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.OutputStream.Close()
  } catch {
    try { $ctx.Response.Abort() } catch {}
  }
}

function Get-Windows {
  $out = New-Object System.Collections.ArrayList
  foreach ($h in [BibaoHands]::Handles()) {
    $title = [BibaoHands]::Title($h)
    if ([string]::IsNullOrWhiteSpace($title)) { continue }
    $r = New-Object BibaoHands+RECT
    [BibaoHands]::GetWindowRect($h, [ref]$r) | Out-Null
    [void]$out.Add(@{
      h = $h.ToInt64(); title = $title; visible = [BibaoHands]::IsWindowVisible($h);
      x = $r.Left; y = $r.Top; w = ($r.Right - $r.Left); hgt = ($r.Bottom - $r.Top)
    })
  }
  return ,$out.ToArray()
}

function Find-Window([string]$match) {
  if ([string]::IsNullOrWhiteSpace($match)) { return $null }
  $best = $null
  foreach ($w in (Get-Windows)) {
    if ($w.title.IndexOf($match, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      $best = $w
      if ($w.visible) { break }
    }
  }
  return $best
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "比宝的手已就绪：http://127.0.0.1:$Port/  （关掉这个窗口就停）"

$running = $true
while ($running) {
  $ctx = $listener.GetContext()
  $path = $ctx.Request.Url.AbsolutePath
  try {
    if ($path -eq '/health') {
      Write-Json $ctx 200 @{ ok = $true; screen = (Get-Screen); authRequired = (-not [string]::IsNullOrEmpty($expectedToken)) }
      continue
    }
    if (-not (Test-Authorized $ctx)) {
      Write-Json $ctx 401 @{ ok = $false; error = '未授权：缺少有效的手部代理 Token' }
      continue
    }
    if ($path -eq '/pos') {
      $p = New-Object BibaoHands+POINT
      [BibaoHands]::GetCursorPos([ref]$p) | Out-Null
      Write-Json $ctx 200 @{ ok = $true; x = $p.X; y = $p.Y }
    }
    elseif ($path -eq '/size') {
      Write-Json $ctx 200 (@{ ok = $true } + (Get-Screen))
    }
    elseif ($path -eq '/windows') {
      Write-Json $ctx 200 @{ ok = $true; list = @(Get-Windows) }
    }
    elseif ($path -eq '/focus' -and $ctx.Request.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd() | ConvertFrom-Json
      $reader.Close()
      $w = Find-Window([string]$body.match)
      if ($null -eq $w) { Write-Json $ctx 404 @{ ok = $false; error = '没找到窗口' } }
      else {
        $ptr = [IntPtr]::new([int64]$w.h)
        [BibaoHands]::ShowWindow($ptr, 9) | Out-Null
        [BibaoHands]::SetForegroundWindow($ptr) | Out-Null
        Start-Sleep -Milliseconds 350
        $r = New-Object BibaoHands+RECT
        [BibaoHands]::GetWindowRect($ptr, [ref]$r) | Out-Null
        Write-Json $ctx 200 @{ ok = $true; title = $w.title; x = $r.Left; y = $r.Top; w = ($r.Right - $r.Left); hgt = ($r.Bottom - $r.Top) }
      }
    }
    elseif ($path -eq '/place' -and $ctx.Request.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd() | ConvertFrom-Json
      $reader.Close()
      $w = Find-Window([string]$body.match)
      if ($null -eq $w) { Write-Json $ctx 404 @{ ok = $false; error = '没找到窗口' } }
      else {
        $ptr = [IntPtr]::new([int64]$w.h)
        $s = Get-Screen
        $px = Parse-Coord $body.x $s.x ($s.x + $s.width - 1)
        $py = Parse-Coord $body.y $s.y ($s.y + $s.height - 1)
        $pw = Parse-Coord $body.w 50 $s.width
        $ph = Parse-Coord $body.h 50 $s.height
        [BibaoHands]::MoveWindow($ptr, $px, $py, $pw, $ph, $true) | Out-Null
        [BibaoHands]::SetForegroundWindow($ptr) | Out-Null
        Start-Sleep -Milliseconds 400
        Write-Json $ctx 200 @{ ok = $true; title = $w.title }
      }
    }
    elseif ($path -eq '/act' -and $ctx.Request.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd() | ConvertFrom-Json
      $reader.Close()
      $cmd = [string]$body.cmd
      $argv = $body.args
      $s = Get-Screen
      $minX = $s.x; $maxX = $s.x + $s.width - 1
      $minY = $s.y; $maxY = $s.y + $s.height - 1
      switch ($cmd) {
        'move' {
          $mx = Parse-Coord $argv.x $minX $maxX
          $my = Parse-Coord $argv.y $minY $maxY
          [BibaoHands]::SetCursorPos($mx, $my) | Out-Null
          Write-Json $ctx 200 @{ ok = $true; x = $mx; y = $my }
        }
        'click' {
          if ($null -ne $argv.x -or $null -ne $argv.y) {
            $cx = Parse-Coord $argv.x $minX $maxX
            $cy = Parse-Coord $argv.y $minY $maxY
            [BibaoHands]::SetCursorPos($cx, $cy) | Out-Null
          }
          if ($argv.button -eq 'r') {
            [BibaoHands]::mouse_event($RIGHTDOWN, 0, 0, 0, [UIntPtr]::Zero)
            Start-Sleep -Milliseconds 40
            [BibaoHands]::mouse_event($RIGHTUP, 0, 0, 0, [UIntPtr]::Zero)
          } else {
            [BibaoHands]::mouse_event($LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
            Start-Sleep -Milliseconds 40
            [BibaoHands]::mouse_event($LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
          }
          Write-Json $ctx 200 @{ ok = $true }
        }
        'drag' {
          $x1 = Parse-Coord $argv.x1 $minX $maxX
          $y1 = Parse-Coord $argv.y1 $minY $maxY
          $x2 = Parse-Coord $argv.x2 $minX $maxX
          $y2 = Parse-Coord $argv.y2 $minY $maxY
          $ms = if ($null -ne $argv.ms) { Parse-Coord $argv.ms 30 5000 } else { 300 }
          [BibaoHands]::SetCursorPos($x1, $y1) | Out-Null
          [BibaoHands]::mouse_event($LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
          $steps = [Math]::Max(5, [Math]::Floor($ms / 30))
          for ($i = 1; $i -le $steps; $i++) {
            $x = [int]([double]$x1 + ([double]$x2 - [double]$x1) * $i / $steps)
            $y = [int]([double]$y1 + ([double]$y2 - [double]$y1) * $i / $steps)
            [BibaoHands]::SetCursorPos($x, $y) | Out-Null
            Start-Sleep -Milliseconds ([Math]::Max(8, [int]($ms / $steps)))
          }
          [BibaoHands]::mouse_event($LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
          Write-Json $ctx 200 @{ ok = $true }
        }
        'key' {
          $combo = [string]$argv.combo
          if ([string]::IsNullOrEmpty($combo) -or $combo.Length -gt $MAX_KEY_LEN) {
            Write-Json $ctx 400 @{ ok = $false; error = '按键组合为空或长度超限' }
          } else {
            [System.Windows.Forms.SendKeys]::SendWait($combo)
            Write-Json $ctx 200 @{ ok = $true }
          }
        }
        'type' {
          $text = [string]$argv.text
          if ($text.Length -gt $MAX_TYPE_LEN) {
            Write-Json $ctx 400 @{ ok = $false; error = "输入文本长度超限（最多 $MAX_TYPE_LEN 字）" }
          } else {
            $safeText = Escape-SendKeysLiteral $text
            if ($safeText.Length -gt 0) {
              [System.Windows.Forms.SendKeys]::SendWait($safeText)
            }
            Write-Json $ctx 200 @{ ok = $true }
          }
        }
        'shot' {
          $safePath = Resolve-SafeShotPath ([string]$argv.path)
          $cx = $s.x; $cy = $s.y; $cw = $s.width; $ch = $s.height
          if ($null -ne $argv.rect) {
            $rx = Parse-Coord $argv.rect.x $minX $maxX
            $ry = Parse-Coord $argv.rect.y $minY $maxY
            $rw = Parse-Coord $argv.rect.w 1 ($s.x + $s.width - $rx)
            $rh = Parse-Coord $argv.rect.h 1 ($s.y + $s.height - $ry)
            $cx = $rx; $cy = $ry; $cw = $rw; $ch = $rh
          }
          $raw = $null; $g = $null; $small = $null; $g2 = $null
          try {
            $raw = New-Object System.Drawing.Bitmap $cw, $ch
            $g = [System.Drawing.Graphics]::FromImage($raw)
            $g.CopyFromScreen($cx, $cy, 0, 0, $raw.Size)
            $maxWidth = if ($null -ne $argv.maxWidth) { Parse-Coord $argv.maxWidth 0 $cw } else { 0 }
            if ($maxWidth -gt 0 -and $maxWidth -lt $cw) {
              $scale = $maxWidth / $cw
              $w = [Math]::Max(1, [int][Math]::Round($cw * $scale))
              $h = [Math]::Max(1, [int][Math]::Round($ch * $scale))
              $small = New-Object System.Drawing.Bitmap $w, $h
              $g2 = [System.Drawing.Graphics]::FromImage($small)
              $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
              $g2.DrawImage($raw, 0, 0, $w, $h)
              if ([string]$argv.format -eq 'jpeg' -or $safePath.EndsWith('.jpg', [System.StringComparison]::OrdinalIgnoreCase) -or $safePath.EndsWith('.jpeg', [System.StringComparison]::OrdinalIgnoreCase)) {
                $small.Save($safePath, [System.Drawing.Imaging.ImageFormat]::Jpeg)
              } else {
                $small.Save($safePath, [System.Drawing.Imaging.ImageFormat]::Png)
              }
              $outW = $w; $outH = $h
            } else {
              if ([string]$argv.format -eq 'jpeg' -or $safePath.EndsWith('.jpg', [System.StringComparison]::OrdinalIgnoreCase) -or $safePath.EndsWith('.jpeg', [System.StringComparison]::OrdinalIgnoreCase)) {
                $raw.Save($safePath, [System.Drawing.Imaging.ImageFormat]::Jpeg)
              } else {
                $raw.Save($safePath, [System.Drawing.Imaging.ImageFormat]::Png)
              }
              $outW = $cw; $outH = $ch
            }
          } finally {
            if ($null -ne $g2) { $g2.Dispose() }
            if ($null -ne $small) { $small.Dispose() }
            if ($null -ne $g) { $g.Dispose() }
            if ($null -ne $raw) { $raw.Dispose() }
          }
          Write-Json $ctx 200 @{ ok = $true; path = $safePath; width = $outW; height = $outH }
        }
        default { Write-Json $ctx 400 @{ ok = $false; error = "unknown cmd $cmd" } }
      }
    }
    elseif ($path -eq '/topmost' -and $ctx.Request.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($ctx.Request.InputStream, [System.Text.Encoding]::UTF8)
      $body = $reader.ReadToEnd() | ConvertFrom-Json
      $reader.Close()
      $w = Find-Window([string]$body.match)
      if ($null -eq $w) { Write-Json $ctx 404 @{ ok = $false; error = 'no window' } }
      else {
        $ptr = [IntPtr]::new([int64]$w.h)
        $flag = if ($body.on -eq $false) { [IntPtr]::new(-2) } else { [IntPtr]::new(-1) }
        [BibaoHands]::SetWindowPos($ptr, $flag, 0, 0, 0, 0, 3) | Out-Null
        Write-Json $ctx 200 @{ ok = $true; topmost = ($body.on -ne $false) }
      }
    }
    elseif ($path -eq '/dpi') {
      $phys = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
      Write-Json $ctx 200 @{ ok = $true; width = $phys.Width; height = $phys.Height; dpiAware = $true }
    }
    elseif ($path -eq '/quit' -and $ctx.Request.HttpMethod -eq 'POST') {
      Write-Json $ctx 200 @{ ok = $true }
      $running = $false
    }
    else {
      Write-Json $ctx 404 @{ ok = $false; error = 'not found' }
    }
  } catch {
    $msg = $_.Exception.Message
    $code = if ($msg -match '坐标无效|截图|长度超限|不允许|越界') { 400 } else { 500 }
    Write-Json $ctx $code @{ ok = $false; error = $msg }
  }
}
$listener.Stop()
