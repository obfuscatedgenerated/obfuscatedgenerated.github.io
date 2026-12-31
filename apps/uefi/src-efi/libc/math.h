#pragma once

#define NAN __builtin_nanf("")
#define INFINITY __builtin_inff()

#define isnan(value) __builtin_isnan(value)
#define isinf(value) __builtin_isinf(value)
#define isfinite(value) __builtin_isfinite(value)
#define signbit(value) __builtin_signbit(value)

double fabs(double value);
double copysign(double value, double sign);
double floor(double value);
double ceil(double value);
double trunc(double value);
double round(double value);
long lrint(double value);

double fmod(double left, double right);
double modf(double value, double *whole);
double frexp(double value, int *exponent);
double scalbn(double value, int exponent);

double sqrt(double value);
double cbrt(double value);
double hypot(double left, double right);
double pow(double base, double exponent);

double exp(double value);
double expm1(double value);
double log(double value);
double log1p(double value);
double log2(double value);
double log10(double value);

double sin(double value);
double cos(double value);
double tan(double value);
double asin(double value);
double acos(double value);
double atan(double value);
double atan2(double left, double right);

double sinh(double value);
double cosh(double value);
double tanh(double value);
double asinh(double value);
double acosh(double value);
double atanh(double value);
