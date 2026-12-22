#ifndef ARDUINO
#include <cassert>
#include "indicator.h"
int main(){
  assert(!recentScan(false,0));
  assert(blinkOn(true,0));
  assert(!blinkOn(true,300));
  assert(blinkOn(true,600));
  assert(recentScan(true,1499));
  assert(!recentScan(true,1500));
}
#endif
