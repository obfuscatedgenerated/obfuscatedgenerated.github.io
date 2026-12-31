#include <time.h>
#include <sys/time.h>
#include <string.h>
#include "system.h"

static int is_leap(int year) {
    return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
}

static time_t month_length(time_t month, int leap_year) {
    switch (month) {
        /* jan */ case 1: return 31;
        /* feb */ case 2: return leap_year ? 29 : 28;
        /* mar */ case 3: return 31;
        /* apr */ case 4: return 30;
        /* may */ case 5: return 31;
        /* jun */ case 6: return 30;
        /* jul */ case 7: return 31;
        /* aug */ case 8: return 31;
        /* sep */ case 9: return 30;
        /* oct */ case 10: return 31;
        /* nov */ case 11: return 30;
        /* dec */ case 12: return 31;
        default: return 0;
    }
}

static time_t to_unix(const EFI_TIME *time) {
    time_t days = 0;

    time_t year = 1970;
    for (; year < time->Year; year++) {
        days += is_leap(year) ? 366 : 365;
    }

    for (time_t month = 1; month < time->Month; month++) {
        days += month_length(month, is_leap(year));
    }

    days += time->Day - 1;

    return ((days * 24 + time->Hour) * 60 + time->Minute) * 60 + time->Second;
}

int gettimeofday(struct timeval *result, void *timezone) {
    EFI_TIME now;
    EFI_STATUS status = st->RuntimeServices->GetTime(&now, NULL);

    if (status != EFI_SUCCESS) {
        return -1;
    }

    result->tv_sec = to_unix(&now);
    result->tv_usec = now.Nanosecond / 1000;

    return 0;
}

int clock_gettime(int clock, struct timespec *result) {
    EFI_TIME now;
    EFI_STATUS status = st->RuntimeServices->GetTime(&now, NULL);

    if (status != EFI_SUCCESS) {
        return -1;
    }

    result->tv_sec = to_unix(&now);
    result->tv_nsec = now.Nanosecond;

    return 0;
}

struct tm *localtime_r(const time_t *time, struct tm *result) {
    memset(result, 0, sizeof(*result));
    return result;
}
