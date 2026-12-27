#include <cassert>
#include <cmath>
#include "../firmware/reader/state.h"
int main(){
  ScanGate gate;
  assert(!gate.recent(0));
  assert(!gate.pulse(0));
  uint32_t start = UINT32_MAX-199;
  assert(gate.accept(41,start));
  assert(gate.pulse(start+299));
  assert(!gate.pulse(start+300));
  assert(gate.pulse(start+600));
  assert(!gate.accept(41,start+1499));
  assert(!gate.recent(start+1500));
  assert(gate.accept(41,start+1500));
  assert(gate.accept(42,start+1501));
  assert(!gate.pulse(start+3501));
  assert(validPair(-40,100));
  assert(validPair(80,0));
  assert(!validPair(NAN,55));
  assert(!validPair(27,101));
}
