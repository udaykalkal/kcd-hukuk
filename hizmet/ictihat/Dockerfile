FROM python:3.12-slim
WORKDIR /uygulama
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY ictihat.py .
ENV KCD_ICTIHAT_KLASOR=/veri
VOLUME /veri
EXPOSE 8765
# Anahtar ilk açılışta /veri/ayar.json içine (yalnız sahibi okur) yazılır; günlüğe yazılmaz (görmek için: ictihat.py anahtar).
CMD ["python", "ictihat.py", "sunucu", "--herkese"]
