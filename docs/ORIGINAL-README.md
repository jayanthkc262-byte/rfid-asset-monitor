# RFID asset monitor
**ESP32 · MFRC522 · DS3231 · SSD1306**

A desktop scanner gives immediate feedback when a tag is read. Green light and a 2 kHz tone pulse together every 300 ms. The OLED returns to READY after 1.5 seconds without a new scan. This interval indicates a recent scan, not continuous physical presence or identity verification.

## Wiring and setup
| Module | ESP32 pins |
|---|---|
| MFRC522 | SS 5, RST 22, SCK 18, MISO 19, MOSI 23 |
| OLED (0x3C) and RTC | SDA 21, SCL 25 |
| Red LED, green LED, buzzer | 27, 26, 33 |

Place RFID_Monitor.ino and indicator.h in an RFID_Monitor folder. Install MFRC522, RTClib, Adafruit GFX and Adafruit SSD1306 in Arduino IDE with their dependencies. Select ESP32 and upload. The display reports if the RTC requires setup. Serial output at 115200 baud omits tag IDs.

## Checks
Run `g++ test.cpp -o check && ./check` on a computer. Six assertions cover startup, pulse timing and timeout. Board compilation and physical tests are pending.

Adapted from an academic prototype. This edition focuses on local tag feedback. Environmental monitoring, Blynk connectivity and flexible sensing are outside this sketch.
