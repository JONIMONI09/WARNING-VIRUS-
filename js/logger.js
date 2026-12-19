const MAX_LOG_ENTRIES = 200;
const logBuffer = [];

function formatEntry(level, scope, message, detail) {
  const ts = new Date().toISOString();
  const entry = {
    ts,
    level,
    scope,
    message,
    detail: detail !== undefined ? detail : null,
  };
  logBuffer.push(entry);
  if (logBuffer.length > MAX_LOG_ENTRIES) {
    logBuffer.shift();
  }
  return entry;
}

function emit(level, consoleFn, scope, message, detail) {
  const entry = formatEntry(level, scope, message, detail);
  const prefix = `[${entry.ts}] [${level}] [${scope}] ${message}`;
  if (detail !== undefined) {
    consoleFn(prefix, detail);
  } else {
    consoleFn(prefix);
  }
}

export const logger = {
  debug(scope, message, detail) {
    emit('DEBUG', console.debug.bind(console), scope, message, detail);
  },
  info(scope, message, detail) {
    emit('INFO', console.info.bind(console), scope, message, detail);
  },
  warn(scope, message, detail) {
    emit('WARN', console.warn.bind(console), scope, message, detail);
  },
  error(scope, message, detail) {
    emit('ERROR', console.error.bind(console), scope, message, detail);
  },
  getLogs() {
    return logBuffer.slice();
  },
  clear() {
    logBuffer.length = 0;
  },
};

export function installGlobalErrorLogging() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (event) => {
    logger.error('WindowError', event.message || 'Uncaught error', {
      filename: event.filename || '',
      lineno: event.lineno || 0,
      colno: event.colno || 0,
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason && event.reason.message ? event.reason.message : String(event.reason);
    logger.error('UnhandledRejection', reason);
  });
}
