#include <SPI.h>
#include <MFRC522.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <RTClib.h>
#include "indicator.h"

MFRC522 reader(5,22);
Adafruit_SSD1306 oled(128,64,&Wire,-1);
RTC_DS3231 rtc;
const int red=27, green=26, buzzer=33;
bool clockReady, screenReady, seen=false, previousBeep=false;
uint32_t lastSeen=0,lastFrame=0;

void setup(){
  Serial.begin(115200);
  pinMode(red,OUTPUT);
  pinMode(green,OUTPUT);
  pinMode(buzzer,OUTPUT);
  digitalWrite(red,HIGH);
  digitalWrite(green,LOW);
  noTone(buzzer);
  Wire.begin(21,25);
  clockReady=rtc.begin() && !rtc.lostPower();
  screenReady=oled.begin(SSD1306_SWITCHCAPVCC,0x3C);
  SPI.begin();
  reader.PCD_Init();
}
void loop(){
  if(reader.PICC_IsNewCardPresent() && reader.PICC_ReadCardSerial()){
    seen=true;
    lastSeen=millis();
    Serial.println("Tag scanned");
    reader.PICC_HaltA();
    reader.PCD_StopCrypto1();
  }
  uint32_t now=millis();
  uint32_t age=now-lastSeen;
  seen=recentScan(seen,age);
  bool beep=blinkOn(seen,age);
  digitalWrite(red,!seen);
  digitalWrite(green,beep);
  if(beep!=previousBeep){
    if(beep) tone(buzzer,2000); else noTone(buzzer);
    previousBeep=beep;
  }
  if(!screenReady || now-lastFrame<100) return;
  lastFrame=now;
  oled.clearDisplay();
  oled.setTextColor(SSD1306_WHITE);
  oled.setTextSize(2);
  oled.setCursor(0,0);
  oled.print(seen?"SCANNED":"READY");
  oled.setTextSize(1);
  oled.setCursor(0,32);
  if(clockReady){
    DateTime stamp=rtc.now();
    char buf[24];
    snprintf(buf,sizeof(buf),"%04d-%02d-%02d %02d:%02d:%02d",stamp.year(),stamp.month(),stamp.day(),stamp.hour(),stamp.minute(),stamp.second());
    oled.print(buf);
  }else oled.print("Clock unavailable");
  oled.display();
}
