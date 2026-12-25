$code = @"
using System;
using System.IO;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

public static class ComfyAssetProcessor {
    static ImageCodecInfo GetJpegCodec() {
        foreach (var c in ImageCodecInfo.GetImageDecoders())
            if (c.FormatID == ImageFormat.Jpeg.Guid) return c;
        return null;
    }

    public static void ProcessBackdrop(string srcPath, string dstPath, int tw, int th, long quality) {
        using (var src = new Bitmap(srcPath))
        using (var dst = new Bitmap(tw, th, PixelFormat.Format24bppRgb))
        using (var g = Graphics.FromImage(dst)) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            // Center-crop to match target aspect ratio
            float srcAsp = (float)src.Width / src.Height;
            float dstAsp = (float)tw / th;
            RectangleF srcRect;
            if (srcAsp > dstAsp) {
                float cw = src.Height * dstAsp;
                srcRect = new RectangleF((src.Width - cw) * 0.5f, 0, cw, src.Height);
            } else {
                float ch = src.Width / dstAsp;
                srcRect = new RectangleF(0, (src.Height - ch) * 0.5f, src.Width, ch);
            }
            g.DrawImage(src, new RectangleF(0, 0, tw, th), srcRect, GraphicsUnit.Pixel);

            // Subtle dark obsidian veil so HUD & planets always pop crisply
            using (var veil = new SolidBrush(Color.FromArgb(108, 5, 9, 18))) {
                g.FillRectangle(veil, 0, 0, tw, th);
            }
            // Gentle radial vignette darkening edges
            using (var path = new GraphicsPath()) {
                path.AddEllipse(-tw * 0.25f, -th * 0.15f, tw * 1.5f, th * 1.3f);
                using (var pgb = new PathGradientBrush(path)) {
                    pgb.CenterColor = Color.FromArgb(0, 4, 7, 15);
                    pgb.SurroundColors = new Color[] { Color.FromArgb(135, 3, 6, 13) };
                    g.FillRectangle(pgb, 0, 0, tw, th);
                }
            }

            var codec = GetJpegCodec();
            var ep = new EncoderParameters(1);
            ep.Param[0] = new EncoderParameter(Encoder.Quality, quality);
            dst.Save(dstPath, codec, ep);
        }
    }

    public static void ProcessFlagship(string srcPath, string dstPath, int size) {
        using (var raw = new Bitmap(srcPath))
        using (var work = new Bitmap(raw.Width, raw.Height, PixelFormat.Format32bppArgb)) {
            using (var gw = Graphics.FromImage(work)) gw.DrawImage(raw, 0, 0, raw.Width, raw.Height);
            int w = work.Width, h = work.Height;
            bool[] bg = new bool[w * h];
            var q = new Queue<int>();

            // Flood-fill dark background from all 4 borders
            Action<int, int> trySeed = (sx, sy) => {
                int idx = sy * w + sx;
                if (bg[idx]) return;
                var c = work.GetPixel(sx, sy);
                int lum = (c.R * 3 + c.G * 4 + c.B * 2) / 9;
                int sat = Math.Max(c.R, Math.Max(c.G, c.B)) - Math.Min(c.R, Math.Min(c.G, c.B));
                if (lum < 34 && sat < 26) {
                    bg[idx] = true;
                    q.Enqueue(idx);
                }
            };
            for (int x = 0; x < w; x++) { trySeed(x, 0); trySeed(x, h - 1); }
            for (int y = 0; y < h; y++) { trySeed(0, y); trySeed(w - 1, y); }

            int[] dx = { -1, 1, 0, 0 };
            int[] dy = { 0, 0, -1, 1 };
            while (q.Count > 0) {
                int cur = q.Dequeue();
                int cx = cur % w, cy = cur / w;
                for (int k = 0; k < 4; k++) {
                    int nx = cx + dx[k], ny = cy + dy[k];
                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                    int ni = ny * w + nx;
                    if (bg[ni]) continue;
                    var c = work.GetPixel(nx, ny);
                    int lum = (c.R * 3 + c.G * 4 + c.B * 2) / 9;
                    int sat = Math.Max(c.R, Math.Max(c.G, c.B)) - Math.Min(c.R, Math.Min(c.G, c.B));
                    if (lum < 34 && sat < 26) {
                        bg[ni] = true;
                        q.Enqueue(ni);
                    }
                }
            }

            // Apply transparent alpha + soft feather on boundary pixels
            int minX = w, minY = h, maxX = 0, maxY = 0;
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = y * w + x;
                    if (bg[idx]) {
                        work.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                    } else {
                        var c = work.GetPixel(x, y);
                        int lum = (c.R * 3 + c.G * 4 + c.B * 2) / 9;
                        bool nearBg = false;
                        for (int k = 0; k < 4; k++) {
                            int nx = x + dx[k], ny = y + dy[k];
                            if (nx >= 0 && nx < w && ny >= 0 && ny < h && bg[ny * w + nx]) { nearBg = true; break; }
                        }
                        if (nearBg && lum < 52) {
                            int a = Math.Max(0, Math.Min(255, (lum - 18) * 7));
                            work.SetPixel(x, y, Color.FromArgb(a, c.R, c.G, c.B));
                        }
                        if (x < minX) minX = x; if (x > maxX) maxX = x;
                        if (y < minY) minY = y; if (y > maxY) maxY = y;
                    }
                }
            }

            int bw = Math.Max(1, maxX - minX + 1);
            int bh = Math.Max(1, maxY - minY + 1);
            int side = Math.Max(bw, bh);
            using (var outBmp = new Bitmap(size, size, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(outBmp)) {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                float pad = size * 0.06f;
                float scale = (size - pad * 2f) / side;
                float dw = bw * scale, dh = bh * scale;
                g.DrawImage(work, new RectangleF((size - dw) * 0.5f, (size - dh) * 0.5f, dw, dh),
                    new RectangleF(minX, minY, bw, bh), GraphicsUnit.Pixel);
                outBmp.Save(dstPath, ImageFormat.Png);
            }
        }
    }
}
"@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
$dir = "g:\微信小游戏\prototype\assets"
$comfyOut = "G:\ComfyUI\output"

$srcG1 = if (Test-Path "$dir\raw_bg_g1.png") { "$dir\raw_bg_g1.png" } else { "$comfyOut\mcp_20261225083544_60101_00001_.png" }
$srcG2 = if (Test-Path "$dir\raw_bg_g2.png") { "$dir\raw_bg_g2.png" } else { "$comfyOut\mcp_20261225083638_60202_00001_.png" }
$srcG3 = if (Test-Path "$dir\raw_bg_g3.png") { "$dir\raw_bg_g3.png" } else { "$comfyOut\mcp_20261225083758_60303_00001_.png" }
$srcShip = if (Test-Path "$dir\raw_flagship.png") { "$dir\raw_flagship.png" } else { "$comfyOut\mcp_20261225083830_60404_00001_.png" }

[ComfyAssetProcessor]::ProcessBackdrop($srcG1, "$dir\bg_g1.jpg", 750, 1334, 90)
[ComfyAssetProcessor]::ProcessBackdrop($srcG2, "$dir\bg_g2.jpg", 750, 1334, 90)
[ComfyAssetProcessor]::ProcessBackdrop($srcG3, "$dir\bg_g3.jpg", 750, 1334, 90)
[ComfyAssetProcessor]::ProcessFlagship($srcShip, "$dir\flagship.png", 384)

Remove-Item -Force "$dir\raw_bg_g1.png","$dir\raw_bg_g2.png","$dir\raw_bg_g3.png","$dir\raw_flagship.png" -ErrorAction SilentlyContinue
$files = Get-ChildItem $dir
$sumKB = [math]::Round((($files | Measure-Object -Property Length -Sum).Sum / 1024), 1)
Write-Output ("ASSETS_READY count=" + $files.Count + " totalKB=" + $sumKB)
$files | Where-Object { $_.Name -match '^(bg_|flagship)' } | ForEach-Object { Write-Output ("  " + $_.Name + " " + [math]::Round($_.Length/1024, 1) + " KB") }
