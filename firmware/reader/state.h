#pragma once
#include <stdint.h>

// Unsigned subtraction handles the wrap of Arduino millis().
struct ScanGate {
  uint32_t last = 0;
  uint64_t tag = 0;
  bool seen = false;
  bool recent(uint32_t now) {
    if (uint32_t(now - last) >= 1500) seen = false;
    return seen;
  }
  bool accept(uint64_t id, uint32_t now) {
    if (recent(now) && tag == id) return false;
    last = now;
    tag = id;
    seen = true;
    return true;
  }
  bool pulse(uint32_t now) {
    return recent(now) && ((now - last) / 300) % 2 == 0;
  }
};
inline bool validPair(float temp, float humidity) {
  return temp >= -40 && temp <= 80 && humidity >= 0 && humidity <= 100;
}
