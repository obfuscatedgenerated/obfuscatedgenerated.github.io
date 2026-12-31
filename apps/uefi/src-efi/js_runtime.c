#include "js_runtime.h"
#include "system.h"

void log_error(JSContext *context, const char *source, JSValueConst error) {
    const char *text = JS_ToCString(context, error);
    JSValue stack = JS_GetPropertyStr(context, error, "stack");
    const char *stack_text = JS_ToCString(context, stack);

    serial_print(source);
    serial_print(": ");
    serial_print(text ? text : "[unknown]");
    serial_print("\r\n");
    serial_print(stack_text ? stack_text : "");
    serial_print("\r\n");

    JS_FreeCString(context, stack_text);
}

void rejection_tracker(JSContext *ctx, JSValueConst promise, JSValueConst reason, bool is_handled, void *opaque) {
    if (!is_handled) {
        log_error(ctx, "Unhandled Promise Rejection", reason);
    }
}

static JSValue tick_handler = JS_UNDEFINED;

void set_tick_handler(JSContext *context, JSValueConst handler) {
    JS_FreeValue(context, tick_handler);
    tick_handler = JS_DupValue(context, handler);
}

void call_on_tick(JSContext *context) {
    if (!JS_IsFunction(context, tick_handler)) {
        return;
    }

    JSValue result = JS_Call(context, tick_handler, JS_UNDEFINED, 0, NULL);

    if (JS_IsException(result)) {
        JSValue error = JS_GetException(context);
        log_error(context, "on_tick", error);
        JS_FreeValue(context, error);
    }

    JS_FreeValue(context, result);
}

void run_jobs(JSRuntime *runtime) {
    JSContext *job_context;
    int status;

    while ((status = JS_ExecutePendingJob(runtime, &job_context)) != 0) {
        if (status < 0) {
            JSValue error = JS_GetException(job_context);
            log_error(job_context, "job", error);
            JS_FreeValue(job_context, error);
        }
    }
}
