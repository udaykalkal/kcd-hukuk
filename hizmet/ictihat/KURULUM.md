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
gcloud compute instances add-iam-policy-binding kcd-ictihat --zone=us-central1-a --project=PROJE \
  --member="serviceAccount:AKTARICI_HESABI" --role="projects/PROJE/roles/ictihatUyandirici"
gcloud run services update kcd-hukuk --region=europe-west1 \
  --update-env-vars=KCD_ICTIHAT_VM=projects/PROJE/zones/us-central1-a/instances/kcd-ictihat
```

`AKTARICI_HESABI`: Cloud Run hizmetinin çalışma hesabı. `KCD_ICTIHAT_VM` ayarlanmazsa aktarıcı uykuya hiç dokunmaz.

## 3. Bilinmesi gerekenler

- Sessiz bir aradan sonraki ilk arama, makinenin açılmasını ve dizinin belleğe okunmasını bekler (yaklaşık 1-2 dakika);
  ekran "Arama hazırlanıyor" der ve kendiliğinden yeniden dener.
- Makinenin dış adresi her açılışta değişiyorsa (geçici adres) `KCD_ICTIHAT_ADRES` bozulur: adres ya sabit (rezerve) olmalı
  ya da aktarıcı iç adresle bağlanmalıdır. Bu, kurulumdan önce kontrol edilir.
