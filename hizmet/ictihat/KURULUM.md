# İçtihat makinesi: uyku düzeni (kurulum notu, bakımcı için)

Amaç: `kcd-ictihat` yalnız biri uygulamada çalışırken açık olsun. Uygulama sayfası açık ve görünürken 5 dakikada bir aktarıcıya
`POST /aktarici/ictihat/uyan` der; aktarıcı kapalı makineyi **başlatır** (hiçbir şeyi durdurmaz/silmez), açıksa `POST /canli` ile
makinenin boşta saatini sıfırlar. Makine kendini kapatır: en az 15 dakikadır açıksa ve son etkinlik `KCD_ICTIHAT_UYKU_DK`
(varsayılan 20) dakikadan eskiyse `systemctl poweroff`. Kapalı makine işlemci ücreti almaz; disk durur ve veri kalır.

## 1. Makinede (SSH ile; ictihat.py yeni sürümle `/opt/ictihat` altına konur, hizmet yeniden başlatılır)

```bash
sudo cp ictihat.py /opt/ictihat/ictihat.py
sudo cp systemd/ictihat-uyku.service systemd/ictihat-uyku.timer /etc/systemd/system/
sudo systemctl restart ictihat
sudo systemctl daemon-reload
sudo systemctl enable --now ictihat-uyku.timer
# deneme (kapatmaz):
sudo KCD_ICTIHAT_KLASOR=/var/lib/ictihat /opt/ictihat/venv/bin/python /opt/ictihat/ictihat.py uyku --dene
```

Eşiği değiştirmek için `/etc/default/ictihat-uyku` dosyasına `KCD_ICTIHAT_UYKU_DK=30` yazın. Hizmet makine açılışında
kendiliğinden başlamalıdır: `sudo systemctl is-enabled ictihat` çıktısı `enabled` olmalı.

## 2. Aktarıcının makineyi başlatabilmesi (IAM; yalnız oku + başlat)

```bash
gcloud iam roles create ictihatUyandirici --project=PROJE --title="KCD ictihat uyandirici" \
  --permissions=compute.instances.get,compute.instances.start
gcloud compute instances add-iam-policy-binding kcd-ictihat --zone=europe-west1-b --project=PROJE \
  --member="serviceAccount:AKTARICI_HESABI" --role="projects/PROJE/roles/ictihatUyandirici"
gcloud run services update kcd-hukuk --region=europe-west1 \
  --update-env-vars=KCD_ICTIHAT_VM=projects/PROJE/zones/europe-west1-b/instances/kcd-ictihat
```

`AKTARICI_HESABI`: Cloud Run hizmetinin çalışma hesabı. `KCD_ICTIHAT_VM` ayarlanmazsa aktarıcı uykuya hiç dokunmaz.

## 3. Ofis kararları ve günlük güncelleme (5.3b)

Yeni `ictihat.py` ile gelenler (ek paket ya da ayar gerekmez; aynı venv, aynı `/var/lib/ictihat`):

- **Ofis kararları**: avukatların uygulamadan eklediği kararlar için yeni bir kaynak (`ofis`). İlk karar eklenince
  `/var/lib/ictihat/paket/ofis.db` ve `ofis.tantivy/` kendiliğinden oluşur; diğer kaynaklarla aynı aramada çıkar. Kimin, ne zaman,
  hangi dosyadan eklediği kayıtlıdır. Geri çekilen karar **silinmez**, yalnız aramadan gizlenir (`ofis_ek.arsiv=1`).
  `ofis.db`, gece yedeğine giren veri klasörünün içindedir; ayrıca bir şey yapılmaz. Kaynak "kaldır" ile kaldırılamaz.
- **Günlük güncelleme**: hizmet açılırken (makine uyanınca) dizinler belleğe okunur okunmaz, arka planda, son başarılı kontrolü
  24 saatten eski her hazır kaynak için veri setinin (Hugging Face) dosya listesine bakılır; paketin henüz işlemediği dosyalar
  inip eklenir, mevcut kararlar yeniden yüklenmez. Arama bu sırada çalışmaya devam eder. Makine açık kaldıkça saatte bir yeniden
  bakılır. Sonuç `/var/lib/ictihat/guncelleme.json` içinde durur (kaynak başına son kontrol, eklenen sayısı, hata). İndirilen
  yeni dosyalar `indirilen/<kaynak>/` altında kalır (silinmez; yeni dosyalar azdır). Ek bir ücretli hizmet yoktur: aynı makine,
  yalnız huggingface.co'ya çıkış.
- Ofis kaynağı ve mahkeme siteleri için güncelleme yoktur: `GET /kaynaklar` o kaynakların `guncellenebilir` alanını `false` verir.
- Yeni adresler (hepsi erişim anahtarlı; aktarıcı üyeye `karar`, yöneticiye `arsivle` ve `guncelle` verir):
  `GET /kaynaklar`, `POST /karar[?onizle=1]`, `POST /karar/<kimlik>/arsivle`, `POST /guncelle?kaynak=…`.

Kurulum (sürüm değişince yapılan işlemin aynısı; veri taşınmaz):

```bash
sudo cp ictihat.py /opt/ictihat/ictihat.py
sudo systemctl restart ictihat
# deneme (anahtarla): ofis kaynağının ve güncellenebilir kaynakların listesi
curl -s -H "Authorization: Bearer $(sudo KCD_ICTIHAT_KLASOR=/var/lib/ictihat /opt/ictihat/venv/bin/python /opt/ictihat/ictihat.py anahtar)" http://127.0.0.1:8765/kaynaklar
```

Aktarıcı (Cloud Run) tarafında yeni bir ayar yoktur; yeni sürüm yayımlanınca yeni adresler açılır.

## 4. Bilinmesi gerekenler

- Sessiz bir aradan sonraki ilk arama, makinenin açılmasını ve dizinin belleğe okunmasını bekler (yaklaşık 1-2 dakika);
  ekran "Arama hazırlanıyor" der ve kendiliğinden yeniden dener.
- Makinenin dış adresi her açılışta değişiyorsa (geçici adres) `KCD_ICTIHAT_ADRES` bozulur: adres ya sabit (rezerve) olmalı
  ya da aktarıcı iç adresle bağlanmalıdır. Bu, kurulumdan önce kontrol edilir.
