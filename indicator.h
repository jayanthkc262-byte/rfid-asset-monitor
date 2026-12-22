#pragma once
#include <stdint.h>
inline bool recentScan(bool seen,uint32_t age){return seen && age<1500;}
inline bool blinkOn(bool seen,uint32_t age){return recentScan(seen,age) && (age/300)%2==0;}
