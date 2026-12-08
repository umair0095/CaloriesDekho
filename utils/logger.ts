/**
 * Production-safe logger. In development forwards to console; in production no-ops
 * to avoid leaking sensitive or noisy logs. Replace console.log/error/warn with
 * this in app code.
 */

const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

function noop() {}

function log(...args: unknown[]) {
  if (isDev && console.log) console.log(...args);
}

function info(...args: unknown[]) {
  if (isDev && console.info) console.info(...args);
}

function warn(...args: unknown[]) {
  if (isDev && console.warn) console.warn(...args);
}

function error(...args: unknown[]) {
  if (isDev && console.error) console.error(...args);
}

function debug(...args: unknown[]) {
  if (isDev && console.debug) console.debug(...args);
}

export const logger = {
  log: isDev ? log : noop,
  info: isDev ? info : noop,
  warn: isDev ? warn : noop,
  error: isDev ? error : noop,
  debug: isDev ? debug : noop,
};

export default logger;
