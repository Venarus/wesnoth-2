# Wesnoth 2 web sunucusu: oyunun dosyaları, kendiliğinden HTTPS sertifikası alan Caddy ile sunulur.
# Hazır imaj: ghcr.io/venarus/wesnoth-2   Kurulum: docker-compose.yml

# Büyük dosyalar bir kez, baştan sıkıştırılır; sunucu her istekte yorulmaz.
FROM --platform=$BUILDPLATFORM alpine:3.22 AS dosyalar
WORKDIR /oyun
COPY index.html style.css *.js ./
COPY lib ./lib
COPY dil ./dil
COPY topluluk ./topluluk
COPY muzik ./muzik
COPY ses ./ses
# Bu sunucunun kendi aktarma yolu vardır (Caddyfile: /mqtt).
RUN printf 'window.SERVERS = { relay: "/mqtt" };\n' > ayar.js \
 && find . -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' \) -size +1k -exec gzip -9 -k {} +

# 2.10, önceden sıkıştırılmış dosyaları yanlışlıkla 206 (parça) diye yanıtlıyor; 2.11 düzeltti.
FROM caddy:2.11-alpine
LABEL org.opencontainers.image.source="https://github.com/Venarus/wesnoth-2" \
      org.opencontainers.image.title="Wesnoth 2" \
      org.opencontainers.image.description="Sıra tabanlı 3D fantastik strateji oyunu, web sürümü"
COPY sunucu/docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=dosyalar /oyun /srv
ENV DOMAIN=localhost
EXPOSE 80 443 443/udp
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s CMD wget -qO- http://127.0.0.1:8081/ || exit 1
