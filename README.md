# Mənim Musiqim

Şəxsi musiqi kitabxanası: giriş və hesab tələb etmir. Kitabxana və yüklənən
audio fayllar brauzerin lokal yaddaşında saxlanır; başqa cihazlara sinxronlaşmır.

## Yerli işə salma

1. Node.js 20 və ya daha yenisini quraşdırın.
2. `npm install`
3. `npm run dev`

## GitHub Pages

GitHub Actions avtomatik yayımlayır. Repository **Settings → Pages → Build and
deployment → GitHub Actions** seçin və dəyişiklikləri `main` branch-ə göndərin.

Tətbiq brauzerdən kitabxana yaddaşını avtomatik təmizlənmədən qorumaq üçün icazə
istəyir. Bu, ömürlük zəmanət deyil: brauzer məlumatlarını və ya sayt məlumatlarını
əl ilə silmək, başqa brauzerə/cihaza keçmək kitabxananı itirə bilər. Audio
fayllar cihazda qalır və GitHub-a yüklənmir.
