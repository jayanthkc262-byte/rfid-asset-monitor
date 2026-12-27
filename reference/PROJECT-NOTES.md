# RFID Asset Monitor — source reference
Academic title: IoT-Enabled Real-Time Asset Monitoring System Using RFID and Flexible Sensors.
The stated objective is combining RFID identification with environmental sensing and IoT remote monitoring. The supplied report outlines local display, monitoring, alert thresholds, cloud logging and possible applications in warehouses/logistics/healthcare. These are intended design features, not proven field results.

## Supplied source implements
- ESP32 + MFRC522 SPI UID scan and USB serial output (115200 baud)
- SSD1306 OLED card status plus DS3231 local date/time
- Red and green LED feedback, 2 kHz buzzer beeps with green blink
- 1500 ms card-recency timeout, 300 ms blink cadence, 100 ms OLED refresh
- Non-blocking main loop; startup splash has 1500 ms delay
- Libraries: SPI, MFRC522, Wire, Adafruit GFX, Adafruit SSD1306, RTClib
- The repository listing describes host-side C++ tests; their original files/results not included here.

## Wiring from source
| Component | Signal | GPIO |
|---|---|---|
| MFRC522 | SS | 5 |
| MFRC522 | RST | 22 |
| OLED and RTC | SDA | 21 |
| OLED and RTC | SCL | 25 |
| red LED | GPIO | 27 |
| green LED | GPIO | 26 |
| buzzer | GPIO | 33 |
SPI SCK 18 / MISO 19 / MOSI 23 is the report's proposed default wiring; confirm actual ESP32 board. The report proposed DHT data GPIO4 and OLED SCL22, which conflicts with RST22. Use verified actual setup; source SCL25 avoids that pin conflict. The report mentions a DHT sensor but the exact type is not confirmed. Confirm voltage levels and board/module power requirements from documentation. Do not treat this table as a validated wiring schematic.

## Partial/desired features
DHT temperature/humidity, Blynk or other IoT cloud, environmental thresholds and remote visualization were described. The separate fragment uses DHT, character-LCD and Wi-Fi client symbols without their definitions, so it is reference-only rather than integrated source. No actual flexible pressure/strain sensor wiring or readings, damage classification, GPS, real cloud deployment, or validated alert results supplied. Planned future extensions include flexible sensors, GPS, notifications and AI. RFID UID scanning is identification/observation, not secure authentication or continuous physical location tracking.

## Known review items (not fixed by the baseline)
PICC_HaltA and PICC_IsNewCardPresent may not continuously detect a stationary card. Timeout is time since a successful scan, not reliable proof of physical removal. Boot state/rollover, RTC absent/invalid, OLED init failure, stale device state and actual DHT integration need verification. Do not claim verified features beyond source evidence. No physical prototype photograph for this project was provided in the handoff; the old screenshot of credentials is excluded.
