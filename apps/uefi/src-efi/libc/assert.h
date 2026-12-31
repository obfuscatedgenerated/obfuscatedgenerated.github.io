#pragma once

#ifdef NDEBUG
#define assert(condition) ((void)0)
#else
_Noreturn void assert_failed(const char *condition, const char *file, int line);

#define assert(condition) ((condition) ? (void)0 : assert_failed(#condition, __FILE__, __LINE__))
#endif
