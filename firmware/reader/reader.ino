// RFID Asset Monitor | serial protocol 1, ESP32 Dev Module
#include <Arduino.h>
#include <SPI.h>
#include <Wire.h>
#include <MFRC522.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <RTClib.h>
#include <DHT.h>
#include <Preferences.h>
#include <esp_system.h>
#include <mbedtls/md.h>
#include "state.h"

// Opt in only after verifying the optional DHT22 on GPIO4.
#ifndef MONITOR_DHT
#define MONITOR_DHT 0
#endif
constexpr int red = 27, green = 26, buzzer = 33;
MFRC522 reader(5,22);
Adafruit_SSD1306 screen(128,64,&Wire,-1);
RTC_DS3231 rtc;
DHT ambient(4,DHT22);
ScanGate gate;
uint8_t keyBytes[32];
uint32_t frame=0, polled=0, measured=0, beat=0, seqNo=0, bootID=0;
bool keyOK=false, hasRTC=false, screenOK=false, sounding=false, valid=false;
float tempC=0, rh=0;
char stamp[26] = "Clock unavailable";
bool clockOK=false;

bool initKey(){
  Preferences prefs;
  if(!prefs.begin("rfid",false)) return false;
  if(!prefs.isKey("salt")){
    // Per-board pseudonymization material, never sent over serial.
    esp_fill_random(keyBytes,sizeof keyBytes);
    prefs.putBytes("salt",keyBytes,sizeof keyBytes);
  }
  bool ok=prefs.getBytes("salt",keyBytes,sizeof keyBytes)==sizeof keyBytes;
  prefs.end();
  return ok;
}
bool responds(byte addr){
  Wire.beginTransmission(addr);
  return Wire.endTransmission()==0;
}
void readClock(){
  clockOK=false;
  if(hasRTC && responds(0x68) && !rtc.lostPower()){
    DateTime d=rtc.now();
    if(d.isValid() && d.year()>=2024 && d.year()<=2099){
      snprintf(stamp,sizeof stamp,"%04d-%02d-%02dT%02d:%02d:%02dZ",d.year(),d.month(),d.day(),d.hour(),d.minute(),d.second());
      clockOK=true;
    }
  }
  if(!clockOK) strcpy(stamp,"Clock unavailable");
}
void sendPacket(const char *alias){
  char values[48],date[34];
  if(valid) snprintf(values,sizeof values,"%.1f,\"rh\":%.1f",tempC,rh);
  else strcpy(values,"null,\"rh\":null");
  if(clockOK) snprintf(date,sizeof date,"\"%s\"",stamp);
  else strcpy(date,"null");
  Serial.printf("{\"v\":1,\"device\":\"ESP32-R01\",\"event_id\":\"%08lx-%lu\",\"type\":\"%s\",\"alias\":\"%s\",\"clock\":\"%s\",\"at\":%s,\"valid\":%s,\"c\":%s}\n",
      (unsigned long)bootID,(unsigned long)++seqNo,*alias?"scan":"heartbeat",alias,clockOK?"RTC":"gateway",date,valid?"true":"false",values);
}
void setup(){
  Serial.begin(115200);
  pinMode(red,OUTPUT);pinMode(green,OUTPUT);pinMode(buzzer,OUTPUT);
  digitalWrite(red,HIGH);digitalWrite(green,LOW);digitalWrite(buzzer,LOW);
  Wire.begin(21,25); Wire.setTimeOut(25);
  hasRTC=rtc.begin(&Wire);
  for(byte address:{0x3C,0x3D}){
    if(responds(address)&&screen.begin(SSD1306_SWITCHCAPVCC,address,false,false)){
      screenOK=true;break;
    }
  }
  SPI.begin(18,19,23,5);reader.PCD_Init();
  bootID=esp_random();keyOK=initKey();readClock();
  if(MONITOR_DHT)ambient.begin();
}
void loop(){
  uint32_t now=millis();
  if(now-polled>=85){
    polled=now;
    // REQA ignores halted cards until they leave and re-enter the RF field.
    if(reader.PICC_IsNewCardPresent() && reader.PICC_ReadCardSerial()){
      uint8_t mac[32];
      bool ok=keyOK && mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256),
        keyBytes,sizeof keyBytes,reader.uid.uidByte,reader.uid.size,mac)==0;
      reader.PICC_HaltA();reader.PCD_StopCrypto1();
      uint64_t shortTag=0;
      if(ok)memcpy(&shortTag,mac,sizeof shortTag);
      if(gate.accept(shortTag,now)&&ok){
        char alias[22];
        snprintf(alias,sizeof alias,"TAG-%016llX",(unsigned long long)shortTag);
        readClock();sendPacket(alias);
      }
    }
  }
  bool active=gate.recent(now),on=gate.pulse(now);
  digitalWrite(red,!active);digitalWrite(green,on);
  if(sounding!=on){if(on)tone(buzzer,2000);else noTone(buzzer);sounding=on;}
  if(now-measured>=3000){
    measured=now;readClock();
    if(MONITOR_DHT){tempC=ambient.readTemperature();rh=ambient.readHumidity();valid=validPair(tempC,rh);}
  }
  if(now-beat>=5000){beat=now;sendPacket("");}
  if(screenOK && now-frame>=100){
    frame=now;
    screen.clearDisplay();screen.setTextColor(SSD1306_WHITE);screen.setTextSize(2);
    screen.setCursor(0,0);screen.println(active?"SCANNED":"READY");
    screen.setTextSize(1);screen.setCursor(0,28);screen.println(stamp);
    if(!keyOK)screen.println("Alias unavailable");
    else if(valid)screen.printf("%.1f C  %.1f %%",tempC,rh);
    else screen.println("No ambient data");
    screen.display();
  }
}
