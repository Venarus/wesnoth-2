# Wesnoth 2 icin kucuk web sunucusu. Yonetici izni ve kurulum gerekmez.
# Yalniz oyunun dosyalarini verir; klasordeki oteki dosyalar ve bilgisayarin geri kalani kapalidir.
param([switch]$Internet, [switch]$Sessiz, [int]$Kapi = 8080)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$oyun = Split-Path -Parent $PSScriptRoot

Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

public class OyunSunucusu
{
    class Dosya { public byte[] Icerik; public bool Sikisik; public string Tur; public string Etiket; }

    readonly ConcurrentDictionary<string, Dosya> dosyalar = new ConcurrentDictionary<string, Dosya>(StringComparer.Ordinal);
    readonly HashSet<string> gelenler = new HashSet<string>();
    readonly Queue<string> haberler = new Queue<string>();
    TcpListener dinleyici;
    public int Kapi;

    // Oyunun dosyalari acilista bellege alinir; istekler diske hic dokunmaz.
    public void Ekle(string yol, string tamYol) { Koy(yol, File.ReadAllBytes(tamYol)); }

    // Arkadaslarin girecegi adres; oyun davet baglantisini bundan yapar.
    public void AdresSoyle(string adres) { Koy("adres.json", Encoding.UTF8.GetBytes("{\"adres\":\"" + adres + "\"}")); }

    void Koy(string yol, byte[] ham)
    {
        var dosya = new Dosya();
        // MP3 zaten sikistirilmistir; ham verilir ki tarayici istedigi parcasini isteyebilsin.
        dosya.Sikisik = !yol.EndsWith(".mp3");
        dosya.Icerik = ham;
        if (dosya.Sikisik) using (var bellek = new MemoryStream())
        {
            using (var gzip = new GZipStream(bellek, CompressionLevel.Optimal, true)) gzip.Write(ham, 0, ham.Length);
            dosya.Icerik = bellek.ToArray();
        }
        using (var sha = SHA256.Create()) dosya.Etiket = "\"" + BitConverter.ToString(sha.ComputeHash(ham), 0, 8).Replace("-", "") + "\"";
        dosya.Tur = yol.EndsWith(".html") ? "text/html; charset=utf-8" : yol.EndsWith(".css") ? "text/css; charset=utf-8"
            : yol.EndsWith(".js") ? "text/javascript; charset=utf-8" : yol.EndsWith(".json") ? "application/json; charset=utf-8" : yol.EndsWith(".mp3") ? "audio/mpeg" : "text/plain; charset=utf-8";
        dosyalar["/" + yol] = dosya;
        if (yol == "index.html") dosyalar["/"] = dosya;
    }

    public void Baslat(int ilkKapi, bool yalnizBuBilgisayar)
    {
        IPAddress adres = yalnizBuBilgisayar ? IPAddress.Loopback : IPAddress.Any;
        for (int deneme = 0; ; deneme++)
        {
            try
            {
                dinleyici = new TcpListener(adres, ilkKapi + deneme);
                dinleyici.ExclusiveAddressUse = true;
                dinleyici.Start(64);
                Kapi = ilkKapi + deneme;
                break;
            }
            catch (SocketException) { if (deneme >= 20) throw; }
        }
        var is_parcacigi = new Thread(Dinle);
        is_parcacigi.IsBackground = true;
        is_parcacigi.Start();
    }

    public void Durdur() { dinleyici.Stop(); }

    public string Haber() { lock (haberler) return haberler.Count > 0 ? haberler.Dequeue() : null; }

    void Dinle()
    {
        while (true)
        {
            TcpClient istemci;
            try { istemci = dinleyici.AcceptTcpClient(); }
            catch { return; }
            var parca = new Thread(delegate() { try { Karsila(istemci); } catch { } finally { istemci.Close(); } });
            parca.IsBackground = true;
            parca.Start();
        }
    }

    void Karsila(TcpClient istemci)
    {
        istemci.ReceiveTimeout = 15000;
        istemci.SendTimeout = 60000;
        istemci.NoDelay = true;
        var akis = istemci.GetStream();
        var baslik = new StringBuilder();
        var tampon = new byte[4096];
        while (baslik.ToString().IndexOf("\r\n\r\n", StringComparison.Ordinal) < 0)
        {
            int okunan = akis.Read(tampon, 0, tampon.Length);
            if (okunan <= 0 || baslik.Length > 16384) return;
            baslik.Append(Encoding.ASCII.GetString(tampon, 0, okunan));
        }
        string[] satirlar = baslik.ToString().Split(new[] { "\r\n" }, StringSplitOptions.None);
        string[] istek = satirlar[0].Split(' ');
        if (istek.Length < 3) return;
        string yol = istek[1].Split('?')[0];
        bool yalnizBaslik = istek[0] == "HEAD";
        if (istek[0] != "GET" && !yalnizBaslik) { Yanitla(akis, "405 Method Not Allowed", "text/plain", null, null, yalnizBaslik); return; }
        Dosya dosya;
        if (!dosyalar.TryGetValue(yol, out dosya)) { Yanitla(akis, "404 Not Found", "text/plain", Encoding.UTF8.GetBytes("Yok"), null, yalnizBaslik); return; }
        if (yol == "/") Haberle(((IPEndPoint)istemci.Client.RemoteEndPoint).Address);
        foreach (string satir in satirlar)
        {
            if (satir.StartsWith("If-None-Match:", StringComparison.OrdinalIgnoreCase) && satir.Contains(dosya.Etiket))
            {
                Yanitla(akis, "304 Not Modified", dosya.Tur, null, dosya.Etiket, yalnizBaslik);
                return;
            }
        }
        if (!dosya.Sikisik)
        {
            foreach (string satir in satirlar)
            {
                int ilk, son;
                if (!satir.StartsWith("Range:", StringComparison.OrdinalIgnoreCase) || !Aralik(satir, dosya.Icerik.Length, out ilk, out son)) continue;
                var parca = new byte[son - ilk + 1];
                Array.Copy(dosya.Icerik, ilk, parca, 0, parca.Length);
                Yanitla(akis, "206 Partial Content", dosya.Tur, parca, dosya.Etiket, yalnizBaslik, "Accept-Ranges: bytes\r\nContent-Range: bytes " + ilk + "-" + son + "/" + dosya.Icerik.Length + "\r\n");
                return;
            }
        }
        Yanitla(akis, "200 OK", dosya.Tur, dosya.Icerik, dosya.Etiket, yalnizBaslik, dosya.Sikisik ? "Content-Encoding: gzip\r\n" : "Accept-Ranges: bytes\r\n");
    }

    // "Range: bytes=100-199", "bytes=100-" ya da "bytes=-50". Gecersizse dosyanin tamami verilir.
    static bool Aralik(string satir, int boy, out int ilk, out int son)
    {
        ilk = 0; son = boy - 1;
        int esit = satir.IndexOf('=');
        if (esit < 0) return false;
        string[] uclar = satir.Substring(esit + 1).Trim().Split('-');
        if (uclar.Length != 2) return false;
        int sayi;
        if (uclar[0] == "")
        {
            if (!int.TryParse(uclar[1], out sayi) || sayi <= 0) return false;
            ilk = Math.Max(0, boy - sayi);
            return true;
        }
        if (!int.TryParse(uclar[0], out ilk) || ilk < 0 || ilk >= boy) return false;
        if (uclar[1] == "") return true;
        if (!int.TryParse(uclar[1], out sayi) || sayi < ilk) return false;
        son = Math.Min(son, sayi);
        return true;
    }

    void Yanitla(NetworkStream akis, string durum, string tur, byte[] govde, string etiket, bool yalnizBaslik, string ek = "")
    {
        var baslik = new StringBuilder("HTTP/1.1 " + durum + "\r\nContent-Type: " + tur + "\r\nContent-Length: " + (govde == null ? 0 : govde.Length) + "\r\n");
        if (etiket != null) baslik.Append("ETag: " + etiket + "\r\nCache-Control: no-cache\r\n");
        baslik.Append(ek);
        baslik.Append("X-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
        byte[] ilk = Encoding.ASCII.GetBytes(baslik.ToString());
        akis.Write(ilk, 0, ilk.Length);
        if (govde != null && !yalnizBaslik) akis.Write(govde, 0, govde.Length);
        akis.Flush();
    }

    void Haberle(IPAddress adres)
    {
        if (IPAddress.IsLoopback(adres)) return;
        lock (gelenler) if (!gelenler.Add(adres.ToString())) return;
        lock (haberler) haberler.Enqueue(adres.ToString());
    }
}
'@

$sunucu = New-Object OyunSunucusu
Write-Host "Oyun hazırlanıyor..." -ForegroundColor DarkGray
$liste = @("index.html", "style.css") + (Get-ChildItem $oyun -Filter *.js -File | ForEach-Object { $_.Name }) + (Get-ChildItem (Join-Path $oyun "lib") -File | ForEach-Object { "lib/" + $_.Name }) + (Get-ChildItem (Join-Path $oyun "dil") -Filter *.js -File | ForEach-Object { "dil/" + $_.Name }) + (Get-ChildItem (Join-Path $oyun "topluluk") -Filter *.js -File | ForEach-Object { "topluluk/" + $_.Name }) + (Get-ChildItem (Join-Path $oyun "muzik") -Filter *.mp3 -File | ForEach-Object { "muzik/" + $_.Name }) + (Get-ChildItem (Join-Path $oyun "ses") -Filter *.mp3 -File | ForEach-Object { "ses/" + $_.Name })
foreach ($ad in $liste) { $sunucu.Ekle($ad, (Join-Path $oyun $ad)) }
# Internet secenginde sunucu yalniz bu bilgisayari dinler; disariya tunel tasir.
$sunucu.Baslat($Kapi, [bool]$Internet)
$yerel = "http://localhost:$($sunucu.Kapi)/"

Clear-Host -ErrorAction SilentlyContinue
Write-Host ""
Write-Host "  WESNOTH 2 SUNUCUSU AÇIK" -ForegroundColor Yellow
Write-Host "  Oynarken bu pencereyi kapatma. Kapatınca sunucu da kapanır."
Write-Host ""
Write-Host "  Sen gir:      " -NoNewline
Write-Host $yerel -ForegroundColor Cyan

if (-not $Internet) {
    $adresler = @(Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq "Up" } | ForEach-Object { $_.IPv4Address.IPAddress })
    if ($adresler.Count) { $sunucu.AdresSoyle("http://$($adresler[0]):$($sunucu.Kapi)/") }
    foreach ($adres in $adresler) {
        Write-Host "  Arkadaşların: " -NoNewline
        Write-Host "http://${adres}:$($sunucu.Kapi)/" -ForegroundColor Green
    }
    Write-Host ""
    Write-Host "  Arkadaşların AYNI MODEME (aynı Wi-Fi ya da kablo) bağlı olmalı." -ForegroundColor Gray
    Write-Host "  Başka evdelerse bu pencereyi kapatıp Internete_Ac.bat dosyasını aç." -ForegroundColor Gray
}
Write-Host "  Sonra: Birlikte Oyna > Oda Kur. Odadaki davet bağlantısını herkese yolla." -ForegroundColor Gray
Write-Host ""

if (-not $Sessiz) { Start-Process $yerel }

try {
    if ($Internet) {
        Write-Host "  İnternet adresi alınıyor. Aşağıda https:// ile başlayıp lhr.life ile biten" -ForegroundColor White
        Write-Host "  adresi arkadaşlarına gönder. Adres her açılışta değişir." -ForegroundColor White
        Write-Host ""
        while ($true) {
            & ssh -o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30 -o ExitOnForwardFailure=yes -R "80:127.0.0.1:$($sunucu.Kapi)" nokey@localhost.run | ForEach-Object {
                Write-Host $_
                if ($_ -match "https://[A-Za-z0-9.-]+\.lhr\.life") {
                    $sunucu.AdresSoyle($Matches[0] + "/")
                    Write-Host "  ARKADAŞLARIN: $($Matches[0])/" -ForegroundColor Green
                }
            }
            Write-Host ""
            Write-Host "  Tünel kapandı. 5 saniye sonra yeniden açılacak ve ADRES DEĞİŞECEK." -ForegroundColor Red
            Start-Sleep -Seconds 5
        }
    }
    while ($true) {
        $gelen = $sunucu.Haber()
        if ($gelen) { Write-Host "  $(Get-Date -Format HH:mm)  Oyuna giren bilgisayar: $gelen" -ForegroundColor Green }
        else { Start-Sleep -Milliseconds 400 }
    }
} finally {
    $sunucu.Durdur()
}
