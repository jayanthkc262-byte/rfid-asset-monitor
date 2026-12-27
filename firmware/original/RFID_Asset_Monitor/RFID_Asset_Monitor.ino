#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include "RTClib.h"

// ==============================
//   PIN DEFINITIONS
// ==============================
#define SS_PIN     5
#define RST_PIN    22
#define I2C_SDA    21
#define I2C_SCL    25
#define RED_LED    27
#define GREEN_LED  26
#define BUZZER     33
#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT  64

// ==============================
//   OBJECTS
// ==============================
MFRC522 mfrc522(SS_PIN, RST_PIN);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
RTC_DS3231 rtc;

// ==============================
//   TIMING (all non-blocking)
// ==============================
unsigned long lastSeen       = 0;
unsigned long lastBlink      = 0;
unsigned long lastDisplay    = 0;

const unsigned long CARD_TIMEOUT   = 1500;  // card "gone" after 1.5s
const unsigned long BLINK_INTERVAL = 300;   // 300ms on, 300ms off
const unsigned long DISPLAY_INTERVAL = 100; // refresh OLED every 100ms

bool blinkState = false;  // tracks current blink state

// ==============================
//   SETUP
// ==============================
void setup() {
  Serial.begin(115200);
  Serial.println("\n=== RFID Asset Monitor Starting ===");

  // I2C first — always
  Wire.begin(I2C_SDA, I2C_SCL);

  // RTC
  if (!rtc.begin()) {
    Serial.println("[ERROR] RTC not found!");
  } else {
    Serial.println("[OK] RTC ready.");
    // Uncomment ONCE to set time, then re-comment and re-upload:
    // rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));
  }

  // OLED — auto-try both addresses
  bool oledOK = display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  if (!oledOK) oledOK = display.begin(SSD1306_SWITCHCAPVCC, 0x3D);
  if (!oledOK) Serial.println("[ERROR] OLED not found!");
  else         Serial.println("[OK] OLED ready.");

  // Startup splash
  display.clearDisplay();
  display.setTextColor(WHITE);
  display.setTextSize(1);
  display.setCursor(15, 20);
  display.println("RFID ASSET MONITOR");
  display.setCursor(30, 38);
  display.println("Initializing...");
  display.display();
  delay(1500);  // splash delay only — acceptable here

  // RFID
  SPI.begin();
  mfrc522.PCD_Init();
  Serial.println("[OK] RFID ready.");

  // Output pins
  pinMode(RED_LED,   OUTPUT);
  pinMode(GREEN_LED, OUTPUT);
  pinMode(BUZZER,    OUTPUT);

  // Safe default
  digitalWrite(RED_LED,   HIGH);
  digitalWrite(GREEN_LED, LOW);
  noTone(BUZZER);

  Serial.println("[OK] System ready.\n");
}

// ==============================
//   HELPERS
// ==============================
void oledPrintTime(int h, int m, int s) {
  if (h < 10) display.print("0"); display.print(h); display.print(":");
  if (m < 10) display.print("0"); display.print(m); display.print(":");
  if (s < 10) display.print("0"); display.print(s);
}

void oledPrintDate(int d, int mo, int y) {
  if (d  < 10) display.print("0"); display.print(d);  display.print("/");
  if (mo < 10) display.print("0"); display.print(mo); display.print("/");
  display.print(y);
}

// ==============================
//   MAIN LOOP — NO delay()
// ==============================
void loop() {
  unsigned long now_ms = millis();

  // ── 1. RFID SCAN ──────────────────────────────────────────
  if (mfrc522.PICC_IsNewCardPresent() && mfrc522.PICC_ReadCardSerial()) {
    lastSeen = now_ms;
    Serial.print("Card UID: ");
    for (byte i = 0; i < mfrc522.uid.size; i++)
      Serial.printf("%02X ", mfrc522.uid.uidByte[i]);
    Serial.println();
    mfrc522.PICC_HaltA();
    mfrc522.PCD_StopCrypto1();
  }

  // ── 2. CARD PRESENCE ──────────────────────────────────────
  bool cardPresent = (now_ms - lastSeen < CARD_TIMEOUT);

  // ── 3. BLINK TICK (independent of display refresh) ────────
  // This runs every 300ms — completely separate from OLED timing
  if (now_ms - lastBlink >= BLINK_INTERVAL) {
    lastBlink = now_ms;
    blinkState = !blinkState;  // flip blink state

    if (cardPresent) {
      // GREEN blinks
      digitalWrite(GREEN_LED, blinkState ? HIGH : LOW);
      digitalWrite(RED_LED,   LOW);

      // BUZZER beeps in sync with green blink
      if (blinkState) {
        tone(BUZZER, 2000);   // 2kHz beep ON
      } else {
        noTone(BUZZER);       // beep OFF
      }
    } else {
      // No card — RED solid, green off, buzzer off
      digitalWrite(RED_LED,   HIGH);
      digitalWrite(GREEN_LED, LOW);
      noTone(BUZZER);
      blinkState = false;  // reset so green starts fresh next card tap
    }
  }

  // ── 4. OLED REFRESH (every 100ms, independent of blink) ───
  if (now_ms - lastDisplay >= DISPLAY_INTERVAL) {
    lastDisplay = now_ms;

    DateTime now = rtc.now();

    display.clearDisplay();

    // Status text (large)
    display.setTextSize(2);
    display.setCursor(0, 0);
    if (cardPresent) {
      display.println("   CARD");
      display.println("DETECTED");
    } else {
      display.println("NO CARD");
      display.println("DETECTED");
    }

    // Divider
    display.drawFastHLine(0, 42, 128, WHITE);

    // Date & time (small)
    display.setTextSize(1);
    display.setCursor(0, 47);
    display.print("Date: ");
    oledPrintDate(now.day(), now.month(), now.year());

    display.setCursor(0, 57);
    display.print("Time: ");
    oledPrintTime(now.hour(), now.minute(), now.second());

    display.display();
  }

  // No delay() here — loop runs as fast as possible
}
