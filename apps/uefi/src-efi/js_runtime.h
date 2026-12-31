#pragma once

#include <quickjs.h>

void log_error(JSContext *context, const char *source, JSValueConst error);
void rejection_tracker(JSContext *ctx, JSValueConst promise, JSValueConst reason, bool is_handled, void *opaque);
void set_tick_handler(JSContext *context, JSValueConst handler);
void call_on_tick(JSContext *context);
void run_jobs(JSRuntime *runtime);
