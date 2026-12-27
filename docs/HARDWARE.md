# Reader bring-up and private gateway

**Status** · The public site is a simulation. Both ESP32 targets have been compiled. The sensor type, board wiring, RTC setting, RF performance and network credentials are unverified.

## Source lineage

- The repository's original standalone reader remains at `RFID_Monitor.ino`, with its local timing helper in `indicator.h`. It prints a scan message without the UID.
- The separate transcription in `firmware/original/RFID_Asset_Monitor/` prints raw identifiers. Treat that sketch strictly as reference. Do not capture or publish its serial output.
- Use **firmware/reader/reader.ino** for the new USB protocol. The new reader emits short device-local aliases, never the raw UID. This changes the observation format without changing the original pin assignments.
- The separate LCD and Wi-Fi snippet in `reference/dht-fragment.txt` is incomplete. The optional DHT22 path is a new implementation. The report does not establish a pressure or strain sensor circuit.

## Parts and pin review

The table records the firmware configuration for a **classic ESP32 Dev Module**. Verify the actual module variant and breakout schematics first. Only use interfaces compatible with 3.3 V ESP32 logic. Check supply ratings, current budget, I²C pull-up voltage and bus compatibility with power disconnected before changing wiring. Do not feed 5 V logic into ESP32 GPIOs. If ratings are unknown, stop and check with a qualified lab supervisor.

| Qty | Part | Configured signal | Bench check |
|---|---|---|---|
| 1 | ESP32 development board | USB serial at 115200 | Verify exact target, port and data cable |
| 1 | MFRC522 + test card | SCK 18, MISO 19, MOSI 23, SS 5, RST 22 | Confirm SPI rather than I²C mode and boot with SS connected |
| 1 | SSD1306 128 × 64 | SDA 21, SCL 25 | Probe 0x3C then 0x3D |
| 1 | DS3231 RTC | SDA 21, SCL 25 | Verify address 0x68, compatible battery circuit and UTC time |
| 2 | Red and green LEDs | Red 27, green 26 | Use suitable series resistors |
| 1 | Passive buzzer | Control 33 | Verify current rating and appropriate driver before use |
| Optional | DHT22, compatible pull-up | GPIO 4 proposed | Enable only after verifying sensor type, module voltage and pull-up |

**Pin conflict** — the report's alternative SCL 22 is already the reader reset pin. Both sketches use SCL 25. Keep the shared I²C bus at 21/25. The new display initialization passes `periphBegin=false` to keep those pins.

Manufacturer and library references for the review include [Espressif SPI](https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/spi.html), [NXP MFRC522](https://www.nxp.com/docs/en/data-sheet/MFRC522.pdf), [DHT family](https://learn.adafruit.com/dht/connecting-to-a-dhtxx-sensor), [DS3231 breakout reference](https://learn.adafruit.com/ds3231-precision-rtc-featherwing/pinouts) and [SSD1306 breakout reference](https://learn.adafruit.com/monochrome-oled-breakouts/python-wiring). These references cover component families. The actual breakout boards were not supplied.

## Build

Use PlatformIO Core 6.2.0, Espressif 32 platform 6.3.0, Arduino-ESP32 2.0.9, board `esp32dev`. Version pins for MFRC522, GFX, SSD1306, BusIO, RTClib, DHT and Unified Sensor are in [platformio.ini](../platformio.ini). Firmware identifies its wire protocol as version 1.

```powershell
py -3.12 -m pip install platformio==6.2.0
py -3.12 -m platformio run -e esp32dev
py -3.12 -m platformio run -e esp32dev_dht22
```

In Arduino IDE, open the folder `firmware/reader` containing both files. Install the board support and the library versions in the manifest. Choose ESP32 Dev Module and Verify. The default omits DHT sampling. For the optional configuration prefer the named PlatformIO target. The device still reports missing ambient data explicitly when disabled. Set the DS3231 to UTC in a separate trusted provisioning step. The reader never overwrites clock settings.

After checking the physical setup and selecting the correct port, upload only the intended target. Close other serial tools before launching the bridge.

## Private Windows setup

Use a single trusted laptop. From the repository root in PowerShell run the following once per session. Do not post generated values or screenshots of secrets.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:RFID_DEVICE_KEY = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
$env:RFID_VIEWER_KEY = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))"
Start-Process .\.venv\Scripts\python.exe -ArgumentList "-m","backend.server"
$env:RFID_VIEWER_KEY | Set-Clipboard
.\.venv\Scripts\python.exe -m backend.bridge COM3
```

Replace COM3 with the actual port. Open **http://127.0.0.1:8765/**, select **Demo mode → Hardware**, and paste the viewer key into the local sign-in field. Clear your clipboard afterwards and avoid clipboard synchronization. The keys are read from process environment variables. The example file is documentation only. Do not use the static demo on port 8080 for hardware. Closing a tab discards its viewer key. Close the server and bridge windows to end collection.

A new scan may appear as an unknown alias. Select it and register an asset locally. Check-in and check-out are deliberate inventory actions. If the RTC is absent, uninitialized or invalid, the firmware reports gateway time. A plausible but incorrect RTC outside the two-minute server window must be corrected before ingestion.

## Optional Blynk mirror

Revoke the previously exposed device token and issue a new one before any connection. Use a private Blynk device with floating-point datastreams V0 (°C) and V1 (% humidity). Load the fresh token into the bridge process as BLYNK_TOKEN through your local secret manager. Omit it to disable all cloud traffic.

Only valid, accepted heartbeats are forwarded via the [Blynk HTTPS batch endpoint](https://docs.blynk.io/en/blynk.cloud/device-https-api/update-multiple-datastreams-api). Check the applicable rate and message quota first. The service uses a query token, so avoid logging request URLs. The bridge disables redirects and makes a best-effort update with a timeout. If your account requires a different regional server, verify the correct official host before configuring it locally. The mirror does not send tag aliases. Failure does not roll back the local event. No real Blynk device or token was used for testing.
